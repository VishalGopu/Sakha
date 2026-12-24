// Makes real calls in Chromium with a recorded voice as the microphone. Needs the server running on PORT (default 3001)
// with a built web app. Saves screenshots to tmp/call-check. Uses a few rupees of Sarvam credits.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import type { CallState, ServerMessage } from "../shared/protocol.ts";
import { speak } from "../server/sarvam/speak.ts";

const URL_ = `http://localhost:${process.env.PORT ?? 3001}`, OUT = "tmp/call-check";
mkdirSync(OUT, { recursive: true });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Builds a microphone recording: [start second, text] placed on silence, or over a fan. Returns when each line ends. */
async function mic(name: string, lines: [at: number, text: string, volume?: number][], seconds: number, fan = 0) {
  const pcm = Buffer.alloc(seconds * 48000), ends: number[] = [];
  await Promise.all(lines.map(async ([at, text, volume = 1], i) => {
    const parts: Buffer[] = [];
    for await (const c of speak(text, "te-IN", new AbortController().signal)) parts.push(c);
    let voice = Buffer.concat(parts), last = voice.length - 2;
    while (last > 0 && Math.abs(voice.readInt16LE(last)) < 500) last -= 2; // ignore trailing silence
    for (let b = 0; b + 1 < voice.length; b += 2) voice.writeInt16LE(Math.round(voice.readInt16LE(b) * volume), b);
    voice.copy(pcm, at * 48000); ends[i] = at + last / 48000;
  }));
  for (let b = 0, hum = 0; fan && b < pcm.length; b += 2) {
    hum = hum * 0.95 + (Math.random() * 2 - 1) * fan;
    pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(pcm.readInt16LE(b) + hum))), b);
  }
  const h = Buffer.alloc(44);
  h.write("RIFF"); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  const file = `${process.cwd()}/${OUT}/${name}.wav`;
  writeFileSync(file, Buffer.concat([h, pcm]));
  return { file, ends };
}

interface Seen { at: number; m: ServerMessage | { type: "audio" } }
async function call(name: string, file: string | null, size: { width: number; height: number }, run: (page: Page, seen: Seen[], state: () => CallState) => Promise<string[]>, lang = "తెలుగు") {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME ?? "/usr/bin/chromium",
    args: ["--autoplay-policy=no-user-gesture-required", ...(file ? ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${file}%noloop`] : [])],
  });
  const seen: Seen[] = [], problems: string[] = [];
  try {
    const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, permissions: file ? ["microphone"] : [] });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
    page.on("websocket", (ws) => ws.on("framereceived", ({ payload }) => {
      seen.push({ at: Date.now(), m: typeof payload === "string" ? JSON.parse(payload) : { type: "audio" } });
    }));
    await page.goto(URL_);
    await page.screenshot({ path: `${OUT}/${name}-0-home.png` });
    await page.getByText(lang).click();
    await page.getByRole("button", { name: "Start call" }).click();
    const state = () => (seen.findLast((s) => s.m.type === "state")!.m as { state: CallState }).state;
    await page.getByRole("button", { name: "Start set 1" }).waitFor({ timeout: 10_000 });
    problems.push(...await run(page, seen, state));
    const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (over) problems.push("page scrolls sideways");
  } catch (e) { problems.push((e as Error).message.split("\n")[0]!); } finally { await browser.close(); }
  const log = seen.flatMap(({ m }) => m.type === "heard" ? [`   you:   ${m.text}`] : m.type === "say" ? [`   sakha: ${m.text}`] : []);
  console.log(`${problems.length ? "FAIL" : "PASS"} ${name}\n${log.join("\n")}${problems.map((p) => `\n   ! ${p}`).join("")}`);
  return problems.length === 0;
}
const expect = (ok: boolean, message: string) => (ok ? [] : [message]);
const until = async (ok: () => boolean, ms: number) => { const end = Date.now() + ms; while (!ok() && Date.now() < end) await wait(50); return ok(); };
const heard = (s: Seen[]) => s.filter((x) => x.m.type === "heard");

const [talk, log, knee, room] = await Promise.all([
  mic("talk", [[5, "Squat చేస్తుంటే నా thigh muscle pain వస్తుంది."], [16, "మండుతున్నట్టు ఉంది, రెండు కాళ్ళలో."]], 60),
  mic("log", [[14, "ఇరవై కిలోలు, పది reps."], [24, "Sorry, చివరి set ఎనిమిది reps."]], 60),
  mic("knee", [[6, "నా మోకాలు నొప్పి వస్తోంది."]], 60),
  // A fan all the time, someone calling a friend, a nod, talk nearby (first while Sakha speaks, then while it waits), a real question.
  mic("room", [[3.5, "అన్నా!"], [5, "Okay."], [6.5, "రేపు సినిమాకి వెళ్దామా అని అడిగాడు."], [13.5, "హలో మామా, ఎక్కడున్నావ్, బయల్దేరావా?"], [21, "నా మడమలు పైకి లేస్తున్నాయి, ఏం చేయాలి?"]], 60, 300),
]);
const phone = { width: 390, height: 844 };
const results = await Promise.all([
  call("talk", talk.file, phone, async (page, seen) => {
    await wait(1500); await page.screenshot({ path: `${OUT}/talk-1-greeting.png` });
    const both = await until(() => heard(seen).length >= 2 && seen.at(-1)!.m.type === "audio" && seen.findLastIndex((x) => x.m.type === "say") > seen.findLastIndex((x) => x.m.type === "heard"), 25_000);
    await page.screenshot({ path: `${OUT}/talk-2-advice.png` });
    const first = heard(seen)[0], cut = seen.find((x, i) => x.m.type === "stop_audio" && seen.slice(0, i).some((y) => y.m.type === "audio"));
    for (const h of heard(seen)) { const a = seen.find((x) => x.at >= h.at && x.m.type === "audio"); if (a) console.log(`   reply audio ${a.at - h.at} ms after the transcript (add about 800 ms for Saaras to decide the turn is over)`); }
    const says = seen.flatMap((x) => (x.m.type === "say" ? [x.m.text] : []));
    return [...expect(both, "did not hear both lines"), ...expect(!!cut && !!first && first.at - cut.at > 300, "greeting was not interrupted by speech"),
      ...expect(says.some((t) => t.includes("కీళ్ళలో")), "did not ask what kind of pain"), ...expect(!!says.at(-1)?.match(/మామూల|సాధారణ|సహజ/), "did not reassure after burning")];
  }),
  call("log", log.file, phone, async (page, seen, state) => {
    await page.getByRole("button", { name: "Start set 1" }).click(); await wait(6000);
    await page.screenshot({ path: `${OUT}/log-1-set.png` });
    await page.getByRole("button", { name: "Set done" }).click();
    const saved = await until(() => state().sets.length === 1, 15_000), first = JSON.stringify(state().sets);
    await wait(1500); await page.screenshot({ path: `${OUT}/log-2-rest.png` });
    const fixed = await until(() => state().sets[0]?.reps === 8, 15_000);
    const problems = [...expect(saved && first.includes('"reps":10,"weightKg":20'), `saved wrong set ${first}`), ...expect(fixed && state().sets.length === 1, `correction failed ${JSON.stringify(state().sets)}`)];
    await page.getByRole("button", { name: "End" }).click(); await wait(300);
    await page.screenshot({ path: `${OUT}/log-3-summary.png` });
    return problems;
  }),
  call("knee", knee.file, phone, async (page, _seen, state) => {
    const stopped = await until(() => state().stop === "trainer", 18_000); await wait(800);
    await page.screenshot({ path: `${OUT}/knee-1-stop.png` });
    return [...expect(stopped, "did not stop for knee pain"), ...expect(await page.getByRole("button", { name: /Start set/ }).count() === 0, "can still start a set")];
  }),
  call("room", room.file, phone, async (_page, seen) => {
    const answered = await until(() => seen.some((x) => x.m.type === "heard" && x.m.text.includes("మడమ")) && seen.at(-1)!.m.type === "audio", 26_000);
    const firstAudio = seen.findIndex((x) => x.m.type === "audio"), real = seen.findIndex((x) => x.m.type === "heard" && x.m.text.includes("మడమ"));
    const early = seen.slice(firstAudio, real < 0 ? undefined : real).filter((x) => x.m.type === "stop_audio" || x.m.type === "say" || x.m.type === "heard");
    // One stop right before the real question is that question being heard.
    if (early.at(-1)?.m.type === "stop_audio" && real >= 0 && seen[real]!.at - early.at(-1)!.at < 3000) early.pop();
    return [...expect(early.length === 0, `disturbed by small sounds: ${JSON.stringify(early.map((x) => x.m))}`), ...expect(answered, "did not answer the real question")];
  }),
  call("no-mic", null, { width: 320, height: 568 }, async (page, seen, state) => {
    await page.getByLabel("Type to Sakha").fill("my heels keep coming up"); await page.getByRole("button", { name: "Send" }).click();
    const ok = await until(() => seen.some((x) => x.m.type === "say" && /foot|feet|heel/i.test(x.m.text) && x.m.text !== (seen.find((y) => y.m.type === "say")!.m as { text: string }).text), 8000);
    await page.getByRole("button", { name: "Start set 1" }).click(); await wait(1200); await page.getByRole("button", { name: "Set done" }).click();
    await page.getByLabel("Kilos").fill("12.5"); await page.getByLabel("Reps").fill("9"); await page.getByRole("button", { name: "Save" }).click();
    const saved = await until(() => state().sets[0]?.weightKg === 12.5, 4000); await wait(600);
    await page.screenshot({ path: `${OUT}/no-mic-1.png`, fullPage: true });
    return [...expect(ok, "typed message got no fix"), ...expect(saved, "manual log failed")];
  }, "English"),
]);
process.exit(results.every(Boolean) ? 0 : 1);
