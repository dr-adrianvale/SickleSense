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

/** Load a data file, and explain plainly if it cannot be reached. */
async function load(path) {
  try {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return await response.json();
  } catch (error) {
    document.getElementById("setup-warning").hidden = false;
    throw error;
  }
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
const model = await load("model/model.json");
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

// Lab: structure, sickling physics and inheritance
import { GENOTYPES, VESSELS, cellFrom, profile, sickling } from "./biophysics.js";
import { ALLELES, outcomes } from "./inherit.js";
import { drawCell, drawStructure } from "./structure.js";

const structure = await load("data/hbs-structure.json");
const canvas = $("structure");
const view = { yaw: 0.6, pitch: 0.2, turning: false };

function paintStructure() {
  drawStructure(canvas, structure, view);
}
paintStructure();

canvas.addEventListener("pointerdown", (event) => {
  view.turning = true;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointerup", () => { view.turning = false; });
canvas.addEventListener("pointermove", (event) => {
  if (!view.turning) return;
  view.yaw += event.movementX / 120;
  view.pitch = Math.max(-1.4, Math.min(1.4, view.pitch + event.movementY / 120));
  paintStructure();
});
// Turn the molecule slowly, except while someone is dragging it or the tab is hidden.
let spin = 0;
function keepTurning() {
  if (!view.turning) {
    view.yaw += 0.003;
    paintStructure();
  }
  spin = requestAnimationFrame(keepTurning);
}
keepTurning();
document.addEventListener("visibilitychange", () => {
  cancelAnimationFrame(spin);
  if (!document.hidden) keepTurning();
});

show("structure-facts",
  el("p", { textContent: structure.contact.label }),
  list(structure.contact.acceptor.map((site) =>
    `${site.distance} ångström to ${site.name.toLowerCase()} ${site.res} of the next molecule`)),
  el("p", { className: "note", textContent: structure.source }));

// Sickling simulator
const labForm = $("lab-form");
for (const [id, { label }] of Object.entries(GENOTYPES)) labForm.elements.genotype.append(new Option(label, id));
for (const [id, { label }] of Object.entries(VESSELS)) labForm.elements.vessel.append(new Option(label, id));
labForm.elements.genotype.value = "SS";
labForm.elements.vessel.value = "spleen";

const seconds = (value) =>
  value > 60 ? `${Math.round(value / 60)} minutes` :
  value >= 1 ? `${value.toFixed(1)} seconds` :
  value >= 0.001 ? `${Math.round(value * 1000)} milliseconds` : "less than a millisecond";

function runLab() {
  const genotype = labForm.elements.genotype.value;
  const base = GENOTYPES[genotype];
  if (labForm.dataset.genotype !== genotype) {
    labForm.dataset.genotype = genotype;
    labForm.elements.hbf.value = base.mix.F ?? 0;
    labForm.elements.mchc.value = base.mchc;
  }
  const options = { hbf: numberFrom(labForm, "hbf"), mchc: numberFrom(labForm, "mchc") };
  const vessel = VESSELS[labForm.elements.vessel.value];
  const result = sickling(cellFrom(genotype, options), vessel);
  drawCell($("cell"), result.polymerFraction);

  const verdict = result.polymerFraction === 0
    ? "No fibres form. The cell stays round."
    : result.sickles
      ? `Fibres form in ${seconds(result.delaySeconds)}, before the cell escapes in ${seconds(result.transit)}. It sickles.`
      : `Fibres would take ${seconds(result.delaySeconds)}, but the cell escapes in ${seconds(result.transit)} and reaches oxygen in time.`;
  show("lab-result",
    el("p", { className: "big", textContent: result.sickles ? "Sickles" : "Stays round" }),
    el("p", { textContent: verdict }),
    list([
      `Hemoglobin able to join a fibre: ${Math.round(result.supersaturation * 100) / 100}× the solubility limit`,
      `Share of the hemoglobin turned to fibre: ${Math.round(result.polymerFraction * 100)}%`,
      `Fetal hemoglobin: ${options.hbf}% — it cannot join a fibre, so it protects`,
    ]));

  const rows = profile(genotype, options).map(({ vessel: where, sickles, polymerFraction }) =>
    el("tr", {},
      el("td", { textContent: where.label }),
      el("td", { textContent: `${Math.round(where.oxygen * 100)}%` }),
      el("td", { textContent: `${Math.round(polymerFraction * 100)}%` }),
      el("td", { className: sickles ? "error" : "", textContent: sickles ? "Sickles" : "Round" })));
  show("lab-table", el("table", {},
    el("thead", {}, el("tr", {}, ...["Where", "Oxygen", "Fibre", "Result"].map((head) => el("th", { textContent: head })))),
    el("tbody", {}, ...rows)));
}
labForm.addEventListener("input", runLab);
runLab();

// Inheritance
const inheritForm = $("inherit-form");
for (const field of ["mother", "father"]) {
  for (const [id, { label }] of Object.entries(GENOTYPES)) inheritForm.elements[field].append(new Option(label, id));
  inheritForm.elements[field].value = "AS";
}

function runInherit() {
  const children = outcomes(inheritForm.elements.mother.value, inheritForm.elements.father.value);
  const carried = new Set([inheritForm.elements.mother.value, inheritForm.elements.father.value]
    .flatMap((genotype) => GENOTYPES[genotype].alleles));
  show("inherit-result",
    el("table", {},
      el("thead", {}, el("tr", {}, ...["Chance per pregnancy", "The child would have"].map((head) => el("th", { textContent: head })))),
      el("tbody", {}, ...children.map(({ chance, label, disease }) =>
        el("tr", {},
          el("td", { textContent: `${chance}%` }),
          el("td", { className: disease ? "error" : "", textContent: label }))))),
    el("p", { className: "note", textContent: `Genes in play: ${[...carried].map((allele) => ALLELES[allele]).join(", ")}.` }));
}
inheritForm.addEventListener("input", runInherit);
runInherit();

// Blood results
import { RANGES, readLabs } from "./labs.js";
import { ELONGATION_LIMIT, FILL_LIMIT, analyseSmear } from "./morphology.js";
import { syntheticSmear } from "./smear.js";

for (const [name, range] of Object.entries(RANGES)) {
  $("labs-fields").append(el("label", {}, `${range.label} (${range.unit})`,
    el("input", { type: "number", name, step: "any", min: range.min, max: range.max, placeholder: "leave blank if unknown" })));
}

const LEVELS = { urgent: "Get medical advice today", watch: "Worth asking about", note: "Context", good: "In your favour" };

onSubmit("labs-form", "labs-result", (form) => {
  const given = Object.fromEntries(Object.keys(RANGES)
    .filter((name) => form.elements[name].value !== "")
    .map((name) => [name, numberFrom(form, name)]));
  if (!Object.keys(given).length) throw new RangeError("Enter at least one result.");
  const { flags, missing } = readLabs(given);
  if (!flags.length) {
    return [el("p", { textContent: "Nothing in these results stands out. That is not the same as everything being fine, so keep your regular checks." })];
  }
  return [
    ...flags.map(({ level, title, detail }) => el("div", { className: level === "urgent" ? "alert" : "" },
      el("h4", { textContent: `${title} — ${LEVELS[level]}` }),
      el("p", { textContent: detail }))),
    el("p", { className: "note", textContent: missing.length ? `Not given: ${missing.join(", ")}.` : "" }),
  ];
});

// Smear detector
const smearCanvas = $("smear");

function reportSmear(image) {
  const context = smearCanvas.getContext("2d");
  const result = analyseSmear(image);
  context.lineWidth = 2;
  for (const cell of result.cells) {
    const [x0, y0, x1, y1] = cell.bounds;
    context.strokeStyle = cell.sickled ? "#b6294a" : "rgba(90,150,190,.85)";
    context.strokeRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
  }
  show("smear-result",
    el("p", { className: "big", textContent: `${Math.round(result.sickledShare * 100)}%` }),
    el("p", { textContent: `${result.sickledCount} of ${result.counted} cells are shaped like sickled cells.` +
      (result.touchingEdge ? ` ${result.touchingEdge} more touch the edge and were left out.` : "") }),
    list([
      `${result.cells.filter((cell) => cell.elongation >= ELONGATION_LIMIT).length} much longer than wide`,
      `${result.cells.filter((cell) => cell.fill <= FILL_LIMIT).length} curved, like a crescent`,
    ]),
    el("p", { className: "note", textContent: "Shape only. Other conditions also make cells elongated, and a photo cannot replace a laboratory report. Red outlines are flags for a human to check." }));
}

$("smear-example").addEventListener("click", () => {
  const { data, width, height, truth } = syntheticSmear({ width: smearCanvas.width, height: smearCanvas.height, cells: 34, seed: Date.now() % 9973 });
  smearCanvas.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
  reportSmear({ data, width, height });
  $("smear-result").append(el("p", { className: "note", textContent: `Drawn by the app, with ${truth.sickled} sickled cells of ${truth.sickled + truth.round} placed. Simple shapes, not a microscope image.` }));
});

$("smear-form").elements.image.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, smearCanvas.width / picture.width, smearCanvas.height / picture.height);
    const [width, height] = [Math.round(picture.width * scale), Math.round(picture.height * scale)];
    const context = smearCanvas.getContext("2d");
    smearCanvas.height = height;
    context.clearRect(0, 0, smearCanvas.width, height);
    context.drawImage(picture, 0, 0, width, height);
    picture.close();
    reportSmear(context.getImageData(0, 0, width, height));
  } catch {
    showError("smear-result", new Error("That image could not be read. Try a JPEG or PNG."));
  }
});

document.body.dataset.ready = "true";
