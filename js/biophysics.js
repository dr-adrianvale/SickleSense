/**
 * A simplified model of why red cells sickle, built from published biophysics.
 *
 * Sickle hemoglobin (HbS) differs from normal adult hemoglobin (HbA) by one amino acid:
 * glutamate to valine at position 6 of the beta chain. When HbS gives up its oxygen, that
 * valine lets molecules stack into long fibres, which stretch the red cell out of shape.
 *
 * Three published findings drive the model:
 *   1. Polymer forms only above a solubility limit, about 17 g/dL for deoxygenated HbS at 37 °C,
 *      and the two phases coexist (Eaton & Hofrichter, Adv Protein Chem 1990).
 *   2. Fibres take time to appear. The delay falls as roughly the 30th power of concentration
 *      over solubility (Hofrichter, Ross & Eaton, PNAS 1974).
 *   3. A cell that crosses a capillary faster than that delay escapes without sickling.
 *
 * The constants below are illustrative, not fitted to patient measurements. Use this to
 * understand and teach the mechanism, never to judge a real person's blood.
 */

/** Solubility of deoxygenated HbS at 37 °C, g/dL. */
export const SOLUBILITY_DEOXY = 17;
/** Hemoglobin concentration inside the polymer phase, g/dL. */
export const POLYMER_PHASE = 69;
/** Delay time falls with this power of supersaturation. */
export const DELAY_EXPONENT = 30;
/** Scale that puts the delay near 1 second at 1.45x supersaturation. */
export const DELAY_SCALE = 1.45 ** DELAY_EXPONENT;

/**
 * How much each hemoglobin type joins a growing fibre, relative to HbS.
 * HbF and HbA are left out of the fibre; their hybrids join weakly, which is why fetal
 * hemoglobin protects so well and why hydroxyurea, which raises it, helps.
 */
export const JOINS_FIBRE = { S: 1, C: 0.5, A: 0.2, F: 0, A2: 0, E: 0.4 };

/** Typical hemoglobin make-up of each genotype, in percent, past infancy. */
export const GENOTYPES = {
  AA: { label: "HbAA — no sickle gene", alleles: ["A", "A"], mix: { A: 97, A2: 2.5, F: 0.5 }, mchc: 33 },
  AS: { label: "HbAS — sickle cell trait", alleles: ["A", "S"], mix: { A: 58, S: 38, A2: 3, F: 1 }, mchc: 33 },
  SS: { label: "HbSS — sickle cell anaemia", alleles: ["S", "S"], mix: { S: 88, F: 8, A2: 4 }, mchc: 35 },
  SC: { label: "HbSC disease", alleles: ["S", "C"], mix: { S: 50, C: 45, F: 2, A2: 3 }, mchc: 38 },
  "S/b+": { label: "HbS/beta-plus thalassemia", alleles: ["S", "b+"], mix: { S: 70, A: 18, F: 7, A2: 5 }, mchc: 34 },
  "S/b0": { label: "HbS/beta-zero thalassemia", alleles: ["S", "b0"], mix: { S: 86, F: 9, A2: 5 }, mchc: 35 },
  AC: { label: "HbAC — hemoglobin C trait", alleles: ["A", "C"], mix: { A: 60, C: 37, A2: 3 }, mchc: 34 },
};

/** Where blood spends its time, in seconds. */
export const VESSELS = {
  artery: { label: "Artery (well oxygenated)", transit: 0.5, oxygen: 0.98 },
  capillary: { label: "Capillary (giving up oxygen)", transit: 1.5, oxygen: 0.7 },
  vein: { label: "Vein after hard exercise", transit: 3, oxygen: 0.4 },
  spleen: { label: "Spleen (slow, low oxygen, acidic)", transit: 10, oxygen: 0.2 },
};

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/**
 * Solubility rises steeply as hemoglobin takes up oxygen, because oxygenated HbS
 * cannot enter the fibre. At full saturation no cell sickles, whatever its genotype.
 */
export function solubility(oxygenSaturation) {
  return SOLUBILITY_DEOXY * (1 + 2 * oxygenSaturation ** 2);
}

/**
 * Run one cell through one vessel.
 * @param {object} cell - mix (percent by type), mchc (g/dL), hbf override in percent.
 * @param {object} vessel - transit (seconds) and oxygen (0-1 saturation).
 */
export function sickling(cell, vessel) {
  const { mix, mchc } = cell;
  const { transit, oxygen } = vessel;
  if (!(mchc > 0) || !(transit > 0) || !(oxygen >= 0 && oxygen <= 1)) {
    throw new RangeError("Need a positive concentration and transit time, and a saturation from 0 to 1");
  }

  // Only the fibre-joining share of the hemoglobin counts towards saturation of the solution.
  const share = Object.entries(mix).reduce((sum, [type, pct]) => sum + (JOINS_FIBRE[type] ?? 0) * pct, 0) / 100;
  const effective = mchc * share;
  const limit = solubility(oxygen);
  const supersaturation = effective / limit;

  if (supersaturation <= 1) {
    return { supersaturation, polymerFraction: 0, delaySeconds: Infinity, sickles: false, transit };
  }
  // Two coexisting phases: a solution held at the solubility limit, and dense polymer.
  const polymerVolume = clamp((effective - limit) / (POLYMER_PHASE - limit), 0, 1);
  const polymerFraction = clamp((POLYMER_PHASE * polymerVolume) / effective, 0, 1);
  const delaySeconds = DELAY_SCALE * supersaturation ** -DELAY_EXPONENT;
  return { supersaturation, polymerFraction, delaySeconds, sickles: delaySeconds < transit, transit };
}

/** Build a cell from a genotype, letting the user override fetal hemoglobin and concentration. */
export function cellFrom(genotype, { hbf, mchc } = {}) {
  const base = GENOTYPES[genotype];
  if (!base) throw new RangeError(`Unknown genotype: ${genotype}`);
  const mix = { ...base.mix };
  if (Number.isFinite(hbf)) {
    if (hbf < 0 || hbf > 50) throw new RangeError("Fetal hemoglobin must be from 0 to 50%");
    const others = Object.keys(mix).filter((type) => type !== "F");
    const room = 100 - hbf;
    const was = others.reduce((sum, type) => sum + mix[type], 0);
    for (const type of others) mix[type] = (mix[type] / was) * room;
    mix.F = hbf;
  }
  return { mix, mchc: Number.isFinite(mchc) ? mchc : base.mchc, label: base.label };
}

/** Walk a genotype through every vessel, for a readable profile. */
export function profile(genotype, options) {
  const cell = cellFrom(genotype, options);
  return Object.entries(VESSELS).map(([id, vessel]) => ({ id, vessel, ...sickling(cell, vessel) }));
}
