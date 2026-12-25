# SickleSense spec (v0.4 draft)

**Problem.** Living with sickle cell means unpredictable pain, confusing test results and, too often, stigma.

**Goal.** One private, free-to-host web app to talk, predict, prevent and understand.

| Tool | What it does | How |
| --- | --- | --- |
| Talk | Judgement-free conversation | The user's own LLM key and a built-in system prompt |
| Predict | 7-day crisis risk and its main drivers | Logistic regression, run in the browser |
| Prevent | Daily steps and questions for a care team | Fixed rules by age, type and treatment |
| Test results | Explains hemoglobin electrophoresis or HPLC | Fixed rules that say "unclear" when unsure |
| Smear vision | Finds and outlines sickled cells in an image | Otsu threshold, flood fill, second-moment shape metrics |
| Lab | The molecule, the sickling mechanism and inheritance | Measured PDB coordinates and published polymerization physics |

## Rules

1. **Safety does not depend on an LLM.** `js/safety.js` checks check-ins and chat messages for emergencies first. An emergency replaces the risk score.
2. **No stigma.** The system prompt tells the companion to believe pain and never to mock, blame or stereotype.
3. **Private by design.** There is no server, account, tracking or saved data. Chat goes only to the provider the user picks.
4. **Support, not verdicts.** The app never confirms a diagnosis or changes treatment.

## The Lab's model

Sickling is modelled from first principles rather than fitted to data, so each step can be checked
against the literature:

1. **Who can join a fibre.** Each hemoglobin type carries a weight (HbS 1.0, HbC 0.5, HbA 0.2, HbF 0).
   This is why HbF protects and why HbSC behaves more mildly than HbSS.
2. **Supersaturation.** Fibres form only when the fibre-joining hemoglobin exceeds its solubility,
   about 17 g/dL deoxygenated at 37 °C, rising steeply as the cell takes up oxygen.
3. **How much fibre.** Two coexisting phases: solution at the solubility limit, polymer at about 69 g/dL.
4. **Whether it matters.** The delay before fibres appear falls as the 30th power of supersaturation.
   A cell sickles only if that delay is shorter than its transit through the vessel.

The exponent and solubility are published; the weights, the oxygen curve and the delay scale are
illustrative choices, stated in the code. A calibration against measured delay times would be the
first real improvement.

## Shape detection

Cells are separated by Otsu's threshold and four-connected flood fill. Each blob is measured by its
second moments, giving the two axes of a best-fit ellipse, and is flagged when it is at least 1.9
times longer than wide, or fills no more than 74% of that ellipse. Cells touching the border are
counted but not judged, because their shape is cut off.

No training data is used, so there is nothing to overfit and nothing to license; the trade is that
the detector cannot tell a sickled cell from any other elongated one. On 12 noisy synthetic smears
(360+ cells) it reaches 100% precision and recall, which tests the implementation and says nothing
about real slides.

## Known limits

- The model learned from **synthetic data**. Its effects are assumptions set by hand, so its scores say nothing about real accuracy.
- The Lab's sickling numbers are illustrative physics, not measurements, and the genotype hemoglobin percentages are typical values.
- Shape detection is geometry, not diagnosis: overlapping cells, other elongating conditions and poor focus all defeat it.
- The structure viewer shows an alpha-carbon backbone of one crystal form, not a fibre.
- The hemoglobin cut-offs are simplified and do not cover every variant.
- Chat alerts match English phrases. They can miss emergencies or warn when there is none.
- A system prompt guides an LLM but cannot guarantee what it says.

## Before any real use

1. Review by hematology clinicians and people living with sickle cell.
2. Ethically approved, de-identified patient data, split by patient and by time.
3. Calibration checks by age, sex and type, then external validation.
   Expert-labelled smear images for the shape detector, with inter-rater agreement reported.
4. Red-team testing of the companion with each supported model.
5. A prospective study and regulatory review.

## Sources to review against

- [NHLBI: Sickle cell disease](https://www.nhlbi.nih.gov/health/sickle-cell-disease)
- [CDC: Sickle cell disease](https://www.cdc.gov/sickle-cell/)
- [PDB 2HBS: deoxyhemoglobin S at 2.05 A](https://www.rcsb.org/structure/2HBS)
- [Hofrichter, Ross & Eaton, PNAS 1974: kinetics of HbS gelation](https://pmc.ncbi.nlm.nih.gov/articles/PMC433999)
- [WHO sickle-cell disease fact sheet](https://www.who.int/news-room/fact-sheets/detail/sickle-cell-disease)
