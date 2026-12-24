package calendar

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"unicode/utf8"
)

/*
Ограничения полей типа встречи — те же, что в форме владельца. В контракт они не вынесены,
и SDK их не проверяет, поэтому сервер проверяет поля независимо от фронтенда.
*/
const (
	maxIDLength          = 64
	maxTitleLength       = 120
	maxDescriptionLength = 2000
	minDurationMinutes   = 1
	maxDurationMinutes   = 540
)

// maxCreateMeetingTypeBody ограничивает тело запроса: даже 2000 символов описания занимают меньше 8 КБ.
const maxCreateMeetingTypeBody = 64 << 10

// meetingTypeIDPattern допускает латинские буквы, цифры, дефис и подчёркивание;
// первый символ — буква или цифра. Идентификатор попадает в адрес страницы и путь API.
var meetingTypeIDPattern = regexp.MustCompile(fmt.Sprintf(`^[A-Za-z0-9][A-Za-z0-9_-]{0,%d}$`, maxIDLength-1))

var errBodyOutsideContract = errors.New("request body does not match the contract")

// createMeetingTypeRequest — тело POST /api/event-types. Поля-указатели отличают отсутствующее поле от нулевого значения.
type createMeetingTypeRequest struct {
	ID              *string `json:"id"`
	Title           *string `json:"title"`
	Description     *string `json:"description"`
	DurationMinutes *int    `json:"durationMinutes"`
}

/*
decodeCreateMeetingTypeRequest разбирает тело строго по контракту: не JSON, неизвестное,
отсутствующее поле или дробная длительность дают errBodyOutsideContract.
*/
func decodeCreateMeetingTypeRequest(w http.ResponseWriter, r *http.Request) (createMeetingTypeRequest, error) {
	var request createMeetingTypeRequest
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxCreateMeetingTypeBody))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&request); err != nil {
		return request, errBodyOutsideContract
	}
	// После объекта в теле ничего не должно быть: второй вызов Decode обязан встретить конец ввода.
	if decoder.Decode(new(json.RawMessage)) != io.EOF {
		return request, errBodyOutsideContract
	}
	if request.ID == nil || request.Title == nil || request.Description == nil || request.DurationMinutes == nil {
		return request, errBodyOutsideContract
	}
	return request, nil
}

/*
validate проверяет поля запроса и возвращает тип встречи с обрезанными краевыми пробелами
вместе с ошибками — по одной на каждое неверное поле, в порядке контракта.
*/
func (request createMeetingTypeRequest) validate() (MeetingType, []fieldError) {
	meetingType := MeetingType{
		ID:              *request.ID,
		Title:           strings.TrimSpace(*request.Title),
		Description:     strings.TrimSpace(*request.Description),
		DurationMinutes: *request.DurationMinutes,
	}
	var fieldErrors []fieldError

	if !meetingTypeIDPattern.MatchString(meetingType.ID) {
		fieldErrors = append(fieldErrors, fieldError{"id", fmt.Sprintf(
			"Идентификатор — от 1 до %d символов: латинские буквы, цифры, дефис и подчёркивание; первый символ — буква или цифра", maxIDLength)})
	}
	if meetingType.Title == "" {
		fieldErrors = append(fieldErrors, fieldError{"title", "Название обязательно"})
	} else if utf8.RuneCountInString(meetingType.Title) > maxTitleLength {
		fieldErrors = append(fieldErrors, fieldError{"title", fmt.Sprintf("Название должно быть не длиннее %d символов", maxTitleLength)})
	}
	if meetingType.Description == "" {
		fieldErrors = append(fieldErrors, fieldError{"description", "Описание обязательно"})
	} else if utf8.RuneCountInString(meetingType.Description) > maxDescriptionLength {
		fieldErrors = append(fieldErrors, fieldError{"description", fmt.Sprintf("Описание должно быть не длиннее %d символов", maxDescriptionLength)})
	}
	if meetingType.DurationMinutes < minDurationMinutes || meetingType.DurationMinutes > maxDurationMinutes {
		fieldErrors = append(fieldErrors, fieldError{"durationMinutes", fmt.Sprintf(
			"Длительность должна быть целым числом от %d до %d минут", minDurationMinutes, maxDurationMinutes)})
	}

	return meetingType, fieldErrors
}
