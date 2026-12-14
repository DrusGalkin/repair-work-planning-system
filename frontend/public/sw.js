self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    "<!doctype html><html lang='ru'><meta charset='utf-8'><title>КОНТУР</title><p>Подключитесь к сети, чтобы открыть задачи и чат.</p></html>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  )));
});
