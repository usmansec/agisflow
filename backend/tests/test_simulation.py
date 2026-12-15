from itertools import product

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.deps import get_current_user
from simulation.engine import simulate


@pytest.mark.parametrize("scenario", ["sqli", "xss", "idor"])
@pytest.mark.parametrize("flags", list(product((False, True), repeat=4)))
def test_defenses(scenario, flags):
    waf, parameterized, encoding, rbac = flags
    defenses = dict(zip(("waf", "parameterized", "output_encoding", "rbac"), flags))
    result = simulate(scenario, defenses)
    if scenario == "idor":
        expected = "blocked" if rbac else "compromised"
        end = "backend" if rbac else "client"
    elif waf:
        expected, end = "blocked", "gateway"
    elif scenario == "sqli":
        expected, end = "safe" if parameterized else "compromised", "client"
    else:
        expected, end = "safe" if encoding else "compromised", "client"
    assert result["scenario"] == scenario
    assert result["outcome"] == expected
    assert result["steps"][-1]["node"] == end
    for step in result["steps"]:
        assert step["message"] and step["log"]
        assert step["http"]["request"] and step["http"]["response"]


@pytest.mark.parametrize("method,path", [("GET", "/api/scenarios"), ("GET", "/api/scenarios/xss"),
                                         ("POST", "/api/simulate")])
def test_login_required(method, path, monkeypatch):
    monkeypatch.setenv("SECRET_KEY", "test-only-signing-key-for-fictional-accounts")
    client = TestClient(app)
    assert client.request(method, path, json={"scenario_id": "xss", "defenses": {}}).status_code == 401


def test_api(monkeypatch):
    monkeypatch.setitem(app.dependency_overrides, get_current_user, lambda: object())
    client = TestClient(app)
    scenarios = client.get("/api/scenarios").json()
    assert len(scenarios) == 3
    for scenario in scenarios:
        assert client.get("/api/scenarios/" + scenario["id"]).json() == scenario
        assert scenario["code_samples"]["fixed"]
    body = {"scenario_id": "xss", "defenses": {"waf": True}}
    assert client.post("/api/simulate", json=body).json()["outcome"] == "blocked"
    assert client.post("/api/simulate", json=body | {"defenses": {"waf": "yes"}}).status_code == 422
    assert client.post("/api/simulate", json=body | {"scenario_id": "unknown"}).status_code == 404
    assert client.get("/api/scenarios/unknown").status_code == 404


@pytest.mark.parametrize("scenario,payload", [("sqli", "Fern"), ("xss", "<b>hello</b>"), ("idor", "/orders/101")])
@pytest.mark.parametrize("flags", list(product((False, True), repeat=4)))
def test_normal_input(scenario, payload, flags):
    defenses = dict(zip(("waf", "parameterized", "output_encoding", "rbac"), flags))
    result = simulate(scenario, defenses, payload)
    assert not result["attack"] and result["outcome"] == "safe"
    assert {step["node"] for step in result["steps"]} == {"client", "gateway", "backend", "database"}
    assert all(step["status"] == "safe" for step in result["steps"])


@pytest.mark.parametrize("scenario,payload", [("sqli", "' Or sample"), ("xss", "<SCRIPT >demo</SCRIPT>"),
                                               ("idor", "/orders/207")])
def test_custom_input(scenario, payload):
    assert simulate(scenario, {}, payload)["attack"]


@pytest.mark.parametrize("scenario_id", ["sqli", "xss", "idor"])
def test_analysis_metadata_and_request(scenario_id):
    from simulation.engine import SCENARIOS

    scenario = SCENARIOS[scenario_id]
    for part in scenario["payload_parts"]:
        assert part["text"] in scenario["sample_payload"] and part["explanation"]
    trace = simulate(scenario_id, {}, scenario["normal_input"])
    request = trace["steps"][0]["http"]["request"]
    assert "HTTP/1.1" in request and "Host: lab.example.invalid" in request
    assert scenario["normal_input"] in request
