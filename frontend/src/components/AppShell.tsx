import { ReactNode } from "react";
import { motion } from "motion/react";
import { CheckSquare, LayoutDashboard, LogOut, MessageSquareText } from "lucide-react";
import { logout, navigate } from "../api";

interface AppShellProps {
  path: string;
  title: string;
  subtitle: string;
  toolbar?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "GST Desk", icon: MessageSquareText },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/files", label: "GST filing", icon: CheckSquare },
] as const;

export function AppShell({ path, title, subtitle, toolbar, children }: AppShellProps) {
  return (
    <div className="app-frame">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-brand">
          <div className="mark-logo" aria-hidden="true">G</div>
          <div>
            <strong>GST Desk</strong>
            <small>Monthly follow-up</small>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = path === href;
            return (
              <a
                key={href}
                href={href}
                className={`side-link${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(href);
                }}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon size={17} strokeWidth={2} className="nav-ico" aria-hidden="true" />
                <span className="nav-txt">{label}</span>
              </a>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <button type="button" className="side-logout" onClick={() => void logout()}>
            <LogOut size={16} strokeWidth={2} aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="page-head">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="topbar-tools">{toolbar}</div>
        </header>

        <div className="mobile-nav" aria-label="Mobile navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = path === href;
            return (
              <a
                key={href}
                href={href}
                className={`nav ${active ? "primary" : "soft"}`}
                aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(href);
                }}
              >
                <Icon size={15} strokeWidth={2} aria-hidden="true" />
                <span>{label}</span>
              </a>
            );
          })}
          <button type="button" className="ghost" onClick={() => void logout()}>
            <LogOut size={15} strokeWidth={2} aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>

        <main className="shell">{children}</main>
      </div>
    </div>
  );
}
