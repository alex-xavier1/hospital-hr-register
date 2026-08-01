import { verifyToken } from "./auth.js";

const clients = new Set();

export function sseHandler(req, res) {
  const token = String(req.query?.token || "");
  try {
    req.user = verifyToken(token);
  } catch {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.write("retry: 2000\n\n");
  clients.add(res);

  req.on("close", () => {
    clients.delete(res);
  });
}

/** Push an event to every connected dashboard tab. */
export function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    res.write(payload);
  }
}
