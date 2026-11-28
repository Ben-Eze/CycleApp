# CycleApp

Hands-free voice notes while cycling. Talk on the ride; an agent turns what you say into tidy notes,
pins places on the map, and queues things to research. Speech-to-text runs on the phone; the agent
runs either on the phone or with Claude.

## Using it

- **Home:** tap the wheel to start a ride; it spins while you ride. During the ride, tap it (or press the headphone wake
  button, or say the wake phrase, default "hey ride") and say what you want. Hold the wheel to end
  the ride. Swipe up the bar at the bottom (or tap it) for **Notes**, **Start new ride** and **Settings**.
- **Start new ride:** start straight away, or first add text and files (text, Markdown, PDF) before setting off, then tap the wheel to
  start a ride with them as the agent's context.
- **Notes:** past rides. A ride shows the full transcript (copy button), the agent's `.md` files
  (share one or all), the route with pins, and a GPX export.
- **Safety:** a sudden movement (hard braking, a swerve, a sharp head turn on supported AirPods)
  stops the agent mid-sentence. Say "continue" or press the wake button and it picks up where it
  left off. Sensitivity is set by the safety level; how much the agent talks is a separate setting.
- **Mute:** a phrase ("stop listening") or headphone gesture. While muted, audio is discarded on
  arrival. Unmute with the button or a tap; there's no unmute phrase, since nothing is transcribed.

Everything said is saved to the transcript *before* the agent acts on it, so nothing is lost if
the agent misunderstands.

## First run

1. Settings › Voice model: download a Whisper model (base is a good start).
2. Settings › Agent: download the on-device Qwen3 model, or choose Claude and paste an API key.
   The on-device model also decides when you've finished speaking, so it helps even with Claude.
3. Allow microphone, location ("Always" to record the route with the screen off) and motion.

## How it works

```
mic (16 kHz PCM) → VAD → Whisper ─┬─► transcript (saved first)
                                  └─► wake / mute / resume phrases
                                       └─► listener: has the rider finished a request?
                                            └─► agent ─► notebook: notes · map pins · research queue
                                                   └─► spoken reply (iOS voices)
GPS (background task) ─► route + pin positions
phone + AirPods motion ─► safety pause
headphone buttons ─► wake / mute
```

| Path | What |
|---|---|
| `src/app/` | Screens (Expo Router) |
| `src/ride/session.ts` | The ride: wiring, wake/mute/safety state |
| `src/ride/live.ts` | Live ride state shared by everything |
| `src/ride/location.ts`, `safety.ts`, `sensors.ts` | GPS track, motion monitor, headphone buttons |
| `src/stt/` | Speech-to-text interface; `whisper.ts` (whisper.rn) |
| `src/llm/local.ts` | On-device Qwen3 via llama.rn: grammar-constrained choices and short writes |
| `src/agent/local-agent.ts` | On-device agent: drives the notes one option at a time (from LocalScribe) |
| `src/agent/claude-agent.ts` | Claude agent: tool use over the same notebook |
| `src/agent/after-ride.ts` | Ride title and post-ride web research (Claude) |
| `src/storage/` | Settings, rides, plan, saved places (JSON + `.md` files on the phone) |
| `modules/ride-controls/` | Local Swift module: headphone presses, AirPods motion |

The Claude agent defaults to `claude-opus-5-5` at low effort for quick turns, with server-side
refusal fallbacks enabled on Opus and Sonnet models. Your API key is stored in the iOS keychain
and requests go straight from the phone to the API.

## Building

There's no Mac in this setup, so iOS builds run on GitHub Actions:

1. Push, then run **iOS unsigned build** (Actions tab, `workflow_dispatch`).
2. Download the `CycleApp-unsigned-ipa` artifact.
3. Sign and install it from Windows with Sideloadly.

**Checks** (typecheck, lint, iOS bundle) runs on every push.

Locally on Windows, install with `npm install --ignore-scripts`. llama.rn's postinstall step fails
on Windows paths, and only the iOS build needs it. Then run `npx tsc --noEmit` and `npx expo lint`.
Native modules don't run in Expo Go.

## Not yet verified on a device

These paths compile into the bundle, but they need testing on a real phone:

- **Headphone buttons** depend on iOS treating the app as "Now Playing" while it records (it loops
  a silent clip for this). Some AirPods send stem presses to call controls when the mic is active.
- **Safety thresholds** are first guesses. A phone on a handlebar mount gets road buzz, so expect
  to tune `src/ride/safety.ts`.
- **On-device option names:** `pin` and `research` weren't in LocalScribe's single-token check for
  Qwen3. Choices still work if they tokenize into several pieces, but less precisely.
- **Strava** is a placeholder; export GPX from a ride's map and upload it manually for now.
