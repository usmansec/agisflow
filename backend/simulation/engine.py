"""Build fictional traces from fixed scenario rules."""
import json
import re
from pathlib import Path
from urllib.parse import quote

DIRECTORY = Path(__file__).parent / "scenarios"
SCENARIOS = {
    key: json.loads((DIRECTORY / f"{key}.json").read_text())
    for key in ("sqli", "xss", "idor")
}


def matches_pattern(scenario_id: str, payload: str) -> bool:
    if scenario_id == "sqli":
        return ("'" in payload or '"' in payload) and bool(re.search(r"\bor\b", payload, re.I))
    if scenario_id == "xss":
        return bool(re.search(r"<script(?:\s|>)", payload, re.I))
    order = re.fullmatch(r"/orders/(\d+)/?", payload.strip())
    return bool(order and order[1] != "101")


def simulate(scenario_id: str, defenses: dict[str, bool], payload: str | None = None) -> dict:
    scenario = SCENARIOS[scenario_id]
    if payload is None:
        payload = scenario["sample_payload"]
    attack = matches_pattern(scenario_id, payload)
    defense = None
    rows = []
    steps = []
    host = "Host: lab.example.invalid"
    if scenario_id == "sqli":
        request = f"GET /demo/search?q={quote(payload, safe='')} HTTP/1.1\n{host}"
    elif scenario_id == "xss":
        body = json.dumps({"comment": payload}, ensure_ascii=False)
        request = f"POST /demo/comments HTTP/1.1\n{host}\nContent-Type: application/json\n\n{body}"
    else:
        request = f"GET {quote(payload, safe='/')} HTTP/1.1\n{host}"

    def visit(node: str, status: str, message: str, response: str = "Pending") -> None:
        steps.append({
            "node": node, "status": status, "message": message,
            "http": {"request": request, "response": response},
            "log": f"[demo] {node} | {message}",
        })

    visit("client", "suspicious" if attack else "safe",
          "The browser sends input that matches this lesson’s attack pattern." if attack else
          "The browser sends an input that does not match this lesson’s attack pattern.")
    if not attack:
        visit("gateway", "safe", "The gateway lets the request through because it sees ordinary input.")
        visit("backend", "safe", "The app sends the ordinary request to the demo database.")
        visit("database", "safe", "The database finishes the request and returns an ordinary reply.", "200 OK")
        visit("client", "safe", "The browser receives the reply. No private data was exposed.", "200 OK")
    elif "waf" in scenario["defenses"] and defenses.get("waf"):
        defense = "WAF"
        visit("gateway", "blocked", "The firewall recognizes the attack pattern and stops the packet before it reaches the app.", "403 Forbidden")
    else:
        visit("gateway", "safe", "The gateway passes the request to the app because there is no gateway check for this run.")
        if scenario_id == "sqli":
            visit("backend", "safe", "The app sends the search to the database to look for matching records.")
            if defenses.get("parameterized"):
                defense = "Parameterized Queries"
                visit("database", "safe", "The database treats the whole search as a value, so its words cannot change the query.", "200 OK · No matches")
            else:
                rows = ["Fern", "Maple"]
                visit("database", "compromised", "The search changes the demo query because the app mixed input with instructions. Two private rows leave the database.", "200 OK · Demo rows: Fern, Maple")
        elif scenario_id == "idor":
            if defenses.get("rbac"):
                defense = "RBAC"
                visit("backend", "blocked", "The order belongs to Rowan. The ownership check stops Mira from reading it.", "403 Forbidden")
            else:
                visit("backend", "suspicious", "The app accepts the order number without checking whether Mira owns it.")
                rows = ["Rowan: notebook"]
                visit("database", "safe", "The database returns the requested fictional order.")
                visit("backend", "compromised", "Returned Rowan’s order to Mira.", "200 OK · Rowan: demo notebook")
        else:
            visit("backend", "safe", "The app sends the comment to storage so other readers can see it later.")
            visit("database", "suspicious", "The database saves the comment exactly as entered. Displaying it later is the risky step.", "201 Created")
            request = f"GET /demo/comments HTTP/1.1\n{host}"
            visit("backend", "safe", "A reader opens the page, so the app fetches the saved comment for display.")
            visit("gateway", "safe", "Forwarded the comment page.", "200 OK")
            if defenses.get("output_encoding"):
                defense = "Output Encoding"
                visit("client", "safe", "Output encoding makes the browser display the comment as ordinary text.", "200 OK · Encoded comment")
            else:
                visit("client", "compromised", "Script ran (simulated). Fake stolen cookie: DEMO-ONLY.",
                      "200 OK · Fictional script marker")

    outcome = steps[-1]["status"]
    if attack and outcome == "safe" and steps[-1]["node"] != "client":
        visit("client", "safe", "The search returns to the browser without exposing other records.", "200 OK")
    if rows:
        visit("client", "compromised", "The browser receives private demo data: " + ", ".join(rows), "200 OK")
    return {"scenario": scenario_id, "outcome": outcome, "steps": steps, "attack": attack,
            "defense": defense, "rows": rows, "lesson": scenario["lesson"]}
