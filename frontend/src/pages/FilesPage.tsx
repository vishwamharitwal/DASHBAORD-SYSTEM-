import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, Search } from "lucide-react";
import { apiJson, Company, matchesSearch } from "../api";
import { AppShell } from "../components/AppShell";

type SliceKey = "All" | "no" | "yes";

export function FilesPage() {
  const [rows, setRows] = useState<Company[]>([]);
  const [query, setQuery] = useState("");
  const [slice, setSlice] = useState<SliceKey>("All");
  const [msg, setMsg] = useState<{ text: string; kind: "" | "ok" | "err" }>({ text: "", kind: "" });
  const [loading, setLoading] = useState(true);
  const [busyIdx, setBusyIdx] = useState<number | null>(null);
  const [resetting, setResetting] = useState(false);

  async function load() {
    try {
      const list = await apiJson<Company[]>("/api/companies");
      if (list) setRows(list);
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Server is off.", kind: "err" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const yesCount = rows.filter((r) => r.returned).length;
  const noCount = rows.length - yesCount;
  const total = rows.length || 1;
  const noPct = Math.round((noCount / total) * 100);
  const yesPct = Math.round((yesCount / total) * 100);

  const visibleRows = rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => {
      if (!matchesSearch(r, query)) return false;
      if (slice === "yes" && !r.returned) return false;
      if (slice === "no" && r.returned) return false;
      return true;
    });

  async function setFiled(i: number, checked: boolean) {
    if (busyIdx !== null) return;
    setBusyIdx(i);
    try {
      const res = await apiJson(`/api/returned/${i}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returned: checked }),
      });
      if (!res) return;
      setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, returned: checked } : r)));
      setMsg({ text: res.note || "", kind: "ok" });
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not update.", kind: "err" });
    } finally {
      setBusyIdx(null);
    }
  }

  async function resetAll() {
    if (!window.confirm("Clear all GST filed ticks and start the next cycle?")) return;
    setResetting(true);
    try {
      const res = await apiJson("/api/reset-filing", { method: "POST" });
      if (!res) return;
      setRows((prev) => prev.map((r) => ({ ...r, returned: false })));
      setMsg({ text: res.note || "", kind: "ok" });
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not reset.", kind: "err" });
    } finally {
      setResetting(false);
    }
  }

  return (
    <AppShell
      path="/files"
      title="GST filing"
      subtitle="Check the box when you have filed that company's GST"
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
          <button type="button" className="ghost" disabled={resetting} onClick={() => void resetAll()}>
            {resetting ? <Loader2 size={15} className="spin" aria-hidden="true" /> : <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />}
            <span>{resetting ? "Resetting…" : "Reset all"}</span>
          </button>
        </>
      }
    >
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

      <section className="board" aria-label="GST filing board">
        <div className="stat-pair">
          <div className="stat no">
            <b>{noCount}</b>
            <span>Not filed</span>
          </div>
          <div className="stat yes">
            <b>{yesCount}</b>
            <span>GST filed</span>
          </div>
        </div>

        <div className="track" aria-hidden="true">
          <i style={{ width: `${noPct}%`, background: "#dc2626" }} />
          <i style={{ width: `${yesPct}%`, background: "#059669" }} />
        </div>

        <div className="slicers" role="group" aria-label="Filing filter">
          {(
            [
              ["All", "All"],
              ["no", "Not filed"],
              ["yes", "GST filed"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="chip"
              aria-pressed={slice === key}
              onClick={() => setSlice(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="list">
          {loading ? (
            Array.from({ length: 5 }, (_, k) => (
              <div key={`skel-${k}`} className="hit" aria-hidden="true">
                <div className="skel-row">
                  <span className="skel" style={{ width: 22, height: 22 }} />
                  <div style={{ display: "grid", gap: 6, flex: 1 }}>
                    <span className="skel" style={{ width: 150 }} />
                    <span className="skel" style={{ width: 200, height: 11 }} />
                  </div>
                  <span className="skel" style={{ width: 72, height: 24, borderRadius: 999 }} />
                </div>
              </div>
            ))
          ) : visibleRows.length === 0 ? (
            <p className="empty">No companies in this filter.</p>
          ) : (
            visibleRows.map(({ r, i }) => {
              const on = Boolean(r.returned);
              return (
                <div key={`${r.company}-${i}`} className={`hit${on ? " is-filed" : ""}`}>
                  <input
                    type="checkbox"
                    className="file-check"
                    aria-label={`Mark ${r.company} GST filed`}
                    checked={on}
                    disabled={busyIdx === i}
                    onChange={(e) => void setFiled(i, e.target.checked)}
                  />
                  <span className="who">
                    <b>{r.company}</b>
                    <small>{r.gstin} · {r.phone}</small>
                  </span>
                  <span className={`badge ${on ? "filing-yes" : "filing-no"} state`}>
                    {busyIdx === i && <Loader2 size={13} className="spin" aria-hidden="true" />}
                    <span>{busyIdx === i ? "Saving…" : on ? "GST filed" : "Not filed"}</span>
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>
    </AppShell>
  );
}
