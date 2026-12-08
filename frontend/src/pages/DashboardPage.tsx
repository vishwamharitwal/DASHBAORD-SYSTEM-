import { useEffect, useState } from "react";
import { AlertCircle, ArrowUpRight, Building2, CheckCircle2, Clock3, Search } from "lucide-react";
import { apiJson, Company, matchesSearch, navigate } from "../api";
import { AppShell } from "../components/AppShell";
import CountUp from "../components/reactbits/CountUp";
import SpotlightCard from "../components/reactbits/SpotlightCard";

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
      .catch((err) => {
        setErrMsg(err instanceof Error ? err.message : "Server is off. Open http://127.0.0.1:8000.");
      })
      .finally(() => setLoading(false));
  }, []);

  const totalCount = rows.length;
  const doneCount = rows.filter((r) => r.returned).length;
  const lateCount = totalCount - doneCount;
  const donePct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
  const latePct = totalCount ? 100 - donePct : 0;
  const chasedCount = rows.filter((r) => Boolean(r.lastOut)).length;
  const repliedCount = rows.filter((r) => Boolean(r.lastIn || r.file)).length;

  const kpis = [
    {
      key: "All" as const,
      label: "Companies",
      sub: "Total tracked clients",
      value: totalCount,
      tone: "blue",
      spot: "#2563eb",
      Icon: Building2,
    },
    {
      key: "late" as const,
      label: "Not filed",
      sub: `${latePct}% still open`,
      value: lateCount,
      tone: "red",
      spot: "#dc2626",
      Icon: Clock3,
    },
    {
      key: "done" as const,
      label: "GST filed",
      sub: `${donePct}% completed`,
      value: doneCount,
      tone: "teal",
      spot: "#0f766e",
      Icon: CheckCircle2,
    },
  ];

  const pieParts = [
    { label: "Not filed", count: lateCount, color: "#dc2626" },
    { label: "GST filed", count: doneCount, color: "#059669" },
  ].filter((p) => p.count > 0);

  const total = totalCount || 1;
  let pieBg = "#e2e8f0";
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
  const todayDate = now.getDate();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysLeft = 11 - todayDate;
  const countdownText =
    daysLeft > 0 ? `${daysLeft}d to 11th` : daysLeft === 0 ? "Due today" : "Past 11th";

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
        {kpis.map(({ key, label, sub, value, tone, spot, Icon }) => {
          const active = current === key;
          return (
            <SpotlightCard
              key={key}
              theme="light"
              spotlightColor={spot}
              intensity={0.14}
              borderGlow={0.75}
              spotlightSize={220}
              className={`kpi-spot ${tone}${active ? " is-active" : ""}`}
            >
              <button
                type="button"
                className="kpi-btn"
                aria-pressed={active}
                onClick={() => toggleFilter(key)}
              >
                <div className="kpi-head">
                  <span className="kpi-label">{label}</span>
                  <span className={`kpi-ico ${tone}`} aria-hidden="true">
                    <Icon size={17} strokeWidth={2} />
                  </span>
                </div>
                <div className="kpi-val">
                  {loading ? <span className="skel skel-lg" aria-hidden="true" /> : <CountUp to={value} duration={0.7} trigger="load" />}
                </div>
                <span className="kpi-sub">{sub}</span>
              </button>
            </SpotlightCard>
          );
        })}
      </div>

      <div className="grid">
        <section className="panel panel-pad filing-overview">
          <div className="panel-head-row">
            <h2>GST filing progress</h2>
            <div className="panel-actions">
              <button type="button" className="ghost sm-btn" onClick={() => navigate("/files")}>
                <span>Mark filed</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
              <button type="button" className="primary sm-btn" onClick={() => navigate("/")}>
                <span>Chase on Desk</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="overview-body">
            <div className="donut-box">
              <div
                className="donut-pie"
                role="img"
                aria-label={`GST filed ${donePct}%`}
                style={{ background: pieBg }}
              />
              <div className="donut-center">
                <strong>
                  <CountUp to={donePct} suffix="%" duration={0.8} trigger="load" />
                </strong>
                <span>Filed</span>
              </div>
            </div>

            <div className="overview-stats">
              <ul className="legend">
                {pieParts.length === 0 ? (
                  <li>No data</li>
                ) : (
                  pieParts.map((p) => (
                    <li key={p.label}>
                      <i style={{ background: p.color }} />
                      <span>{p.label}</span>
                      <b>{p.count}</b>
                    </li>
                  ))
                )}
              </ul>

              <div className="mini-metrics">
                <div className="mini-stat">
                  <span>Chased on WhatsApp</span>
                  <b>{chasedCount} / {totalCount}</b>
                </div>
                <div className="mini-stat">
                  <span>Docs / reply received</span>
                  <b>{repliedCount} / {totalCount}</b>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="panel panel-pad">
          <div className="panel-head-row">
            <h2>{MONTH_NAMES[month]} {year}</h2>
            <span className={`due-pill${daysLeft <= 3 ? " urgent" : ""}`}>{countdownText}</span>
          </div>
          <div className="cal">
            {DAY_NAMES.map((d) => <em key={d}>{d}</em>)}
            {Array.from({ length: firstDay }, (_, i) => <b key={`empty-${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, idx) => {
              const day = idx + 1;
              const cls = [day === 11 ? "due" : "", day === todayDate ? "today" : ""]
                .filter(Boolean)
                .join(" ");
              return <b key={day} className={cls}>{day}</b>;
            })}
          </div>
          <p className="due-note">Returns due on the 11th. Use Reset all on GST filing for a new cycle.</p>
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
              <th>Last contacted</th>
              <th>GST</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }, (_, k) => (
                <tr key={`skel-${k}`} aria-hidden="true">
                  <td className="sno"><span className="skel" style={{ width: 20 }} /></td>
                  <td><span className="skel" style={{ width: 130 }} /></td>
                  <td><span className="skel" style={{ width: 105 }} /></td>
                  <td><span className="skel" style={{ width: 128 }} /></td>
                  <td><span className="skel" style={{ width: 72 }} /></td>
                  <td><span className="skel" style={{ width: 70 }} /></td>
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="empty">No companies match this filter.</td>
              </tr>
            ) : (
              visibleRows.map((r, i) => (
                <tr key={`${r.company}-${i}`}>
                  <td className="sno">{i + 1}</td>
                  <td className="name">{r.company}</td>
                  <td className="mono">{r.phone}</td>
                  <td className="mono">{r.gstin}</td>
                  <td className="count">{r.lastOut || "Not yet"}</td>
                  <td>
                    <span className={`badge ${r.returned ? "filing-yes" : "filing-no"}`}>
                      {r.returned ? "GST filed" : "Not filed"}
                    </span>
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
