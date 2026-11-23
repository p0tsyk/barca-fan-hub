import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

type Match = {
  id: number;
  competition: string;
  home_team: string;
  away_team: string;
  stadium: string;
  kickoff_at: string;
  status: string;
  home_score: number | null;
  away_score: number | null;
};

const statusLabels: Record<string, string> = {
  scheduled: "Запланирован",
  live: "LIVE",
  finished: "Завершён",
};

export default function Matches() {
  const [matches, setMatches] = useState<Match[]>([]);

  useEffect(() => {
    fetch("/api/matches").then((r) => r.json()).then(setMatches);
  }, []);

  return (
    <>
      <h1>Match Center</h1>
      <p className="muted">Кликни по матчу, чтобы открыть детали и голосование MVP</p>
      {matches.map((m) => (
        <Link
          key={m.id}
          to={`/matches/${m.id}`}
          style={{ textDecoration: "none", color: "inherit", display: "block" }}
        >
          <article className="card" style={{ cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>{m.competition}</strong>
              <span
                className={"badge" + (m.status === "live" ? " badge-live" : "")}
                style={{
                  background:
                    m.status === "finished" ? "#12B76A" : m.status === "live" ? "#F04438" : "#2E90FA",
                }}
              >
                {statusLabels[m.status] ?? m.status}
              </span>
            </div>
            <h3 style={{ margin: "8px 0" }}>
              {m.home_team} — {m.away_team}
            </h3>
            {m.status === "finished" ? (
              <p style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>
                {m.home_score} : {m.away_score}
              </p>
            ) : (
              <p className="muted" style={{ margin: 0 }}>
                {new Date(m.kickoff_at).toLocaleString("ru-RU")}
              </p>
            )}
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
              {m.stadium}
            </p>
          </article>
        </Link>
      ))}
    </>
  );
}