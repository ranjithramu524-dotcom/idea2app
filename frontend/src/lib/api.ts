export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("idea2app_token");
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("idea2app_token", token);
  } else {
    localStorage.removeItem("idea2app_token");
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/api/auth/login")) {
      setStoredToken(null);
    }
    const errBody = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    const msg =
      typeof errBody.detail === "string"
        ? errBody.detail
        : Array.isArray(errBody.detail)
          ? errBody.detail.map((d: any) => d.msg).join(", ")
          : `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }

  return res.json();
}

export async function downloadProjectZip(projectId: number, projectName: string) {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}/export`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ detail: "Export failed" }));
    throw new Error(errBody.detail || "Export failed");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-fullstack.zip`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
