# GST Desk — agent brief

Read this before changing anything. Prefer truth in this file + the code over memory or guesses.

## What this product is

Internal desk for ~500 GST client companies.

- Staff chase GST documents on WhatsApp (template later; sample send now).
- Staff mark **GST filed** on a separate screen (not “data received”).
- File ticks auto-reset once on/after the **11th** of each month.
- English UI only. No Hinglish labels in the product.

## Stack (do not invent another)

- FastAPI + uvicorn (`main.py`)
- React + TypeScript + Vite (`frontend/src/*`, built to `frontend/dist/`)
  - Build UI: `cd frontend && npm run build` (or dev server `npm run dev` on `:5173` with `/api` proxy)
- MongoDB Atlas (`mongo.py` via `MONGODB_URI` in `.env`, `gst_desk.clients`); Google Sheet optional (`sheet.py`); in-memory `rows` fallback if neither configured
- Official WhatsApp Cloud API later (token stays on server, never in browser)
- Run: `.venv\Scripts\python -m uvicorn main:app --port 8000`
- Open: `http://127.0.0.1:8000`
- Do **not** use `py -m http.server` (no API)

## Auth

- Login: username `admin` / password `admin`
- Cookie session `gst_session`; pages + `/api/*` gated except `/login`, `/api/login`, `/desk.css`

## Screens

| Route | Job |
|-------|-----|
| `/login` | Admin login (left copy + login box) |
| `/` | GST Desk list: select, Send (opens WhatsApp dialog), Delete, Add client |
| `/dashboard` | Companies / Not filed / GST filed KPIs, filing donut, calendar (11), table |
| `/files` | GST filing ticks: tap = GST filed / not filed |

Row actions on desk: **Send** and **Delete** only (no Filed button, no Reply status).

WhatsApp dialog: message + **Record voice note** only (no Choose File). Record = green; Stop recording = red.

## Filing tick only (no Pending/Asked/Filed status)

- Desk is for WhatsApp send only — no status column / status workflow.
- Field `returned` true = GST filed this cycle; false = not filed.
- Auto-clear ticks once on/after the **11th** each month. Manual **Reset all** on `/files` via `POST /api/reset-filing`.

## Decisions already made

- Google Sheet first as DB (data already lives there); Supabase only if they outgrow Sheet
- No Apps Script; no Java Spring; no whatsapp-web.js / Baileys
- No fake historical line charts without real history
- Ponytail: fewest files, no new framework unless asked
- Do not commit unless the user asks

## Anti-hallucination rules

1. If unsure whether a feature exists, **open the file** — do not invent endpoints, statuses, or screens.
2. Do not claim WhatsApp or Sheet is live until code + credentials say so.
3. Do not reintroduce: Pending/Asked/Filed status system, Reply, Filed row button, Choose File.
4. After `main.py` changes, restart uvicorn (no `--reload` on this OneDrive setup).
5. Prefer absolute paths under `c:\Users\USER\OneDrive\Desktop\dashboard system`.

## Next real work (only when asked)

1. Google Sheet read/write  
2. Meta WhatsApp token + approved template  
3. Real voice upload to WhatsApp  
4. Stronger password than admin/admin  
