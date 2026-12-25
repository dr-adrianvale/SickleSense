"""Train the SickleSense crisis model on synthetic people and write model.json.

The web app reads model.json, so inputs, limits and weights are defined only here.
"""
import json
from pathlib import Path

MODEL = Path(__file__).with_name("model.json")


def number(label, low, high, step, default):
    return {"label": label, "min": low, "max": high, "step": step, "default": default}


def yes_no(label):
    return {"label": label, "min": 0, "max": 1, "binary": True, "default": 0}


FEATURES = {
    "age": number("Age (years)", 1, 100, 1, 25),
    "severe_genotype": yes_no("HbSS or HbS/beta-zero type"),
    "crises_12m": number("Crises in the last 12 months", 0, 50, 1, 1),
    "hbf_pct": number("Fetal hemoglobin (%)", 0, 50, 0.1, 6),
    "hemoglobin": number("Hemoglobin (g/dL)", 3, 20, 0.1, 9),
    "wbc": number("White cell count (10^9/L)", 1, 60, 0.1, 10),
    "hydroxyurea": yes_no("Taking hydroxyurea"),
    "pain": number("Pain today (0-10)", 0, 10, 1, 1),
    "sleep_hours": number("Sleep last night (hours)", 0, 24, 0.5, 7),
    "fluids_l": number("Fluids yesterday (litres)", 0, 10, 0.1, 1.8),
}


def simulate(n=20000, seed=7):
    """Synthetic people. Every number here is an assumption, not a clinical finding."""
    import numpy as np

    r = np.random.default_rng(seed)
    severe = r.binomial(1, 0.65, n)
    hydroxyurea = r.binomial(1, 0.25 + 0.3 * severe)
    frailty = r.normal(0, 0.6, n)  # unmeasured, so the model cannot be perfect
    hbf = np.clip(r.gamma(3, 2, n) + 6 * hydroxyurea, 0, 40)
    x = {
        "age": r.uniform(2, 65, n),
        "severe_genotype": severe,
        "crises_12m": np.clip(r.poisson(np.exp(0.3 + 0.5 * severe - 0.03 * hbf + frailty)), 0, 50),
        "hbf_pct": hbf,
        "hemoglobin": np.clip(r.normal(10.8 - 2.2 * severe + 0.6 * hydroxyurea, 1.2), 4, 16),
        "wbc": np.clip(r.normal(9 + 2.5 * severe - 2 * hydroxyurea, 2.5), 2, 30),
        "hydroxyurea": hydroxyurea,
        "pain": np.clip(r.poisson(1.5 * np.exp(0.4 * frailty)), 0, 10),
        "sleep_hours": np.clip(r.normal(7, 1.5, n), 0, 14),
        "fluids_l": np.clip(r.normal(1.8, 0.6, n), 0.2, 5),
    }
    logit = (
        -3.6 + 0.3 * severe + 0.2 * x["crises_12m"] - 0.04 * hbf + 0.05 * (x["wbc"] - 10)
        - 0.2 * hydroxyurea + 0.3 * x["pain"] - 0.15 * (x["sleep_hours"] - 7)
        - 0.4 * (x["fluids_l"] - 1.8) + frailty
    )
    y = r.binomial(1, 1 / (1 + np.exp(-logit)))
    return np.column_stack([x[name] for name in FEATURES]), y


def train():
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import brier_score_loss, roc_auc_score
    from sklearn.model_selection import train_test_split
    from sklearn.preprocessing import StandardScaler

    x, y = simulate()  # one row per person, so no one is in both sets
    xtr, xte, ytr, yte = train_test_split(x, y, test_size=0.25, stratify=y, random_state=7)
    scaler = StandardScaler().fit(xtr)
    clf = LogisticRegression().fit(scaler.transform(xtr), ytr)
    p = clf.predict_proba(scaler.transform(xte))[:, 1]
    named = lambda values: dict(zip(FEATURES, map(float, values)))
    return {
        "data": "synthetic",
        "features": FEATURES,
        "intercept": float(clf.intercept_[0]),
        "coef": named(clf.coef_[0]),
        "mean": named(scaler.mean_),
        "scale": named(scaler.scale_),
        "metrics": {
            "event_rate": float(ytr.mean()),
            "auroc": float(roc_auc_score(yte, p)),
            "auroc_past_crises_only": float(roc_auc_score(yte, xte[:, list(FEATURES).index("crises_12m")])),
            "brier": float(brier_score_loss(yte, p)),
            "brier_constant_guess": float(((yte - ytr.mean()) ** 2).mean()),
        },
    }


if __name__ == "__main__":
    model = train()
    MODEL.write_text(json.dumps(model, indent=2) + "\n")
    print(json.dumps(model["metrics"], indent=2))
