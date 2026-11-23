import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

type Player = {
  id: number; shirt_number: number; name: string; position_group: string;
  positions: string[]; nationality: string; status: string;
};
type MatchRating = { match_id: number; competition: string; kickoff_at: string; avg_rating: number; votes: number };
type Stats = { avg_rating: number | null; votes_total: number; by_match: MatchRating[] };

export default function PlayerPage() {
  const { id } = useParams<{ id: string }>();
  const [player, setPlayer] = useState<Player | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch("/api/players").then((r) => r.json())
      .then((list: Player[]) => setPlayer(list.find((p) => p.id === Number(id)) ?? null));
    fetch(`/api/players/${id}/stats`).then((r) => r.json()).then(setStats);
  }, [id]);

  if (!player) return <p className="muted">Загрузка...</p>;

  return (
    <>
      <p style={{ marginBottom: 16 }}>
        <Link to="/squad" style={{ color: "#A50044" }}>← Назад к составу</Link>
      </p>

      <div className="card" style={{ display: "flex", gap: 20, alignItems: "center" }}>
        <div style={{
          width: 84, height: 84, borderRadius: "50%", background: "#A50044", color: "#fff",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontWeight: 800, fontSize: 34, flexShrink: 0,
        }}>
          {player.shirt_number}
        </div>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0 }}>{player.name}</h1>
          <p className="muted" style={{ margin: "6px 0 0" }}>
            {player.positions?.join(", ") || player.position_group} · {player.nationality}
          </p>
        </div>
        <span className="badge" style={{ background: player.status === "injured" ? "#F04438" : "#12B76A" }}>
          {player.status === "injured" ? "травмирован" : "доступен"}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 16 }}>
        <div className="card" style={{ textAlign: "center", margin: 0 }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: "#A50044" }}>
            {stats?.avg_rating ?? "—"}
          </div>
          <p className="muted" style={{ margin: "4px 0 0" }}>средняя оценка болельщиков</p>
        </div>
        <div className="card" style={{ textAlign: "center", margin: 0 }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: "#A50044" }}>
            {stats?.votes_total ?? 0}
          </div>
          <p className="muted" style={{ margin: "4px 0 0" }}>всего голосов</p>
        </div>
      </div>

      <h2 style={{ marginTop: 24 }}>Оценки по матчам</h2>
      {stats && stats.by_match.length === 0 && (
        <p className="muted">Пока нет голосов за этого игрока. Проголосуй на странице матча!</p>
      )}
      {stats?.by_match.map((m) => (
        <article key={m.match_id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <strong>{m.competition}</strong>
            <p className="muted" style={{ margin: "2px 0 0", fontSize: 13 }}>
              {new Date(m.kickoff_at).toLocaleDateString("ru-RU")} · голосов: {m.votes} ·{" "}
              <Link to={`/matches/${m.match_id}`} style={{ color: "#A50044" }}>к матчу</Link>
            </p>
          </div>
          <strong style={{ fontSize: 22, color: "#A50044" }}>{m.avg_rating}</strong>
        </article>
      ))}
    </>
  );
}