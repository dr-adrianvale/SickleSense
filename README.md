<img src="assets/banner.svg" alt="SickleSense — open tools for living with sickle cell disease" width="100%">

# SickleSense

Open, private, browser-based tools for sickle cell disease: someone to talk to, an estimate of crisis
risk, a prevention plan, help reading a blood report, a shape detector for sickled cells, and a
simulator of why cells sickle at all.

> **Research prototype. Not medical advice, and not a medical device.** No part of this has been
> tested on patients. In an emergency, call your local emergency number.

[![Tests](https://github.com/dr-adrianvale/SickleSense/actions/workflows/test.yml/badge.svg)](https://github.com/dr-adrianvale/SickleSense/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-A3203F.svg)](LICENSE)

## What it does

| Tool | What it does | How it works |
| --- | --- | --- |
| **Talk** | A judgement-free companion for anything, health or not | Your own AI key; a built-in prompt that forbids stigma and escalates emergencies |
| **Predict** | Pain crisis risk over the next 7 days, with its drivers | Logistic regression, run in the browser |
| **Prevent** | Daily steps and questions for your care team | Rules by age, genotype and treatment |
| **Test results** | Reads a hemoglobin electrophoresis, and flags a blood count | Published patterns, with "unclear" when unsure |
| **Smear vision** | Finds and outlines sickled cells in a smear image | Shape measurement on your device; no upload |
| **Lab** | The real HbS molecule, a sickling simulator, inheritance odds | Crystallographic data and published polymer physics |

Emergency signs are checked in the browser before anything else, so safety never depends on an AI
being available or correct. There is no server, no account, no tracking: your key, your chat and
your images never leave the page.

## Run it

```bash
npm start   # serves the app at http://localhost:8000
npm test    # 14 tests, Node 20 or newer, no dependencies
```

Nothing to install or build. It is plain HTML, CSS and ES modules, with no runtime dependencies.

Open it through a server, not by double-clicking `index.html`: browsers block ES modules on `file://`
addresses. The page says so if you try.

Tested in Chromium. It uses only widely supported APIs and should run in any current browser
(Chrome and Edge 123+, Safari 17.5+, Firefox 120+ for the dark theme; older versions fall back to the
light theme). Reports from other browsers are welcome.

The only Python is for retraining the crisis model:

```bash
pip install -r model/requirements.txt
python model/train.py          # rewrites model/model.json
```

## Architecture

Every tool is a pure module with no DOM access, so each can be tested, reused or replaced on its own.
`js/app.js` is the only file that touches the page.

```text
index.html, style.css      the app shell, four tabs
js/app.js                  wiring: forms in, elements out (the only DOM code)
js/safety.js               emergency rules, shared by the check-in and the chat
js/chat.js                 system prompt, provider adapters, error handling
js/predict.js              runs the crisis model from model/model.json
js/prevent.js              prevention plan
js/diagnose.js             hemoglobin electrophoresis patterns
js/labs.js                 full blood count flags
js/morphology.js           cell segmentation and shape measurement
js/smear.js                synthetic smear generator, for the demo and the tests
js/biophysics.js           polymerization and sickling model
js/inherit.js              inheritance odds
js/structure.js            molecule and cell drawing
data/hbs-structure.json    backbone extracted from PDB 2HBS
model/train.py             synthetic data, training, metrics
tests/                     node --test, no framework
```

## The science, and where it comes from

**The molecule is real data.** The rotating backbone is deoxygenated sickle hemoglobin from
[PDB 2HBS](https://www.rcsb.org/structure/2HBS) (Harrington, Adachi & Royer, *J Mol Biol* 1997, 2.05 Å).
The highlighted contact is measured from those coordinates: the β6 valine sits 6.7 Å from
phenylalanine 85 and 7.7 Å from leucine 88 of the neighbouring molecule. That contact, created by the
sickle mutation, is what chains molecules into fibres.

**The sickling model is physics, not fitting.** A cell sickles only if fibres form faster than it
crosses the vessel:

1. Deoxygenated HbS polymerizes above a solubility limit near 17 g/dL at 37 °C, solution and polymer coexisting ([Eaton & Hofrichter, *Adv Protein Chem* 1990](https://pubmed.ncbi.nlm.nih.gov/2191284/)).
2. The delay before fibres appear falls as roughly the 30th power of concentration over solubility ([Hofrichter, Ross & Eaton, *PNAS* 1974](https://pmc.ncbi.nlm.nih.gov/articles/PMC433999)).
3. Fetal hemoglobin cannot enter the fibre, so it protects.

It reproduces behaviour nobody coded into it: trait never sickles, HbSS sickles in the slow,
low-oxygen spleen, and raising fetal hemoglobin to 30% abolishes sickling, which is why hydroxyurea
helps in life.

**Shape detection needs no training data.** Cells are separated by Otsu's threshold and flood fill,
then measured by the second moments of each blob: how elongated it is, and how much of its enclosing
ellipse it fills. A crescent fills little of its ellipse; a disc fills nearly all of it. Geometry
transfers between microscopes in a way a small trained model does not.

**Measured results.**

| | Result | Baseline |
| --- | --- | --- |
| Crisis model, AUROC on held-out synthetic people | 0.77 | 0.71 (past crises only) |
| Crisis model, Brier score | 0.062 | 0.070 (constant guess) |
| Shape detector on 12 synthetic smears (360+ cells, with noise) | 100% precision, 100% recall | — |

**Read those numbers carefully.** They measure the machinery, not the medicine. The crisis model
learned from simulated people, and the detector was checked against shapes this repository drew
itself. Neither has met a patient.

## Limits, honestly

- **The crisis model is trained on synthetic data.** Its effect sizes are assumptions, so its scores carry no clinical meaning. Real, ethically approved, de-identified patient data is the single biggest upgrade available.
- **Smear vision reports shape, not diagnosis.** Other conditions elongate red cells, overlapping cells confuse any segmenter, and a phone photo is not a laboratory. It is a flag for a human.
- **The sickling simulator's constants are illustrative.** The solubility and the exponent are published; the oxygen curve and the delay scale are reasoned choices, stated in the code.
- **The hemoglobin and blood-count rules are simplified** and do not cover every variant or every cause.
- **Chat emergency detection matches English phrases** and will both miss and over-warn.
- **A system prompt steers an AI; it cannot guarantee what a model says.**

## Why this matters

An estimated 7.74 million people were living with sickle cell disease in 2021, with about 515,000
affected births a year, roughly 80% of them in sub-Saharan Africa
([WHO](https://www.who.int/news-room/fact-sheets/detail/sickle-cell-disease)). Most tools are built
where most patients are not.

## Build on it

Contributions are welcome, especially from clinicians, people living with sickle cell, and anyone
with access to properly consented data. See [CONTRIBUTING.md](CONTRIBUTING.md) for how the code is
laid out and what to hold to, and [SPEC.md](SPEC.md) for the design and what real validation would
take.

The highest-value work, roughly in order: validating the crisis model on real longitudinal data;
testing the detector against expert-labelled smears; calibrating the simulator against measured delay
times; clinical review of every piece of advice; and translation.

## Licence and credits

Code is [MIT licensed](LICENSE), chosen so hospitals, researchers and companies can all reuse it
without friction. Structural coordinates come from the RCSB Protein Data Bank, which places them in
the public domain; cite the original paper if you reuse them. Nothing here was derived from patient
data.
