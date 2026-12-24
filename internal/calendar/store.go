package calendar

import "sync"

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

/*
DemoMeetingTypes — типы встреч, с которыми сервер стартует: создание типов появится позже,
а гостю уже нужен каталог. Тип «Знакомство» не входит — по сценарию README его создаёт владелец.
*/
func DemoMeetingTypes() []MeetingType {
	return []MeetingType{
		{ID: "consultation", Title: "Консультация", Description: "Разберём вопрос и наметим шаги", DurationMinutes: 60},
		{ID: "express", Title: "Экспресс-встреча", Description: "Короткий разговор на 15 минут", DurationMinutes: 15},
	}
}
