# SickleSense

A private companion for people living with sickle cell: talk, predict, prevent and understand.

> **Research draft, not medical advice.** The prediction model is trained on synthetic data and has never been tested on patients. In an emergency, call your local emergency number.

| | |
| --- | --- |
| **Talk** | A judgement-free chat that uses your own AI key (Anthropic or any OpenAI-compatible API) |
| **Predict** | An explainable estimate of pain crisis risk over the next 7 days |
| **Prevent** | Daily steps and questions to take to your care team |
| **Test results** | A plain-language reading of a hemoglobin electrophoresis or HPLC report |

Emergency signs are checked in the browser first, without relying on the AI. There is no server or tracking, and your key and chat are never saved.

## Run it

```bash
npm start   # then open http://localhost:8000
npm test
```

There is nothing to install or build. You need Node 22 for the tests and Python 3 for the local server.

To retrain the model:

```bash
pip install -r model/requirements.txt
python model/train.py
```

## Layout

```text
index.html, style.css   the app
js/safety.js            emergency rules shared by every tool
js/chat.js              system prompt and AI providers
js/predict.js           runs the model
js/prevent.js           prevention plan
js/diagnose.js          hemoglobin patterns
model/train.py          synthetic data and training, writes model.json
```

## Model results on held-out synthetic people

| | SickleSense | Baseline |
| --- | --- | --- |
| AUROC (higher is better) | 0.77 | 0.71 (past crises only) |
| Brier score (lower is better) | 0.062 | 0.070 (constant guess) |

These show that the pipeline works, **not** that it predicts real crises. See [SPEC.md](SPEC.md) for the design, limits and next steps.
