import { useEffect, useState } from "react";
import { useAuth } from "../auth";

type Lineup = {
  id: number; title: string | null; formation: string; author: string | null;
  likes_count: number; created_at: string; is_public: boolean;
};

export default function CommunityLineups() {
  const { username, token } = useAuth();
  const [lineups, setLineups] = useState<Lineup[]>([]);
  const [liked, setLiked] = useState<Record<number, boolean>>({});

  useEffect(() => {
    fetch("/api/lineups/public").then((r) => r.json()).then(setLineups);
  }, []);

  const toggleLike = async (id: number) => {
    if (!username) return;
    const r = await fetch(`/api/lineups/${id}/like`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) {
      const d = await r.json();
      setLineups((prev) =>
        prev.map((l) => (l.id === id ? { ...l, likes_count: d.likes_count } : l)));
      setLiked((prev) => ({ ...prev, [id]: d.liked }));
    }
  };

  return (
    <>
      <h1>Топ составов сообщества</h1>
      <p className="muted">
        Публичные составы болельщиков, отсортированные по лайкам.{" "}
        {username ? "Жми ♥, чтобы поддержать!" : "Войди, чтобы лайкать."}
      </p>
      {lineups.length === 0 && (
        <p className="muted">Публичных составов пока нет. Сохрани свой в Builder!</p>
      )}
      {lineups.map((l) => (
        <article key={l.id} className="card"
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <strong>{l.title ?? `Состав #${l.id}`}</strong>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
              {l.formation} · автор: {l.author ?? "аноним"} · {new Date(l.created_at).toLocaleDateString("ru-RU")}
            </p>
          </div>
          <button
            className="btn"
            disabled={!username}
            style={{ background: liked[l.id] ? "#A50044" : "#667085", padding: "8px 14px" }}
            onClick={() => toggleLike(l.id)}
          >
            ♥ {l.likes_count}
          </button>
        </article>
      ))}
    </>
  );
}