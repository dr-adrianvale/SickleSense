/** Read a set of blood results and say what is worth asking a clinician about. */

const RANGES = {
  hb: { label: "Hemoglobin", unit: "g/dL", low: 11, min: 2, max: 25 },
  mcv: { label: "Average red cell size (MCV)", unit: "fL", low: 78, high: 100, min: 40, max: 150 },
  wbc: { label: "White cells", unit: "10^9/L", high: 11, min: 0, max: 100 },
  platelets: { label: "Platelets", unit: "10^9/L", low: 150, high: 450, min: 0, max: 2000 },
  reticulocytes: { label: "Young red cells (reticulocytes)", unit: "%", high: 2.5, min: 0, max: 50 },
  hbf: { label: "Fetal hemoglobin", unit: "%", min: 0, max: 100 },
  hbs: { label: "Sickle hemoglobin", unit: "%", min: 0, max: 100 },
};

const flag = (level, title, detail) => ({ level, title, detail });

/**
 * @param {object} results - any of the measurements above, plus age in years.
 * @returns {{flags: object[], missing: string[]}}
 */
export function readLabs(results) {
  const given = {};
  for (const [key, range] of Object.entries(RANGES)) {
    const value = results[key];
    if (value === undefined || value === null || value === "") continue;
    if (!Number.isFinite(value) || value < range.min || value > range.max) {
      throw new RangeError(`${range.label} must be a number from ${range.min} to ${range.max} ${range.unit}`);
    }
    given[key] = value;
  }

  const flags = [];
  const { hb, mcv, wbc, platelets, reticulocytes, hbf, hbs } = given;

  if (hb !== undefined) {
    if (hb < 6) flags.push(flag("urgent", "Very low hemoglobin", "A level this low needs same-day medical review."));
    else if (hb < RANGES.hb.low) flags.push(flag("watch", "Low hemoglobin", "Anemia is usual in sickle cell disease, but a drop from your own normal matters more than the number."));
  }
  if (hbs !== undefined && hbs > 0) {
    flags.push(hbs >= 50
      ? flag("watch", "Sickle hemoglobin is the main type", "This pattern fits sickle cell disease rather than trait. Confirm with a clinician.")
      : flag("note", "Some sickle hemoglobin present", "Less sickle than normal hemoglobin usually means trait, which can still be passed to a child."));
  }
  if (hbf !== undefined) {
    if (hbf < 5 && hbs !== undefined && hbs >= 50) flags.push(flag("watch", "Low fetal hemoglobin", "Fetal hemoglobin cannot join a sickle fibre, so more of it means fewer crises. Ask whether hydroxyurea would help."));
    else if (hbf >= 15) flags.push(flag("good", "Protective fetal hemoglobin", "This much fetal hemoglobin lowers how readily cells sickle."));
  }
  if (wbc !== undefined && wbc > RANGES.wbc.high) {
    flags.push(flag("watch", "Raised white cells", "This can mean infection, and in sickle cell disease it also tracks with crisis risk. With a fever, treat it as urgent."));
  }
  if (reticulocytes !== undefined) {
    if (reticulocytes < 1 && hb !== undefined && hb < RANGES.hb.low) flags.push(flag("urgent", "Low young red cells with anemia", "The marrow may have paused. This needs prompt review."));
    else if (reticulocytes > 10) flags.push(flag("note", "Many young red cells", "The marrow is replacing cells quickly, which is common when red cells are being destroyed."));
  }
  if (mcv !== undefined && mcv < RANGES.mcv.low) {
    flags.push(flag("note", "Small red cells", "Worth checking for thalassemia or iron deficiency alongside the sickle result."));
  }
  if (platelets !== undefined && platelets > RANGES.platelets.high) {
    flags.push(flag("note", "High platelets", "Common when the spleen no longer works, which happens early in sickle cell anemia."));
  }

  const order = { urgent: 0, watch: 1, note: 2, good: 3 };
  return {
    flags: flags.sort((a, b) => order[a.level] - order[b.level]),
    missing: Object.keys(RANGES).filter((key) => given[key] === undefined).map((key) => RANGES[key].label),
  };
}

export { RANGES };
