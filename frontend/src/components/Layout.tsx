import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  ClipboardList,
  Database,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldAlert,
  ShoppingCart,
  X,
} from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import {
  DESK_REFRESH_EVENT,
  useBrandTheme,
  type BrandPresetId,
} from "../lib/brand-theme";
import type { Dashboard } from "../types";
import { roleLabel } from "../types";

const NAV = [
  { to: "/", label: "Sales desk", icon: LayoutDashboard, badgeKey: null },
  { to: "/rfqs", label: "RFQ ingest", icon: FileSpreadsheet, badgeKey: "rfq_count" },
  { to: "/quotes", label: "Quotes", icon: ClipboardList, badgeKey: "draft_quotes" },
  { to: "/orders", label: "PO to order", icon: ShoppingCart, badgeKey: "sales_orders" },
  { to: "/exceptions", label: "Exceptions", icon: ShieldAlert, badgeKey: "open_exceptions" },
  { to: "/catalog", label: "Part catalog", icon: Package, badgeKey: null },
] as const;

function initialsFor(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function SidebarContent({
  counts,
  onNavigate,
}: {
  counts: Dashboard | null;
  onNavigate?: () => void;
}) {
  const { user, logout } = useAuth();
  const { preset, presetId, setBrandPreset, presets } = useBrandTheme();

  return (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Customer Brand Header */}
        <div className="border-b border-slate-200 px-4 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
              style={{ backgroundColor: "var(--brand)" }}
              aria-hidden="true"
            >
              {preset.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{preset.name}</p>
              <p className="truncate text-[11px] text-slate-500">RFQ-to-Sales-Order</p>
            </div>
          </div>

          {/* Live White-Label Tenant Switcher */}
          <div className="mt-3">
            <label htmlFor="tenant-preset-select" className="micro-label mb-1 block">
              Customer tenant
            </label>
            <select
              id="tenant-preset-select"
              value={presetId}
              onChange={(event) => setBrandPreset(event.target.value as BrandPresetId)}
              className="t-focus h-8 w-full cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-800 hover:border-slate-300 hover:bg-white"
            >
              {presets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.plantLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Primary Navigation with 2.5px left brand bar */}
        <nav className="mt-3 flex flex-col gap-0.5 px-2.5" aria-label="Primary">
          {NAV.map((item) => {
            const Icon = item.icon;
            const countVal =
              counts && item.badgeKey ? counts[item.badgeKey] : null;
            const isAlertBadge = item.badgeKey === "open_exceptions" && (countVal ?? 0) > 0;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `t-press t-focus relative flex h-9 items-center justify-between gap-2 rounded-lg px-2.5 text-sm ${
                    isActive
                      ? "bg-[var(--brand-soft,#FEF3C7)]/60 font-semibold text-[var(--brand-text,#92400E)]"
                      : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <span
                        className="absolute bottom-1.5 left-0 top-1.5 w-[2.5px] rounded-r-full"
                        style={{ backgroundColor: "var(--brand)" }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        size={16}
                        strokeWidth={isActive ? 2 : 1.75}
                        className="shrink-0"
                        style={isActive ? { color: "var(--brand)" } : undefined}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {countVal !== null && countVal > 0 ? (
                      <span
                        className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                          isAlertBadge
                            ? "bg-rose-100 text-rose-800"
                            : isActive
                              ? "bg-white/80 text-[var(--brand-text,#92400E)]"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {countVal}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom-pinned System of Record card + User profile chip */}
      <div className="space-y-3 border-t border-slate-200 p-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="micro-label flex items-center gap-1.5">
              <Database size={11} aria-hidden="true" />
              System of record
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Synced
            </span>
          </div>
          <p className="mt-1.5 truncate text-xs font-semibold text-slate-900">{preset.erp}</p>
          <p className="truncate text-[11px] text-slate-500">
            {preset.crm} · {preset.plantLabel}
          </p>
          <dl className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-slate-200/80 pt-2 text-center">
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500">RFQs</dt>
              <dd className="font-mono-num text-xs font-semibold text-slate-900">
                {counts?.rfq_count ?? 0}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500">Quotes</dt>
              <dd className="font-mono-num text-xs font-semibold text-slate-900">
                {(counts?.draft_quotes ?? 0) + (counts?.approved_quotes ?? 0)}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500">Orders</dt>
              <dd className="font-mono-num text-xs font-semibold text-slate-900">
                {counts?.sales_orders ?? 0}
              </dd>
            </div>
          </dl>
        </div>

        {user ? (
          <div className="flex items-center gap-2.5 px-1">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
              style={{
                backgroundColor: "var(--brand-soft)",
                color: "var(--brand-text)",
              }}
            >
              {initialsFor(user.display_name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">{user.display_name}</p>
              <p className="truncate text-[11px] text-slate-500">{roleLabel(user.role)}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="t-press t-focus inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut size={14} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function Layout() {
  const { preset } = useBrandTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [counts, setCounts] = useState<Dashboard | null>(null);

  useEffect(() => {
    let active = true;
    const loadCounts = () => {
      api
        .dashboard()
        .then((data) => {
          if (active) setCounts(data);
        })
        .catch(() => {
          // Keep previous counts if transient error occurs
        });
    };
    loadCounts();
    window.addEventListener(DESK_REFRESH_EVENT, loadCounts);
    return () => {
      active = false;
      window.removeEventListener(DESK_REFRESH_EVENT, loadCounts);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-slate-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-slate-200 focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>

      <div className="flex min-h-screen">
        {/* Zone A: Fixed 240px Left Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <SidebarContent counts={counts} />
        </aside>

        {/* Zone B + Zone C Canvas */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Header */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[11px] font-bold text-white"
                style={{ backgroundColor: "var(--brand)" }}
              >
                {preset.initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{preset.name}</p>
                <p className="truncate text-[11px] text-slate-500">RFQ-to-Sales-Order</p>
              </div>
            </div>
            <button
              type="button"
              className="t-press t-focus inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={18} strokeWidth={1.75} /> : <Menu size={18} strokeWidth={1.75} />}
              <span className="sr-only">{menuOpen ? "Close navigation" : "Open navigation"}</span>
            </button>
          </header>

          {/* Mobile Slide-Over Drawer */}
          {menuOpen ? (
            <div className="fixed inset-0 z-40 flex lg:hidden">
              <div
                className="t-backdrop-in fixed inset-0 bg-slate-900/35"
                onClick={() => setMenuOpen(false)}
                aria-hidden="true"
              />
              <div
                id="mobile-nav-drawer"
                className="t-drawer-in relative z-10 flex h-full w-[264px] max-w-[82vw] flex-col bg-white shadow-xl"
              >
                <SidebarContent counts={counts} onNavigate={() => setMenuOpen(false)} />
              </div>
            </div>
          ) : null}

          <main id="main" className="min-w-0 flex-1">
            <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
