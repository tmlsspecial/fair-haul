"""A stand-in for the FMCSA Company Census File, for LOCAL checks only (this machine cannot reach the real one).

It answers the same requests the app sends to https://data.transportation.gov/resource/az4n-8mr2.json:
the `dot_number` lookup, and `$where` searches by name, docket number or bare number, with `$order` and `$limit`.
The rows are a small sample. Field names, capitals and number formats copy the real file as it was on Nov 29, 2026.

Run on its own:  python3 fmcsa_stub.py [port]
Control (for tests):  /_control?mode=up|down|slow     /_log (requests seen so far)   /_reset
"""
import json
import re
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse


def row(dot, name, city, state, status="A", units="1", dba=None, d1=None, d2=None, d3=None):
    r = {"dot_number": str(dot), "legal_name": name, "phy_city": city, "phy_state": state, "status_code": status, "carrier_operation": "A"}
    if units is not None:
        r["power_units"] = str(units)
    if dba:
        r["dba_name"] = dba
    for i, d in enumerate((d1, d2, d3), start=1):
        if d:
            r[f"docket{i}prefix"], r[f"docket{i}"] = d.split()
    return r


ROWS = [
    row(53467, "WERNER ENTERPRISES INC", "OMAHA", "NE", units=9863, d1="MC 138328"),
    row(1054507, "WERNER ENTERPRISES CANADA CORPORATION", "MILTON", "ON", units=1, d1="MC 441401"),
    row(5965315, "WERNER ENTERPRISES LLC", "BATON ROUGE", "LA", units=None),  # no fleet size on file
    row(3483348, "WERNER ENTERPRISES INC AND SUBSIDIARIES", "NASHVILLE", "TN", status="I", units=1, d1="MC 1143994"),
    row(3687357, "PAGNALI TRANS INC", "ORLAND PARK", "IL", units=33, d1="MC 1285010"),
    row(1285010, "MORGAN TRANSPORT", "O'FALLON", "MO", units=2),  # its USDOT number is another carrier's MC number
    row(80806, "J B HUNT TRANSPORT INC", "LOWELL", "AR", units=13150, d1="MC 135797"),
    row(999001, "HUNT BROTHERS HAULING", "ST. LOUIS", "MO", units=4, dba="NONE"),
    row(54283, "SWIFT TRANSPORTATION CO OF ARIZONA LLC", "PHOENIX", "AZ", units=15417, dba="SWIFT TRANSPORTATION", d1="MC 136818"),
    row(
        999002,
        "INTERNATIONAL TRANSCONTINENTAL REFRIGERATED EXPRESS LOGISTICS AND DISTRIBUTION SERVICES OF NORTH AMERICA LLC",
        "RANCHO SANTA MARGARITA",
        "CA",
        units=120,
        dba="ITRELDS NORTH AMERICA REFRIGERATED EXPRESS",
        d1="MC 700001",
        d2="FF 22334",
    ),
] + [row(998000 + i, f"KEYSTONE FREIGHTWAYS {i}", "PITTSBURGH", "PA", units=5 * i, d1=f"MC {810000 + i}") for i in range(1, 15)]

state = {"mode": "up", "log": []}


def matches(r, where):
    """Evaluate the few shapes of SoQL the app writes. Anything else is a 400, like a bad query on the real service."""
    expr = where
    expr = re.sub(r"(\w+) like '%((?:[^']|'')*)%'", lambda m: repr(m.group(2).replace("''", "'") in r.get(m.group(1), "")), expr)
    expr = re.sub(r"dot_number=(\d+)", lambda m: repr(r["dot_number"] == m.group(1)), expr)
    expr = re.sub(r"(\w+)='((?:[^']|'')*)'", lambda m: repr(r.get(m.group(1)) == m.group(2).replace("''", "'")), expr)
    expr = expr.replace(" AND ", " and ").replace(" OR ", " or ")
    if not re.fullmatch(r"[TrueFals andor()]+", expr):
        raise ValueError(f"unsupported where: {where}")
    return eval(expr, {"__builtins__": {}}, {})  # noqa: S307 - only True/False/and/or/() can reach this


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        url = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        if url.path == "/_control":
            state["mode"] = q.get("mode", "up")
            return self.send(200, {"mode": state["mode"]})
        if url.path == "/_log":
            return self.send(200, state["log"])
        if url.path == "/_reset":
            state["log"].clear()
            state["mode"] = "up"
            return self.send(200, {})
        state["log"].append(q)
        if state["mode"] == "down":
            return self.send(503, {"error": True, "message": "stand-in is down"})
        if state["mode"] == "slow":
            time.sleep(1.5)
        try:
            rows = ROWS
            if "dot_number" in q:
                rows = [r for r in rows if r["dot_number"] == q["dot_number"]]
            if "$where" in q:
                rows = [r for r in rows if matches(r, q["$where"])]
            if q.get("$order") == "status_code ASC, power_units::number DESC":
                # Like the real service: a missing fleet size sorts ahead of every number.
                rows = sorted(rows, key=lambda r: (r["status_code"], 0 if "power_units" not in r else 1, -int(r.get("power_units", 0))))
            elif "$order" in q:
                raise ValueError(f"unsupported order: {q['$order']}")
            rows = rows[: int(q.get("$limit", 1000))]
            if "$select" in q:
                keep = q["$select"].split(",")
                rows = [{k: v for k, v in r.items() if k in keep} for r in rows]
            self.send(200, rows)
        except Exception as e:  # noqa: BLE001
            self.send(400, {"error": True, "message": str(e)})


def serve(port: int) -> ThreadingHTTPServer:
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 3199
    serve(port)
    print(f"FMCSA stand-in on http://127.0.0.1:{port}/census.json")
    while True:
        time.sleep(3600)
