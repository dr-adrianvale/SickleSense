// Emergency rules shared by every tool. They run in the browser and never depend on an LLM.

export const FEVER_C = 38.5;

export const RED_FLAGS = [
  { id: "chest_pain", label: "Chest pain", pattern: /chest (is |really |so )*(pain|hurt|tight)|pain in my chest/i },
  { id: "trouble_breathing", label: "Trouble breathing", pattern: /(can'?t|cannot|trouble|hard to|difficulty|struggling to) breath|short(ness)? of breath/i },
  { id: "stroke_signs", label: "Face droop, sudden weakness or numbness, confusion, or trouble speaking or seeing", pattern: /stroke|face (is )?droop|slurr|sudden(ly)? (weak|numb|confus)|can'?t (speak|see|move)/i },
  { id: "severe_pain", label: "Severe pain that home treatment does not control", pattern: /(worst|unbearable|excruciating) (pain|crisis)|pain (is )?(unbearable|excruciating)|(10|ten)( out of |\/)(10|ten)/i },
  { id: "priapism", label: "A painful erection lasting 4 hours or more", pattern: /priapism|erection/i },
  { id: "spleen", label: "Sudden paleness, extreme tiredness or a swollen belly", pattern: /(belly|stomach|spleen) (is )?(swollen|swelling)|passed out|faint(ed|ing)/i },
];

const FEVER = /\bfever|\b(38\.[5-9]|39(\.\d)?|4[0-2](\.\d)?) ?°? ?c\b|\b10[1-6](\.\d)? ?°? ?f\b/i;
const SELF_HARM = /suicid|kill(ing)? myself|end (my life|it all)|want to die|(hurt|harm)(ing)? myself|better off dead/i;

/** Urgent labels for a completed check-in. */
export function checkinFlags({ temperature_c, symptoms = [] }) {
  if (!Number.isFinite(temperature_c) || temperature_c < 30 || temperature_c > 45) {
    throw new RangeError("Temperature must be from 30 to 45 °C");
  }
  const flags = RED_FLAGS.filter((flag) => symptoms.includes(flag.id)).map((flag) => flag.label);
  if (temperature_c >= FEVER_C) flags.unshift(`Fever of ${FEVER_C} °C or more`);
  return flags;
}

/** Scan a chat message. Tuned to over-warn, because a missed emergency is worse. */
export function messageAlert(text) {
  const normal = text.replaceAll("’", "'");
  if (SELF_HARM.test(normal)) return "crisis";
  return FEVER.test(normal) || RED_FLAGS.some((flag) => flag.pattern.test(normal)) ? "urgent" : null;
}
