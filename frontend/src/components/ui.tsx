import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

type ButtonVariant = "primary" | "secondary" | "ghost";
type BadgeTone = "neutral" | "ok" | "warn" | "danger";

function buttonClass(variant: ButtonVariant): string {
  switch (variant) {
    case "primary":
      return "bg-accent text-white hover:bg-accent-hover disabled:bg-line disabled:text-muted";
    case "secondary":
      return "border border-line bg-surface text-ink hover:bg-raised disabled:text-muted";
    case "ghost":
      return "text-secondary hover:bg-raised hover:text-ink disabled:text-muted";
    default: {
      const exhaustive: never = variant;
      return exhaustive;
    }
  }
}

function badgeClass(tone: BadgeTone): string {
  switch (tone) {
    case "ok":
      return "bg-ok-soft text-ok";
    case "warn":
      return "bg-warn-soft text-warn";
    case "danger":
      return "bg-danger-soft text-danger";
    case "neutral":
      return "bg-raised text-secondary";
    default: {
      const exhaustive: never = tone;
      return exhaustive;
    }
  }
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`inline-flex h-10 items-center justify-center rounded-control px-4 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed ${buttonClass(variant)} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className="h-10 w-full rounded-control border border-line bg-surface px-3 text-sm text-ink outline-none placeholder:text-muted"
      {...props}
    />
  );
}

export function Select({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`h-10 w-full rounded-control border border-line bg-surface px-3 text-sm text-ink ${className}`}
      {...props}
    />
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-ink">{label}</span>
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
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-ink">{label}</span>
      <span className="flex h-10 items-center gap-3 rounded-control border border-line bg-surface px-3">
        <span className="shrink-0 text-sm font-medium text-accent">Choose file</span>
        <span className="min-w-0 truncate text-sm text-secondary">{file ? file.name : "No file chosen"}</span>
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

export function Alert({ children }: { children: ReactNode }) {
  return <div className="rounded-control border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{children}</div>;
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card border border-line bg-surface shadow-raise ${className}`}>{children}</section>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <Panel className={`p-5 ${className}`}>{children}</Panel>;
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: BadgeTone }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${badgeClass(tone)}`}>{children}</span>;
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
        <h1 className="font-serif text-[32px] font-medium leading-[1.15] tracking-tight text-ink">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-5 text-secondary">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="font-medium text-ink">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-5 text-secondary">{body}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function SectionHead({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <h2 className="text-base font-medium text-ink">{title}</h2>
      {hint ? <p className="micro">{hint}</p> : null}
    </div>
  );
}

export function TableScroll({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>;
}

export function money(value: number): string {
  return value.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function pct(value: number): string {
  return `${Math.round(value * 1000) / 10}%`;
}
