import { PROVIDERS, sendChat } from "./chat.js";
import { readHemoglobin } from "./diagnose.js";
import { predict } from "./predict.js";
import { preventionPlan } from "./prevent.js";
import { RED_FLAGS, checkinFlags, messageAlert } from "./safety.js";

const $ = (id) => document.getElementById(id);

/** Build an element. Text is never parsed as HTML. */
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const list = (items) => el("ul", {}, ...items.map((item) => el("li", { textContent: item })));
const show = (target, ...nodes) => $(target).replaceChildren(...nodes);
const showError = (target, error) => show(target, el("p", { className: "error", textContent: error.message }));

function urgentCard(flags = []) {
  return el("div", { className: "alert" },
    el("h3", { textContent: "Get medical care now" }),
    el("p", { textContent: "If this is happening now, call your local emergency number or go to an emergency department. Tell them you have sickle cell disease." }),
    list(flags));
}

function crisisCard() {
  return el("div", { className: "alert" },
    el("h3", { textContent: "You deserve support right now" }),
    el("p", { textContent: "If you might act on these thoughts, call your local emergency number or stay with someone you trust." }),
    el("a", { href: "https://findahelpline.com", target: "_blank", rel: "noopener", textContent: "Find a free crisis line in your country" }));
}

// Tabs
const tabs = [...document.querySelectorAll("nav button")];
for (const tab of tabs) {
  tab.addEventListener("click", () => {
    for (const other of tabs) {
      const active = other === tab;
      other.toggleAttribute("aria-current", active);
      $(other.dataset.panel).hidden = !active;
    }
  });
}

// Numbers come from form fields. An empty field becomes NaN so it is rejected, not read as 0.
const numberFrom = (form, name) => form.elements[name].valueAsNumber;
const checked = (form, name) => form.elements[name].checked;

function onSubmit(id, output, handler) {
  $(id).addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      show(output, ...handler(event.target));
    } catch (error) {
      showError(output, error);
    }
  });
}

// Companion
const history = [];
const chatForm = $("chat-form");
const settings = $("chat-settings");

for (const [id, { label }] of Object.entries(PROVIDERS)) settings.elements.provider.append(new Option(label, id));
function useProviderDefaults() {
  const { url, model } = PROVIDERS[settings.elements.provider.value];
  settings.elements.url.value = url;
  settings.elements.model.value = model;
}
settings.elements.provider.addEventListener("change", useProviderDefaults);
useProviderDefaults();

function addToLog(node) {
  $("chat-log").append(node);
  node.scrollIntoView({ block: "nearest" });
  return node;
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const box = chatForm.elements.message;
  const text = box.value.trim();
  if (!text) return;

  const sent = addToLog(el("p", { className: "bubble you", textContent: text }));
  const alert = messageAlert(text);
  if (alert) addToLog(alert === "crisis" ? crisisCard() : urgentCard());

  const waiting = addToLog(el("p", { className: "bubble", textContent: "Thinking…" }));
  chatForm.elements.send.disabled = true;
  box.value = "";
  try {
    const fields = Object.fromEntries(["provider", "key", "model", "url"].map((n) => [n, settings.elements[n].value.trim()]));
    const messages = [...history, { role: "user", content: text }];
    const reply = await sendChat(fields, messages);
    history.splice(0, history.length, ...messages, { role: "assistant", content: reply });
    waiting.textContent = reply;
  } catch (error) {
    sent.remove();
    box.value = text; // let them try again without retyping
    waiting.textContent = error.message;
    waiting.classList.add("error");
  } finally {
    chatForm.elements.send.disabled = false;
    box.focus();
  }
});

$("chat-clear").addEventListener("click", () => {
  history.length = 0;
  show("chat-log");
});

// Crisis check-in
const response = await fetch("model/model.json");
const model = await response.json();
for (const [name, spec] of Object.entries(model.features)) {
  const input = spec.binary
    ? el("input", { type: "checkbox", name })
    : el("input", { type: "number", name, min: spec.min, max: spec.max, step: spec.step, value: spec.default, required: true });
  $("predict-fields").append(el("label", { className: spec.binary ? "check" : "" }, spec.label, input));
}
for (const { id, label } of RED_FLAGS) {
  $("symptoms").append(el("label", { className: "check" }, label, el("input", { type: "checkbox", name: id })));
}

onSubmit("predict-form", "predict-result", (form) => {
  const flags = checkinFlags({
    temperature_c: numberFrom(form, "temperature_c"),
    symptoms: RED_FLAGS.map((flag) => flag.id).filter((id) => checked(form, id)),
  });
  if (flags.length) return [urgentCard(flags)];

  const input = Object.fromEntries(Object.entries(model.features).map(([name, spec]) =>
    [name, spec.binary ? Number(checked(form, name)) : numberFrom(form, name)]));
  const { risk, average, drivers } = predict(input, model);
  return [
    el("p", { className: "big", textContent: `${Math.round(risk * 100)}%` }),
    el("p", { textContent: `Estimated chance of a crisis in the next 7 days. The average in the simulated data is ${Math.round(average * 100)}%.` }),
    el("h3", { textContent: "What moved this estimate most" }),
    list(drivers.map(({ label, raises }) => `${label} (${raises ? "raises" : "lowers"} it)`)),
    el("p", { className: "note", textContent: "Demo only: this model learned from simulated people, not patients. A low number does not mean you are safe. Trust how you feel." }),
  ];
});

onSubmit("prevent-form", "prevent-result", (form) => {
  const age = numberFrom(form, "age");
  const { daily, ask } = preventionPlan({ age, severe: checked(form, "severe"), hydroxyurea: checked(form, "hydroxyurea") });
  return [
    el("h3", { textContent: "Every day" }), list(daily),
    el("h3", { textContent: "Ask your care team" }), list(ask),
  ];
});

onSubmit("diagnose-form", "diagnose-result", (form) => {
  const values = Object.fromEntries(["age", "a", "s", "c", "f", "a2"].map((name) => [name, numberFrom(form, name)]));
  const { title, detail } = readHemoglobin({ ...values, transfused: checked(form, "transfused") });
  return [el("h3", { textContent: title }), el("p", { textContent: detail })];
});
