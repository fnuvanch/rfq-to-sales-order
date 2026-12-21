import { FormEvent, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth";
import { Alert, Button, Field, TextInput } from "../components/ui";

const DEMOS = [
  { username: "sales", password: "sales-demo", label: "Sales rep", detail: "Ingest RFQs, price, adjust margin" },
  { username: "manager", password: "manager-demo", label: "Sales manager", detail: "Approve quotes" },
] as const;

export default function LoginPage() {
  const { user, login } = useAuth();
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
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await signIn(username, password);
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
      <section className="flex flex-col justify-center bg-rail px-6 py-12 sm:px-10 lg:px-16">
        <div className="max-w-md">
          <p className="font-serif text-2xl font-medium text-ink">Acme Motion Systems</p>
          <p className="mt-1 text-sm text-muted">SA-101 · Quote to order</p>
          <h1 className="mt-8 font-serif text-[36px] font-medium leading-[1.15] text-ink">
            Turn a customer RFQ into a released sales order
          </h1>
          <p className="mt-4 text-sm leading-6 text-secondary">
            Parse the email and BOM, price from historical jobs and NCR scrap, approve a quote, then match the purchase order.
          </p>
          <ol className="mt-10 space-y-3 text-sm text-secondary">
            <li>1. Ingest RFQ email and BOM</li>
            <li>2. Review cost, scrap buffer, and margin</li>
            <li>3. Match the PO or send it to exceptions</li>
          </ol>
        </div>
      </section>
      <section className="flex items-center justify-center bg-canvas px-4 py-10">
        <form onSubmit={onSubmit} className="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-raise sm:p-8">
          <h2 className="font-serif text-2xl font-medium text-ink">Sign in</h2>
          <p className="mt-2 text-sm text-secondary">Demo accounts for this local desk</p>
          <div className="mt-5 grid gap-2">
            {DEMOS.map((demo) => (
              <button
                key={demo.username}
                type="button"
                disabled={busy}
                onClick={() => {
                  setUsername(demo.username);
                  setPassword(demo.password);
                  void signIn(demo.username, demo.password);
                }}
                className="flex items-center justify-between rounded-control border border-line px-3 py-3 text-left hover:bg-raised disabled:opacity-60"
              >
                <span>
                  <span className="block text-sm font-medium text-ink">{demo.label}</span>
                  <span className="block text-xs text-muted">{demo.detail}</span>
                </span>
                <span className="font-mono text-xs text-muted">{demo.username}</span>
              </button>
            ))}
          </div>
          <div className="mt-6 space-y-4">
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
            {busy ? "Signing in" : "Sign in"}
          </Button>
        </form>
      </section>
    </div>
  );
}
