# SickleSense

Explainable AI that estimates the risk of a sickle cell pain crisis in the next 7 days.

> **Research draft, not medical advice.** The model is trained on synthetic data and has never been tested on patients. Do not use it for care decisions. In an emergency, contact emergency services.

## Try it

```bash
pip install -r requirements.txt
python sicklesense.py predict example.json
python sicklesense.py train   # rebuild model.json
python -m pytest
```

The output gives the risk, the average risk, and the three biggest drivers. Emergency signs such as fever or chest pain skip the score and return "Seek urgent care now".

## Results on held-out synthetic people

| | SickleSense | Baseline |
| --- | --- | --- |
| AUROC (higher is better) | 0.77 | 0.71 (past crises only) |
| Brier score (lower is better) | 0.062 | 0.070 (constant guess) |

These show that the pipeline works, **not** that it predicts real crises. The simulated effects are assumptions set by hand.

See [SPEC.md](SPEC.md) for the design, limits and the steps needed before any real use.
