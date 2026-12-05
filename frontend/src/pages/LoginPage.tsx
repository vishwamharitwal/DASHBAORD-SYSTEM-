import { FormEvent, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { apiJson, navigate } from "../api";

export function LoginPage() {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ text: string; kind: "" | "ok" | "err" }>({ text: "", kind: "" });
  const [busy, setBusy] = useState(false);

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setMsg({ text: "", kind: "" });
    setBusy(true);
    try {
      await apiJson("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      navigate("/");
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Wrong username or password.", kind: "err" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-layout">
      <motion.section
        className="login-copy"
        aria-label="About GST Desk"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      >
        <p className="eyebrow">GST Desk</p>
        <h1>Where you can log in to see whose GST is filed — and whose is still open.</h1>
        <p className="lead">One place for company follow-ups, WhatsApp asks, and month-end filing ticks.</p>
        <ul className="points">
          <li>Send WhatsApp messages one-by-one or in bulk</li>
          <li>Mark GST filed with a tap before the 11th</li>
          <li>See whose return is still open on the dashboard</li>
        </ul>
      </motion.section>

      <motion.div
        className="login-shell"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
      >
        <main className="login-card" aria-labelledby="login-title">
          <div className="mark-logo" aria-hidden="true">G</div>
          <div>
            <h2 id="login-title">Admin login</h2>
            <p className="sub">Sign in to open the desk.</p>
          </div>
          <form onSubmit={onSubmit}>
            <label className="field" htmlFor="user">
              <span>Username</span>
              <input
                id="user"
                name="username"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            <label className="field" htmlFor="pass">
              <span>Password</span>
              <input
                id="pass"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <p className={`msg ${msg.kind}`} role="status">{msg.text}</p>
            <button type="submit" className="primary" disabled={busy}>
              <span>{busy ? "Signing in…" : "Sign in"}</span>
              {!busy && <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />}
            </button>
          </form>
          <p className="hint">Admin access only · Keep this password private</p>
        </main>
      </motion.div>
    </div>
  );
}
