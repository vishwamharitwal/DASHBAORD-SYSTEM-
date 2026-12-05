import { FormEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, Mic, Plus, Search, Send, Square, Trash2, X } from "lucide-react";
import { apiJson, Company, matchesSearch } from "../api";
import { AppShell } from "../components/AppShell";

const DEFAULT_WA_MSG = "Please send the GST documents. A PDF or a voice note is fine.";

export function DeskPage() {
  const [rows, setRows] = useState<Company[]>([]);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [cname, setCname] = useState("");
  const [cphone, setCphone] = useState("");
  const [cgst, setCgst] = useState("");
  const [msg, setMsg] = useState<{ text: string; kind: "" | "ok" | "err" }>({ text: "", kind: "" });
  const [loading, setLoading] = useState(true);

  const [waIds, setWaIds] = useState<number[]>([]);
  const [waText, setWaText] = useState(DEFAULT_WA_MSG);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [sending, setSending] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  async function load() {
    try {
      const list = await apiJson<Company[]>("/api/companies");
      if (!list) return;
      setRows(list);
      setPicked({});
    } catch {
      setMsg({ text: "Server is off. Run: .venv/Scripts/python -m uvicorn main:app --port 8000", kind: "err" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const visibleRows = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => matchesSearch(r, query));

  const pickedCount = Object.keys(picked).length;

  function selectAll() {
    const next: Record<number, boolean> = { ...picked };
    visibleRows.forEach(({ i }) => {
      next[i] = true;
    });
    setPicked(next);
  }

  function clearAll() {
    setPicked({});
  }

  function togglePick(i: number, checked: boolean) {
    setPicked((prev) => {
      const next = { ...prev };
      if (checked) next[i] = true;
      else delete next[i];
      return next;
    });
  }

  function toggleAdd() {
    setShowAdd((prev) => {
      const next = !prev;
      if (next) setTimeout(() => nameInputRef.current?.focus(), 40);
      return next;
    });
  }

  async function addClient(ev: FormEvent) {
    ev.preventDefault();
    try {
      const res = await apiJson("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company: cname, phone: cphone, gstin: cgst }),
      });
      if (!res) return;
      setMsg({ text: res.note || "Added.", kind: "ok" });
      setCname("");
      setCphone("");
      setCgst("");
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not add.", kind: "err" });
    }
  }

  async function deleteClient(i: number) {
    if (!window.confirm(`Delete ${rows[i].company}?`)) return;
    try {
      const res = await apiJson(`/api/clients/${i}`, { method: "DELETE" });
      if (!res) return;
      setMsg({ text: res.note || "", kind: "ok" });
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not delete.", kind: "err" });
    }
  }

  function openWaFor(ids: number[]) {
    const valid = ids.filter((i) => i >= 0 && i < rows.length);
    if (!valid.length) return;
    setWaIds(valid);
    setWaText(DEFAULT_WA_MSG);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl("");
    setRecording(false);
    dialogRef.current?.showModal();
  }

  function closeWa() {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    }
    setRecording(false);
    dialogRef.current?.close();
  }

  async function toggleRecord() {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices) {
      setMsg({ text: "Microphone not available in this browser.", kind: "err" });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const url = URL.createObjectURL(new Blob(chunks, { type: "audio/webm" }));
        setAudioUrl(url);
      };
      rec.start();
      setRecording(true);
    } catch {
      setMsg({ text: "Allow microphone access to record a voice note.", kind: "err" });
    }
  }

  async function sendWa(ev: FormEvent) {
    ev.preventDefault();
    if (!waIds.length) return;
    setSending(true);
    try {
      const res = await apiJson("/api/send-many", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: waIds,
          message: waText,
          voice: Boolean(audioUrl),
        }),
      });
      if (!res) return;
      setMsg({ text: res.note || "", kind: res.ok ? "ok" : "err" });
      closeWa();
      setWaIds([]);
      setPicked({});
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Failed to send.", kind: "err" });
    } finally {
      setSending(false);
    }
  }

  return (
    <AppShell
      path="/"
      title="GST Desk"
      subtitle="Monthly return follow-up"
      toolbar={
        <>
          <div className="search-wrap">
            <Search size={15} className="search-ico" aria-hidden="true" />
            <input
              className="search"
              placeholder="Search name, phone, GSTIN"
              aria-label="Search company"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="button" className="ghost" onClick={selectAll}>Select all</button>
          <button type="button" className="ghost" onClick={clearAll}>Clear all</button>
          <button type="button" className="primary" onClick={toggleAdd} aria-expanded={showAdd}>
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            <span>Add client</span>
          </button>
          <span className="count">
            {visibleRows.length} {visibleRows.length === 1 ? "company" : "companies"}
          </span>
        </>
      }
    >
      <AnimatePresence>
        {showAdd && (
          <motion.form
            className="add-form"
            onSubmit={addClient}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <input
              ref={nameInputRef}
              required
              placeholder="Company"
              aria-label="Company"
              value={cname}
              onChange={(e) => setCname(e.target.value)}
            />
            <input
              required
              placeholder="Phone"
              aria-label="Phone"
              inputMode="tel"
              value={cphone}
              onChange={(e) => setCphone(e.target.value)}
            />
            <input
              placeholder="GSTIN"
              aria-label="GSTIN"
              value={cgst}
              onChange={(e) => setCgst(e.target.value)}
            />
            <button type="submit" className="primary">Save</button>
          </motion.form>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {msg.text && (
          <motion.div
            className={`status-banner ${msg.kind}`}
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            {msg.kind === "err" ? <AlertCircle size={16} aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />}
            <span>{msg.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th aria-label="Select" />
              <th>S.No</th>
              <th>Company</th>
              <th>Phone</th>
              <th>GSTIN</th>
              <th>Filing</th>
              <th>Last</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="empty">Loading companies…</td>
              </tr>
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="empty">No companies match this search.</td>
              </tr>
            ) : (
              visibleRows.map(({ r, i }, sno) => (
                <tr key={`${r.company}-${i}`} className={picked[i] ? "row-picked" : undefined}>
                  <td className="pick">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.company}`}
                      checked={Boolean(picked[i])}
                      onChange={(e) => togglePick(i, e.target.checked)}
                    />
                  </td>
                  <td className="sno">{sno + 1}</td>
                  <td className="name">{r.company}</td>
                  <td className="mono">{r.phone}</td>
                  <td className="mono">{r.gstin}</td>
                  <td>
                    <span className={`badge ${r.returned ? "filing-yes" : "filing-no"}`}>
                      {r.returned ? "GST filed" : "Not filed"}
                    </span>
                  </td>
                  <td>
                    {r.lastOut}
                    {r.lastIn && (
                      <>
                        <br />
                        <span className="count">{r.lastIn}</span>
                      </>
                    )}
                    {r.file && (
                      <>
                        {" "}
                        <a href={r.file} target="_blank" rel="noopener noreferrer">file</a>
                      </>
                    )}
                  </td>
                  <td>
                    <div className="row-acts">
                      <button type="button" className="primary" onClick={() => openWaFor([i])}>
                        <Send size={13} strokeWidth={2} aria-hidden="true" />
                        <span>Send</span>
                      </button>
                      <button type="button" className="danger" onClick={() => void deleteClient(i)}>
                        <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AnimatePresence>
        {pickedCount > 0 && (
          <motion.div
            className="ping-bar"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <span>{pickedCount} selected</span>
            <button
              type="button"
              className="primary"
              onClick={() => openWaFor(Object.keys(picked).map(Number))}
            >
              <Send size={14} strokeWidth={2} aria-hidden="true" />
              <span>WhatsApp selected ({pickedCount})</span>
            </button>
            <button type="button" className="ghost" aria-label="Clear selection" onClick={clearAll}>
              <X size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <dialog ref={dialogRef} className="wa-dialog" onClose={() => setRecording(false)}>
        <form onSubmit={sendWa}>
          <h2>WhatsApp</h2>
          <p className="wa-who">{waIds.map((i) => rows[i]?.company).filter(Boolean).join(", ")}</p>
          <textarea
            rows={4}
            aria-label="Message"
            value={waText}
            onChange={(e) => setWaText(e.target.value)}
          />
          <div className="voice-row">
            <button
              type="button"
              className={`rec-btn${recording ? " recording" : ""}`}
              onClick={() => void toggleRecord()}
            >
              {recording ? <Square size={15} strokeWidth={2.2} aria-hidden="true" /> : <Mic size={16} strokeWidth={2} aria-hidden="true" />}
              <span>{recording ? "Stop recording" : "Record voice note"}</span>
            </button>
            {audioUrl && <audio controls src={audioUrl} />}
          </div>
          <div className="acts">
            <button type="button" className="ghost" onClick={closeWa}>Close</button>
            <button type="submit" className="primary" disabled={sending}>
              <Send size={14} strokeWidth={2} aria-hidden="true" />
              <span>{sending ? "Sending…" : "Send"}</span>
            </button>
          </div>
        </form>
      </dialog>
    </AppShell>
  );
}
