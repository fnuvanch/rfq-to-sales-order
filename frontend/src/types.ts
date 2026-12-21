export type Role = "sales_rep" | "sales_manager";

export type QuoteStatus = "draft" | "approved" | "ordered";
export type RfqStatus = "parsed" | "quoted";
export type PoStatus = "received" | "matched" | "exception";
export type ExceptionStatus = "open" | "closed";

export interface User {
  id: number;
  username: string;
  display_name: string;
  role: Role;
  is_active: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface RfqLine {
  id: number;
  line_no: number;
  raw_part_number: string;
  canonical_part_number: string;
  revision: string;
  description: string;
  material: string;
  quantity: number;
  due_date: string;
  parse_confidence: number;
}

export interface Rfq {
  id: number;
  rfq_number: string;
  customer_name: string;
  subject: string;
  due_date: string;
  status: RfqStatus;
  email_filename: string;
  bom_filename: string;
  parse_notes: string;
  created_at: string;
  created_by: string;
  lines: RfqLine[];
}

export interface QuoteLine {
  id: number;
  line_no: number;
  part_number: string;
  revision: string;
  description: string;
  material: string;
  quantity: number;
  due_date: string;
  material_cost: number;
  conversion_cost: number;
  historical_unit_cost: number;
  risk_buffer_pct: number;
  risk_reason: string;
  scrap_rate: number;
  ncr_count: number;
  base_margin_pct: number;
  margin_pct: number;
  unit_cost: number;
  unit_price: number;
  extended_price: number;
  sibling_context: string;
}

export interface Quote {
  id: number;
  quote_number: string;
  rfq_id: number;
  status: QuoteStatus;
  currency: string;
  subtotal: number;
  total: number;
  notes: string;
  approved_by: string;
  approved_at: string | null;
  created_at: string;
  created_by: string;
  customer_name: string;
  lines: QuoteLine[];
}

export interface PoLine {
  id: number;
  line_no: number;
  raw_part_number: string;
  canonical_part_number: string;
  quantity: number;
  unit_price: number;
  match_status: string;
  match_detail: string;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  quote_id: number | null;
  quote_number: string;
  customer_name: string;
  filename: string;
  source_format: string;
  status: PoStatus;
  match_summary: string;
  created_at: string;
  created_by: string;
  lines: PoLine[];
}

export interface SalesOrderLine {
  line_no: number;
  part_number: string;
  quantity: number;
  unit_price: number;
  due_date: string;
}

export interface SalesOrder {
  id: number;
  so_number: string;
  po_id: number;
  quote_id: number;
  customer_name: string;
  status: string;
  total: number;
  created_at: string;
  lines: SalesOrderLine[];
}

export interface ExceptionItem {
  id: number;
  po_id: number;
  quote_id: number | null;
  reason_code: string;
  detail: string;
  status: ExceptionStatus;
  created_at: string;
  po_number: string;
}

export interface Dashboard {
  rfq_count: number;
  draft_quotes: number;
  approved_quotes: number;
  open_exceptions: number;
  sales_orders: number;
  high_risk_parts: string[];
  sibling_status: Record<string, { configured: boolean; reachable: boolean; mode: string }>;
}

export interface PartAlias {
  alias: string;
  source_system: string;
  notes: string;
}

export interface Part {
  id: number;
  part_number: string;
  part_name: string;
  material: string;
  material_family: string;
  current_revision: string;
  family: string;
  blank_weight_lb: number;
  routing_hours: number;
  source_system: string;
  notes: string;
  aliases: PartAlias[];
}

export interface NcrRecord {
  id: number;
  ncr_number: string;
  part_number: string;
  source_system: string;
  defect: string;
  scrap_qty: number;
  lot_qty: number;
  severity: string;
  opened_on: string;
  narrative: string;
}

export function quoteStatusLabel(status: QuoteStatus): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "approved":
      return "Approved";
    case "ordered":
      return "Ordered";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export function rfqStatusLabel(status: RfqStatus): string {
  switch (status) {
    case "parsed":
      return "Parsed";
    case "quoted":
      return "Quoted";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export function exceptionStatusLabel(status: ExceptionStatus): string {
  switch (status) {
    case "open":
      return "Open";
    case "closed":
      return "Closed";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export function poStatusLabel(status: PoStatus): string {
  switch (status) {
    case "received":
      return "Received";
    case "matched":
      return "Matched";
    case "exception":
      return "Exception";
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}

export function roleLabel(role: Role): string {
  switch (role) {
    case "sales_rep":
      return "Sales rep";
    case "sales_manager":
      return "Sales manager";
    default: {
      const exhaustive: never = role;
      return exhaustive;
    }
  }
}
