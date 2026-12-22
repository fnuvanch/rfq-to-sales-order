import {
  useState,
  type ButtonHTMLAttributes,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { Check, Copy, Pencil, Sparkles, X } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "sm" | "md";
export type BadgeTone = "neutral" | "ok" | "warn" | "info" | "danger";

function buttonClass(variant: ButtonVariant): string {
  switch (variant) {
    case "primary":
      return "bg-[var(--brand,#D97706)] text-white hover:bg-[var(--brand-hover,#B45309)] disabled:bg-slate-200 disabled:text-slate-400";
    case "secondary":
      return "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-300 disabled:bg-slate-50 disabled:text-slate-400";
    case "ghost":
      return "text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:text-slate-400";
    default: {
      const exhaustive: never = variant;
      return exhaustive;
    }
  }
}

function sizeClass(size: ButtonSize): string {
  return size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-3.5 text-sm";
}

function badgeClass(tone: BadgeTone): string {
  switch (tone) {
    case "ok":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "warn":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "info":
      return "border-indigo-200 bg-indigo-50 text-indigo-800";
    case "danger":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "neutral":
      return "border-slate-200 bg-slate-100 text-slate-700";
    default: {
      const exhaustive: never = tone;
      return exhaustive;
    }
  }
}

function dotClass(tone: BadgeTone): string {
  switch (tone) {
    case "ok":
      return "bg-emerald-500";
    case "warn":
      return "bg-amber-500";
    case "info":
      return "bg-indigo-500";
    case "danger":
      return "bg-rose-500";
    case "neutral":
      return "bg-slate-400";
    default: {
      const exhaustive: never = tone;
      return exhaustive;
    }
  }
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      className={`t-press t-focus inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg font-medium disabled:cursor-not-allowed ${sizeClass(size)} ${buttonClass(variant)} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function TextInput({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`t-focus h-9 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 ${className}`}
      {...props}
    />
  );
}

export function Select({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`t-focus h-9 w-full min-w-0 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 hover:border-slate-300 ${className}`}
      {...props}
    />
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-medium text-slate-800">{label}</span>
        {hint ? <span className="text-xs text-slate-500">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

export function FileField({
  label,
  accept,
  file,
  onFile,
}: {
  label: string;
  accept: string;
  file: File | null;
  onFile: (file: File | null) => void;
}) {
  return (
    <label className="block cursor-pointer text-sm">
      <span className="mb-1.5 block font-medium text-slate-800">{label}</span>
      <span className="t-press flex h-9 items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3 hover:border-[var(--brand,#D97706)] hover:bg-white">
        <span className="shrink-0 text-xs font-semibold text-[var(--brand-text,#92400E)]">
          Choose file
        </span>
        <span className="min-w-0 truncate font-mono-num text-xs text-slate-600">
          {file ? file.name : "No file selected"}
        </span>
        <input
          className="sr-only"
          type="file"
          accept={accept}
          onChange={(event) => onFile(event.target.files?.[0] ?? null)}
        />
      </span>
    </label>
  );
}

export function Alert({ children, tone = "danger" }: { children: ReactNode; tone?: "danger" | "ok" }) {
  const styles =
    tone === "ok"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : "border-rose-200 bg-rose-50 text-rose-900";
  return (
    <div className={`t-drawer-in rounded-lg border px-3.5 py-2.5 text-sm ${styles}`} role="alert">
      {children}
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white ${className}`}>
      {children}
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <Panel className={`p-4 sm:p-5 ${className}`}>{children}</Panel>;
}

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className = "",
}: {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-tight ${badgeClass(tone)} ${className}`}
    >
      {dot ? <span className={`h-1.5 w-1.5 rounded-full ${dotClass(tone)}`} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

export function ProvenanceTag({ source }: { source: string }) {
  return (
    <span className="micro-label inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px]">
      {source}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  tone = "default",
  popKey,
}: {
  label: string;
  value: string | number;
  subtext: string;
  tone?: "default" | "warn" | "danger" | "ok";
  popKey?: string | number;
}) {
  const valueTone =
    tone === "danger"
      ? "text-rose-700"
      : tone === "warn"
        ? "text-amber-700"
        : tone === "ok"
          ? "text-emerald-700"
          : "text-slate-900";
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
      <p className="micro-label">{label}</p>
      <p
        key={popKey !== undefined ? String(popKey) : undefined}
        className={`mt-2 font-mono-num text-2xl font-bold tracking-tight ${valueTone} ${popKey !== undefined ? "t-score-pop" : ""}`}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{subtext}</p>
    </div>
  );
}

export function Callout({
  title,
  tone = "emerald",
  children,
}: {
  title: string;
  tone?: "emerald" | "amber";
  children: ReactNode;
}) {
  const box =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50/90 text-emerald-950"
      : "border-amber-200 bg-amber-50/90 text-amber-950";
  const heading = tone === "emerald" ? "text-emerald-800" : "text-amber-800";
  const body = tone === "emerald" ? "text-emerald-900" : "text-amber-900";
  return (
    <div className={`rounded-xl border p-3.5 ${box}`}>
      <p className={`text-[11px] font-semibold uppercase tracking-wider ${heading}`}>{title}</p>
      <div className={`mt-1 text-xs leading-relaxed ${body}`}>{children}</div>
    </div>
  );
}

export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  className = "",
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void onCopy()}
      aria-label={`${label} ${value}`}
      className={`t-press t-focus inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium ${
        copied
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
      } ${className}`}
    >
      {copied ? <Check size={12} strokeWidth={2.2} aria-hidden="true" /> : <Copy size={12} strokeWidth={1.8} aria-hidden="true" />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

export function ConfidenceReviewPill({
  confidence,
  accepted,
  onAccept,
  onEdit,
}: {
  confidence: number;
  accepted?: boolean;
  onAccept?: () => void;
  onEdit?: () => void;
}) {
  const pctValue = Math.round(confidence * 100);
  const needsReview = !accepted && pctValue < 95;

  if (!needsReview) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
        <Check size={11} strokeWidth={2.4} aria-hidden="true" />
        <span className="font-mono-num">{accepted ? "Accepted" : `${pctValue}% confidence`}</span>
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
        <span className="font-mono-num">{pctValue}% confidence · review</span>
      </span>
      {onAccept ? (
        <button
          type="button"
          onClick={onAccept}
          className="t-press t-focus inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
        >
          <Check size={11} strokeWidth={2.2} aria-hidden="true" />
          Accept
        </button>
      ) : null}
      {onEdit ? (
        <button
          type="button"
          onClick={onEdit}
          className="t-press t-focus inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
        >
          <Pencil size={10} strokeWidth={2} aria-hidden="true" />
          Edit
        </button>
      ) : null}
    </div>
  );
}

export interface ActiveFilterChip {
  id: string;
  label: string;
  kind: "status" | "risk" | "text" | "minTotal" | "material";
  value: string;
}

export function parsePlainEnglishQuery(raw: string): ActiveFilterChip[] {
  const text = raw.trim();
  if (!text) return [];
  const lower = text.toLowerCase();
  const chips: ActiveFilterChip[] = [];

  if (/\bdrafts?\b/.test(lower)) {
    chips.push({ id: "status:draft", label: "Status: Draft", kind: "status", value: "draft" });
  }
  if (/\bapproved\b/.test(lower)) {
    chips.push({ id: "status:approved", label: "Status: Approved", kind: "status", value: "approved" });
  }
  if (/\bordered\b|\breleased\b/.test(lower)) {
    chips.push({ id: "status:ordered", label: "Status: Ordered", kind: "status", value: "ordered" });
  }
  if (/\bparsed\b|\bunquoted\b/.test(lower)) {
    chips.push({ id: "status:parsed", label: "Status: Parsed", kind: "status", value: "parsed" });
  }
  if (/\bquoted\b/.test(lower)) {
    chips.push({ id: "status:quoted", label: "Status: Quoted", kind: "status", value: "quoted" });
  }
  if (/\bopen\b|\bmismatch\b|\bexception\b/.test(lower)) {
    chips.push({ id: "status:open", label: "Status: Open mismatch", kind: "status", value: "open" });
  }
  if (/\bclosed\b|\bresolved\b/.test(lower)) {
    chips.push({ id: "status:closed", label: "Status: Closed", kind: "status", value: "closed" });
  }
  if (/\bmatched\b/.test(lower)) {
    chips.push({ id: "status:matched", label: "Status: Matched", kind: "status", value: "matched" });
  }
  if (/\bhigh[\s-]?risk\b|\bscrap\b|\bncr\b|\bcritical\b/.test(lower)) {
    chips.push({ id: "risk:high", label: "High scrap / NCR risk", kind: "risk", value: "high" });
  }
  if (/\btitanium\b|\bti-6al\b/.test(lower)) {
    chips.push({ id: "mat:titanium", label: "Alloy: Titanium", kind: "material", value: "titanium" });
  }
  if (/\binconel\b|\b718\b/.test(lower)) {
    chips.push({ id: "mat:inconel", label: "Alloy: Inconel", kind: "material", value: "inconel" });
  }
  if (/\baluminum\b|\b7075\b|\b6061\b/.test(lower)) {
    chips.push({ id: "mat:aluminum", label: "Alloy: Aluminum", kind: "material", value: "aluminum" });
  }

  const amountMatch = lower.match(/(?:over|above|>|>=)\s*\$?([\d,]+)(k)?/);
  if (amountMatch) {
    const base = Number(amountMatch[1].replace(/,/g, ""));
    const amount = amountMatch[2] ? base * 1000 : base;
    if (!Number.isNaN(amount) && amount > 0) {
      chips.push({
        id: `min:${amount}`,
        label: `Total >= ${money(amount)}`,
        kind: "minTotal",
        value: String(amount),
      });
    }
  }

  if (chips.length === 0) {
    chips.push({
      id: `text:${lower}`,
      label: `Matches "${text}"`,
      kind: "text",
      value: lower,
    });
  }

  return chips;
}

export function PlainEnglishFilterBar({
  placeholder,
  suggestions,
  chips,
  onApplyQuery,
  onRemoveChip,
  onClearAll,
}: {
  placeholder: string;
  suggestions: readonly string[];
  chips: ActiveFilterChip[];
  onApplyQuery: (query: string) => void;
  onRemoveChip: (id: string) => void;
  onClearAll: () => void;
}) {
  const [input, setInput] = useState("");

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!input.trim()) return;
    onApplyQuery(input);
    setInput("");
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Sparkles size={15} className="shrink-0 text-[var(--brand,#D97706)]" aria-hidden="true" />
          <label htmlFor="plain-english-filter" className="sr-only">
            Edit this view in plain English
          </label>
          <input
            id="plain-english-filter"
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={placeholder}
            className="t-focus h-8 w-full min-w-0 border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {suggestions.slice(0, 3).map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onApplyQuery(prompt)}
              className="t-press t-focus hidden cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 md:inline-flex"
            >
              {prompt}
            </button>
          ))}
          <Button type="submit" variant="secondary" size="sm">
            Apply
          </Button>
        </div>
      </form>
      {chips.length > 0 ? (
        <div className="t-drawer-in mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          <span className="micro-label mr-1">Active filters</span>
          {chips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--brand-border,#FDE68A)] bg-[var(--brand-soft,#FEF3C7)]/70 px-2.5 py-0.5 text-xs font-medium text-[var(--brand-text,#92400E)]"
            >
              {chip.label}
              <button
                type="button"
                onClick={() => onRemoveChip(chip.id)}
                aria-label={`Remove ${chip.label}`}
                className="t-focus ml-0.5 cursor-pointer rounded-full p-0.5 hover:bg-black/5"
              >
                <X size={11} aria-hidden="true" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onClearAll}
            className="t-focus ml-auto cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            Clear all
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display-serif text-2xl font-normal tracking-tight text-slate-900 sm:text-[28px]">
          {title}
        </h1>
        {description ? <p className="mt-1 text-sm text-slate-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">{body}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function SectionHead({
  title,
  hint,
  provenance,
  right,
}: {
  title: string;
  hint?: string;
  provenance?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {provenance ? <ProvenanceTag source={provenance} /> : null}
      </div>
      <div className="flex items-center gap-2">
        {hint ? <p className="micro-label">{hint}</p> : null}
        {right}
      </div>
    </div>
  );
}

export function TableScroll({ children }: { children: ReactNode }) {
  return <div className="saas-scroll overflow-x-auto">{children}</div>;
}

export function money(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function moneyCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (Math.abs(value) >= 10_000) return `$${(value / 1_000).toFixed(1)}k`;
  return money(value);
}

export function pct(value: number): string {
  return `${Math.round(value * 1000) / 10}%`;
}
