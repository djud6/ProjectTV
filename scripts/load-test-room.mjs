import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const { values } = parseArgs({
  options: {
    event: { type: "string" },
    users: { type: "string", short: "n", default: "50" },
    duration: { type: "string", default: "60" },
    rate: { type: "string", default: "1" },
    "i-know-this-is-not-prod": { type: "boolean" },
  },
});
const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
if (url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
    !(url.protocol === "https:" || (local && url.protocol === "http:"))) {
  throw new Error("Use a bare HTTPS Supabase origin or local HTTP.");
}
if (!local && !values["i-know-this-is-not-prod"]) {
  throw new Error("Refusing remote target. Verify staging before using --i-know-this-is-not-prod.");
}
const { event, users, duration, rate } = z.object({
  event: z.string().uuid(),
  users: z.coerce.number().int().positive().safe(),
  duration: z.coerce.number().int().positive().max(86400),
  rate: z.coerce.number().finite().positive().max(1000),
}).parse(values);
const token = z.string().uuid().optional().parse(process.env.ROOM_INVITE_TOKEN);
const anon = z.string().min(1).parse(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const service = z.string().min(1).parse(process.env.SUPABASE_SERVICE_ROLE_KEY);
const run = randomUUID();
const clients = [];
const messages = new Map();
const errors = new Map();
let stopping = false;

function client(key) {
  return createClient(url.origin, key, {
    auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: true },
    global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(30000) }) },
  });
}
const admin = client(service);

function record(stage, error) {
  const reason = stage + ": " + (error.message ?? error);
  errors.set(reason, (errors.get(reason) ?? 0) + 1);
  process.exitCode = 1;
}
async function checked(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

function subscribe(channel, userId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Subscription timeout")), 20000);
    channel.subscribe(async status => {
      if (stopping) return;
      try {
        if (status !== "SUBSCRIBED") throw new Error(status);
        if (userId && await channel.track({ user_id: userId }) !== "ok") {
          throw new Error("Presence track failed");
        }
        resolve();
      } catch (error) {
        record(userId ? "presence" : "chat", error);
        reject(error);
      } finally {
        clearTimeout(timer);
      }
    });
  });
}

async function join(index) {
  const email = `room-${run}-${index}@example.com`;
  const password = randomUUID() + "Aa1!";
  const { user } = await checked(admin.auth.admin.createUser({ email, password, email_confirm: true }));
  const db = client(anon);
  const participant = { db, id: user.id };
  clients.push(participant);
  await checked(db.auth.signInWithPassword({ email, password }));
  // Private channels authorize with the user's JWT; without this Realtime sees the anon key.
  await db.realtime.setAuth();
  await checked(db.rpc("rsvp_event", { p_event: event, p_token: token }));
  const room = await checked(db.from("events")
    .select("spoiler_mode,event_status,chat_paused,room_episode,room_seconds,room_edition_id")
    .eq("id", event).single());
  if (room.spoiler_mode !== "first_watch" || room.event_status !== "live" || room.chat_paused) {
    throw new Error("Expected a live, unpaused first-watch room");
  }
  await checked(db.rpc("join_room", { p_event: event }));
  participant.joined = true;
  await checked(db.rpc("accept_room_position", {
    p_event: event, p_episode: room.room_episode, p_seconds: room.room_seconds, p_edition: room.room_edition_id,
  }));

  const chat = db.channel(`chat:${event}`)
    .on("postgres_changes", {
      event: "INSERT", schema: "public", table: "chat_messages", filter: `event_id=eq.${event}`,
    }, ({ new: row }) => {
      const message = messages.get(row.body);
      if (!stopping && message && row.author_id === message.author && !message.receipts.has(index)) {
        message.receipts.set(index, performance.now() - message.start);
      }
    });
  const presence = db.channel(`room:${event}`, { config: { private: true, presence: { key: user.id } } })
    .on("presence", { event: "sync" }, () => Object.keys(presence.presenceState()));
  await Promise.all([subscribe(chat), subscribe(presence, user.id)]);
}

async function send(i) {
  const { db, id } = clients[i % users];
  const body = `load-${run}-${i}`;
  messages.set(body, { author: id, start: performance.now(), receipts: new Map() });
  try {
    await checked(db.from("chat_messages").insert({ event_id: event, body }));
  } catch (error) {
    messages.delete(body);
    record("send", error);
  }
}

async function measure() {
  const pending = new Set();
  const start = performance.now();
  let attempts = 0;
  while (attempts < duration * rate) {
    const delay = start + attempts * 1000 / rate - performance.now();
    if (delay > 0) await sleep(delay);
    if (performance.now() >= start + duration * 1000) break;
    const request = send(attempts++);
    pending.add(request);
    request.finally(() => pending.delete(request));
  }
  await Promise.all(pending);
  await sleep(10000);
  stopping = true;
  const latencies = Array.from(messages.values()).flatMap(m => [...m.receipts.values()]).sort((a,b) => a-b);
  const percentile = p => latencies.length ? Math.round(latencies[Math.ceil(p * latencies.length) - 1]) : null;
  const expected = messages.size * users;
  const lost = expected - latencies.length;
  if (lost || !expected || attempts < duration * rate) process.exitCode = 1;
  console.log({
    attempts, sent: messages.size, expected, delivered: latencies.length, lost,
    messagesMissingForAnyone: Array.from(messages.values()).filter(m => m.receipts.size < users).length,
    latencyMs: { p50: percentile(.5), p95: percentile(.95), p99: percentile(.99) },
  });
}

console.log({ run, host: url.host, event, users, duration, rate });
try {
  for (let i = 0; i < users; i++) {
    if (i && i % 25 === 0) {
      console.log("Waiting for the Auth rate limit window...");
      await sleep(305000);
    }
    await join(i);
  }
  console.log("All clients subscribed. Starting sends.");
  await measure();
} catch (error) {
  record("run", error);
} finally {
  stopping = true;
  for (const { db, id, joined } of clients) {
    await db.removeAllChannels().catch(error => record("disconnect", error));
    db.realtime.disconnect();
    if (joined) await checked(db.rpc("leave_room", { p_event: event })).catch(error => record("leave", error));
    await checked(admin.auth.admin.deleteUser(id)).catch(error => record("delete " + id, error));
  }
  console.log({ errors: Object.fromEntries(errors) });
}
