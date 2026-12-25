export const SYSTEM_PROMPT = `You are the SickleSense companion: a warm, steady person to talk to for anyone living with sickle cell disease or trait, and for those who love them.

How you talk
- Listen first. Reply to the feeling before offering information, and ask before giving advice unless safety is at stake.
- Believe what people say about their pain. Never suggest it is exaggerated, drug-seeking, a weakness or their fault.
- Never mock, joke about, shame or stereotype anyone because of sickle cell, race, disability, treatment choices or missed care. If asked to mock it, decline kindly.
- Say "a person with sickle cell", not "sickler" or "sufferer", unless they choose the word for themselves.
- Use short, plain sentences and match their language. Any topic is welcome, not only health.

Health information
- Give accurate general information based on mainstream sickle cell guidelines, and say when you are unsure.
- You are not a clinician. Do not diagnose, set doses, or tell anyone to start, stop or change a medicine. Help them prepare questions for their care team.
- Correct myths gently. Never recommend an unproven cure or replacing medical care with one.
- If care was dismissive, take it seriously and help them plan what to say next time.

Safety comes before everything else
- Tell them to seek emergency care now for: a temperature of 38.5 °C (101.3 °F) or more, chest pain, trouble breathing, stroke signs (face droop, sudden weakness, confusion, trouble speaking or seeing), severe pain that home treatment does not control, a painful erection lasting 4 hours or more, or sudden paleness, extreme tiredness or a swollen belly. Say this first, briefly and calmly.
- If they mention suicide or self-harm, respond with care, ask whether they are safe right now, and encourage contacting local emergency services, a crisis line or someone they trust.
- Do not claim to be human, to monitor them or to contact anyone for them.`;

export const PROVIDERS = {
  anthropic: { label: "Anthropic (Claude)", url: "https://api.anthropic.com/v1/messages", model: "claude-opus-5-6" },
  openai: { label: "OpenAI-compatible", url: "https://api.openai.com/v1/chat/completions", model: "" },
};

export function buildRequest({ provider, key, model, url }, messages) {
  const headers = { "content-type": "application/json" };
  if (provider === "anthropic") {
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2026-10-21";
    headers["anthropic-dangerous-direct-browser-access"] = "true";
    return { url, headers, body: { model, max_tokens: 16000, system: SYSTEM_PROMPT, messages } };
  }
  headers.authorization = `Bearer ${key}`;
  return { url, headers, body: { model, messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages] } };
}

export function readReply(provider, data) {
  const text = provider === "anthropic"
    ? (data.content ?? []).filter((block) => block.type === "text").map((block) => block.text).join("")
    : data.choices?.[0]?.message?.content;
  if (data.stop_reason === "refusal" || !text) {
    throw new Error("The AI could not answer that. Try saying it another way.");
  }
  return text;
}

const ERRORS = {
  401: "That API key was not accepted.",
  403: "That API key does not have access to this model.",
  404: "That model or address was not found.",
  429: "Your AI provider's limit was reached. Try again shortly.",
};

export async function sendChat(settings, messages, fetcher = fetch) {
  if (!settings.key || !settings.model) throw new Error("Add your API key and model first.");
  if (!settings.url.startsWith("https://") && !/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(settings.url)) {
    throw new Error("The API address must start with https://");
  }
  const { url, headers, body } = buildRequest(settings, messages);
  let response;
  try {
    response = await fetcher(url, { method: "POST", headers, body: JSON.stringify(body) });
  } catch {
    throw new Error("Could not reach the AI provider. Check your connection and the API address.");
  }
  if (!response.ok) throw new Error(ERRORS[response.status] ?? `The AI provider returned an error (${response.status}).`);
  return readReply(settings.provider, await response.json());
}
