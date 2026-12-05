"""GST desk API.

Chalao:  .venv/Scripts/python -m uvicorn main:app --port 8000
Kholo:   http://127.0.0.1:8000
Login:   admin / admin
"""

import secrets
from datetime import date
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

app = FastAPI()
DIST_DIR = Path("frontend/dist")
ASSETS_DIR = DIST_DIR / "assets"
if ASSETS_DIR.is_dir():
    app.mount("/assets", StaticFiles(directory=ASSETS_DIR), name="assets")

ADMIN_USER = "admin"
ADMIN_PASS = "admin"
sessions = set()

# Sample. Baad mein yahi list Google Sheet se aayegi.
rows = [
    {"company": "Sharma Traders", "phone": "919811110001", "gstin": "07AABCS1429B1ZX", "lastOut": "", "lastIn": "", "file": ""},
    {"company": "Mehta Textiles", "phone": "919811110002", "gstin": "24AABCM8891Q1Z2", "lastOut": "", "lastIn": "", "file": ""},
    {"company": "Kapoor & Sons", "phone": "919811110003", "gstin": "09AAGCK2210P1ZV", "lastOut": "24 Nov 11:10", "lastIn": "", "file": ""},
    {"company": "Gupta Kirana", "phone": "919811110004", "gstin": "08AAHPG1002R1Z8", "lastOut": "23 Nov 16:02", "lastIn": "voice note", "file": "https://drive.google.com/file/d/dummy"},
    {"company": "Reddy Pharma", "phone": "919811110005", "gstin": "36AABCR3344M1Z1", "lastOut": "20 Nov 09:40", "lastIn": "GSTR-1.pdf", "file": "https://drive.google.com/file/d/dummy"},
    {"company": "Iyer Exports", "phone": "919811110006", "gstin": "33AADCI5521L1Z6", "lastOut": "", "lastIn": "", "file": ""},
    {"company": "Khan Hardware", "phone": "919811110007", "gstin": "27AAKPK7781C1Z3", "lastOut": "22 Nov 18:15", "lastIn": "Will send tomorrow", "file": ""},
    {"company": "Das Logistics", "phone": "919811110008", "gstin": "19AABCD2210E1Z9", "lastOut": "", "lastIn": "", "file": ""},
]

OPEN = {"/login", "/api/login"}


def logged_in(request: Request):
    return request.cookies.get("gst_session") in sessions


@app.middleware("http")
async def require_login(request: Request, call_next):
    path = request.url.path
    if path in OPEN or path.startswith("/assets/"):
        return await call_next(request)
    if not logged_in(request):
        if path.startswith("/api/"):
            return JSONResponse({"detail": "Login required."}, status_code=401)
        return RedirectResponse("/login", status_code=303)
    return await call_next(request)


def row(i):
    if i < 0 or i >= len(rows):
        raise HTTPException(404, "Row not found.")
    return rows[i]


last_reset = ""


def reset_key(today, last):
    if today.day < 11:
        return last, False
    key = "%04d-%02d" % (today.year, today.month)
    if last == key:
        return last, False
    return key, True


def clear_filing_ticks():
    for item in rows:
        item["returned"] = False


def maybe_reset(today=None):
    global last_reset
    last_reset, do = reset_key(today or date.today(), last_reset)
    if not do:
        return False
    clear_filing_ticks()
    return True


def demo():
    assert reset_key(date(2026, 11, 10), "") == ("", False)
    assert reset_key(date(2026, 11, 11), "") == ("2026-11", True)
    assert reset_key(date(2026, 11, 24), "2026-11") == ("2026-11", False)
    assert reset_key(date(2026, 12, 11), "2026-11") == ("2026-12", True)


def norm_phone(p):
    d = "".join(ch for ch in str(p or "") if ch.isdigit())
    if len(d) == 11 and d.startswith("0"):
        d = "91" + d[1:]
    if len(d) == 10:
        d = "91" + d
    return d


def spa():
    index = DIST_DIR / "index.html"
    if not index.is_file():
        raise HTTPException(503, "UI not built. Run: cd frontend && npm run build")
    return FileResponse(index)


@app.get("/login")
def login_page(request: Request):
    if logged_in(request):
        return RedirectResponse("/", status_code=303)
    return spa()


@app.post("/api/login")
async def api_login(body: dict):
    user = str(body.get("username") or "").strip()
    password = str(body.get("password") or "")
    if user != ADMIN_USER or password != ADMIN_PASS:
        raise HTTPException(401, "Wrong username or password.")
    token = secrets.token_urlsafe(24)
    sessions.add(token)
    res = JSONResponse({"ok": True})
    res.set_cookie("gst_session", token, httponly=True, samesite="lax", max_age=60 * 60 * 12)
    return res


@app.post("/api/logout")
def api_logout(request: Request):
    token = request.cookies.get("gst_session")
    if token in sessions:
        sessions.discard(token)
    res = JSONResponse({"ok": True})
    res.delete_cookie("gst_session")
    return res


@app.get("/")
def home():
    return spa()


@app.get("/dashboard")
def dashboard():
    return spa()


@app.get("/files")
def files():
    return spa()


@app.get("/api/companies")
def companies():
    maybe_reset()
    for item in rows:
        item.setdefault("returned", False)
    return rows


@app.post("/api/send/{i}")
def send(i: int):
    item = row(i)
    item["lastOut"] = "now"
    return {"ok": True, "note": "Sample. WhatsApp was not sent."}


@app.post("/api/clients")
def add_client(body: dict):
    company = str(body.get("company") or "").strip()
    phone = norm_phone(body.get("phone"))
    if not company or len(phone) < 12:
        raise HTTPException(400, "Company and a 10-digit phone are required.")
    rows.append({
        "company": company,
        "phone": phone,
        "gstin": str(body.get("gstin") or "").strip().upper(),
        "lastOut": "",
        "lastIn": "",
        "file": "",
        "returned": False,
    })
    return {"ok": True, "note": company + " added."}


@app.delete("/api/clients/{i}")
def delete_client(i: int):
    name = row(i)["company"]
    rows.pop(i)
    return {"ok": True, "note": name + " deleted."}


@app.post("/api/returned/{i}")
def mark_returned(i: int):
    maybe_reset()
    item = row(i)
    item["returned"] = not bool(item.get("returned"))
    word = "GST filed" if item["returned"] else "not filed"
    return {"ok": True, "returned": item["returned"], "note": item["company"] + " marked " + word + "."}


@app.post("/api/reset-filing")
def reset_filing():
    clear_filing_ticks()
    return {"ok": True, "note": "All GST filing ticks cleared. Ready for the next cycle."}


@app.post("/api/send-many")
def send_many(body: dict):
    maybe_reset()
    ids = body.get("ids") or []
    if not ids:
        raise HTTPException(400, "No company selected.")
    n = 0
    for raw in ids:
        item = row(int(raw))
        item["lastOut"] = "now"
        n += 1
    note = "Sample. Queued: " + str(n) + "."
    if body.get("voice"):
        note += " Voice note attached."
    note += " WhatsApp was not sent."
    return {"ok": True, "note": note, "sent": n}
