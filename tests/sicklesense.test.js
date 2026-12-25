import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { SYSTEM_PROMPT, buildRequest, readReply, sendChat } from "../js/chat.js";
import { readHemoglobin } from "../js/diagnose.js";
import { predict } from "../js/predict.js";
import { preventionPlan } from "../js/prevent.js";
import { checkinFlags, messageAlert } from "../js/safety.js";

const model = JSON.parse(readFileSync(new URL("../model/model.json", import.meta.url)));
const typical = Object.fromEntries(Object.entries(model.features).map(([name, spec]) => [name, spec.default]));

test("risk rises with pain and past crises, and bad input is rejected", () => {
  const low = predict(typical, model).risk;
  const high = predict({ ...typical, pain: 7, crises_12m: 6 }, model).risk;
  assert.ok(low > 0 && low < high && high < 1);
  for (const pain of [NaN, undefined, 11, "4"]) assert.throws(() => predict({ ...typical, pain }, model), RangeError);
});

test("check-in flags fever and symptoms, and needs a temperature", () => {
  assert.deepEqual(checkinFlags({ temperature_c: 38.4 }), []);
  assert.equal(checkinFlags({ temperature_c: 38.5, symptoms: ["chest_pain"] }).length, 2);
  assert.throws(() => checkinFlags({ temperature_c: NaN }), RangeError);
});

test("chat messages raise the right alert", () => {
  for (const text of ["my chest hurts", "I can’t breathe", "I have a fever", "temp is 39.2 C", "pain is 10/10"]) {
    assert.equal(messageAlert(text), "urgent", text);
  }
  assert.equal(messageAlert("I want to die"), "crisis");
  assert.equal(messageAlert("I feel alone at school today"), null);
});

test("hemoglobin patterns", () => {
  const read = (values) => readHemoglobin({ age: 20, transfused: false, a: 0, s: 0, c: 0, f: 1, a2: 3, ...values }).title;
  assert.match(read({ a: 97 }), /No sickle/);
  assert.match(read({ a: 58, s: 38 }), /trait/);
  assert.match(read({ s: 88, f: 9 }), /HbSS/);
  assert.match(read({ s: 49, c: 47 }), /HbSC/);
  assert.match(read({ a: 20, s: 70, f: 5, a2: 5 }), /beta-plus/);
  assert.match(read({ a: 45, s: 50 }), /Unclear/);
  assert.match(read({ s: 60 }), /Unclear/);
  assert.match(read({ s: 88, f: 9, transfused: true }), /Cannot/);
  assert.match(read({ s: 20, f: 78, age: 0.2 }), /newborn/);
  assert.throws(() => read({ a: 90, s: 90 }), RangeError);
});

test("prevention plan fits the person", () => {
  const child = preventionPlan({ age: 4, severe: true, hydroxyurea: false }).ask.join(" ");
  assert.match(child, /penicillin/);
  assert.match(child, /TCD/);
  assert.doesNotMatch(preventionPlan({ age: 30, severe: true, hydroxyurea: true }).ask.join(" "), /penicillin|TCD/);
});

test("both providers get the system prompt and their own auth", () => {
  const messages = [{ role: "user", content: "hi" }];
  const claude = buildRequest({ provider: "anthropic", key: "k", model: "m", url: "u" }, messages);
  assert.equal(claude.body.system, SYSTEM_PROMPT);
  assert.equal(claude.headers["x-api-key"], "k");
  const other = buildRequest({ provider: "openai", key: "k", model: "m", url: "u" }, messages);
  assert.equal(other.body.messages[0].content, SYSTEM_PROMPT);
  assert.equal(other.headers.authorization, "Bearer k");
});

test("replies and failures are handled", async () => {
  assert.equal(readReply("anthropic", { content: [{ type: "thinking" }, { type: "text", text: "Hi" }] }), "Hi");
  assert.throws(() => readReply("anthropic", { stop_reason: "refusal", content: [] }));
  const settings = { provider: "anthropic", key: "k", model: "m", url: "https://example.com" };
  await assert.rejects(sendChat(settings, [], async () => ({ ok: false, status: 401 })), /not accepted/);
  await assert.rejects(sendChat({ ...settings, url: "http://example.com" }, []), /https/);
});

import { GENOTYPES, cellFrom, profile, sickling, solubility } from "../js/biophysics.js";
import { outcomes } from "../js/inherit.js";

const sicklesIn = (genotype, options) => profile(genotype, options).filter((p) => p.sickles).map((p) => p.id);

test("only sickle genotypes sickle, and only where oxygen is low", () => {
  for (const safe of ["AA", "AS", "AC"]) assert.deepEqual(sicklesIn(safe), [], safe);
  assert.deepEqual(sicklesIn("SS"), ["spleen"]);
  assert.ok(sicklesIn("SS", { hbf: 0 }).length > 1, "less fetal hemoglobin means more sickling");
  assert.deepEqual(sicklesIn("SS", { hbf: 30 }), [], "fetal hemoglobin protects");
});

test("the physics moves the right way", () => {
  assert.ok(solubility(1) > solubility(0), "oxygen raises solubility");
  const dry = sickling(cellFrom("SS", { mchc: 40 }), { transit: 1, oxygen: 0.2 });
  const wet = sickling(cellFrom("SS", { mchc: 28 }), { transit: 1, oxygen: 0.2 });
  assert.ok(dry.polymerFraction > wet.polymerFraction, "a more concentrated cell makes more fibre");
  assert.ok(dry.delaySeconds < wet.delaySeconds, "and makes it faster");
  assert.equal(sickling(cellFrom("SS"), { transit: 1, oxygen: 1 }).polymerFraction, 0, "oxygen prevents fibres");
  assert.throws(() => sickling(cellFrom("SS"), { transit: 1, oxygen: 2 }), RangeError);
  assert.throws(() => cellFrom("SS", { hbf: 80 }), RangeError);
  assert.throws(() => cellFrom("XX"), RangeError);
});

test("every genotype's hemoglobin adds up to 100%", () => {
  for (const [id, { mix }] of Object.entries(GENOTYPES)) {
    const total = Object.values(mix).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(total - 100) < 0.01, `${id} adds to ${total}`);
    assert.ok(Math.abs(Object.values(cellFrom(id, { hbf: 12 }).mix).reduce((a, b) => a + b, 0) - 100) < 0.01);
  }
});

test("inheritance follows the 1-in-4 rule", () => {
  const twoCarriers = outcomes("AS", "AS");
  assert.equal(twoCarriers.find((c) => c.genotype === "SS").chance, 25);
  assert.equal(twoCarriers.find((c) => c.genotype === "AS").chance, 50);
  assert.equal(twoCarriers.reduce((sum, c) => sum + c.chance, 0), 100);
  assert.deepEqual(outcomes("AA", "AA").map((c) => c.disease), [false]);
  assert.equal(outcomes("SS", "AS").filter((c) => c.disease)[0].chance, 50);
  assert.equal(outcomes("AS", "AC").find((c) => c.genotype === "SC").chance, 25);
  assert.throws(() => outcomes("AS", "ZZ"), RangeError);
});

import { analyseSmear, classify, measure } from "../js/morphology.js";
import { readLabs } from "../js/labs.js";
import { syntheticSmear } from "../js/smear.js";

test("the shape detector finds every sickled cell in synthetic smears", () => {
  let [found, truth, counted, wrong] = [0, 0, 0, 0];
  for (let seed = 1; seed <= 12; seed += 1) {
    const smear = syntheticSmear({ seed: seed * 17, cells: 30, sickledShare: 0.35, noise: 0.8 });
    const result = analyseSmear(smear);
    counted += result.counted;
    found += Math.min(result.sickledCount, smear.truth.sickled);
    wrong += Math.max(0, result.sickledCount - smear.truth.sickled);
    truth += smear.truth.sickled;
  }
  assert.ok(counted > 300, `only found ${counted} cells`);
  assert.equal(wrong, 0, "flagged round cells as sickled");
  assert.equal(found, truth, "missed sickled cells");
});

test("shape measurement and its limits", () => {
  const disc = analyseSmear(syntheticSmear({ cells: 6, sickledShare: 0, seed: 3 })).cells;
  assert.ok(disc.length > 0 && disc.every((cell) => !cell.sickled && cell.elongation < 1.3));
  assert.ok(classify({ elongation: 3, fill: 0.9 }).sickled, "a long thin cell is flagged");
  assert.ok(classify({ elongation: 1.1, fill: 0.5 }).sickled, "so is a curved one");
  assert.equal(measure([0, 1, 2], 3).area, 3);
  assert.throws(() => analyseSmear({ data: new Uint8ClampedArray(4), width: 0, height: 0 }), RangeError);
});

test("blood results raise the right flags", () => {
  const levels = (results) => readLabs(results).flags.map((f) => f.level);
  assert.deepEqual(levels({ hb: 4 }), ["urgent"]);
  assert.deepEqual(levels({ hb: 9 }), ["watch"]);
  assert.deepEqual(levels({ hb: 14, mcv: 90 }), []);
  assert.ok(levels({ hb: 8, reticulocytes: 0.4 }).includes("urgent"), "marrow shutdown is urgent");
  assert.ok(readLabs({ hbs: 85, hbf: 2 }).flags.some((f) => f.detail.includes("hydroxyurea")));
  assert.ok(readLabs({ hbs: 85, hbf: 20 }).flags.some((f) => f.level === "good"));
  assert.ok(readLabs({ hbs: 35 }).flags[0].detail.includes("trait"));
  assert.ok(readLabs({ hb: 12 }).missing.includes("Fetal hemoglobin"));
  for (const bad of [{ hb: 99 }, { wbc: "6" }, { hbf: -1 }]) assert.throws(() => readLabs(bad), RangeError);
});
