# Sakha

**Your trainer's advice, with you for the whole workout.**

Ask your gym trainer what to do today and record the answer. Sakha turns it into a workout. Then it joins
you in a live call: it shows a short animated lesson, helps when you say something feels wrong,
and tracks your time. Speak Telugu, Hindi, English or a mix.

> **Trainer:** "Seated row, three sets of ten, twenty kilos. Close grip, and don't lean back."
> **Sakha:** "Seated row. Use the close grip. Your trainer said: don't lean back. Ready for set one?"
> **Member:** "Done, ten." · *a moment later* · "Sorry, eight."
> **Sakha:** "Changed to eight. Rest for a minute."

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), **Hit the Gym** track.

## Status

In development, 25 to 29 December 2026. **Working now:** the live call for one exercise at a time (squat, dumbbell curl or
seated row), with help when something feels wrong, voice logging, corrections, set and rest timers.
**Not built yet:** recording the trainer, animated lessons, saving workouts.

## Run it

You need Node.js 20.19 or later and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```bash
npm install
cp .env.example .env.local   # then add your key
npm run dev
```

Open http://localhost:5173, press **Start call** and allow the microphone. Earphones work best. A phone needs an HTTPS
address, because browsers block the microphone on plain HTTP.

| Command | What it does |
|---|---|
| `npm test` | Checks the workout and safety rules, without using credits |
| `npm run eval` | Sends sample phrases to Sarvam 105B and checks how they are understood |
| `npm run replies` | Prints three sample conversations with their reply times |
| `npm run check:calls` | Makes five spoken calls in Chromium against a running server |
| `npm run build` and `npm start` | Runs the built app at http://localhost:3001 |

## Safety

Sakha cannot see the member and does not diagnose injuries. Rules in code look for warning signs before the AI replies,
and the stop messages are fixed. Sarvam 105B words the other replies. Technique help is based on
[a fixed guide](shared/guides.ts), which a trainer has not reviewed yet. General gym questions are answered by the model,
with [checks](server/call/reply.ts) that block weight suggestions, supplements and medicines.

See **[the roadmap](docs/ROADMAP.md)** for the features, tech stack and daily plan.

## Sarvam AI products

| Product | Use |
|---|---|
| Saaras v4 Realtime | Live captions of the trainer and member, in mixed languages |
| Sarvam 105B | Turns the trainer's advice into a plan, and understands the member during the workout |
| Bulbul v4 Flash | Speaks the coaching and replies |
