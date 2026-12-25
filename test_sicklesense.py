import json
from pathlib import Path

import pytest

from sicklesense import MODEL, predict, train

EXAMPLE = json.loads(Path(__file__).with_name("example.json").read_text())


def test_risk_moves_the_right_way():
    better = {**EXAMPLE, "crises_12m": 0, "pain": 0, "fluids_l": 2.5}
    assert 0 < predict(better)["risk_7d"] < predict(EXAMPLE)["risk_7d"] < 1


@pytest.mark.parametrize("flag", [{"temperature_c": 38.5}, {"chest_pain": True},
                                  {"trouble_breathing": True}, {"stroke_signs": True}])
def test_red_flags_override_the_score(flag):
    result = predict({**EXAMPLE, **flag})
    assert result["risk_7d"] is None and result["red_flags"]


@pytest.mark.parametrize("bad", [{"hemoglobin": 84}, {"pain": "4"}, {"hydroxyurea": 0.5},
                                 {"temperature_c": None}, {"chest_pain": None}, {"wbc": float("nan")}])
def test_bad_input_is_rejected(bad):
    with pytest.raises(ValueError):
        predict({**EXAMPLE, **bad})


def test_saved_model_matches_training_code_and_beats_baselines():
    fresh, saved = train(), json.loads(MODEL.read_text())
    assert fresh["coef"] == pytest.approx(saved["coef"], abs=1e-3)
    m = fresh["metrics"]
    assert m["auroc"] > m["auroc_past_crises_only"] and m["brier"] < m["brier_constant_guess"]
