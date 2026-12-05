import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { AlertCircle, Building2, CheckCircle2, Clock3, Search } from "lucide-react";
import { apiJson, Company, matchesSearch } from "../api";
import { AppShell } from "../components/AppShell";

type FilterKey = "All" | "late" | "done";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_NAMES = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DashboardPage() {
  const [rows, setRows] = useState<Company[]>([]);
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<FilterKey>("All");
  const [errMsg, setErrMsg] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiJson<Company[]>("/api/companies")
      .then((list) => {
        if (list) setRows(list);
      })
      .catch(() => {
        setErrMsg("Server is off. Open http://127.0.0.1:8000.");
      })
      .finally(() => setLoading(false));
  }, []);

  const doneCount = rows.filter((r) => r.returned).length;
  const lateCount = rows.length - doneCount;

  const kpis = [
    { key: "All" as const, label: "Companies", value: rows.length, cls: "k-all", Icon: Building2 },
    { key: "late" as const, label: "Not filed", value: lateCount, cls: "k-late", Icon: Clock3 },
    { key: "done" as const, label: "GST filed", value: doneCount, cls: "k-Filed", Icon: CheckCircle2 },
  ];

  const pieParts = [
    { label: "Not filed", count: lateCount, color: "#dc2626" },
    { label: "GST filed", count: doneCount, color: "#059669" },
  ].filter((p) => p.count > 0);

  const total = rows.length || 1;
  let pieBg = "#d9d2c6";
  if (pieParts.length === 1) {
    pieBg = pieParts[0].color;
  } else if (pieParts.length > 1) {
    let acc = 0;
    const stops = pieParts.map((p) => {
      const start = (acc / total) * 100;
      acc += p.count;
      const end = (acc / total) * 100;
      return `${p.color} ${start}% ${end}%`;
    });
    pieBg = `conic-gradient(from -90deg, ${stops.join(", ")})`;
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const nextReset =
    now.getDate() < 11
      ? `11 ${MONTH_NAMES[month]} ${year}`
      : month === 11
        ? `11 Jan ${year + 1}`
        : `11 ${MONTH_NAMES[month + 1]} ${year}`;

  const visibleRows = rows.filter((r) => {
    if (!matchesSearch(r, query)) return false;
    if (current === "late") return !r.returned;
    if (current === "done") return Boolean(r.returned);
    return true;
  });

  function toggleFilter(key: FilterKey) {
    setCurrent((prev) => (prev === key && key !== "All" ? "All" : key));
  }

  return (
    <AppShell
      path="/dashboard"
      title="GST Dashboard"
      subtitle="Live from the desk list"
      toolbar={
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
      }
    >
      {errMsg && (
        <div className="status-banner err" role="status">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{errMsg}</span>
        </div>
      )}

      <div className="kpis">
        {kpis.map(({ key, label, value, cls, Icon }) => (
          <motion.button
            key={key}
            type="button"
            className={`kpi ${cls}`}
            aria-pressed={current === key}
            onClick={() => toggleFilter(key)}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.99 }}
            transition={{ duration: 0.14 }}
          >
            <div className="kpi-top">
              <b>{value}</b>
              <Icon size={20} strokeWidth={2} style={{ opacity: 0.85 }} aria-hidden="true" />
            </div>
            <span>{label}</span>
          </motion.button>
        ))}
      </div>

      <div className="grid">
        <section className="panel panel-pad">
          <h2>GST filing</h2>
          <div className="donut-wrap">
            <div
              className="donut-pie"
              role="img"
              aria-label="GST filing share"
              style={{ background: pieBg }}
            />
            <ul className="legend">
              {pieParts.length === 0 ? (
                <li>No data</li>
              ) : (
                pieParts.map((p) => (
                  <li key={p.label}>
                    <i style={{ background: p.color }} />
                    {p.label} · {p.count}
                  </li>
                ))
              )}
            </ul>
          </div>
        </section>

        <section className="panel panel-pad">
          <h2>{MONTH_NAMES[month]} {year}</h2>
          <div className="cal">
            {DAY_NAMES.map((d) => <em key={d}>{d}</em>)}
            {Array.from({ length: firstDay }, (_, i) => <b key={`empty-${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, idx) => {
              const day = idx + 1;
              const cls = [day === 11 ? "due" : "", day === now.getDate() ? "today" : ""]
                .filter(Boolean)
                .join(" ");
              return <b key={day} className={cls}>{day}</b>;
            })}
          </div>
          <p className="due-note">Returns close on the 11th. Next reset {nextReset}.</p>
        </section>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>S.No</th>
              <th>Company</th>
              <th>Phone</th>
              <th>GSTIN</th>
              <th>GST</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="empty">Loading companies…</td>
              </tr>
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty">No companies match this filter.</td>
              </tr>
            ) : (
              visibleRows.map((r, i) => (
                <tr key={`${r.company}-${i}`}>
                  <td className="sno">{i + 1}</td>
                  <td className="name">{r.company}</td>
                  <td className="mono">{r.phone}</td>
                  <td className="mono">{r.gstin}</td>
                  <td className={r.returned ? "file-ok" : "file-late"}>
                    {r.returned ? "GST filed" : "Not filed"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
