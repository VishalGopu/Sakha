# Sakha roadmap

**Goal:** by 29 December 2026, a member can record what their trainer tells them, then do that workout with a live
call that teaches each exercise, helps when something feels wrong, and tracks their time.

The hackathon closes at 12 AM IST on 30 December, so 29 December is the last full day.

## Why this flow

- **Floor trainers are shared.** They help many members in short bursts, so a member often gets a quick list such as
  "today back: lat pulldown, seated row, curls, three sets each", not a full lesson.
- **The confusion comes later, at the machine.** Which handle? How should I sit? Many members then search YouTube
  between sets.
- **Workout apps already do logging well.** They show a demo, last time's numbers, a quick way to log a set and an
  automatic rest timer. AI voice coaches also exist.
- **What Sakha adds:** the member's own trainer's advice, in their own language, in a live call where a beginner can say
  what they feel and get help straight away.

## User flow

### 1. Get today's plan (about a minute, with the trainer)

1. The member taps **Ask my trainer**, asks permission and records the answer. Live captions appear.
2. Sakha shows the exercises it heard. If something important is missing, it asks **no more than two** quick questions,
   because the trainer is busy.
3. Anything still missing gets a suggestion marked **Suggested**, never shown as the trainer's words. The member confirms.

**Trainer not free?** The member can say their own list or repeat an earlier workout.

### 2. Warm up

Sakha reminds the member to warm up and shows the first exercise and which machine to look for.

### 3. At each machine

| Step | What the member sees and hears |
|---|---|
| **Learn** | A visual lesson of about 30 to 40 seconds, explained by voice |
| **Try** | A light practice set to check the setup and find a comfortable weight |
| **Do** | The set. Sakha stays quiet, the microphone is paused and the set is timed |
| **Log** | Tap **Set done**, then say "20 kilos, 10 reps". Correct it by voice or by tapping |
| **Rest** | The timer starts by itself. Sakha asks "How did that feel?" and gives one thing to fix in the next set. The member can ask a question or replay part of the lesson |
| **Next** | After the last set, Sakha names the next machine |

For an exercise the member already knows, the lesson becomes a 10-second reminder with last time's numbers.

**At any time** the member can ask a question, say "machine is busy", or tap **Add trainer tip** to record something the
trainer says at the machine.

### 4. Finish

A summary shows planned and actual sets, time spent, what felt wrong and what helped, and questions for the trainer. The member can show it, share it or repeat the
workout next time.

## The visual lesson

A short set of animated slides that move in time with Sakha's voice. The member can swipe, replay a slide or interrupt
with a question, and the lesson then continues from the same place.

| Slide | Shows | Example for seated row |
|---|---|---|
| **1. Set up** | Seat, feet and machine position | Feet on the platform, knees slightly bent |
| **2. Grip** | A close view of the hands and handle | Close handle, palms facing each other |
| **3. Move** | Looping movement with the working muscles coloured | Pull to your stomach, then return slowly |
| **4. Avoid** | Wrong and right, side by side | Don't swing your back |
| **5. Your trainer said** | The trainer's own notes and today's target | "Don't lean back." 3 sets of 10 |

**How we make it:** simple side-view figures drawn in code (SVG) that move between positions. They are our own work, load
quickly and can follow the voice. We finish **three** lessons well first: dumbbell curl, squat and seated cable row.
A judge can try the curl and squat at home, without a gym.

**Exercise without a lesson:** show the trainer's notes and a button to search for a video.

## Live help: say what you feel

Beginners often can't name a posture mistake, but they can say what they feel. The member speaks normally, and Sakha:

1. **Listens:** "Squat chestunte naa thigh muscle pain vastundi." *(My thigh muscle hurts when I squat.)*
2. **Asks one or two short questions:** "Is it a tired, burning feeling, or a sharp pain? Is it in the muscle or the knee?"
3. **Decides** using a checked guide for that exercise:
   - **Normal effort:** explains that the thighs are meant to work here.
   - **Likely form problem:** gives **one** fix to try, and shows the matching lesson slide.
   - **Warning sign:** stops the exercise and sends the member to the trainer.
4. **Checks again** after the next set: "Did that feel better?"

| Exercise | Member says | Sakha's first response |
|---|---|---|
| **Squat** | "My thighs are burning" | Normal if it is a tired feeling in both thighs. Rest, then continue if it eases |
| **Squat** | "My heels lift up" | Slow down, keep the whole foot on the floor and don't go as low |
| **Dumbbell curl** | "I feel it in my shoulder, not my arm" | Use a lighter weight and keep the elbow by your side |
| **Seated row** | "I feel it in my lower back" | Ask if it is pain. If it is, stop. If not, sit tall and don't swing |

**Stop and get help** for sharp or sudden pain, joint pain, numbness, dizziness, chest pain or trouble breathing. Code
checks for these first, so the model cannot talk the member into continuing. For chest pain or trouble breathing, Sakha
says to get emergency help. If it is unsure, it treats the problem as a warning sign.

**Limits we show to the user:** Sakha cannot see the member. It suggests likely causes from what they say. It does not
diagnose injuries or replace a trainer, and a trainer should review the guide before launch.

## Time tracking

| What | How |
|---|---|
| **Each set** | From **Start set** to **Set done** |
| **Average time per rep** | Set time divided by reps. If it is very short, Sakha suggests slowing down |
| **Rest** | Actual rest compared with the plan |
| **Each exercise and the whole workout** | Added up in the summary, split into lifting, resting and other time |

## Where tips come from

1. **The trainer's own words** come first, marked "Your trainer said".
2. **General tips** come from lessons we have checked, marked "General tip". A trainer should review them before launch.
3. **For other gym questions**, the model answers from general knowledge. Code blocks weight suggestions, supplements and
   medicines, and sends those questions to the trainer. The model may reword checked answers, but never stop messages.

If the trainer and a general tip disagree, Sakha uses the trainer's version.

## Features

### Must have: the demo depends on these

| # | Feature | Done when |
|---|---|---|
| 1 | **Record the trainer** | Live captions appear, after a reminder to ask permission |
| 2 | **Words to workout** | A quick spoken list becomes exercises, sets, reps, weight and notes. Missing details are marked |
| 3 | **Quick check** | At most two questions, clear **Suggested** labels, and the member confirms before starting |
| 4 | **Live call** | A call-style screen with voice orb, captions, lesson, timer, mute and end. It shows listening, thinking and speaking |
| 5 | **Ask and interrupt** | Talking stops Sakha. It answers, then continues from the same place |
| 6 | **Visual lesson** | The five slides play in time with the voice for three exercises. Swipe and replay work |
| 7 | **Say what you feel** | "My thigh hurts" gets a short question, then one fix, reassurance or a clear stop. Sakha checks again after the next set |
| 8 | **Time tracking** | Set, rest, exercise and workout times are saved without extra typing |
| 9 | **Log and correct sets** | "Twenty kilos, ten reps" saves one set. "Sorry, eight" changes it. "Thirty" gets a question first |
| 10 | **Summary** | Planned and actual sets, times, what felt wrong, what helped, and questions for the trainer. Nothing is shared automatically |
| 11 | **Buttons as backup** | A whole workout can be finished by tapping, without voice |
| 12 | **Instant demo** | A judge opens the link without signing up, using a sample trainer recording |

Telugu mixed with English is tested first, then Hindi and English.

### Should have: if the must-haves work by 28 December

| # | Feature | Done when |
|---|---|---|
| 13 | **Machine busy** | Sakha uses the trainer's alternative, or offers to do the next exercise first |
| 14 | **Last time** | Earlier numbers appear, and known exercises get the 10-second reminder |
| 15 | **Add trainer tip** | A tip recorded at the machine is added to that exercise |

### Stretch: only if everything above is solid on 28 December

More visual lessons, and making a plan from a photo of a paper workout sheet with Sarvam Document AI.

### Not in this build

Trainer accounts, calls with a human trainer, camera posture checking, injury diagnosis, native mobile app, locked-screen use, voice cloning, diet advice and
leaderboards. The build is a web app designed for phones.

## Tech stack

One TypeScript project and one server. A live call needs a connection that stays open, so the app runs on a normal
long-running Node server.

| Part | Choice | Why |
|---|---|---|
| App | **React, Vite, TypeScript** | Fast, interactive screens that open from a link |
| Styling and motion | **CSS** and **SVG** | Voice orb, lesson slides and exercise figures |
| Server | **Node.js, Fastify, WebSocket** | Carries live audio and keeps the Sarvam key private |
| Database | **PostgreSQL** with **Drizzle ORM** | Typed queries and migrations kept in git |
| Validation | **Zod** | Checks every plan and action from the model |
| Listening | **Saaras v4 Realtime** | Live captions, turn detection, mixed languages and up to 50 key terms |
| Understanding | **Sarvam 105B** | Builds the plan and picks actions during the workout |
| Speaking | **Bulbul v4 Flash**, streaming | Starts talking before the whole reply is ready |
| Tests | **Vitest** and **Playwright** | Workout rules, and the full demo flow in a browser |
| Checks | **GitHub Actions** | Type check, lint, tests and build on every push |
| Hosting | **Docker** on an always-on host with HTTPS | Browsers need HTTPS for the microphone. Host to be chosen by 27 December |

### How the live session works

```mermaid
flowchart LR
    A[Member speaks] -->|live audio| B[Sakha server]
    B --> C[Saaras: captions and turn end]
    C --> D[Sarvam 105B: reply or action]
    D --> E[Server: check the action]
    E --> F[(PostgreSQL)]
    E --> G[Bulbul: speak the reply]
    G --> H[Orb, captions and animation update]
```

### Rules the code enforces

- The model only suggests plans and actions. The server checks them and does all counting and totals.
- The confirmed plan never changes during a workout. Actual sets are stored separately.
- The same message sent twice saves one set.
- Sakha never suggests a heavier weight than the trainer gave.
- Warning signs are checked in code before the model replies, and always stop the exercise.
- Sakha stores the text of the trainer's advice, not the audio.

## Daily plan

| Day | Build | Finished when |
|---|---|---|
| **25 Dec** | Project setup, live audio to Saaras, features 1 to 3 | A spoken trainer list becomes a confirmed workout |
| **26 Dec** | Features 4 and 5, squat lesson | A live call teaches the squat and answers questions |
| **27 Dec** | Features 6 to 9 for squat and curl, choose the host | "My thigh hurts" gets useful help during a timed workout |
| **28 Dec** | Seated row lesson, features 10 to 12, deployment, gym test | Someone else completes the demo from the public link |
| **29 Dec** | Fixes, setup guide, 90-second video, submission. Features 13 to 15 only if there is time | The project is submitted before midnight |

**If live conversation is not reliable by the end of 27 December,** keep the same call screen and use hold-to-talk.

## How we check it

- **Trainer recordings:** at least 10 spoken plans in mixed languages. Compare every exercise, number and note.
- **Speech:** at least 30 short workout phrases, with numbers checked one by one.
- **Noise:** the same phrases in a gym with music playing. If numbers are unreliable, each set needs a tap to confirm.
- **Speed:** measure from the end of speech to the start of the reply. Target: under 2 seconds.
- **Live help:** at least 30 spoken problems in mixed languages. Every warning sign must lead to a stop.
- **Lessons:** someone new to the exercise watches one, then explains the setup, grip and one mistake to avoid.
- **Demo:** the full flow runs as an automated browser test.

## Working in git

- Small commits, each with one purpose and a working project.
- Messages follow `type: what changed`, using `feat`, `fix`, `docs`, `test`, `refactor` or `chore`.
- Commit and push real progress on each build day.
- Never commit keys, `.env` files, recordings of people or generated folders.
