
"""GST desk API.

Chalao:  .venv/Scripts/python -m uvicorn main:app --port 8000
Kholo:   http://127.0.0.1:8000
Login:   admin / admin
"""

import hashlib
import hmac
import os
import secrets
import threading
from datetime import date
from pathlib import Path

from fastapi import Body, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

load_dotenv()

import mongo
import sheet

app = FastAPI()
LOCK = threading.RLock()
DIST_DIR = Path("frontend/dist")
ASSETS_DIR = DIST_DIR / "assets"
if ASSETS_DIR.is_dir():
    app.mount("/assets", StaticFiles(directory=ASSETS_DIR), name="assets")

ADMIN_USER = "admin"
ADMIN_PASS = "admin"
SESSION_SECRET = os.environ.get("SESSION_SECRET", "gst-desk-local-secret").encode()


def _sign_token(user: str) -> str:
    sig = hmac.new(SESSION_SECRET, user.encode(), hashlib.sha256).hexdigest()
    return f"{user}.{sig}"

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
    token = request.cookies.get("gst_session") or ""
    if "." not in token:
        return False
    user, _ = token.split(".", 1)
    return hmac.compare_digest(token, _sign_token(user))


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


def sync_rows():
    try:
        if mongo.enabled():
            rows[:] = mongo.load_rows(seed=rows)
        elif sheet.enabled():
            rows[:] = sheet.load_rows()
    except Exception as exc:
        raise HTTPException(500, f"Database error: {exc}")


def persist_rows():
    try:
        if mongo.enabled():
            mongo.save_rows(rows)
        elif sheet.enabled():
            sheet.save_rows(rows)
    except Exception as exc:
        raise HTTPException(500, f"Database save error: {exc}")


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
    token = _sign_token(user)
    res = JSONResponse({"ok": True})
    res.set_cookie("gst_session", token, httponly=True, samesite="lax", max_age=60 * 60 * 12)
    return res


@app.post("/api/logout")
def api_logout(request: Request):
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
    with LOCK:
        sync_rows()
        if maybe_reset():
            persist_rows()
        for item in rows:
            item.setdefault("returned", False)
            item.setdefault("frequency", "Monthly")
            item.setdefault("returnType", "GSTR-1")
            item.setdefault("portalId", "")
            item.setdefault("portalPass", "")
            item.setdefault("notes", "")
        return list(rows)


@app.post("/api/send/{i}")
def send(i: int):
    with LOCK:
        sync_rows()
        item = row(i)
        item["lastOut"] = "now"
        persist_rows()
        return {"ok": True, "note": "Sample. WhatsApp was not sent."}


@app.post("/api/clients")
def add_client(body: dict):
    company = str(body.get("company") or "").strip()
    phone = norm_phone(body.get("phone"))
    gstin = str(body.get("gstin") or "").strip().upper()
    if not company or len(phone) < 12:
        raise HTTPException(400, "Company and a 10-digit phone are required.")
    with LOCK:
        sync_rows()
        for existing in rows:
            if (
                existing.get("company", "").strip().lower() == company.lower()
                or existing.get("phone") == phone
                or (gstin and existing.get("gstin", "").strip().upper() == gstin)
            ):
                raise HTTPException(409, f"{existing['company']} already exists.")
        rows.append({
            "company": company,
            "phone": phone,
            "gstin": gstin,
            "lastOut": "",
            "lastIn": "",
            "file": "",
            "returned": False,
            "frequency": str(body.get("frequency") or "Monthly").strip() or "Monthly",
            "returnType": str(body.get("returnType") or "GSTR-1").strip() or "GSTR-1",
            "portalId": str(body.get("portalId") or "").strip(),
            "portalPass": str(body.get("portalPass") or ""),
            "notes": str(body.get("notes") or "").strip(),
        })
        persist_rows()
        return {"ok": True, "note": company + " added."}


@app.patch("/api/clients/{i}")
def update_client(i: int, body: dict):
    with LOCK:
        sync_rows()
        item = row(i)
        changed = {}
        for key in ("frequency", "returnType", "portalId", "portalPass", "notes"):
            if key in body:
                val = str(body[key] or "")
                item[key] = val
                changed[key] = val
        if mongo.enabled():
            mongo.update_fields(i, changed)
        else:
            persist_rows()
        return {"ok": True, "note": item["company"] + " updated.", "client": item}


@app.delete("/api/clients/{i}")
def delete_client(i: int):
    with LOCK:
        sync_rows()
        name = row(i)["company"]
        rows.pop(i)
        persist_rows()
        return {"ok": True, "note": name + " deleted."}


@app.post("/api/delete-many")
def delete_many(body: dict):
    with LOCK:
        sync_rows()
        raw_ids = body.get("ids") or []
        drop = {int(x) for x in raw_ids if 0 <= int(x) < len(rows)}
        if not drop:
            raise HTTPException(400, "No company selected.")
        rows[:] = [r for idx, r in enumerate(rows) if idx not in drop]
        persist_rows()
        n = len(drop)
        return {"ok": True, "note": f"{n} {'company' if n == 1 else 'companies'} deleted."}


@app.post("/api/returned/{i}")
def mark_returned(i: int, body: dict | None = Body(default=None)):
    with LOCK:
        sync_rows()
        maybe_reset()
        item = row(i)
        if body and "returned" in body:
            item["returned"] = bool(body["returned"])
        else:
            item["returned"] = not bool(item.get("returned"))
        if mongo.enabled():
            mongo.set_returned(i, item["returned"])
        else:
            persist_rows()
        word = "GST filed" if item["returned"] else "not filed"
        return {"ok": True, "returned": item["returned"], "note": item["company"] + " marked " + word + "."}


@app.post("/api/reset-filing")
def reset_filing():
    with LOCK:
        sync_rows()
        clear_filing_ticks()
        if mongo.enabled():
            mongo.reset_all_returned()
        else:
            persist_rows()
        return {"ok": True, "note": "All GST filing ticks cleared. Ready for the next cycle."}


@app.post("/api/send-many")
def send_many(body: dict):
    with LOCK:
        sync_rows()
        maybe_reset()
        ids = body.get("ids") or []
        if not ids:
            raise HTTPException(400, "No company selected.")
        n = 0
        for raw in ids:
            item = row(int(raw))
            item["lastOut"] = "now"
            n += 1
        persist_rows()
        note = "Sample. Queued: " + str(n) + "."
        if body.get("voice"):
            note += " Voice note attached."
        note += " WhatsApp was not sent."
        return {"ok": True, "note": note, "sent": n}
