import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useLang } from "../i18n";

type OrderItem = { product: string | null; size: string | null; quantity: number; price: number };
type Order = {
  id: number; status: string; tracking_number: string | null;
  delivery_price: number; total_price: number; created_at: string;
  region: string | null; items: OrderItem[];
};

export default function MyOrders() {
  const { username, logout } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) { setLoading(false); return; }
    const token = localStorage.getItem("token");
    fetch("/api/orders", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (r.status === 401) { logout(); navigate("/login"); return; }
        if (!r.ok || !Array.isArray(d)) throw new Error(t("mo_load_error"));
        setOrders(d as Order[]);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [username, logout, navigate, t]);

  if (!username) {
    return (
      <>
        <h1>{t("nav_my_orders")}</h1>
        <p className="muted">
          <Link to="/login" style={{ color: "#A50044" }}>{t("auth_login")}</Link>, {t("mo_login").toLowerCase()}
        </p>
      </>
    );
  }

  return (
    <>
      <h1>{t("nav_my_orders")}</h1>
      {error && (
        <p style={{ color: "#B42318" }}>
          {error}. <Link to="/login" style={{ color: "#A50044" }}>{t("ml_login_again")}</Link>
        </p>
      )}
      {loading && <p className="muted">...</p>}
      {!loading && !error && orders.length === 0 && <p className="muted">{t("mo_empty")}</p>}
      {orders.map((o) => (
        <article key={o.id} className="card">
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <strong>{t("mo_order")} {o.tracking_number ?? `#${o.id}`}</strong>
            <span className="badge" style={{ background: o.status === "created" ? "#175CD3" : "#067647" }}>
              {o.status}
            </span>
          </div>
          <p className="muted" style={{ margin: "6px 0" }}>
            {new Date(o.created_at).toLocaleString("ru-RU")} · {o.region ?? "—"}
          </p>
          {o.items.map((it, idx) => (
            <p key={idx} style={{ margin: "2px 0" }}>
              {it.quantity} × {it.product} ({t("mo_size")} {it.size}) — {(it.quantity * it.price).toFixed(2)} €
            </p>
          ))}
          <p style={{ margin: "8px 0 0" }}>
            {t("mo_total")}: <strong>{o.total_price.toFixed(2)} €</strong>
          </p>
        </article>
      ))}
    </>
  );
}