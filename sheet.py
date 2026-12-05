"""Google Sheet store for GST Desk (optional until env vars are set)."""

import json
import os
from pathlib import Path

import gspread
from google.oauth2.service_account import Credentials

HEADERS = [
    "company", "phone", "gstin", "lastOut", "lastIn", "file", "returned",
    "frequency", "returnType", "portalId", "portalPass", "notes",
]
SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]


def _creds_info():
    raw = (os.environ.get("GOOGLE_CREDENTIALS_JSON") or "").strip()
    if raw.startswith("{"):
        return json.loads(raw)
    path = Path(raw or "service_account.json")
    if path.is_file():
        return json.loads(path.read_text(encoding="utf-8"))
    return None


def enabled() -> bool:
    return bool((os.environ.get("GOOGLE_SHEET_ID") or "").strip() and _creds_info())


def _worksheet():
    sheet_id = os.environ["GOOGLE_SHEET_ID"].strip()
    creds = Credentials.from_service_account_info(_creds_info(), scopes=SCOPES)
    gc = gspread.authorize(creds)
    return gc.open_by_key(sheet_id).sheet1


def _as_bool(val) -> bool:
    if isinstance(val, bool):
        return val
    return str(val or "").strip().lower() in {"true", "1", "yes"}


def load_rows() -> list[dict]:
    ws = _worksheet()
    values = ws.get_all_values()
    if not values:
        return []
    start = 1 if values[0][:1] == ["company"] else 0
    out = []
    for row in values[start:]:
        padded = (row + [""] * len(HEADERS))[:len(HEADERS)]
        if not any(padded):
            continue
        out.append({
            "company": padded[0],
            "phone": padded[1],
            "gstin": padded[2],
            "lastOut": padded[3],
            "lastIn": padded[4],
            "file": padded[5],
            "returned": _as_bool(padded[6]),
            "frequency": padded[7] or "Monthly",
            "returnType": padded[8] or "GSTR-1",
            "portalId": padded[9],
            "portalPass": padded[10],
            "notes": padded[11],
        })
    return out


def save_rows(rows: list[dict]) -> None:
    ws = _worksheet()
    body = [HEADERS] + [
        [
            str(r.get("company") or ""),
            str(r.get("phone") or ""),
            str(r.get("gstin") or ""),
            str(r.get("lastOut") or ""),
            str(r.get("lastIn") or ""),
            str(r.get("file") or ""),
            bool(r.get("returned")),
            str(r.get("frequency") or "Monthly"),
            str(r.get("returnType") or "GSTR-1"),
            str(r.get("portalId") or ""),
            str(r.get("portalPass") or ""),
            str(r.get("notes") or ""),
        ]
        for r in rows
    ]
    ws.clear()
    ws.update(body, "A1")
