# SickleSense spec (v0.2 draft)

**Problem.** Living with sickle cell means unpredictable pain, confusing test results and, too often, stigma.

**Goal.** One private, free-to-host web app to talk, predict, prevent and understand.

| Tool | What it does | How |
| --- | --- | --- |
| Talk | Judgement-free conversation | The user's own LLM key and a built-in system prompt |
| Predict | 7-day crisis risk and its main drivers | Logistic regression, run in the browser |
| Prevent | Daily steps and questions for a care team | Fixed rules by age, type and treatment |
| Test results | Explains hemoglobin electrophoresis or HPLC | Fixed rules that say "unclear" when unsure |

## Rules

1. **Safety does not depend on an LLM.** `js/safety.js` checks check-ins and chat messages for emergencies first. An emergency replaces the risk score.
2. **No stigma.** The system prompt tells the companion to believe pain and never to mock, blame or stereotype.
3. **Private by design.** There is no server, account, tracking or saved data. Chat goes only to the provider the user picks.
4. **Support, not verdicts.** The app never confirms a diagnosis or changes treatment.

## Known limits

- The model learned from **synthetic data**. Its effects are assumptions set by hand, so its scores say nothing about real accuracy.
- The hemoglobin cut-offs are simplified and do not cover every variant.
- Chat alerts match English phrases. They can miss emergencies or warn when there is none.
- A system prompt guides an LLM but cannot guarantee what it says.

## Before any real use

1. Review by hematology clinicians and people living with sickle cell.
2. Ethically approved, de-identified patient data, split by patient and by time.
3. Calibration checks by age, sex and type, then external validation.
4. Red-team testing of the companion with each supported model.
5. A prospective study and regulatory review.

## Sources to review against

- [NHLBI: Sickle cell disease](https://www.nhlbi.nih.gov/health/sickle-cell-disease)
- [CDC: Sickle cell disease](https://www.cdc.gov/sickle-cell/)
