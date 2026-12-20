import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { useAuth } from "./auth";
import CatalogPage from "./pages/CatalogPage";
import DashboardPage from "./pages/DashboardPage";
import ExceptionsPage from "./pages/ExceptionsPage";
import LoginPage from "./pages/LoginPage";
import OrdersPage from "./pages/OrdersPage";
import QuoteDetailPage from "./pages/QuoteDetailPage";
import QuotesPage from "./pages/QuotesPage";
import RfqPage from "./pages/RfqPage";

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="px-6 py-10 text-sm text-secondary">Loading sales desk…</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/rfqs" element={<RfqPage />} />
        <Route path="/quotes" element={<QuotesPage />} />
        <Route path="/quotes/:id" element={<QuoteDetailPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/exceptions" element={<ExceptionsPage />} />
        <Route path="/catalog" element={<CatalogPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
