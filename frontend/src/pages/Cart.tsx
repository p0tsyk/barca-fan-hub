import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useCart } from "../cart";
import { useLang } from "../i18n";

type Region = { id: number; region: string; base_price: number };

export default function Cart() {
  const { t } = useLang();
  const { items, setQty, remove, clear, subtotal } = useCart();
  const { username } = useAuth();
  const navigate = useNavigate();
  const [regions, setRegions] = useState<Region[]>([]);
  const [regionId, setRegionId] = useState<number>(0);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/delivery-regions").then((r) => r.json()).then((list) => {
      setRegions(list);
      if (list.length) setRegionId(list[0].id);
    });
  }, []);

  const delivery = regions.find((r) => r.id === regionId)?.base_price ?? 0;
  const total = subtotal + delivery;

  const checkout = async () => {
    if (!username) {
      navigate("/login");
      return;
    }
    const token = localStorage.getItem("token");
    const r = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        delivery_region_id: regionId,
        items: items.map((i) => ({ variant_id: i.variantId, quantity: i.qty })),
      }),
    });
    const d = await r.json();
    if (!r.ok) {
      setNotice(d.error ?? t("cart_error"));
      return;
    }
    clear();
    setNotice(`${t("cart_order_ok")}: ${d.tracking_number}. ${t("cart_total")}: ${d.total_price.toFixed(2)} €`);
  };

  return (
    <>
      <h1>{t("cart_title")}</h1>
      {notice && <p style={{ color: "#067647" }}>{notice}</p>}
      {items.length === 0 && !notice && <p className="muted">{t("cart_empty")}</p>}
      {items.map((i) => (
        <article key={i.variantId} className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ flex: 1 }}>
            <strong>{i.name}</strong>
            <p className="muted" style={{ margin: "2px 0 0" }}>{t("cart_size")} {i.size} · {i.price.toFixed(2)} €</p>
          </div>
          <button className="btn" style={{ background: "#475467", padding: "4px 10px" }}
            onClick={() => setQty(i.variantId, i.qty - 1)}>−</button>
          <span style={{ minWidth: 24, textAlign: "center" }}>{i.qty}</span>
          <button className="btn" style={{ background: "#475467", padding: "4px 10px" }}
            onClick={() => setQty(i.variantId, i.qty + 1)}>+</button>
          <button className="btn" style={{ background: "#B42318", padding: "4px 10px" }}
            onClick={() => remove(i.variantId)}>✕</button>
        </article>
      ))}
      {items.length > 0 && (
        <div className="card" style={{ maxWidth: 420 }}>
          <p style={{ margin: "0 0 8px" }}>{t("cart_items")}: <strong>{subtotal.toFixed(2)} €</strong></p>
          <select aria-label="Регион доставки" className="input" value={regionId} onChange={(e) => setRegionId(Number(e.target.value))}>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>{r.region} — {t("cart_delivery")} {r.base_price.toFixed(2)} €</option>
            ))}
          </select>
          <p style={{ margin: "8px 0" }}>{t("cart_total")}: <strong>{total.toFixed(2)} €</strong></p>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn" onClick={checkout}>{t("cart_checkout")}</button>
            <button className="btn" style={{ background: "#475467" }} onClick={clear}>{t("cart_clear")}</button>
          </div>
        </div>
      )}
    </>
  );
}