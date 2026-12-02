import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useLang } from "../i18n";

type Player = {
  id: number; shirt_number: number; name: string; position_group: string;
  positions: string[]; nationality: string; status: string;
};
type MatchRating = { match_id: number; competition: string; kickoff_at: string; avg_rating: number; votes: number };
type Stats = { avg_rating: number | null; votes_total: number; by_match: MatchRating[] };

export default function PlayerPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useLang();
  const [player, setPlayer] = useState<Player | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch("/api/players").then((r) => r.json())
      .then((list: Player[]) => setPlayer(list.find((p) => p.id === Number(id)) ?? null));
    fetch(`/api/players/${id}/stats`).then((r) => r.json()).then(setStats);
  }, [id]);

  if (!player) return <p className="muted">...</p>;

  return (
    <>
      <p style={{ marginBottom: 16 }}>
        <Link to="/squad" style={{ color: "#A50044", textDecoration: "underline" }}>{t("pp_back")}</Link>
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
        <span className="badge" style={{ background: player.status === "injured" ? "#B42318" : "#067647" }}>
          {player.status === "injured" ? t("squad_injured") : t("pp_available")}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 16 }}>
        <div className="card" style={{ textAlign: "center", margin: 0 }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: "#A50044" }}>{stats?.avg_rating ?? "—"}</div>
          <p className="muted" style={{ margin: "4px 0 0" }}>{t("pp_avg_rating")}</p>
        </div>
        <div className="card" style={{ textAlign: "center", margin: 0 }}>
          <div style={{ fontSize: 40, fontWeight: 800, color: "#A50044" }}>{stats?.votes_total ?? 0}</div>
          <p className="muted" style={{ margin: "4px 0 0" }}>{t("pp_total_votes")}</p>
        </div>
      </div>

      <h2 style={{ marginTop: 24 }}>{t("pp_by_match")}</h2>
      {stats && stats.by_match.length === 0 && <p className="muted">{t("pp_no_votes")}</p>}
      {stats?.by_match.map((m) => (
        <article key={m.match_id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <strong>{m.competition}</strong>
            <p className="muted" style={{ margin: "2px 0 0", fontSize: 13 }}>
              {new Date(m.kickoff_at).toLocaleDateString("ru-RU")} · {m.votes} ·{" "}
              <Link to={`/matches/${m.match_id}`} style={{ color: "#A50044" }}>{t("pp_to_match")}</Link>
            </p>
          </div>
          <strong style={{ fontSize: 22, color: "#A50044" }}>{m.avg_rating}</strong>
        </article>
      ))}
    </>
  );
}