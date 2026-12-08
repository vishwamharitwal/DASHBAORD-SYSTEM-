"""MongoDB Atlas store for GST Desk (active when MONGODB_URI is set)."""

import os
from functools import lru_cache

import certifi
from pymongo import MongoClient

DB_NAME = os.environ.get("MONGODB_DB", "gst_desk")
COL_NAME = "clients"


def enabled() -> bool:
    return bool((os.environ.get("MONGODB_URI") or "").strip())


@lru_cache(maxsize=1)
def _collection():
    uri = os.environ["MONGODB_URI"].strip()
    client = MongoClient(uri, tlsCAFile=certifi.where(), serverSelectionTimeoutMS=5000)
    return client[DB_NAME][COL_NAME]


def _clean(doc: dict) -> dict:
    return {
        "company": str(doc.get("company") or ""),
        "phone": str(doc.get("phone") or ""),
        "gstin": str(doc.get("gstin") or ""),
        "lastOut": str(doc.get("lastOut") or ""),
        "lastIn": str(doc.get("lastIn") or ""),
        "file": str(doc.get("file") or ""),
        "returned": bool(doc.get("returned", False)),
        "frequency": str(doc.get("frequency") or "Monthly"),
        "returnType": str(doc.get("returnType") or "GSTR-1"),
        "portalId": str(doc.get("portalId") or ""),
        "portalPass": str(doc.get("portalPass") or ""),
        "notes": str(doc.get("notes") or ""),
    }


def load_rows(seed: list[dict] | None = None) -> list[dict]:
    col = _collection()
    docs = list(col.find({}, {"_id": 0, "_pos": 0}).sort("_pos", 1))
    if not docs and seed and col.count_documents({}) == 0:
        save_rows(seed)
        return [_clean(r) for r in seed]
    return [_clean(d) for d in docs]


def save_rows(rows: list[dict]) -> None:
    col = _collection()
    col.delete_many({})
    if rows:
        col.insert_many([{**_clean(r), "_pos": i} for i, r in enumerate(rows)])


def set_returned(pos: int, returned: bool) -> None:
    _collection().update_one({"_pos": pos}, {"$set": {"returned": bool(returned)}})


def reset_all_returned() -> None:
    _collection().update_many({}, {"$set": {"returned": False}})


def update_fields(pos: int, fields: dict) -> None:
    if fields:
        _collection().update_one({"_pos": pos}, {"$set": fields})
