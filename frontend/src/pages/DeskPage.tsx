import { FormEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  Mic,
  Phone,
  Plus,
  Save,
  Search,
  Send,
  Square,
  Trash2,
  User,
  X,
} from "lucide-react";
import { apiJson, Company, matchesSearch } from "../api";
import { AppShell } from "../components/AppShell";

const DEFAULT_WA_MSG = "Please send the GST documents. A PDF or a voice note is fine.";
const FREQUENCIES = ["Monthly", "Quarterly"] as const;
const RETURN_TYPES = ["GSTR-1", "GSTR-2", "GSTR-3", "GSTR-1 & 3"] as const;
type FreqFilter = "All" | "Monthly" | "Quarterly";

export function DeskPage() {
  const [rows, setRows] = useState<Company[]>([]);
  const [query, setQuery] = useState("");
  const [freqFilter, setFreqFilter] = useState<FreqFilter>("All");
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [showAdd, setShowAdd] = useState(false);

  const [cname, setCname] = useState("");
  const [cphone, setCphone] = useState("");
  const [cgst, setCgst] = useState("");
  const [cfreq, setCfreq] = useState<string>("Monthly");
  const [creturn, setCreturn] = useState<string>("GSTR-1");
  const [cportalId, setCportalId] = useState("");
  const [cportalPass, setCportalPass] = useState("");
  const [showAddPass, setShowAddPass] = useState(false);

  const [msg, setMsg] = useState<{ text: string; kind: "" | "ok" | "err" }>({ text: "", kind: "" });
  const [loading, setLoading] = useState(true);

  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [dFreq, setDFreq] = useState("Monthly");
  const [dReturn, setDReturn] = useState("GSTR-1");
  const [dPortalId, setDPortalId] = useState("");
  const [dPortalPass, setDPortalPass] = useState("");
  const [dNotes, setDNotes] = useState("");
  const [showDrawerPass, setShowDrawerPass] = useState(false);
  const [savingDetail, setSavingDetail] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deletingIdx, setDeletingIdx] = useState<number | null>(null);
  const [deletingMany, setDeletingMany] = useState(false);
  const [togglingDrawer, setTogglingDrawer] = useState(false);

  const [waIds, setWaIds] = useState<number[]>([]);
  const [waText, setWaText] = useState(DEFAULT_WA_MSG);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [sending, setSending] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  async function load() {
    try {
      const list = await apiJson<Company[]>("/api/companies");
      if (!list) return;
      setRows(list);
      setPicked({});
    } catch (err) {
      setMsg({
        text: err instanceof Error ? err.message : "Server is off. Run: .venv/Scripts/python -m uvicorn main:app --port 8000",
        kind: "err",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openDrawer(i: number) {
    const r = rows[i];
    if (!r) return;
    setActiveIdx(i);
    setDFreq(r.frequency || "Monthly");
    setDReturn(r.returnType || "GSTR-1");
    setDPortalId(r.portalId || "");
    setDPortalPass(r.portalPass || "");
    setDNotes(r.notes || "");
    setShowDrawerPass(false);
  }

  async function saveDetails(ev: FormEvent) {
    ev.preventDefault();
    if (activeIdx === null) return;
    setSavingDetail(true);
    try {
      const res = await apiJson(`/api/clients/${activeIdx}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frequency: dFreq,
          returnType: dReturn,
          portalId: dPortalId,
          portalPass: dPortalPass,
          notes: dNotes,
        }),
      });
      if (!res) return;
      setMsg({ text: res.note || "Updated.", kind: "ok" });
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not update.", kind: "err" });
    } finally {
      setSavingDetail(false);
    }
  }

  async function toggleDrawerFiled() {
    if (activeIdx === null || togglingDrawer) return;
    const nextVal = !rows[activeIdx]?.returned;
    setTogglingDrawer(true);
    try {
      const res = await apiJson(`/api/returned/${activeIdx}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returned: nextVal }),
      });
      if (!res) return;
      setRows((prev) => prev.map((r, idx) => (idx === activeIdx ? { ...r, returned: nextVal } : r)));
      setMsg({ text: res.note || "", kind: "ok" });
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not update.", kind: "err" });
    } finally {
      setTogglingDrawer(false);
    }
  }

  function copyText(val: string, label: string) {
    if (!val) return;
    void navigator.clipboard.writeText(val).then(() => {
      setMsg({ text: `${label} copied.`, kind: "ok" });
    });
  }

  const visibleRows = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => {
      if (!matchesSearch(r, query)) return false;
      if (freqFilter !== "All" && (r.frequency || "Monthly") !== freqFilter) return false;
      return true;
    });

  const pickedCount = Object.keys(picked).length;
  const activeClient = activeIdx !== null ? rows[activeIdx] : null;
  const allVisiblePicked = visibleRows.length > 0 && visibleRows.every(({ i }) => Boolean(picked[i]));
  const someVisiblePicked = visibleRows.some(({ i }) => Boolean(picked[i])) && !allVisiblePicked;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisiblePicked;
    }
  }, [someVisiblePicked]);

  function toggleSelectAll(checked: boolean) {
    setPicked((prev) => {
      const next = { ...prev };
      visibleRows.forEach(({ i }) => {
        if (checked) next[i] = true;
        else delete next[i];
      });
      return next;
    });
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
    if (adding) return;
    setAdding(true);
    try {
      const res = await apiJson("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: cname,
          phone: cphone,
          gstin: cgst,
          frequency: cfreq,
          returnType: creturn,
          portalId: cportalId,
          portalPass: cportalPass,
        }),
      });
      if (!res) return;
      setMsg({ text: res.note || "Added.", kind: "ok" });
      setCname("");
      setCphone("");
      setCgst("");
      setCfreq("Monthly");
      setCreturn("GSTR-1");
      setCportalId("");
      setCportalPass("");
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not add.", kind: "err" });
    } finally {
      setAdding(false);
    }
  }

  async function deleteClient(i: number) {
    if (!window.confirm(`Delete ${rows[i].company}?`)) return;
    setDeletingIdx(i);
    try {
      const res = await apiJson(`/api/clients/${i}`, { method: "DELETE" });
      if (!res) return;
      if (activeIdx === i) setActiveIdx(null);
      setMsg({ text: res.note || "", kind: "ok" });
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not delete.", kind: "err" });
    } finally {
      setDeletingIdx(null);
    }
  }

  async function deleteSelected() {
    const ids = Object.keys(picked).map(Number);
    if (!ids.length) return;
    if (!window.confirm(`Delete ${ids.length} selected ${ids.length === 1 ? "company" : "companies"}?`)) return;
    setDeletingMany(true);
    try {
      const res = await apiJson("/api/delete-many", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (!res) return;
      if (activeIdx !== null && picked[activeIdx]) setActiveIdx(null);
      setPicked({});
      setMsg({ text: res.note || "", kind: "ok" });
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not delete.", kind: "err" });
    } finally {
      setDeletingMany(false);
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
      subtitle="Tap any client row to view or edit return type & portal login"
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
          <div className="freq-tabs" role="group" aria-label="Filter by filing frequency">
            {(["All", "Monthly", "Quarterly"] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`freq-tab${freqFilter === f ? " active" : ""}`}
                aria-pressed={freqFilter === f}
                onClick={() => setFreqFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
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
            <select aria-label="Filing frequency" value={cfreq} onChange={(e) => setCfreq(e.target.value)}>
              {FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
            <select aria-label="Return type" value={creturn} onChange={(e) => setCreturn(e.target.value)}>
              {RETURN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <input
              placeholder="Portal ID"
              aria-label="GST Portal ID"
              value={cportalId}
              onChange={(e) => setCportalId(e.target.value)}
            />
            <div className="pass-wrap">
              <input
                type={showAddPass ? "text" : "password"}
                placeholder="Portal Password"
                aria-label="GST Portal Password"
                value={cportalPass}
                onChange={(e) => setCportalPass(e.target.value)}
              />
              <button
                type="button"
                className="eye-btn"
                aria-label={showAddPass ? "Hide password" : "Show password"}
                onClick={() => setShowAddPass((v) => !v)}
              >
                {showAddPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <button type="submit" className="primary" disabled={adding}>
              {adding && <Loader2 size={14} className="spin" aria-hidden="true" />}
              <span>{adding ? "Saving…" : "Save"}</span>
            </button>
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
              <th className="pick">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  aria-label="Select all visible companies"
                  checked={allVisiblePicked}
                  onChange={(e) => toggleSelectAll(e.target.checked)}
                />
              </th>
              <th>S.No</th>
              <th>Company</th>
              <th>Phone</th>
              <th>GSTIN</th>
              <th>Plan</th>
              <th>Filing</th>
              <th>Last</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }, (_, k) => (
                <tr key={`skel-${k}`} aria-hidden="true">
                  <td className="pick"><span className="skel" style={{ width: 17, height: 17 }} /></td>
                  <td className="sno"><span className="skel" style={{ width: 20 }} /></td>
                  <td><span className="skel" style={{ width: 130 }} /></td>
                  <td><span className="skel" style={{ width: 105 }} /></td>
                  <td><span className="skel" style={{ width: 128 }} /></td>
                  <td><span className="skel" style={{ width: 96 }} /></td>
                  <td><span className="skel" style={{ width: 68 }} /></td>
                  <td><span className="skel" style={{ width: 72 }} /></td>
                  <td><span className="skel" style={{ width: 110 }} /></td>
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="empty">No companies match this search.</td>
              </tr>
            ) : (
              visibleRows.map(({ r, i }, sno) => (
                <tr
                  key={`${r.company}-${i}`}
                  className={`clickable-row${picked[i] ? " row-picked" : ""}${activeIdx === i ? " row-active" : ""}`}
                  onClick={() => openDrawer(i)}
                >
                  <td className="pick" onClick={(e) => e.stopPropagation()}>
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
                    <span className="plan-pill">
                      {r.frequency || "Monthly"} · {r.returnType || "GSTR-1"}
                    </span>
                  </td>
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
                        <a
                          href={r.file}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          file
                        </a>
                      </>
                    )}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="row-acts">
                      <button type="button" className="primary" onClick={() => openWaFor([i])}>
                        <Send size={13} strokeWidth={2} aria-hidden="true" />
                        <span>Send</span>
                      </button>
                      <button
                        type="button"
                        className="danger"
                        disabled={deletingIdx === i}
                        onClick={() => void deleteClient(i)}
                      >
                        {deletingIdx === i ? <Loader2 size={13} className="spin" aria-hidden="true" /> : <Trash2 size={13} strokeWidth={2} aria-hidden="true" />}
                        <span>{deletingIdx === i ? "Deleting…" : "Delete"}</span>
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
        {activeClient && activeIdx !== null && (
          <>
            <motion.div
              className="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setActiveIdx(null)}
            />
            <motion.aside
              className="detail-drawer"
              aria-label="Client details"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="drawer-head">
                <div className="drawer-tags">
                  <span className="mono tag-chip">{activeClient.gstin || "No GSTIN"}</span>
                  <span className="tag-chip">{dFreq}</span>
                  <span className="tag-chip">{dReturn}</span>
                </div>
                <div className="drawer-head-acts">
                  <button
                    type="button"
                    className="danger sm-btn"
                    onClick={() => void deleteClient(activeIdx)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                  <button
                    type="button"
                    className="ghost sm-btn"
                    aria-label="Close details"
                    onClick={() => setActiveIdx(null)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="drawer-title">
                <h2>{activeClient.company}</h2>
                <p>Phone: {activeClient.phone}</p>
              </div>

              <form className="drawer-body" onSubmit={saveDetails}>
                <div className="detail-card status-card">
                  <div>
                    <span className="detail-lbl">Current GST Filing Status</span>
                    <span className={`badge ${activeClient.returned ? "filing-yes" : "filing-no"}`}>
                      {activeClient.returned ? "GST filed" : "Not filed"}
                    </span>
                  </div>
                  <div className="status-card-acts">
                    <button
                      type="button"
                      className={activeClient.returned ? "ghost sm-btn" : "primary sm-btn"}
                      disabled={togglingDrawer}
                      onClick={() => void toggleDrawerFiled()}
                    >
                      {togglingDrawer ? (
                        <Loader2 size={13} className="spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 size={13} aria-hidden="true" />
                      )}
                      <span>{activeClient.returned ? "Mark not filed" : "Mark GST filed"}</span>
                    </button>
                    <button
                      type="button"
                      className="ghost sm-btn"
                      onClick={() => openWaFor([activeIdx])}
                    >
                      <Send size={13} aria-hidden="true" />
                      <span>WhatsApp</span>
                    </button>
                  </div>
                </div>

                <div className="detail-grid">
                  <div className="detail-card">
                    <span className="detail-lbl"><Phone size={13} aria-hidden="true" /> Phone</span>
                    <strong className="mono">{activeClient.phone}</strong>
                  </div>
                  <div className="detail-card">
                    <span className="detail-lbl"><FileText size={13} aria-hidden="true" /> GSTIN</span>
                    <strong className="mono">{activeClient.gstin || "—"}</strong>
                  </div>

                  <label className="detail-card">
                    <span className="detail-lbl"><Calendar size={13} aria-hidden="true" /> Filing Frequency</span>
                    <select value={dFreq} onChange={(e) => setDFreq(e.target.value)}>
                      {FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </label>

                  <label className="detail-card">
                    <span className="detail-lbl"><FileText size={13} aria-hidden="true" /> Return Type</span>
                    <select value={dReturn} onChange={(e) => setDReturn(e.target.value)}>
                      {RETURN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </label>
                </div>

                <div className="detail-grid">
                  <div className="detail-card">
                    <span className="detail-lbl"><User size={13} aria-hidden="true" /> GST Portal ID</span>
                    <div className="cred-row">
                      <input
                        placeholder="Enter portal username"
                        value={dPortalId}
                        onChange={(e) => setDPortalId(e.target.value)}
                      />
                      {dPortalId && (
                        <button
                          type="button"
                          className="eye-btn"
                          aria-label="Copy Portal ID"
                          onClick={() => copyText(dPortalId, "Portal ID")}
                        >
                          <Copy size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="detail-card">
                    <span className="detail-lbl"><KeyRound size={13} aria-hidden="true" /> Portal Password</span>
                    <div className="cred-row">
                      <input
                        type={showDrawerPass ? "text" : "password"}
                        placeholder="Enter portal password"
                        value={dPortalPass}
                        onChange={(e) => setDPortalPass(e.target.value)}
                      />
                      <button
                        type="button"
                        className="eye-btn"
                        aria-label={showDrawerPass ? "Hide password" : "Show password"}
                        onClick={() => setShowDrawerPass((v) => !v)}
                      >
                        {showDrawerPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                      {dPortalPass && (
                        <button
                          type="button"
                          className="eye-btn"
                          aria-label="Copy Password"
                          onClick={() => copyText(dPortalPass, "Password")}
                        >
                          <Copy size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="detail-grid">
                  <div className="detail-card">
                    <span className="detail-lbl">Last WhatsApp Sent</span>
                    <strong>{activeClient.lastOut || "Not yet"}</strong>
                  </div>
                  <div className="detail-card">
                    <span className="detail-lbl">Last Reply / File</span>
                    <strong>{activeClient.lastIn || "None"}</strong>
                  </div>
                </div>

                <label className="detail-card">
                  <span className="detail-lbl">Comments / Internal Notes</span>
                  <textarea
                    rows={3}
                    placeholder="Add client notes, filing instructions…"
                    value={dNotes}
                    onChange={(e) => setDNotes(e.target.value)}
                  />
                </label>

                <div className="drawer-foot">
                  <button type="submit" className="primary" disabled={savingDetail}>
                    <Save size={15} aria-hidden="true" />
                    <span>{savingDetail ? "Saving…" : "Save details"}</span>
                  </button>
                </div>
              </form>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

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
            <button
              type="button"
              className="danger"
              disabled={deletingMany}
              onClick={() => void deleteSelected()}
            >
              {deletingMany ? <Loader2 size={14} className="spin" aria-hidden="true" /> : <Trash2 size={14} strokeWidth={2} aria-hidden="true" />}
              <span>{deletingMany ? "Deleting…" : `Delete selected (${pickedCount})`}</span>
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
