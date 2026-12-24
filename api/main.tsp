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
