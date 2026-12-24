import "@typespec/http";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Календарь звонков" })
namespace Calendar;

model Health {
  status: "ok";
}

@route("/api/health")
@get
@operationId("getHealth")
op getHealth(): Health;

model MeetingType {
  id: string;
  title: string;
  description: string;
  durationMinutes: int32;
}

model CreateMeetingType {
  /** Уникальный идентификатор, задаваемый владельцем календаря. */
  id: string;
  /** Обязательное название; строка из пробелов недопустима. */
  title: string;
  /** Обязательное описание; строка из пробелов недопустима. */
  description: string;
  /** Положительная длительность в целых минутах. */
  durationMinutes: int32;
}

model Slot {
  /** Момент начала в UTC; клиент отображает его в Europe/Moscow. */
  startsAt: utcDateTime;
  /** Момент окончания в UTC. */
  endsAt: utcDateTime;
}

model CreateBooking {
  meetingTypeId: string;
  startsAt: utcDateTime;
  guestName: string;
  guestEmail: string;
}

model BookingConfirmation {
  id: string;
  meetingTypeId: string;
  meetingTypeTitle: string;
  startsAt: utcDateTime;
  endsAt: utcDateTime;
  guestName: string;
}

model OwnerBooking extends BookingConfirmation {
  guestEmail: string;
}

model FieldError {
  field: string;
  message: string;
}

model ApiErrorBody {
  /** INVALID_REQUEST, MEETING_TYPE_EXISTS, MEETING_TYPE_NOT_FOUND или SLOT_UNAVAILABLE. */
  code: string;
  message: string;
  fieldErrors?: FieldError[];
}

model CreatedMeetingTypeResponse {
  @statusCode statusCode: 201;
  @body body: MeetingType;
}

model BadRequestResponse {
  @statusCode statusCode: 400;
  @body body: ApiErrorBody;
}

model NotFoundResponse {
  @statusCode statusCode: 404;
  @body body: ApiErrorBody;
}

model ConflictResponse {
  @statusCode statusCode: 409;
  @body body: ApiErrorBody;
}

@route("/api/event-types")
interface MeetingTypes {
  @get
  @operationId("listMeetingTypes")
  list(): MeetingType[];

  @post
  @operationId("createMeetingType")
  create(@body input: CreateMeetingType): CreatedMeetingTypeResponse | BadRequestResponse | ConflictResponse;
}

@route("/api/event-types/{meetingTypeId}/slots")
interface AvailableSlots {
  /**
   * Возвращает только свободные старты. Даты from и to включительны,
   * диапазон не превышает 14 календарных дней в Europe/Moscow. В ответ попадают
   * старты внутри окна записи: сегодняшний день и следующие 13 дней по Europe/Moscow;
   * будни, 09:00–18:00, старт кратен 15 минутам и строго позже текущего момента,
   * встреча заканчивается не позже 18:00 и не пересекает существующие записи.
   */
  @get
  @operationId("listAvailableSlots")
  list(
    @path meetingTypeId: string,
    @query from: plainDate,
    @query to: plainDate,
  ): Slot[] | BadRequestResponse | NotFoundResponse;
}

@route("/api/bookings")
interface Bookings {
  @post
  @operationId("createBooking")
  create(@body input: CreateBooking): BookingConfirmation | BadRequestResponse | NotFoundResponse | ConflictResponse;
}

@route("/api/owner/bookings")
interface OwnerBookings {
  /** Список предстоящих встреч единственного заранее заданного владельца. */
  @get
  @operationId("listOwnerBookings")
  list(): OwnerBooking[];
}
