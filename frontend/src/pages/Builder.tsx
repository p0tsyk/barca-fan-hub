import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

type Player = {
  id: number;
  shirt_number: number;
  name: string;
  position_group: string;
  positions: string[];
  nationality: string;
  status: string;
};

type Slot = { key: string; positions: string[]; x: number; y: number };

const FORMATIONS: Record<string, Slot[]> = {
  "4-3-3": [
    { key: "GK", positions: ["GK"], x: 50, y: 90 },
    { key: "LB", positions: ["DL", "DR", "DC", "DM", "LW", "LWB"], x: 14, y: 72 },
    { key: "CB1", positions: ["DC", "DM", "DL", "DR"], x: 37, y: 78 },
    { key: "CB2", positions: ["DC", "DM", "DL", "DR"], x: 63, y: 78 },
    { key: "RB", positions: ["DR", "DL", "DC", "DM", "RW", "RWB"], x: 86, y: 72 },
    { key: "CM1", positions: ["MC", "CM", "DM", "AM"], x: 30, y: 52 },
    { key: "CM2", positions: ["MC", "CM", "DM", "AM"], x: 50, y: 46 },
    { key: "CM3", positions: ["MC", "CM", "DM", "AM"], x: 70, y: 52 },
    { key: "LW", positions: ["LW", "RW", "LM", "AM", "ST"], x: 20, y: 24 },
    { key: "ST", positions: ["ST", "AM", "LW", "RW"], x: 50, y: 18 },
    { key: "RW", positions: ["RW", "LW", "RM", "AM", "ST"], x: 80, y: 24 },
  ],
  "4-4-2": [
    { key: "GK", positions: ["GK"], x: 50, y: 90 },
    { key: "LB", positions: ["DL", "DR", "DC", "DM", "LW", "LWB"], x: 14, y: 72 },
    { key: "CB1", positions: ["DC", "DM", "DL", "DR"], x: 37, y: 78 },
    { key: "CB2", positions: ["DC", "DM", "DL", "DR"], x: 63, y: 78 },
    { key: "RB", positions: ["DR", "DL", "DC", "DM", "RW", "RWB"], x: 86, y: 72 },
    { key: "LM", positions: ["LM", "LW", "DL", "DM", "MC"], x: 18, y: 48 },
    { key: "CM1", positions: ["MC", "CM", "DM", "AM"], x: 40, y: 52 },
    { key: "CM2", positions: ["MC", "CM", "DM", "AM"], x: 60, y: 52 },
    { key: "RM", positions: ["RM", "RW", "DR", "DM", "MC"], x: 82, y: 48 },
    { key: "ST1", positions: ["ST", "AM", "LW", "RW"], x: 40, y: 20 },
    { key: "ST2", positions: ["ST", "AM", "LW", "RW"], x: 60, y: 20 },
  ],
  "3-5-2": [
    { key: "GK", positions: ["GK"], x: 50, y: 90 },
    { key: "CB1", positions: ["DC", "DM", "DL", "DR"], x: 30, y: 78 },
    { key: "CB2", positions: ["DC", "DM", "DL", "DR"], x: 50, y: 80 },
    { key: "CB3", positions: ["DC", "DM", "DL", "DR"], x: 70, y: 78 },
    { key: "LWB", positions: ["DL", "DR", "LW", "LM", "DM", "MC"], x: 12, y: 52 },
    { key: "CM1", positions: ["MC", "CM", "DM", "AM"], x: 35, y: 50 },
    { key: "CM2", positions: ["MC", "CM", "DM", "AM"], x: 50, y: 44 },
    { key: "CM3", positions: ["MC", "CM", "DM", "AM"], x: 65, y: 50 },
    { key: "RWB", positions: ["DR", "DL", "RW", "RM", "DM", "MC"], x: 88, y: 52 },
    { key: "ST1", positions: ["ST", "AM", "LW", "RW"], x: 40, y: 20 },
    { key: "ST2", positions: ["ST", "AM", "LW", "RW"], x: 60, y: 20 },
  ],
};

function isCompatible(slot: Slot, player: Player): boolean {
  if (!player.positions || player.positions.length === 0) {
    const groupMap: Record<string, string[]> = {
      GK: ["GK"],
      DEF: ["DC", "DL", "DR", "DM", "LWB", "RWB"],
      MID: ["MC", "CM", "DM", "AM", "LM", "RM", "LW", "RW"],
      FWD: ["ST", "AM", "LW", "RW"],
    };
    const fallback = groupMap[player.position_group] ?? [];
    return slot.positions.some((p) => fallback.includes(p));
  }
  return player.positions.some((p) => slot.positions.includes(p));
}

type DragState = {
  playerId: number;
  from: "bench" | string;
  x: number;
  y: number;
};

export default function Builder() {
  const { username } = useAuth();
  const navigate = useNavigate();
  const [players, setPlayers] = useState<Player[]>([]);
  const [formation, setFormation] = useState("4-3-3");
  const [assign, setAssign] = useState<Record<string, number | null>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<{ playerId: number; from: string; sx: number; sy: number } | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hoverSlot, setHoverSlot] = useState<string | null>(null);

  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const benchRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => { dragRef.current = drag; }, [drag]);
  useEffect(() => {
    fetch("/api/players").then((r) => r.json()).then(setPlayers);
  }, []);

  const slots = FORMATIONS[formation];

  const assignedIds = useMemo(
    () => Object.values(assign).filter((v): v is number => v !== null),
    [assign],
  );

  const bench = players.filter(
    (p) => p.status === "available" && !assignedIds.includes(p.id) &&
      !(drag !== null && drag.playerId === p.id),
  );

  const slotAt = (x: number, y: number): string | null => {
    for (const s of slots) {
      const el = slotRefs.current[s.key];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8) return s.key;
    }
    return null;
  };

  const place = (slot: Slot, playerId: number) => {
    const player = players.find((p) => p.id === playerId);
    if (!player) return;
    if (!isCompatible(slot, player)) {
      const codes = player.positions?.join(", ") || player.position_group;
      setNotice(`${player.name} (${codes}) не подходит на позицию ${slot.key}`);
      return;
    }
    setAssign((prev) => {
      const next = { ...prev };
      for (const s of slots) if (next[s.key] === playerId) next[s.key] = null;
      next[slot.key] = playerId;
      return next;
    });
    setSelected(null);
    setNotice(null);
  };

  // Логика pointer-drag: зажатие -> движение > 6px -> перетаскивание -> отпускание
  useEffect(() => {
    if (!pending) return;

    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) {
        const dist = Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy);
        if (dist > 6) {
          document.body.style.userSelect = "none";
          setDrag({ playerId: pending.playerId, from: pending.from, x: e.clientX, y: e.clientY });
          setHoverSlot(slotAt(e.clientX, e.clientY));
        }
        return;
      }
      setDrag({ ...d, x: e.clientX, y: e.clientY });
      setHoverSlot(slotAt(e.clientX, e.clientY));
    };

    const onUp = (e: PointerEvent) => {
      const d = dragRef.current;
      suppressClick.current = true;
      setTimeout(() => { suppressClick.current = false; }, 0);

      if (d) {
        const key = slotAt(e.clientX, e.clientY);
        if (key) {
          const slot = slots.find((s) => s.key === key);
          if (slot) place(slot, d.playerId);
        } else if (d.from !== "bench" && benchRef.current) {
          const r = benchRef.current.getBoundingClientRect();
          const overBench = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          if (overBench) {
            setAssign((prev) => ({ ...prev, [d.from as string]: null }));
            setNotice(null);
          }
        }
      } else {
        // это был клик, а не перетаскивание
        if (pending.from === "bench") {
          setSelected((sel) => (sel === pending.playerId ? null : pending.playerId));
        } else {
          setAssign((prev) => ({ ...prev, [pending.from]: null }));
        }
      }
      document.body.style.userSelect = "";
      setDrag(null);
      setPending(null);
      setHoverSlot(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, slots, players, assign]);

  const beginPointer = (e: React.PointerEvent, playerId: number, from: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setPending({ playerId, from, sx: e.clientX, sy: e.clientY });
  };

  const save = async () => {
    if (!username) {
      navigate("/login");
      return;
    }
    if (assignedIds.length !== 11) {
      setNotice("Расставь всех 11 игроков, чтобы сохранить");
      return;
    }
    const token = localStorage.getItem("token");
    const r = await fetch("/api/lineups", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ formation, title: `Мой ${formation}`, slots: assign }),
    });
    if (!r.ok) {
      const d = await r.json();
      setNotice(d.error ?? "Ошибка сохранения");
      return;
    }
    setNotice("Состав сохранён на сервере!");
  };

  const dragPlayer = drag ? (players.find((p) => p.id === drag.playerId) ?? null) : null;
  const selectedPlayer = players.find((p) => p.id === selected) ?? null;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h1 style={{ margin: 0 }}>Lineup Builder</h1>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select className="input" value={formation}
            onChange={(e) => { setFormation(e.target.value); setAssign({}); }}>
            {Object.keys(FORMATIONS).map((f) => <option key={f}>{f}</option>)}
          </select>
          <button className="btn" style={{ background: "#667085" }} onClick={() => setAssign({})}>
            Сброс
          </button>
          <button className="btn" onClick={save}>Сохранить</button>
        </div>
      </div>
      <p className="muted">
        На поле {assignedIds.length}/11 · Зажми фишку игрока и перетащи на слот: она поплывёт за курсором.
        Брось на скамейку — игрок вернётся в пул. Клик по игроку → клик по слоту тоже работает.
      </p>
      {notice && <p style={{ color: "#F79009" }}>{notice}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 16 }}>
        <div className="pitch">
          {slots.map((s) => {
            const pid = assign[s.key] ?? null;
            const hiddenByDrag = drag !== null && drag.from === s.key;
            const p = hiddenByDrag ? undefined : players.find((pl) => pl.id === pid);
            const hovered = hoverSlot === s.key && drag !== null;
            const ok = hovered && dragPlayer ? isCompatible(s, dragPlayer) : false;
            const outlined = hovered || (selectedPlayer !== null && !p && isCompatible(s, selectedPlayer));
            const outlineColor = hovered ? (ok ? "#12B76A" : "#F04438") : "#12B76A";
            return (
              <div
                key={s.key}
                ref={(el) => { slotRefs.current[s.key] = el; }}
                className={"slot" + (p ? "" : " empty")}
                style={{
                  left: `${s.x}%`,
                  top: `${s.y}%`,
                  outline: outlined ? `3px solid ${outlineColor}` : "none",
                  outlineOffset: "4px",
                  touchAction: "none",
                }}
                onPointerDown={(e) => { if (pid && !hiddenByDrag) beginPointer(e, pid, s.key); }}
                onClick={() => {
                  if (suppressClick.current) return;
                  if (!pid && selected) place(s, selected);
                }}
              >
                <div className="circle">{p ? p.shirt_number : "+"}</div>
                <div className="label">{p ? p.name : s.key}</div>
              </div>
            );
          })}
        </div>
        <aside>
          <h3 style={{ marginTop: 0 }}>Скамейка ({bench.length})</h3>
          {selectedPlayer && (
            <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>
              Выбран: <strong>{selectedPlayer.name}</strong> · {selectedPlayer.positions?.join(", ") || selectedPlayer.position_group}
            </p>
          )}
          <div
            ref={benchRef}
            style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 520, overflowY: "auto" }}
          >
            {bench.map((p) => (
              <div
                key={p.id}
                className={"bench-item" + (selected === p.id ? " selected" : "")}
                style={{ touchAction: "none", cursor: "grab" }}
                onPointerDown={(e) => beginPointer(e, p.id, "bench")}
              >
                <strong>#{p.shirt_number}</strong>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</div>
                  <div className="muted" style={{ fontSize: 11 }}>{p.positions?.join(", ") || p.position_group}</div>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {drag && dragPlayer && (
        <div
          style={{
            position: "fixed",
            left: drag.x,
            top: drag.y,
            transform: "translate(-50%, -55%)",
            zIndex: 1000,
            pointerEvents: "none",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: 110,
          }}
        >
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: "50%",
              background: "#A50044",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 22,
              border: "3px solid #fff",
              boxShadow: "0 12px 24px rgba(0,0,0,0.4)",
            }}
          >
            {dragPlayer.shirt_number}
          </div>
          <div
            style={{
              marginTop: 4,
              fontSize: 12,
              fontWeight: 700,
              color: "#fff",
              textShadow: "0 1px 3px rgba(0,0,0,0.7)",
              textAlign: "center",
            }}
          >
            {dragPlayer.name}
          </div>
        </div>
      )}
    </>
  );
}