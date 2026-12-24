import { z } from "zod";
import { GUIDES } from "../../shared/guides.ts";
import type { ExerciseId } from "../../shared/protocol.ts";

export const ACTIONS = ["log_set", "correct_set", "feeling", "feels_good", "question", "repeat", "wants_to_start", "wants_to_end", "chat", "not_for_sakha", "unclear"] as const;
export const SENSATIONS = ["none", "tired_or_burning", "sharp_or_joint", "pain_kind_not_said"] as const;

/** What the model may decide. It classifies; the workout code acts and chooses the words. */
export function decisionSchema(exercise: ExerciseId) {
  const g = GUIDES[exercise];
  return z.object({
    action: z.enum(ACTIONS),
    reps: z.number(),
    weight_kg: z.number(),
    number_without_unit: z.boolean(),
    feeling: z.enum(["none", "other", ...g.feelings.map((f) => f.id)]),
    sensation: z.enum(SENSATIONS),
    warning_sign: z.boolean(),
    step: z.enum(["none", ...g.steps.map((s) => s.id)]),
    chat_reply: z.string(),
  });
}
export type Decision = z.infer<ReturnType<typeof decisionSchema>>;

const UNIT = /\breps?\b|\btimes\b|\bkilos?\b|\bkgs?\b|kilogram|body ?weight|రెప్|సార్లు|కిలో|కేజీ|किलो|रेप|बार(?=\s|$)|బరువు|वज़न|वजन/iu;
const NO_WEIGHT = /body ?weight|(?:no|without|zero)\s+(?:any\s+|extra\s+)?weights?|బాడీ ?వెయిట్|బరువు\s*(?:లేకుండా|లేదు)|बॉडी ?वे|(?:बिना|बगैर)\s+(?:किसी\s+)?(?:वज़न|वजन|weight)|(?:वज़न|वजन|weight)\s+(?:के बिना|नहीं)|weight\s+(?:లేకుండా|లేదు)/iu;

/** The model sometimes fills in numbers nobody said. Keep only what the words support. */
export function groundNumbers(d: Decision, text: string, asked: string): Decision {
  const out = { ...d };
  if (out.weight_kg === 0 && !NO_WEIGHT.test(text)) out.weight_kg = -1;
  const oneNumber = (out.reps > 0) !== (out.weight_kg > 0) || (out.reps > 0 && out.reps === out.weight_kg);
  const bare = !UNIT.test(text) && text.trim().split(/\s+/).length <= 3;
  if (out.action === "log_set" && oneNumber) out.number_without_unit = bare && asked !== "reps" && asked !== "weight";
  if (asked === "reps" && out.reps < 0 && out.weight_kg > 0 && bare) { out.reps = out.weight_kg; out.weight_kg = -1; }
  if (asked === "weight" && out.weight_kg < 0 && out.reps > 0 && bare) { out.weight_kg = out.reps; out.reps = -1; }
  return out;
}

export function jsonSchema(exercise: ExerciseId) {
  const { $schema: _, ...schema } = z.toJSONSchema(decisionSchema(exercise)) as Record<string, unknown>;
  return schema;
}
