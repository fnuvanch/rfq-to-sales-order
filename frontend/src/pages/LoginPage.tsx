import { FormEvent, useState } from "react";
import { Navigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Layers, ShieldCheck } from "lucide-react";
import { useAuth } from "../auth";
import { Alert, Button, Field, TextInput } from "../components/ui";
import { useBrandTheme, type BrandPresetId } from "../lib/brand-theme";

const DEMOS = [
  {
    username: "sales",
    password: "sales-demo",
    label: "Sales rep",
    detail: "Ingest RFQs, review scrap buffers, adjust margin, validate POs",
  },
  {
    username: "manager",
    password: "manager-demo",
    label: "Sales manager",
    detail: "Full desk access plus quote approval and ERP release",
  },
] as const;

export default function LoginPage() {
  const { user, login } = useAuth();
  const { preset, presetId, setBrandPreset, presets } = useBrandTheme();
  const [username, setUsername] = useState("sales");
  const [password, setPassword] = useState("sales-demo");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function signIn(nextUser: string, nextPassword: string) {
    setBusy(true);
    setError(null);
    try {
      await login(nextUser, nextPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await signIn(username, password);
  }

  return (
    <div className="grid min-h-screen bg-[#F8F9FB] lg:grid-cols-[1.1fr_0.9fr]">
      {/* Left Brand & Workflow Narrative Column */}
      <section className="flex flex-col justify-between border-b border-slate-200 bg-white px-6 py-10 sm:px-10 lg:border-b-0 lg:border-r lg:px-14 lg:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: "var(--brand)" }}
            >
              {preset.initials}
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">{preset.name}</p>
              <p className="text-xs text-slate-500">RFQ-to-Sales-Order · {preset.plantLabel}</p>
            </div>
          </div>
          <select
            aria-label="Customer tenant theme"
            value={presetId}
            onChange={(event) => setBrandPreset(event.target.value as BrandPresetId)}
            className="t-focus h-8 cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-white"
          >
            {presets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="my-12 max-w-lg">
          <span className="micro-label">Commercial Operations Suite</span>
          <h1 className="font-display-serif mt-3 text-3xl font-normal leading-tight tracking-tight text-slate-900 sm:text-[36px]">
            Turn customer RFQs into scrap-aware quotes and released sales orders
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            Ingest RFQ emails and BOM spreadsheets, price every line from historical job cost and NCR scrap buffers, approve branded PDF quotes, and three-way match incoming POs before ERP write-back.
          </p>

          <dl className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
            <div className="flex items-start gap-3 py-3.5">
              <Layers size={16} className="mt-0.5 shrink-0 text-[var(--brand,#D97706)]" aria-hidden="true" />
              <div>
                <dt className="text-xs font-semibold text-slate-900">1. RFQ &amp; BOM extraction</dt>
                <dd className="mt-0.5 text-xs text-slate-600">
                  Resolves EN-101, QA-101, and QA-102 part aliases with confidence flags.
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-3.5">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[var(--brand,#D97706)]" aria-hidden="true" />
              <div>
                <dt className="text-xs font-semibold text-slate-900">2. Scrap-aware margin protection</dt>
                <dd className="mt-0.5 text-xs text-slate-600">
                  Applies 4%–12% risk buffers for Titanium, Inconel, and historical NCR defects.
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-3 py-3.5">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--brand,#D97706)]" aria-hidden="true" />
              <div>
                <dt className="text-xs font-semibold text-slate-900">3. Human-in-the-loop PO match</dt>
                <dd className="mt-0.5 text-xs text-slate-600">
                  Matching POs write a sales order to {preset.erp}; variances route to Exceptions.
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <p className="text-xs text-slate-500">
          Connected ERP: <span className="font-medium text-slate-700">{preset.erp}</span> · Local portfolio demo environment
        </p>
      </section>

      {/* Right Sign-In Card */}
      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <form
          onSubmit={onSubmit}
          className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <p className="micro-label">Local Workspace Access</p>
          <h2 className="font-display-serif mt-1.5 text-2xl font-normal text-slate-900">
            Sign in to the sales desk
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Select a seeded commercial role below or enter credentials directly.
          </p>

          <div className="mt-5 grid gap-2">
            {DEMOS.map((demo) => {
              const isActive = username === demo.username;
              return (
                <button
                  key={demo.username}
                  type="button"
                  disabled={busy}
                  aria-pressed={isActive}
                  onClick={() => {
                    setUsername(demo.username);
                    setPassword(demo.password);
                    void signIn(demo.username, demo.password);
                  }}
                  className={`t-press t-focus flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-left disabled:opacity-60 ${
                    isActive
                      ? "border-[var(--brand-border,#FDE68A)] bg-[var(--brand-soft,#FEF3C7)]/45"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">{demo.label}</span>
                    <span className="mt-0.5 block text-xs text-slate-600">{demo.detail}</span>
                  </span>
                  <span className="font-mono-num shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {demo.username}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 space-y-4 border-t border-slate-200 pt-5">
            <Field label="Username">
              <TextInput
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
              />
            </Field>
            <Field label="Password">
              <TextInput
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
              />
            </Field>
          </div>

          {error ? (
            <div className="mt-4">
              <Alert>{error}</Alert>
            </div>
          ) : null}

          <Button className="mt-6 w-full" disabled={busy} type="submit">
            {busy ? "Signing in..." : "Enter sales desk"}
            <ArrowRight size={15} aria-hidden="true" />
          </Button>
        </form>
      </section>
    </div>
  );
}
