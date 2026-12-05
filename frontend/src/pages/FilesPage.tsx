import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, CheckCircle2, RotateCcw, Search, X } from "lucide-react";
import { apiJson, Company, matchesSearch } from "../api";
import { AppShell } from "../components/AppShell";

type SliceKey = "All" | "no" | "yes";

export function FilesPage() {
  const [rows, setRows] = useState<Company[]>([]);
  const [query, setQuery] = useState("");
  const [slice, setSlice] = useState<SliceKey>("All");
  const [msg, setMsg] = useState<{ text: string; kind: "" | "ok" | "err" }>({ text: "", kind: "" });
  const [loading, setLoading] = useState(true);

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

  async function flip(i: number) {
    try {
      const res = await apiJson(`/api/returned/${i}`, { method: "POST" });
      if (!res) return;
      setMsg({ text: res.note || "", kind: "ok" });
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not update.", kind: "err" });
    }
  }

  async function resetAll() {
    if (!window.confirm("Clear all GST filed ticks and start the next cycle?")) return;
    try {
      const res = await apiJson("/api/reset-filing", { method: "POST" });
      if (!res) return;
      setMsg({ text: res.note || "", kind: "ok" });
      await load();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not reset.", kind: "err" });
    }
  }

  return (
    <AppShell
      path="/files"
      title="GST filing"
      subtitle="Tap when you have filed that company's GST"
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
          <button type="button" className="ghost" onClick={() => void resetAll()}>
            <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
            <span>Reset all</span>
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
            <p className="empty">Loading companies…</p>
          ) : visibleRows.length === 0 ? (
            <p className="empty">No companies in this filter.</p>
          ) : (
            visibleRows.map(({ r, i }) => {
              const on = Boolean(r.returned);
              return (
                <motion.button
                  key={`${r.company}-${i}`}
                  type="button"
                  className="hit"
                  aria-pressed={on}
                  onClick={() => void flip(i)}
                  whileTap={{ scale: 0.992 }}
                  transition={{ duration: 0.1 }}
                >
                  <span className={`mark ${on ? "on" : "off"}`}>
                    {on ? <Check size={20} strokeWidth={2.5} aria-hidden="true" /> : <X size={20} strokeWidth={2.5} aria-hidden="true" />}
                  </span>
                  <span className="who">
                    <b>{r.company}</b>
                    <small>{r.gstin} · {r.phone}</small>
                  </span>
                  <span className="state">{on ? "GST filed" : "Not filed"}</span>
                </motion.button>
              );
            })
          )}
        </div>
      </section>
    </AppShell>
  );
}
