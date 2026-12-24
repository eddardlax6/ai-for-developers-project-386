import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { DefaultService } from "./sdk";

function App() {
  const [message, setMessage] = useState("Проверяем связь с сервером…");

  useEffect(() => {
    const request = DefaultService.getHealth();
    request.then(
      ({ status }) => setMessage(status === "ok" ? "Сервер доступен" : "Неизвестный ответ сервера"),
      () => { if (!request.isCancelled) setMessage("Сервер недоступен"); },
    );
    return () => request.cancel();
  }, []);

  return <><h1>Календарь звонков</h1><output>{message}</output></>;
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");
createRoot(root).render(<App />);
