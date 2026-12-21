import type {
  Dashboard,
  ExceptionItem,
  NcrRecord,
  Part,
  PurchaseOrder,
  Quote,
  Rfq,
  SalesOrder,
  TokenResponse,
  User,
} from "./types";

const TOKEN_KEY = "sa101.token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) detail = payload.detail;
    } catch {
      detail = response.statusText || detail;
    }
    throw new Error(detail);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<User>("/api/auth/me"),
  dashboard: () => request<Dashboard>("/api/dashboard"),
  rfqs: () => request<Rfq[]>("/api/rfqs"),
  rfq: (id: number) => request<Rfq>(`/api/rfqs/${id}`),
  ingestRfq: (email: File, bom: File | null) => {
    const data = new FormData();
    data.append("email_file", email);
    if (bom) data.append("bom_file", bom);
    return request<Rfq>("/api/rfqs/ingest", { method: "POST", body: data });
  },
  quotes: () => request<Quote[]>("/api/quotes"),
  quote: (id: number) => request<Quote>(`/api/quotes/${id}`),
  createQuote: (rfqId: number) => request<Quote>(`/api/quotes/from-rfq/${rfqId}`, { method: "POST" }),
  adjustMargin: (quoteId: number, lineId: number, marginPct: number) =>
    request<Quote>(`/api/quotes/${quoteId}/margin`, {
      method: "PATCH",
      body: JSON.stringify({ line_id: lineId, margin_pct: marginPct }),
    }),
  approveQuote: (quoteId: number) => request<Quote>(`/api/quotes/${quoteId}/approve`, { method: "POST" }),
  fetchQuotePdf: async (quoteId: number) => {
    const headers = new Headers();
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`/api/quotes/${quoteId}/pdf`, { headers });
    if (!response.ok) throw new Error("PDF export failed");
    return response.blob();
  },
  downloadQuotePdf: async (quoteId: number, quoteNumber: string) => {
    const blob = await api.fetchQuotePdf(quoteId);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${quoteNumber}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  },
  purchaseOrders: () => request<PurchaseOrder[]>("/api/purchase-orders"),
  ingestPo: (file: File, quoteId?: number) => {
    const data = new FormData();
    data.append("po_file", file);
    if (quoteId) data.append("quote_id", String(quoteId));
    return request<PurchaseOrder>("/api/purchase-orders/ingest", { method: "POST", body: data });
  },
  salesOrders: () => request<SalesOrder[]>("/api/sales-orders"),
  exceptions: () => request<ExceptionItem[]>("/api/exceptions"),
  closeException: (id: number) => request<ExceptionItem>(`/api/exceptions/${id}/close`, { method: "POST" }),
  parts: () => request<Part[]>("/api/catalog/parts"),
  ncrs: () => request<NcrRecord[]>("/api/catalog/ncrs"),
};
