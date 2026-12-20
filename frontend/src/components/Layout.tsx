import { NavLink, Outlet } from "react-router-dom";
import { ClipboardList, FileSpreadsheet, LayoutDashboard, Package, ShieldAlert, ShoppingCart } from "lucide-react";
import { useAuth } from "../auth";
import { roleLabel } from "../types";
import { Button } from "./ui";

const NAV = [
  { to: "/", label: "Sales desk", icon: LayoutDashboard },
  { to: "/rfqs", label: "RFQ ingest", icon: FileSpreadsheet },
  { to: "/quotes", label: "Quotes", icon: ClipboardList },
  { to: "/orders", label: "PO to order", icon: ShoppingCart },
  { to: "/exceptions", label: "Exceptions", icon: ShieldAlert },
  { to: "/catalog", label: "Part catalog", icon: Package },
];

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="bg-rail px-4 py-6 text-white">
        <p className="font-serif text-xl">Acme Motion Systems</p>
        <p className="mt-1 text-xs text-white/70">SA-101 · Quote to Order</p>
        <nav className="mt-8 space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-md px-3 py-2 text-sm ${isActive ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5 hover:text-white"}`
                }
              >
                <Icon size={16} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="mt-10 border-t border-white/10 pt-4 text-sm text-white/70">
          <p className="text-white">{user?.display_name}</p>
          <p>{user ? roleLabel(user.role) : ""}</p>
          <Button variant="ghost" className="mt-3 px-0 text-white/80" onClick={logout}>
            Sign out
          </Button>
        </div>
      </aside>
      <main className="px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-app">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
