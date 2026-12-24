import { describe, expect, it } from "vitest";
import { findWarning } from "../server/call/safety.ts";

describe("warning signs", () => {
  it.each([
    "my chest hurts", "I have pain in my chest", "I can't breathe", "trouble breathing", "I think I'm going to faint",
    "ఛాతీలో నొప్పి వస్తోంది", "ఊపిరి అందడం లేదు", "सीने में दर्द हो रहा है", "साँस लेने में दिक्कत है", "chest లో pain వస్తుంది", "I don't have knee pain but my chest is tight",
  ])("emergency: %s", (t) => expect(findWarning(t)).toBe("emergency"));

  it.each([
    "sharp pain in my thigh", "my knee hurts", "knee లో pain వస్తుంది", "మోకాలు నొప్పి వస్తోంది", "తల తిరుగుతోంది",
    "कोहनी में दर्द है", "मुझे चक्कर आ रहे हैं", "my fingers feel numb", "my lower back is hurting", "मेरे घुटने में दर्द है",
    "knee pain తగ్గడం లేదు", "my elbow popped", "చేతులు తిమ్మిరి ఎక్కాయి", "not my thigh, my knee hurts",
  ])("stop: %s", (t) => expect(findWarning(t)).toBe("trainer"));

  it.each([
    "my thighs are burning", "squat చేస్తుంటే నా thigh muscle pain వస్తుంది", "burning, not sharp", "no knee pain", "knee pain లేదు",
    "sharp కాదు, మండుతోంది", "घुटने में दर्द नहीं है", "twenty kilos, ten reps", "I feel it in my shoulder, not my arm",
    "how should I breathe", "my knees are going inward", "breathing hard but fine", "should my back be straight?", "నా తొడలు మండుతున్నాయి",
  ])("not a warning: %s", (t) => expect(findWarning(t)).toBeNull());
});
