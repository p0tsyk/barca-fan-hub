import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { useLang } from "../i18n";

type Lineup = {
  id: number; title: string | null; formation: string; match_id: number | null;
  is_public: boolean; likes_count: number; created_at: string; author: string | null;
};

export default function MyLineups() {
  const { username, logout } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const [lineups, setLineups] = useState<Lineup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) { setLoading(false); return; }
    const token = localStorage.getItem("token");
    fetch("/api/lineups", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (r.status === 401) { logout(); navigate("/login"); return; }
        if (!r.ok || !Array.isArray(d)) throw new Error(t("ml_load_error"));
        setLineups(d as Lineup[]);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [username, logout, navigate, t]);

  const remove = async (id: number) => {
    const token = localStorage.getItem("token");
    const r = await fetch(`/api/lineups/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) setLineups((prev) => prev.filter((l) => l.id !== id));
    else setError(t("ml_delete_error"));
  };

  if (!username) {
    return (
      <>
        <h1>{t("nav_my_lineups")}</h1>
        <p className="muted">
          <Link to="/login" style={{ color: "#A50044" }}>{t("auth_login")}</Link>, {t("ml_login_hint").toLowerCase()}
        </p>
      </>
    );
  }

  return (
    <>
      <h1>{t("nav_my_lineups")}</h1>
      {error && (
        <p style={{ color: "#F04438" }}>
          {error}. <Link to="/login" style={{ color: "#A50044" }}>{t("ml_login_again")}</Link>
        </p>
      )}
      {loading && <p className="muted">...</p>}
      {!loading && !error && lineups.length === 0 && (
        <p className="muted">
          {t("ml_empty")}{" "}
          <Link to="/builder" style={{ color: "#A50044" }}>{t("nav_builder")}</Link>
        </p>
      )}
      {lineups.map((l) => (
        <article key={l.id} className="card"
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <strong>{l.title ?? `#${l.id}`}</strong>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
              {l.formation} · {new Date(l.created_at).toLocaleString("ru-RU")} · {t("ml_likes")}: {l.likes_count}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="badge" style={{ background: l.is_public ? "#12B76A" : "#667085" }}>
              {l.is_public ? t("ml_public") : t("ml_private")}
            </span>
            <button className="btn" style={{ background: "#F04438", padding: "6px 12px" }} onClick={() => remove(l.id)}>
              {t("ml_delete")}
            </button>
          </div>
        </article>
      ))}
    </>
  );
}