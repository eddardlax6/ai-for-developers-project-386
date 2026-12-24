package calendar

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"slices"
	"sync"
	"time"
)

// MeetingType — вариант звонка с названием, описанием и длительностью, который гость выбирает перед выбором времени.
type MeetingType struct {
	ID              string `json:"id"`
	Title           string `json:"title"`
	Description     string `json:"description"`
	DurationMinutes int    `json:"durationMinutes"`
}

// Booking — запись гостя на интервал встречи. GuestEmail видит только владелец: в публичные ответы он не входит.
type Booking struct {
	ID               string
	MeetingTypeID    string
	MeetingTypeTitle string
	StartsAt         time.Time
	EndsAt           time.Time
	GuestName        string
	GuestEmail       string
}

/*
Store держит данные календаря в памяти процесса. Одна блокировка на все данные:
проверка и запись бронирования выполняются атомарно.
*/
type Store struct {
	mu           sync.RWMutex
	meetingTypes []MeetingType
	bookings     []Booking
	// busy — занятые интервалы существующих записей; занятость общая для всех типов встреч.
	busy []Interval
}

// NewStore возвращает хранилище с начальными типами встреч; без аргументов — пустое.
func NewStore(initial ...MeetingType) *Store {
	return &Store{meetingTypes: append([]MeetingType{}, initial...)}
}

// MeetingTypes возвращает копию каталога в порядке добавления; пустой каталог — пустой срез, не nil.
func (s *Store) MeetingTypes() []MeetingType {
	s.mu.RLock()
	defer s.mu.RUnlock()
	types := make([]MeetingType, 0, len(s.meetingTypes))
	return append(types, s.meetingTypes...)
}

// MeetingType возвращает тип встречи по идентификатору.
func (s *Store) MeetingType(id string) (MeetingType, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, meetingType := range s.meetingTypes {
		if meetingType.ID == id {
			return meetingType, true
		}
	}
	return MeetingType{}, false
}

// BusyIntervals возвращает копию занятых интервалов — они исключаются при расчёте свободных слотов.
func (s *Store) BusyIntervals() []Interval {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return append([]Interval{}, s.busy...)
}

// ErrMeetingTypeExists возвращается при попытке добавить тип встречи с уже занятым идентификатором.
var ErrMeetingTypeExists = errors.New("meeting type already exists")

// AddMeetingType добавляет тип встречи в конец каталога; проверка уникальности идентификатора и запись атомарны.
func (s *Store) AddMeetingType(meetingType MeetingType) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, existing := range s.meetingTypes {
		if existing.ID == meetingType.ID {
			return ErrMeetingTypeExists
		}
	}
	s.meetingTypes = append(s.meetingTypes, meetingType)
	return nil
}

// ErrSlotUnavailable возвращается, когда интервал записи не проходит правило доступности слота slotAvailable.
var ErrSlotUnavailable = errors.New("slot is unavailable")

/*
AddBooking проверяет доступность интервала по slotAvailable и сохраняет запись атомарно, под одной блокировкой:
из одновременных пересекающихся запросов успех получает ровно один. Возвращает сохранённую запись с присвоенным идентификатором.
*/
func (s *Store) AddBooking(booking Booking, now time.Time) (Booking, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	interval := Interval{Start: booking.StartsAt, End: booking.EndsAt}
	if !slotAvailable(interval.Start, interval.End, now, s.busy) {
		return Booking{}, ErrSlotUnavailable
	}
	for {
		id, err := newBookingID()
		if err != nil {
			return Booking{}, err
		}
		if !s.hasBooking(id) {
			booking.ID = id
			break
		}
	}
	s.bookings = append(s.bookings, booking)
	s.busy = append(s.busy, interval)
	return booking, nil
}

/*
UpcomingBookings возвращает предстоящие записи для списка владельца — те, что ещё не закончились:
endsAt строго позже now, поэтому идущая прямо сейчас встреча считается предстоящей.
Записи отсортированы по возрастанию времени начала; пустой список — пустой срез, не nil.
*/
func (s *Store) UpcomingBookings(now time.Time) []Booking {
	s.mu.RLock()
	defer s.mu.RUnlock()
	bookings := make([]Booking, 0, len(s.bookings))
	for _, booking := range s.bookings {
		if booking.EndsAt.After(now) {
			bookings = append(bookings, booking)
		}
	}
	slices.SortStableFunc(bookings, func(a, b Booking) int { return a.StartsAt.Compare(b.StartsAt) })
	return bookings
}

// hasBooking вызывается под блокировкой записи.
func (s *Store) hasBooking(id string) bool {
	for _, booking := range s.bookings {
		if booking.ID == id {
			return true
		}
	}
	return false
}

// newBookingID возвращает случайный идентификатор записи — 16 шестнадцатеричных символов.
func newBookingID() (string, error) {
	var bytes [8]byte
	if _, err := rand.Read(bytes[:]); err != nil {
		return "", fmt.Errorf("generate booking id: %w", err)
	}
	return hex.EncodeToString(bytes[:]), nil
}

/*
DemoMeetingTypes — типы встреч, с которыми сервер стартует: гостю нужен каталог
до того, как владелец создал собственные типы. Тип «Знакомство» не входит —
по сценарию README его создаёт владелец.
*/
func DemoMeetingTypes() []MeetingType {
	return []MeetingType{
		{ID: "consultation", Title: "Консультация", Description: "Разберём вопрос и наметим шаги", DurationMinutes: 60},
		{ID: "express", Title: "Экспресс-встреча", Description: "Короткий разговор на 15 минут", DurationMinutes: 15},
	}
}
