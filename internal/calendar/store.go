package calendar

import (
	"errors"
	"sync"
)

// MeetingType — вариант звонка с названием, описанием и длительностью, который гость выбирает перед выбором времени.
type MeetingType struct {
	ID              string `json:"id"`
	Title           string `json:"title"`
	Description     string `json:"description"`
	DurationMinutes int    `json:"durationMinutes"`
}

/*
Store держит данные календаря в памяти процесса. Одна блокировка на все данные:
позже проверка и запись бронирования должны выполняться атомарно.
*/
type Store struct {
	mu           sync.RWMutex
	meetingTypes []MeetingType
	// busy — занятые интервалы существующих записей; занятость общая для всех типов встреч.
	// Пока бронирования нет, источник пуст — его наполнит тикет на запись гостя.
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
