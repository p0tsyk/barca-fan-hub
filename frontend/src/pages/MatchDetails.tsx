import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../auth";

type Match = {
  id: number; competition: string; home_team: string; away_team: string;
  home_team_logo: string | null; away_team_logo: string | null;
  stadium: string; kickoff_at: string; status: string;
  home_score: number | null; away_score: number | null;
};

type Player = { id: number; shirt_number: number; name: string; position_group: string };
type VoteResult = { player_id: number; name: string; shirt_number: number; avg_rating: number; vote_count: number };

const pluralVotes = (n: number) => {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return "голос";
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "голоса";
  return "голосов";
};

export default function MatchDetails() {
  const { id } = useParams<{ id: string }>();
  const { username, token } = useAuth();
  const [match, setMatch] = useState<Match | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [votes, setVotes] = useState<VoteResult[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<number | null>(null);
  const [rating, setRating] = useState(5);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/matches/${id}`).then((r) => r.json()).then(setMatch);
    fetch(`/api/matches/${id}/votes`).then((r) => r.json()).then(setVotes);
    fetch("/api/players").then((r) => r.json()).then(setPlayers);
  }, [id]);

  const submitVote = async () => {
    if (!username) {
      setNotice("Войдите, чтобы голосовать");
      return;
    }
    if (!selectedPlayer) {
      setNotice("Выберите игрока");
      return;
    }
    const r = await fetch(`/api/matches/${id}/vote`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ player_id: selectedPlayer, rating }),
    });
    const d = await r.json();
    if (!r.ok) {
      setNotice(d.error);
      return;
    }
    setNotice(`Голос принят: оценка ${rating}/10`);
    setSelectedPlayer(null);
    fetch(`/api/matches/${id}/votes`).then((r) => r.json()).then(setVotes);
  };

  if (!match) return <p className="muted">Загрузка...</p>;

  const isFinished = match.status === "finished";
  const maxVotes = Math.max(...votes.map((v) => v.vote_count), 1);

  return (
    <>
      {/* Шапка с эмблемами и счётом */}
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 40, marginBottom: 8 }}>
        <div style={{ textAlign: "center", width: 160 }}>
          {match.home_team_logo && (
            <img src={match.home_team_logo} alt="" style={{ width: 72, height: 72, objectFit: "contain", marginBottom: 8 }} />
          )}
          <div style={{ fontWeight: 700, fontSize: 18 }}>{match.home_team}</div>
        </div>
        <div style={{ textAlign: "center", minWidth: 90 }}>
          {isFinished ? (
            <div style={{ fontSize: 42, fontWeight: 800, color: "#A50044" }}>
              {match.home_score} : {match.away_score}
            </div>
          ) : (
            <div style={{ fontSize: 26, fontWeight: 800, color: "#667085" }}>vs</div>
          )}
        </div>
        <div style={{ textAlign: "center", width: 160 }}>
          {match.away_team_logo && (
            <img src={match.away_team_logo} alt="" style={{ width: 72, height: 72, objectFit: "contain", marginBottom: 8 }} />
          )}
          <div style={{ fontWeight: 700, fontSize: 18 }}>{match.away_team}</div>
        </div>
      </div>
      <p className="muted" style={{ textAlign: "center", marginBottom: 24 }}>
        {match.competition} · {new Date(match.kickoff_at).toLocaleString("ru-RU")} · {match.stadium}
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        <div>
          <h2>MVP матча</h2>
          {notice && <p style={{ color: "#12B76A", marginBottom: 16 }}>{notice}</p>}

          {!isFinished && (
            <p className="muted">Голосование откроется после завершения матча</p>
          )}

          {isFinished && (
            <>
              <p className="muted" style={{ marginBottom: 16 }}>
                Выберите лучшего игрока и оцените его выступление (1–10)
              </p>
              <div style={{ marginBottom: 16 }}>
                <label className="muted" style={{ fontSize: 13 }}>Игрок:</label>
                <select
                  className="input"
                  value={selectedPlayer ?? ""}
                  onChange={(e) => setSelectedPlayer(Number(e.target.value))}
                >
                  <option value="">-- Выберите --</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.shirt_number} {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ marginBottom: 16 }}>
                <label className="muted" style={{ fontSize: 13 }}>
                  Оценка: <strong>{rating}</strong>
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  style={{ width: "100%" }}
                />
              </div>
              <button className="btn" onClick={submitVote} disabled={!selectedPlayer || !username}>
                Проголосовать
              </button>
            </>
          )}
        </div>

        <div>
          <h2>Рейтинг игроков ({votes.length})</h2>
          {votes.length === 0 && <p className="muted">Пока нет голосов</p>}
          {votes.map((v, idx) => (
            <div key={v.player_id} className="card" style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <strong style={{ fontSize: 16 }}>
                    {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}.`}
                    {" "}{v.shirt_number} {v.name}
                  </strong>
                  <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                    {v.vote_count} {pluralVotes(v.vote_count)}
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <strong style={{ fontSize: 20, color: "#A50044" }}>{v.avg_rating}</strong>
                  <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>средний</p>
                </div>
              </div>
              <div style={{ marginTop: 8, background: "#E4E7EC", borderRadius: 4, overflow: "hidden" }}>
                <div
                  style={{
                    width: `${(v.vote_count / maxVotes) * 100}%`,
                    height: 8,
                    background: idx === 0 ? "#A50044" : "#667085",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}