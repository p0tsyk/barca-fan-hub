import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../i18n";

type Team = { id: number; name: string; logo_url: string | null };
type Match = {
  id: number; competition: string; home_team: string; away_team: string;
  stadium: string; kickoff_at: string; status: string;
  home_score: number | null; away_score: number | null;
};

export default function Matches() {
  const { t } = useLang();
  const [matches, setMatches] = useState<Match[]>([]);
  const [logos, setLogos] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/matches").then((r) => r.json()).then(setMatches);
    fetch("/api/teams").then((r) => r.json()).then((list: Team[]) => {
      const map: Record<string, string> = {};
      list.forEach((tm) => {
        if (tm.logo_url) map[tm.name] = tm.logo_url;
      });
      setLogos(map);
    });
  }, []);

  const statusLabel = (s: string) =>
    s === "finished" ? t("status_finished") : s === "live" ? t("status_live") : t("status_scheduled");

  return (
    <>
      <h1>{t("matches_title")}</h1>
      <p className="muted">{t("matches_hint")}</p>
      {matches.map((m) => (
        <Link key={m.id} to={`/matches/${m.id}`} style={{ textDecoration: "none", color: "inherit", display: "block" }}>
          <article className="card" style={{ cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <strong>{m.competition}</strong>
              <span
                className={"badge" + (m.status === "live" ? " badge-live" : "")}
                style={{ background: m.status === "finished" ? "#067647" : m.status === "live" ? "#B42318" : "#175CD3" }}
              >
                {statusLabel(m.status)}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div style={{ textAlign: "center", flex: 1 }}>
                {logos[m.home_team] && (
                  <img src={logos[m.home_team]} alt="" style={{ width: 48, height: 48, objectFit: "contain", marginBottom: 6 }} />
                )}
                <div style={{ fontWeight: 600 }}>{m.home_team}</div>
              </div>
              <div style={{ textAlign: "center", minWidth: 70 }}>
                {m.status === "finished" ? (
                  <div style={{ fontSize: 26, fontWeight: 800 }}>{m.home_score} : {m.away_score}</div>
                ) : (
                  <div style={{ fontSize: 14, color: "#475467" }}>vs</div>
                )}
              </div>
              <div style={{ textAlign: "center", flex: 1 }}>
                {logos[m.away_team] && (
                  <img src={logos[m.away_team]} alt="" style={{ width: 48, height: 48, objectFit: "contain", marginBottom: 6 }} />
                )}
                <div style={{ fontWeight: 600 }}>{m.away_team}</div>
              </div>
            </div>
            <p className="muted" style={{ margin: "10px 0 0", fontSize: 13, textAlign: "center" }}>
              {m.status !== "finished" ? new Date(m.kickoff_at).toLocaleString("ru-RU") + " · " : ""}
              {m.stadium !== "?" ? m.stadium : t("matches_stadium_tba")}
            </p>
          </article>
        </Link>
      ))}
    </>
  );
}