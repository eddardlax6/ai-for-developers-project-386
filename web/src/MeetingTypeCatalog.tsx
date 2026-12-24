import { useEffect, useState } from "react";
import { DefaultService, type MeetingType } from "./sdk";

type CatalogState =
  | { status: "loading" }
  | { status: "ready"; types: MeetingType[] }
  | { status: "failed" };

export function MeetingTypeCatalog() {
  const [state, setState] = useState<CatalogState>({ status: "loading" });

  useEffect(() => {
    DefaultService.listMeetingTypes().then(
      (types) => setState({ status: "ready", types }),
      () => setState({ status: "failed" }),
    );
  }, []);

  if (state.status === "failed") {
    return (
      <p className="error" role="alert">
        Не удалось загрузить типы встреч. Попробуйте обновить страницу.
      </p>
    );
  }

  // Пока каталог не загрузился или оказался пуст, гостю видно одно и то же понятное состояние.
  const types = state.status === "ready" ? state.types : [];
  if (types.length === 0) {
    return <p className="empty">Пока нет доступных типов встреч</p>;
  }

  return (
    <ul className="meeting-types">
      {types.map((type) => (
        <li key={type.id} className="meeting-type">
          <h2>{type.title}</h2>
          <p>{type.description}</p>
          <p className="duration">{formatMinutes(type.durationMinutes)}</p>
        </li>
      ))}
    </ul>
  );
}

function formatMinutes(minutes: number): string {
  const lastDigit = minutes % 10;
  const lastTwo = minutes % 100;
  if (lastDigit === 1 && lastTwo !== 11) return `${minutes} минута`;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${minutes} минуты`;
  return `${minutes} минут`;
}
