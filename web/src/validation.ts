import type { ApiErrorBody } from "./sdk";

// Длина считается в символах Unicode, как utf8.RuneCountInString на сервере, а не в UTF-16 единицах.
export function lengthInCharacters(value: string): number {
  return [...value].length;
}

// isApiErrorBody проверяет тело ошибки API, не доверяя типу any у ApiError.body.
export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof value.code === "string" &&
    "message" in value &&
    typeof value.message === "string"
  );
}
