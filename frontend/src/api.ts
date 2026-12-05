export interface Company {
  company: string;
  phone: string;
  gstin: string;
  lastOut: string;
  lastIn: string;
  file: string;
  returned?: boolean;
  frequency?: string;
  returnType?: string;
  portalId?: string;
  portalPass?: string;
  notes?: string;
}

export interface ApiResult {
  ok?: boolean;
  note?: string;
  detail?: string;
  returned?: boolean;
  sent?: number;
}

export function navigate(to: string) {
  if (window.location.pathname === to) return;
  window.history.pushState({}, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export async function apiJson<T = ApiResult>(url: string, init?: RequestInit): Promise<T | null> {
  const res = await fetch(url, init);
  if (res.status === 401 && url !== "/api/login") {
    navigate("/login");
    return null;
  }
  const data = (await res.json().catch(() => ({}))) as T & { detail?: string };
  if (!res.ok) {
    throw new Error(data.detail || "Request failed.");
  }
  return data;
}

export async function logout() {
  try {
    await fetch("/api/logout", { method: "POST" });
  } finally {
    navigate("/login");
  }
}

export function matchesSearch(r: Company, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return `${r.company} ${r.phone} ${r.gstin}`.toLowerCase().includes(q);
}
