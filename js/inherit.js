/** What two parents can pass on. Each parent gives one of their two beta-globin alleles. */
import { GENOTYPES } from "./biophysics.js";

export const ALLELES = {
  A: "Normal beta-globin (A)",
  S: "Sickle (S)",
  C: "Hemoglobin C",
  "b+": "Beta-plus thalassemia (reduced)",
  b0: "Beta-zero thalassemia (none)",
};

/** Genotypes that need lifelong specialist care. */
export const DISEASE = new Set(["SS", "SC", "S/b+", "S/b0"]);

const name = (pair) => Object.entries(GENOTYPES).find(([, g]) => g.alleles.join() === pair.join())?.[0];

function label(pair) {
  const known = name(pair) ?? name([...pair].reverse());
  if (known) return { genotype: known, label: GENOTYPES[known].label, disease: DISEASE.has(known) };
  const sorted = [...pair].sort().join("/");
  return { genotype: sorted, label: `${sorted} — a rarer combination; ask a genetic counsellor`, disease: !sorted.includes("A") };
}

/**
 * Chances for each pregnancy. Every pregnancy is an independent 1-in-4 draw:
 * past children tell you nothing about the next one.
 */
export function outcomes(motherGenotype, fatherGenotype) {
  const parents = [motherGenotype, fatherGenotype].map((genotype) => {
    if (!GENOTYPES[genotype]) throw new RangeError(`Unknown genotype: ${genotype}`);
    return GENOTYPES[genotype].alleles;
  });
  const counts = new Map();
  for (const fromMother of parents[0]) {
    for (const fromFather of parents[1]) {
      const { genotype, ...rest } = label([fromMother, fromFather]);
      const seen = counts.get(genotype) ?? { genotype, ...rest, chance: 0 };
      counts.set(genotype, { ...seen, chance: seen.chance + 25 });
    }
  }
  return [...counts.values()].sort((a, b) => b.chance - a.chance || Number(b.disease) - Number(a.disease));
}
