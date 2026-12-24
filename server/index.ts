import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import Fastify from "fastify";
import { CallSession } from "./call/session.ts";
import { apiKey } from "./sarvam/config.ts";

apiKey(); // Stop early with a clear message if the key is missing.

const PORT = Number(process.env.PORT ?? 3001);
const MAX_CALLS = Number(process.env.MAX_CALLS ?? 10); // Each call spends Sarvam credits.
const app = Fastify({ logger: { level: "warn" } });
let calls = 0;

await app.register(websocket, { options: { maxPayload: 64 * 1024 } });

app.get("/health", () => ({ ok: true, calls }));

app.get("/call", {
  websocket: true,
  // Other websites must not be able to open calls from a visitor's browser.
  preValidation: async (req, reply) => {
    const { origin, host } = req.headers;
    if (!origin) return;
    let from: URL | null = null;
    try { from = new URL(origin); } catch { /* treated as a foreign origin */ }
    const dev = process.env.NODE_ENV !== "production" && from?.hostname === "localhost";
    if (from?.host !== host && !dev) return reply.code(403).send();
  },
}, (socket) => {
  if (calls >= MAX_CALLS) {
    socket.send(JSON.stringify({ type: "ended", message: "Sakha is busy with other calls. Try again in a few minutes." }));
    socket.close();
    return;
  }
  calls++;
  socket.on("close", () => { calls--; });
  new CallSession(socket);
});

const dist = fileURLToPath(new URL("../dist", import.meta.url));
if (existsSync(dist)) await app.register(fastifyStatic, { root: dist });

await app.listen({ port: PORT, host: process.env.HOST ?? "127.0.0.1" });
console.log(`Sakha server on http://localhost:${PORT}`);
