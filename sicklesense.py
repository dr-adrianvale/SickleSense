"""SickleSense: explainable 7-day pain crisis risk. Research draft, not medical advice.

python sicklesense.py train
python sicklesense.py predict example.json
"""
import json
import math
import sys
from pathlib import Path

MODEL = Path(__file__).with_name("model.json")

# name: (min, max, label)
FEATURES = {
    "age": (0, 100, "Age (years)"),
    "severe_genotype": (0, 1, "HbSS or HbS/beta-zero genotype"),
    "crises_12m": (0, 50, "Crises in the last 12 months"),
    "hbf_pct": (0, 50, "Fetal hemoglobin (%)"),
    "hemoglobin": (3, 20, "Hemoglobin (g/dL)"),
    "wbc": (1, 60, "White cell count (10^9/L)"),
    "hydroxyurea": (0, 1, "Taking hydroxyurea"),
    "pain": (0, 10, "Pain today (0-10)"),
    "sleep_hours": (0, 24, "Sleep last night (hours)"),
    "fluids_l": (0, 10, "Fluids yesterday (litres)"),
}
BINARY = {"severe_genotype", "hydroxyurea"}
SYMPTOMS = {
    "chest_pain": "Chest pain",
    "trouble_breathing": "Trouble breathing",
    "stroke_signs": "Stroke sign (face droop, weakness, trouble speaking)",
}


def _number(data, name, low, high):
    value = data.get(name)
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not low <= value <= high:
        raise ValueError(f"{name} must be a number from {low} to {high}")
    return value


def red_flags(data):
    """Emergency checks. Missing answers are errors, never assumed safe."""
    flags = []
    if _number(data, "temperature_c", 30, 45) >= 38.5:
        flags.append("Fever of 38.5 °C or more")
    for name, label in SYMPTOMS.items():
        if not isinstance(data.get(name), bool):
            raise ValueError(f"{name} must be true or false")
        if data[name]:
            flags.append(label)
    return flags


def predict(data, model=None):
    flags = red_flags(data)
    if flags:
        return {"action": "Seek urgent care now", "red_flags": flags, "risk_7d": None}

    model = model or json.loads(MODEL.read_text())
    effects = {}
    for name, (low, high, _) in FEATURES.items():
        value = _number(data, name, low, high)
        if name in BINARY and value not in (0, 1):
            raise ValueError(f"{name} must be 0 or 1")
        effects[name] = model["coef"][name] * (value - model["mean"][name]) / model["scale"][name]
    risk = 1 / (1 + math.exp(-(model["intercept"] + sum(effects.values()))))
    top = sorted(effects, key=lambda n: abs(effects[n]), reverse=True)[:3]
    return {
        "risk_7d": round(risk, 3),
        "average_risk": round(model["metrics"]["event_rate"], 3),
        "drivers": [f"{FEATURES[n][2]}: {'raises' if effects[n] > 0 else 'lowers'} risk" for n in top],
        "red_flags": [],
        "note": "Trained on synthetic data. Not medical advice.",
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


def main(args):
    if args == ["train"]:
        model = train()
        MODEL.write_text(json.dumps(model, indent=2) + "\n")
        print(json.dumps(model["metrics"], indent=2))
    elif len(args) == 2 and args[0] == "predict":
        try:
            print(json.dumps(predict(json.loads(Path(args[1]).read_text())), indent=2, ensure_ascii=False))
        except (OSError, ValueError) as error:
            sys.exit(f"Error: {error}")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
