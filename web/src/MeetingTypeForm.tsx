import { useState, type FormEvent } from "react";
import { FormField } from "./FormField";
import { ApiError, DefaultService } from "./sdk";
import { isApiErrorBody, lengthInCharacters } from "./validation";

/*
Правила полей те же, что сервер проверяет в internal/calendar/meeting_type.go.
Форма проверяет их до отправки, а ошибки сервера показывает у тех же полей его же сообщениями.
*/
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const MAX_ID_LENGTH = 64;
const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 2000;
const MIN_DURATION_MINUTES = 1;
const MAX_DURATION_MINUTES = 540;

const FIELDS = ["id", "title", "description", "durationMinutes"] as const;
type Field = (typeof FIELDS)[number];
type FieldErrors = Partial<Record<Field, string>>;
type FormValues = Record<Field, string>;

const EMPTY_VALUES: FormValues = { id: "", title: "", description: "", durationMinutes: "" };

type Outcome =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "created"; title: string }
  | { status: "failed"; message: string };

function isField(value: string): value is Field {
  return (FIELDS as readonly string[]).includes(value);
}

function validate(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  if (!ID_PATTERN.test(values.id)) {
    errors.id = `Идентификатор — от 1 до ${MAX_ID_LENGTH} символов: латинские буквы, цифры, дефис и подчёркивание; первый символ — буква или цифра`;
  }
  const title = values.title.trim();
  if (title === "") {
    errors.title = "Название обязательно";
  } else if (lengthInCharacters(title) > MAX_TITLE_LENGTH) {
    errors.title = `Название должно быть не длиннее ${MAX_TITLE_LENGTH} символов`;
  }
  const description = values.description.trim();
  if (description === "") {
    errors.description = "Описание обязательно";
  } else if (lengthInCharacters(description) > MAX_DESCRIPTION_LENGTH) {
    errors.description = `Описание должно быть не длиннее ${MAX_DESCRIPTION_LENGTH} символов`;
  }
  const duration = Number(values.durationMinutes.trim());
  if (!Number.isInteger(duration) || duration < MIN_DURATION_MINUTES || duration > MAX_DURATION_MINUTES) {
    errors.durationMinutes = `Длительность должна быть целым числом от ${MIN_DURATION_MINUTES} до ${MAX_DURATION_MINUTES} минут`;
  }
  return errors;
}

export function MeetingTypeForm() {
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [outcome, setOutcome] = useState<Outcome>({ status: "idle" });

  const setValue = (field: Field) => (value: string) => setValues((current) => ({ ...current, [field]: value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(values);
    setFieldErrors(errors);
    setOutcome({ status: "idle" });
    if (Object.keys(errors).length > 0) return;

    setOutcome({ status: "submitting" });
    try {
      const created = await DefaultService.createMeetingType({
        id: values.id,
        title: values.title.trim(),
        description: values.description.trim(),
        durationMinutes: Number(values.durationMinutes),
      });
      setFieldErrors({});
      setValues(EMPTY_VALUES);
      setOutcome({ status: "created", title: created.title });
    } catch (error) {
      const body = error instanceof ApiError && isApiErrorBody(error.body) ? error.body : undefined;
      const serverErrors: FieldErrors = {};
      // Повторный идентификатор знает только сервер: его сообщение показываем у поля «Идентификатор».
      if (error instanceof ApiError && error.status === 409) {
        serverErrors.id = body?.message ?? "Тип встречи с таким идентификатором уже существует";
      }
      for (const { field, message } of body?.fieldErrors ?? []) {
        if (isField(field)) serverErrors[field] = message;
      }
      setFieldErrors(serverErrors);
      setOutcome(
        Object.keys(serverErrors).length > 0
          ? { status: "idle" }
          : { status: "failed", message: body?.message ?? "Не удалось создать тип встречи. Попробуйте ещё раз." },
      );
    }
  }

  return (
    <>
      <form className="meeting-type-form" noValidate onSubmit={handleSubmit}>
        <h2>Новый тип встречи</h2>
        <FormField
          id="id"
          label="Идентификатор"
          value={values.id}
          onChange={setValue("id")}
          error={fieldErrors.id}
          maxLength={MAX_ID_LENGTH}
          hint="Латинские буквы, цифры, дефис и подчёркивание, до 64 символов — по идентификатору строится адрес страницы встречи"
        />
        <FormField
          id="title"
          label="Название"
          value={values.title}
          onChange={setValue("title")}
          error={fieldErrors.title}
          maxLength={MAX_TITLE_LENGTH}
        />
        <FormField
          id="description"
          label="Описание"
          value={values.description}
          onChange={setValue("description")}
          error={fieldErrors.description}
          multiline
          maxLength={MAX_DESCRIPTION_LENGTH}
        />
        <FormField
          id="durationMinutes"
          label="Длительность в минутах"
          value={values.durationMinutes}
          onChange={setValue("durationMinutes")}
          error={fieldErrors.durationMinutes}
          type="number"
          min={MIN_DURATION_MINUTES}
          max={MAX_DURATION_MINUTES}
        />
        <button type="submit" disabled={outcome.status === "submitting"}>
          Создать
        </button>
      </form>
      {outcome.status === "created" && (
        <output className="success">
          Тип встречи «{outcome.title}» создан. <a href="/meetings">Показать в каталоге</a>
        </output>
      )}
      {outcome.status === "failed" && (
        <p className="error" role="alert">
          {outcome.message}
        </p>
      )}
    </>
  );
}
