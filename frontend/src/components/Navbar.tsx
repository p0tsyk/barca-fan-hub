import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../auth";
import { useCart } from "../cart";
import { useLang } from "../i18n";

export default function Navbar() {
  const { username, logout } = useAuth();
  const { items } = useCart();
  const { lang, setLang, t } = useLang();
  const count = (items ?? []).reduce((s: number, i: any) => s + (i.quantity || 0), 0);

  const links = [
    { to: "/", label: t("nav_home") },
    { to: "/matches", label: t("nav_matches") },
    { to: "/squad", label: t("nav_squad") },
    { to: "/builder", label: t("nav_builder") },
    { to: "/lineups", label: t("nav_top_lineups") },
    { to: "/my-lineups", label: t("nav_my_lineups") },
    { to: "/shop", label: t("nav_shop") },
    { to: "/my-orders", label: t("nav_my_orders") },
    { to: "/tribune", label: t("nav_tribune") },
  ];

  return (
    <header className="navbar">
      {/* Ряд 1: логотип + язык + вход */}
      <div
        className="container"
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, paddingTop: 10 }}
      >
        <Link to="/" className="logo" style={{ textDecoration: "none" }}>Barça Fan Hub</Link>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            className="btn"
            style={{
              background: "transparent",
              border: "1px solid rgba(255,255,255,0.6)",
              padding: "4px 10px",
              fontSize: 12,
            }}
            title="Switch language / Сменить язык"
            onClick={() => setLang(lang === "ru" ? "en" : "ru")}
          >
            {lang === "ru" ? "RU" : "EN"}
          </button>
          {username ? (
            <>
              <span className="muted">{username}</span>
              <button className="btn" onClick={logout}>{t("auth_logout")}</button>
            </>
          ) : (
            <Link to="/login" className="btn" style={{ textDecoration: "none" }}>
              {t("auth_login")}
            </Link>
          )}
        </div>
      </div>
      {/* Ряд 2: меню */}
      <div className="container" style={{ paddingBottom: 12 }}>
        <nav style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? "active" : "")}>
              {l.label}
            </NavLink>
          ))}
          <NavLink to="/cart" className={({ isActive }) => (isActive ? "active" : "")}>
            {t("nav_cart")} ({count})
          </NavLink>
        </nav>
      </div>
    </header>
  );
}