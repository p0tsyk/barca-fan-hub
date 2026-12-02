import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../i18n";

type Player = {
  id: number; shirt_number: number; name: string; position_group: string;
  positions: string[]; nationality: string; status: string;
};

const ORDER = ["GK", "DEF", "MID", "FWD"];

export default function Squad() {
  const { t } = useLang();
  const [players, setPlayers] = useState<Player[]>([]);

  useEffect(() => {
    fetch("/api/players").then((r) => r.json()).then(setPlayers);
  }, []);

  const sorted = [...players].sort(
    (a, b) => ORDER.indexOf(a.position_group) - ORDER.indexOf(b.position_group)
      || a.shirt_number - b.shirt_number,
  );

  return (
    <>
      <h1>{t("squad_title")}</h1>
      <p className="muted">{t("squad_hint")}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
        {sorted.map((p) => (
          <Link key={p.id} to={`/players/${p.id}`} style={{ textDecoration: "none", color: "inherit" }}>
            <article className="card" style={{ margin: 0, cursor: "pointer", display: "flex", gap: 12, alignItems: "center" }}>
              <div style={{
                width: 44, height: 44, borderRadius: "50%", background: "#A50044", color: "#fff",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontWeight: 800, fontSize: 18, flexShrink: 0,
              }}>
                {p.shirt_number}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {p.name}
                </strong>
                <span className="muted" style={{ fontSize: 12 }}>
                  {p.positions?.join(", ") || p.position_group} · {p.nationality}
                </span>
              </div>
              {p.status === "injured" && (
                <span className="badge" style={{ background: "#B42318" }}>{t("squad_injured")}</span>
              )}
            </article>
          </Link>
        ))}
      </div>
    </>
  );
}