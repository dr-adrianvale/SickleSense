# SickleSense

A private companion for people living with sickle cell: talk, predict, prevent, understand your test results, and see what is happening inside the cell.

> **Research and education project. Not medical advice, and not a medical device.** The crisis model is trained on synthetic data and has never been tested on patients. In an emergency, call your local emergency number.

| | |
| --- | --- |
| **Talk** | A judgement-free chat that uses your own AI key (Anthropic or any OpenAI-compatible API) |
| **Predict** | An explainable estimate of pain crisis risk over the next 7 days |
| **Prevent** | Daily steps and questions to take to your care team |
| **Test results** | A plain-language reading of a hemoglobin electrophoresis or HPLC report |
| **Lab** | The measured structure of sickle hemoglobin, a sickling simulator, and inheritance odds |

Emergency signs are checked in the browser first, without relying on the AI. There is no server, account or tracking; your key and your chat are never saved.

## Inside the cell

The Lab tab is built on published science rather than decoration.

**The molecule.** A rotating alpha-carbon backbone of deoxygenated sickle hemoglobin, taken from
[PDB entry 2HBS](https://www.rcsb.org/structure/2HBS) (Harrington, Adachi & Royer, *J Mol Biol* 1997, 2.05 Å).
The viewer highlights a contact measured from those coordinates: the β6 valine of one molecule sits
6.7 Å from phenylalanine 85 and 7.7 Å from leucine 88 of the next. That single sticky contact, created
by the sickle mutation, is what links molecules into fibres.

**Why a cell sickles.** A physical model, not a fitted one, from three published findings:

1. Deoxygenated HbS polymerizes only above a solubility limit of about 17 g/dL at 37 °C, with solution and polymer coexisting ([Eaton & Hofrichter, *Adv Protein Chem* 1990](https://pubmed.ncbi.nlm.nih.gov/2191284/)).
2. The delay before fibres appear falls as roughly the 30th power of concentration over solubility ([Hofrichter, Ross & Eaton, *PNAS* 1974](https://pmc.ncbi.nlm.nih.gov/articles/PMC433999)).
3. A cell that crosses a vessel faster than that delay escapes without sickling.

Fetal hemoglobin and HbA cannot enter the fibre, which is why the simulator shows raised HbF
protecting a cell with HbSS, and why hydroxyurea, which raises it, helps people in real life.

**Inheritance.** Standard Punnett-square odds over the beta-globin alleles A, S, C and beta-thalassemia.

The constants in the simulator are illustrative and the genotype hemoglobin percentages are typical
values, not measurements. The Lab explains the mechanism; it says nothing about any individual.

## Run it

```bash
npm start   # then open http://localhost:8000
npm test
```

Nothing to install or build: it is plain HTML, CSS and ES modules. Node 22 runs the tests, Python 3 the local server.

To retrain the crisis model:

```bash
pip install -r model/requirements.txt
python model/train.py
```

## Layout

```text
index.html, style.css   the app
js/safety.js            emergency rules shared by every tool
js/chat.js              system prompt and AI providers
js/predict.js           runs the crisis model
js/prevent.js           prevention plan
js/diagnose.js          hemoglobin patterns
js/biophysics.js        polymerization and sickling model
js/inherit.js           inheritance odds
js/structure.js         molecule and cell drawing
data/hbs-structure.json backbone extracted from PDB 2HBS
model/train.py          synthetic data and training, writes model.json
tests/                  node --test
```

## Crisis model, on held-out synthetic people

| | SickleSense | Baseline |
| --- | --- | --- |
| AUROC (higher is better) | 0.77 | 0.71 (past crises only) |
| Brier score (lower is better) | 0.062 | 0.070 (constant guess) |

These show that the pipeline works, **not** that it predicts real crises.

## Scale of the problem

An estimated 7.74 million people were living with sickle cell disease in 2021, with about 515,000
affected births a year, around 80% of them in sub-Saharan Africa
([WHO fact sheet](https://www.who.int/news-room/fact-sheets/detail/sickle-cell-disease)).

See [SPEC.md](SPEC.md) for the design, the limits and what real validation would take.

## Credits and licence

Code is MIT licensed (see [LICENSE](LICENSE)). Structural coordinates come from the RCSB Protein Data
Bank, which places them in the public domain; please cite the original paper if you reuse them.
