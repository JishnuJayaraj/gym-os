export class ApiError extends Error {
  status: number;
  body: any;
  constructor(status: number, body: any) {
    const detail = body?.detail;
    super(typeof detail === "string" ? detail : Array.isArray(detail) ? `Invalid ${detail[0]?.loc?.slice(-1)}: ${detail[0]?.msg}` : `Request failed (${status})`);
    this.status = status;
    this.body = body;
  }
}

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const response = await fetch(`/api${path}`, {
    method,
    headers: { "X-Gym": "1", ...(body !== undefined && !form ? { "Content-Type": "application/json" } : {}) },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    credentials: "same-origin",
    signal: AbortSignal.timeout(method === "GET" || method === "PUT" ? 15000 : 120000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data as T;
}
