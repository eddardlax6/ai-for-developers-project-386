import { useState, type ChangeEvent, type FormEvent } from "react";
import { ApiError, DefaultService, type ApiErrorBody } from "./sdk";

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

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof value.code === "string" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

// Длина считается в символах Unicode, как utf8.RuneCountInString на сервере, а не в UTF-16 единицах.
function lengthInCharacters(value: string): number {
  return [...value].length;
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

type FormFieldProps = {
  field: Field;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  multiline?: boolean;
  maxLength?: number;
  type?: "text" | "number";
};

function FormField({ field, label, value, onChange, error, hint, multiline, maxLength, type = "text" }: FormFieldProps) {
  const controlProps = {
    id: field,
    name: field,
    value,
    maxLength,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${field}-error` : hint ? `${field}-hint` : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
  };
  return (
    <div className="field">
      <label htmlFor={field}>{label}</label>
      {multiline ? (
        <textarea {...controlProps} rows={4} />
      ) : (
        <input
          {...controlProps}
          type={type}
          min={type === "number" ? MIN_DURATION_MINUTES : undefined}
          max={type === "number" ? MAX_DURATION_MINUTES : undefined}
          step={type === "number" ? 1 : undefined}
        />
      )}
      {hint && !error && (
        <p className="hint" id={`${field}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${field}-error`}>
          {error}
        </p>
      )}
    </div>
  );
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
      // Повторный идентификатор знает только сервер: его сообщение показываем у поля «Идентификатор».
      if (error instanceof ApiError && error.status === 409) {
        setFieldErrors({ id: body?.message ?? "Тип встречи с таким идентификатором уже существует" });
        return;
      }
      const serverErrors: FieldErrors = {};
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
          field="id"
          label="Идентификатор"
          value={values.id}
          onChange={setValue("id")}
          error={fieldErrors.id}
          maxLength={MAX_ID_LENGTH}
          hint="Латинские буквы, цифры, дефис и подчёркивание, до 64 символов — по идентификатору строится адрес страницы встречи"
        />
        <FormField
          field="title"
          label="Название"
          value={values.title}
          onChange={setValue("title")}
          error={fieldErrors.title}
          maxLength={MAX_TITLE_LENGTH}
        />
        <FormField
          field="description"
          label="Описание"
          value={values.description}
          onChange={setValue("description")}
          error={fieldErrors.description}
          multiline
          maxLength={MAX_DESCRIPTION_LENGTH}
        />
        <FormField
          field="durationMinutes"
          label="Длительность в минутах"
          value={values.durationMinutes}
          onChange={setValue("durationMinutes")}
          error={fieldErrors.durationMinutes}
          type="number"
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
