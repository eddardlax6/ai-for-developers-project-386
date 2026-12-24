import { useEffect, useMemo, useState } from "react";
import { ApiError, DefaultService, type MeetingType, type Slot } from "./sdk";
import { formatDayLabel, formatMinutes, formatMoscowTime, moscowDate } from "./format";
import { BOOKING_WINDOW_DAYS, bookingWindow } from "./bookingWindow";

/*
Страница /booking?type=<идентификатор>: гость выбирает день окна записи и видит свободные
времена этого дня. Данные приходят только через SDK; окно записи считается на клиенте
по московской дате — так же, как на сервере.
*/
type BookingState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "failed" }
  | { status: "ready"; meetingType: MeetingType; slots: Slot[] };

// groupByDay раскладывает слоты по московским датам: дата → времена начал по возрастанию.
function groupByDay(slots: Slot[]): Map<string, string[]> {
  const byDay = new Map<string, string[]>();
  for (const slot of slots) {
    const day = moscowDate(new Date(slot.startsAt));
    const times = byDay.get(day) ?? [];
    times.push(formatMoscowTime(slot.startsAt));
    byDay.set(day, times);
  }
  return byDay;
}

export function BookingCalendar({ meetingTypeId }: { meetingTypeId: string | null }) {
  const [days] = useState(() => bookingWindow());
  const [selectedDay, setSelectedDay] = useState(days[0]);
  const [chosenStart, setChosenStart] = useState<string | null>(null);
  const [state, setState] = useState<BookingState>({ status: "loading" });

  useEffect(() => {
    if (!meetingTypeId) {
      setState({ status: "missing" });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const types = await DefaultService.listMeetingTypes();
        const meetingType = types.find((type) => type.id === meetingTypeId);
        if (!meetingType) {
          if (!cancelled) setState({ status: "missing" });
          return;
        }
        const slots = await DefaultService.listAvailableSlots(meetingType.id, days[0], days[days.length - 1]);
        if (!cancelled) setState({ status: "ready", meetingType, slots });
      } catch (error) {
        if (cancelled) return;
        setState(error instanceof ApiError && error.status === 404 ? { status: "missing" } : { status: "failed" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [meetingTypeId, days]);

  const slotsByDay = useMemo(
    () => (state.status === "ready" ? groupByDay(state.slots) : new Map<string, string[]>()),
    [state],
  );

  if (state.status === "loading") {
    return <p className="empty">Загружаем свободное время…</p>;
  }
  if (state.status === "missing") {
    return (
      <output className="empty">
        Этот тип встречи не найден. Выберите другой в <a href="/meetings">каталоге</a>.
      </output>
    );
  }
  if (state.status === "failed") {
    return (
      <p className="error" role="alert">
        Не удалось загрузить свободное время. Попробуйте обновить страницу.
      </p>
    );
  }

  const times = slotsByDay.get(selectedDay) ?? [];
  return (
    <div className="booking">
      <h2>{state.meetingType.title}</h2>
      <p className="duration">{formatMinutes(state.meetingType.durationMinutes)}</p>
      <p className="hint">Запись открыта на {BOOKING_WINDOW_DAYS} дней вперёд, время московское</p>
      <fieldset className="days">
        <legend>День встречи</legend>
        <div className="options">
          {days.map((day) => (
            <button
              key={day}
              type="button"
              aria-pressed={day === selectedDay}
              onClick={() => {
                setSelectedDay(day);
                setChosenStart(null);
              }}
            >
              <time dateTime={day}>{formatDayLabel(day)}</time>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="slots">
        <legend>Время начала, {formatDayLabel(selectedDay)}</legend>
        {times.length === 0 ? (
          <output className="empty">На этот день свободного времени нет</output>
        ) : (
          <div className="options">
            {times.map((time) => (
              <button key={time} type="button" aria-pressed={time === chosenStart} onClick={() => setChosenStart(time)}>
                {time}
              </button>
            ))}
          </div>
        )}
      </fieldset>
    </div>
  );
}
