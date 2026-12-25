const CONFIRM = "Only a clinician can confirm a diagnosis, using a full blood count and sometimes genetic testing.";

const result = (title, detail) => ({ title, detail: `${detail} ${CONFIRM}` });

/**
 * Explain a hemoglobin electrophoresis or HPLC report (percentages).
 * Cut-offs are simplified teaching values, so borderline results return "unclear".
 */
export function readHemoglobin({ age, transfused, a, s, c, f, a2 }) {
  const parts = [a, s, c, f, a2];
  if (!Number.isFinite(age) || age < 0 || age > 120) throw new RangeError("Enter an age from 0 to 120");
  if (parts.some((p) => !Number.isFinite(p) || p < 0 || p > 100)) {
    throw new RangeError("Each result must be from 0 to 100%. Enter 0 for any that were not found.");
  }
  const total = parts.reduce((x, y) => x + y, 0);
  if (total > 105) throw new RangeError("The results add up to more than 100%. Please check them.");

  if (age < 1) {
    return result("Needs newborn-screening follow-up", "Babies still have high fetal hemoglobin, so these percentages can mislead.");
  }
  if (transfused) {
    return result("Cannot be read reliably", "Donor blood from a transfusion in the last 3 months changes these percentages.");
  }
  if (total < 90) {
    return result("Unclear pattern", "The results add up to less than 90%, so another hemoglobin type may be present or a value may be missing.");
  }
  if (s === 0) {
    return result("No sickle hemoglobin reported", "This does not match sickle cell disease or trait. Other blood conditions are not checked here.");
  }
  if (s >= 40 && c >= 40 && a < 5) {
    return result("Pattern seen in HbSC disease", "Sickle hemoglobin and hemoglobin C appear in similar amounts. HbSC is a form of sickle cell disease.");
  }
  if (c > 0) {
    return result("Unclear pattern", "Hemoglobin S and C are both present, but not in the usual proportions.");
  }
  if (a > s && s >= 20 && s <= 45) {
    return result("Pattern seen in sickle cell trait", "There is more hemoglobin A than S. Trait is not sickle cell disease, but it can be passed to children.");
  }
  if (s >= 50 && a >= 5 && a <= 30 && a2 > 3.5) {
    return result("Pattern seen in HbS/beta-plus thalassemia", "There is more hemoglobin S than A, with raised A2. This is a form of sickle cell disease.");
  }
  if (s >= 60 && a < 2) {
    return result("Pattern seen in HbSS or HbS/beta-zero thalassemia", "There is mostly hemoglobin S and almost no A. These forms of sickle cell disease can look alike here.");
  }
  return result("Unclear pattern", "These values do not fit one common pattern.");
}
