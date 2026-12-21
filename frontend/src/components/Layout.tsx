import { NavLink, Outlet } from "react-router-dom";
import { useState } from "react";
import {
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Package,
  ShieldAlert,
  ShoppingCart,
  X,
} from "lucide-react";
import { useAuth } from "../auth";
import { roleLabel } from "../types";

const NAV = [
  { to: "/", label: "Sales desk", icon: LayoutDashboard },
  { to: "/rfqs", label: "RFQ ingest", icon: FileSpreadsheet },
  { to: "/quotes", label: "Quotes", icon: ClipboardList },
  { to: "/orders", label: "PO to order", icon: ShoppingCart },
  { to: "/exceptions", label: "Exceptions", icon: ShieldAlert },
  { to: "/catalog", label: "Part catalog", icon: Package },
] as const;

function initialsFor(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Primary">
      {NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex h-10 items-center gap-2.5 rounded-control px-2.5 text-sm transition-colors duration-150 ${
                isActive ? "bg-accent text-white" : "text-secondary hover:bg-accent-soft hover:text-ink"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={16} strokeWidth={1.75} className={`shrink-0 ${isActive ? "text-white" : "text-muted"}`} aria-hidden="true" />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-line bg-rail px-3 py-4 lg:flex">
          <div className="px-2.5">
            <p className="font-serif text-lg font-medium text-ink">Acme Motion Systems</p>
            <p className="mt-1 text-xs leading-4 text-muted">SA-101 · Quote to order</p>
          </div>
          <div className="mt-6 flex-1 overflow-y-auto">
            <NavItems />
          </div>
          {user ? (
            <div className="mt-3 flex items-center gap-3 rounded-card border border-line bg-surface px-3 py-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink">
                {initialsFor(user.display_name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{user.display_name}</p>
                <p className="truncate text-xs text-muted">{roleLabel(user.role)}</p>
              </div>
              <button type="button" className="text-xs text-secondary hover:text-ink" onClick={logout}>
                Sign out
              </button>
            </div>
          ) : null}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
            <div>
              <p className="text-sm font-medium">Acme Motion Systems</p>
              <p className="font-mono text-xs text-muted">SA-101</p>
            </div>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-control text-ink hover:bg-raised"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
              <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
            </button>
          </header>
          {menuOpen ? (
            <div id="mobile-nav" className="border-b border-line bg-rail px-3 py-3 lg:hidden">
              <NavItems onNavigate={() => setMenuOpen(false)} />
              {user ? (
                <button type="button" className="mt-3 px-2.5 text-sm text-secondary" onClick={logout}>
                  Sign out
                </button>
              ) : null}
            </div>
          ) : null}
          <main id="main" className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-app">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
