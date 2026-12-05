import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { DeskPage } from "./pages/DeskPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FilesPage } from "./pages/FilesPage";
import { LoginPage } from "./pages/LoginPage";

const TITLES: Record<string, string> = {
  "/login": "Login · GST Desk",
  "/": "GST Desk",
  "/dashboard": "Dashboard",
  "/files": "GST filing",
};

export function App() {
  const [path, setPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    document.title = TITLES[path] || "GST Desk";
  }, [path]);

  const page =
    path === "/login" ? (
      <LoginPage />
    ) : path === "/dashboard" ? (
      <DashboardPage />
    ) : path === "/files" ? (
      <FilesPage />
    ) : (
      <DeskPage />
    );

  return <MotionConfig reducedMotion="user">{page}</MotionConfig>;
}
