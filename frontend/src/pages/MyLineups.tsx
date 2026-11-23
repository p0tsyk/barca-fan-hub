import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

type Lineup = {
  id: number;
  title: string | null;
  formation: string;
  match_id: number | null;
  is_public: boolean;
  likes_count: number;
  created_at: string;
  author: string | null;
};

export default function MyLineups() {
  const { username, logout } = useAuth();
  const navigate = useNavigate();
  const [lineups, setLineups] = useState<Lineup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) {
      setLoading(false);
      return;
    }
    const token = localStorage.getItem("token");
    fetch("/api/lineups", { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (r.status === 401) {
          logout();
          navigate("/login");
          return;
        }
        if (!r.ok || !Array.isArray(d)) {
          throw new Error("Не удалось загрузить составы");
        }
        setLineups(d as Lineup[]);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [username, logout, navigate]);

  const remove = async (id: number) => {
    const token = localStorage.getItem("token");
    const r = await fetch(`/api/lineups/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) {
      setLineups((prev) => prev.filter((l) => l.id !== id));
    } else {
      setError("Не удалось удалить состав");
    }
  };

  if (!username) {
    return (
      <>
        <h1>Мои составы</h1>
        <p className="muted">
          <Link to="/login" style={{ color: "#A50044" }}>Войди</Link>, чтобы увидеть сохранённые составы.
        </p>
      </>
    );
  }

  return (
    <>
      <h1>Мои составы</h1>
      {error && (
        <p style={{ color: "#F04438" }}>
          {error}. <Link to="/login" style={{ color: "#A50044" }}>Войди заново</Link>
        </p>
      )}
      {loading && <p className="muted">Загрузка...</p>}
      {!loading && !error && lineups.length === 0 && (
        <p className="muted">
          Сохранённых составов пока нет. Собери первый в{" "}
          <Link to="/builder" style={{ color: "#A50044" }}>Builder</Link>!
        </p>
      )}
      {lineups.map((l) => (
        <article
          key={l.id}
          className="card"
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}
        >
          <div>
            <strong>{l.title ?? `Состав #${l.id}`}</strong>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
              {l.formation} · {new Date(l.created_at).toLocaleString("ru-RU")} · лайков: {l.likes_count}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="badge" style={{ background: l.is_public ? "#12B76A" : "#667085" }}>
              {l.is_public ? "публичный" : "приватный"}
            </span>
            <button
              className="btn"
              style={{ background: "#F04438", padding: "6px 12px" }}
              onClick={() => remove(l.id)}
            >
              Удалить
            </button>
          </div>
        </article>
      ))}
    </>
  );
}