# SickleSense spec (v0.1 draft)

**Problem.** Pain crises (vaso-occlusive crises) are a leading reason people with sickle cell disease need hospital care, and they often feel unpredictable.

**Goal.** Estimate the chance of a crisis in the next 7 days for a person *already diagnosed*, and show what drives the estimate.

**Not in scope.** Diagnosing sickle cell disease, predicting inheritance, or recommending treatment.

## Design

| Part | Choice | Why |
| --- | --- | --- |
| Input | 10 values: history, labs, daily check-in | Small enough to collect |
| Model | Logistic regression | Every estimate can be explained |
| Safety | Red-flag rules run before the model | A low score must never mask an emergency |
| Output | Risk, top drivers, red flags | Readable by a person |

Red flags: temperature of 38.5 °C or more, chest pain, trouble breathing, or a stroke sign. Any one of these returns "seek urgent care now" and no score.

## Data

v0.1 uses **synthetic data only**. The effect directions and sizes in `simulate()` are hand-set assumptions, not estimates from patients. The metrics therefore show that the pipeline works, not that it predicts real crises.

## Before any real use

1. Clinician review of the inputs, red flags and wording.
2. Ethically approved, de-identified patient data, split by patient and by time.
3. Calibration checks overall and by age, sex and genotype.
4. External validation, then a prospective study and regulatory review.
