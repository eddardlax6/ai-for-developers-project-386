package calendar

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"
)

// meetingTypeBody повторяет модель MeetingType контракта, не опираясь на типы сервера.
type meetingTypeBody struct {
	ID              string `json:"id"`
	Title           string `json:"title"`
	Description     string `json:"description"`
	DurationMinutes int    `json:"durationMinutes"`
}

// fixedNow — «сейчас» для тестов: четверг, 15 января 2026 года, 09:30 по Москве.
var fixedNow = func() time.Time {
	now, err := time.Parse(time.RFC3339, "2026-01-15T09:30:00+03:00")
	if err != nil {
		panic(err)
	}
	return now
}()

// fixedClock возвращает внедряемые часы, которые всегда показывают fixedNow.
func fixedClock() func() time.Time {
	return func() time.Time { return fixedNow }
}

func get(t *testing.T, handler http.Handler, path string) *httptest.ResponseRecorder {
	t.Helper()
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
	return response
}

func decodeJSON(t *testing.T, response *httptest.ResponseRecorder, v any) {
	t.Helper()
	decoder := json.NewDecoder(bytes.NewReader(response.Body.Bytes()))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(v); err != nil {
		t.Fatalf("decode %s: %v", response.Body.String(), err)
	}
}

func TestHealth(t *testing.T) {
	response := get(t, NewHandler(NewStore(), fixedClock()), "/api/health")
	if response.Code != http.StatusOK || response.Header().Get("Content-Type") != "application/json" {
		t.Fatalf("unexpected response: %d %v", response.Code, response.Header())
	}
	var body struct{ Status string }
	decodeJSON(t, response, &body)
	if body.Status != "ok" {
		t.Fatalf("unexpected response body: %s", response.Body.String())
	}
}

func TestListMeetingTypesReturnsDemoCatalog(t *testing.T) {
	handler := NewHandler(NewStore(DemoMeetingTypes()...), fixedClock())

	response := get(t, handler, "/api/event-types")
	if response.Code != http.StatusOK || response.Header().Get("Content-Type") != "application/json" {
		t.Fatalf("unexpected response: %d %v", response.Code, response.Header())
	}

	var body []meetingTypeBody
	decodeJSON(t, response, &body)
	want := []meetingTypeBody{
		{ID: "consultation", Title: "Консультация", Description: "Разберём вопрос и наметим шаги", DurationMinutes: 60},
		{ID: "express", Title: "Экспресс-встреча", Description: "Короткий разговор на 15 минут", DurationMinutes: 15},
	}
	if !slices.Equal(body, want) {
		t.Fatalf("unexpected catalog:\n got %+v\nwant %+v", body, want)
	}
}

func TestListMeetingTypesReturnsEmptyArrayWhenStoreIsEmpty(t *testing.T) {
	response := get(t, NewHandler(NewStore(), fixedClock()), "/api/event-types")

	if response.Code != http.StatusOK {
		t.Fatalf("unexpected response: %d %s", response.Code, response.Body.String())
	}
	// Строковая проверка отличает пустой массив [] от null: декодирование спутало бы их.
	if body := strings.TrimSpace(response.Body.String()); body != "[]" {
		t.Fatalf("expected empty JSON array, got %q", body)
	}
}
