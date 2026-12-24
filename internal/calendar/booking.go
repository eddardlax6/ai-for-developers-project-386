package calendar

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

/*
Ограничения полей записи — те же, что в форме гостя (web/src/BookingForm.tsx). В контракт они не вынесены,
и SDK их не проверяет, поэтому сервер проверяет поля независимо от фронтенда.
*/
const (
	maxGuestNameLength  = 200
	maxGuestEmailLength = 254
)

// maxCreateBookingBody ограничивает тело запроса: даже 254 символа email занимают меньше 2 КБ.
const maxCreateBookingBody = 8 << 10

// guestEmailPattern — базовая форма почтового адреса: текст, «@», домен с точкой, без пробелов.
var guestEmailPattern = regexp.MustCompile(`^[^@\s]+@[^@\s]+\.[^@\s]+$`)

// createBookingRequest — тело POST /api/bookings. Поля-указатели отличают отсутствующее поле от пустого.
type createBookingRequest struct {
	MeetingTypeID *string `json:"meetingTypeId"`
	StartsAt      *string `json:"startsAt"`
	GuestName     *string `json:"guestName"`
	GuestEmail    *string `json:"guestEmail"`
}

/*
decodeCreateBookingRequest разбирает тело строго по контракту: не JSON, неизвестное
или отсутствующее поле дают errBodyOutsideContract.
*/
func decodeCreateBookingRequest(w http.ResponseWriter, r *http.Request) (createBookingRequest, error) {
	var request createBookingRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxCreateBookingBody))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		return request, errBodyOutsideContract
	}
	// После объекта в теле ничего не должно быть: второй вызов Decode обязан встретить конец ввода.
	if decoder.Decode(new(json.RawMessage)) != io.EOF {
		return request, errBodyOutsideContract
	}
	if request.MeetingTypeID == nil || request.StartsAt == nil || request.GuestName == nil || request.GuestEmail == nil {
		return request, errBodyOutsideContract
	}
	return request, nil
}

/*
validate проверяет поля запроса и возвращает запись с обрезанными краевыми пробелами и меткой старта в UTC
(без названия типа встречи, окончания и идентификатора — их добавит обработчик и хранилище)
вместе с ошибками — по одной на каждое неверное поле, в порядке контракта.
*/
func (request createBookingRequest) validate() (Booking, []fieldError) {
	booking := Booking{
		MeetingTypeID: strings.TrimSpace(*request.MeetingTypeID),
		GuestName:     strings.TrimSpace(*request.GuestName),
		GuestEmail:    strings.TrimSpace(*request.GuestEmail),
	}
	var fieldErrors []fieldError

	if booking.MeetingTypeID == "" {
		fieldErrors = append(fieldErrors, fieldError{"meetingTypeId", "Тип встречи обязателен"})
	}
	if startsAt, err := time.Parse(time.RFC3339, strings.TrimSpace(*request.StartsAt)); err != nil {
		fieldErrors = append(fieldErrors, fieldError{"startsAt", "Ожидается метка времени RFC 3339, например 2026-01-16T07:00:00Z"})
	} else {
		booking.StartsAt = startsAt.UTC()
	}
	if booking.GuestName == "" {
		fieldErrors = append(fieldErrors, fieldError{"guestName", "Имя обязательно"})
	} else if utf8.RuneCountInString(booking.GuestName) > maxGuestNameLength {
		fieldErrors = append(fieldErrors, fieldError{"guestName", fmt.Sprintf("Имя должно быть не длиннее %d символов", maxGuestNameLength)})
	}
	if booking.GuestEmail == "" {
		fieldErrors = append(fieldErrors, fieldError{"guestEmail", "Email обязателен"})
	} else if utf8.RuneCountInString(booking.GuestEmail) > maxGuestEmailLength {
		fieldErrors = append(fieldErrors, fieldError{"guestEmail", fmt.Sprintf("Email должен быть не длиннее %d символов", maxGuestEmailLength)})
	} else if !guestEmailPattern.MatchString(booking.GuestEmail) {
		fieldErrors = append(fieldErrors, fieldError{"guestEmail", "Email должен выглядеть как адрес: текст, «@» и домен с точкой, без пробелов"})
	}

	return booking, fieldErrors
}

// bookingConfirmation повторяет модель BookingConfirmation контракта: без email гостя и без чужих записей.
type bookingConfirmation struct {
	ID               string    `json:"id"`
	MeetingTypeID    string    `json:"meetingTypeId"`
	MeetingTypeTitle string    `json:"meetingTypeTitle"`
	StartsAt         time.Time `json:"startsAt"`
	EndsAt           time.Time `json:"endsAt"`
	GuestName        string    `json:"guestName"`
}

func handleCreateBooking(w http.ResponseWriter, r *http.Request, store *Store, now func() time.Time) {
	request, err := decodeCreateBookingRequest(w, r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "INVALID_REQUEST",
			"Тело запроса не соответствует контракту: ожидается JSON с полями meetingTypeId, startsAt, guestName и guestEmail", nil)
		return
	}
	booking, fieldErrors := request.validate()
	if len(fieldErrors) > 0 {
		writeError(w, http.StatusBadRequest, "INVALID_REQUEST", "Запись заполнена неверно", fieldErrors)
		return
	}

	// Сначала неизвестный тип встречи, затем недоступный слот.
	meetingType, found := store.MeetingType(booking.MeetingTypeID)
	if !found {
		writeError(w, http.StatusNotFound, "MEETING_TYPE_NOT_FOUND",
			fmt.Sprintf("Тип встречи с идентификатором «%s» не найден", booking.MeetingTypeID), nil)
		return
	}
	booking.MeetingTypeTitle = meetingType.Title
	booking.EndsAt = booking.StartsAt.Add(time.Duration(meetingType.DurationMinutes) * time.Minute)

	// Хранилище проверяет доступность интервала и сохраняет запись атомарно; ошибка доступности — ErrSlotUnavailable.
	stored, err := store.AddBooking(booking, now())
	if err != nil {
		if errors.Is(err, ErrSlotUnavailable) {
			writeError(w, http.StatusConflict, "SLOT_UNAVAILABLE", "Выбранное время недоступно для записи. Выберите другой слот.", nil)
			return
		}
		log.Printf("create booking: %v", err)
		writeError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Не удалось сохранить запись", nil)
		return
	}
	writeJSON(w, http.StatusCreated, bookingConfirmation{
		ID:               stored.ID,
		MeetingTypeID:    stored.MeetingTypeID,
		MeetingTypeTitle: stored.MeetingTypeTitle,
		StartsAt:         stored.StartsAt,
		EndsAt:           stored.EndsAt,
		GuestName:        stored.GuestName,
	})
}
