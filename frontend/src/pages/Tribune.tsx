import { useEffect, useState } from "react";
import { useAuth } from "../auth";
import { useLang } from "../i18n";

type CommentT = { id: number; content: string; created_at: string; author: string };
type Post = {
  id: number; title: string; content: string; post_type: string;
  source?: { name?: string; tier?: number };
  source_name?: string; tier?: number;
};

const TIER_COLORS: Record<number, string> = {
  1: "#067647", 2: "#175CD3", 3: "#854D0E", 4: "#C2410C", 5: "#B42318",
};

export default function Tribune() {
  const { t } = useLang();
  const { username, token } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [comments, setComments] = useState<Record<number, CommentT[]>>({});
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  useEffect(() => {
    fetch("/api/posts").then((r) => r.json()).then(setPosts);
  }, []);

  const toggleComments = async (postId: number) => {
    if (open[postId]) {
      setOpen((o) => ({ ...o, [postId]: false }));
      return;
    }
    const r = await fetch(`/api/posts/${postId}/comments`);
    if (r.ok) {
      const data = await r.json();
      setComments((c) => ({ ...c, [postId]: data }));
    }
    setOpen((o) => ({ ...o, [postId]: true }));
  };

  const send = async (postId: number) => {
    const text = (drafts[postId] || "").trim();
    if (!text || !username) return;
    const r = await fetch(`/api/posts/${postId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ content: text }),
    });
    if (r.ok) {
      const d = await r.json();
      setComments((c) => ({ ...c, [postId]: [d, ...(c[postId] || [])] }));
      setDrafts((dr) => ({ ...dr, [postId]: "" }));
    }
  };

  return (
    <>
      <h1>{t("nav_tribune")}</h1>
      <p className="muted">{t("tribune_hint")}</p>
      {posts.map((p) => {
        const src: any = (p as any).source ?? {};
        const name = src.name ?? (p as any).source_name ?? "";
        const tier = src.tier ?? (p as any).tier ?? 3;
        return (
          <article key={p.id} className="card">
            <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>{p.title}</h2>
            <p style={{ margin: "0 0 8px" }}>
              <span className="badge" style={{ background: TIER_COLORS[tier] ?? "#475467" }}>Tier {tier}</span>{" "}
              <span className="muted" style={{ fontSize: 13 }}>{name} · {p.post_type}</span>
            </p>
            <p className="muted" style={{ margin: "0 0 12px" }}>{p.content}</p>
            <h4 style={{ margin: "0 0 8px" }}>{t("comments_title")}</h4>
            <button className="btn" style={{ background: "#475467", padding: "6px 12px" }} onClick={() => toggleComments(p.id)}>
              {open[p.id] ? t("comments_hide") : t("comments_show")}
            </button>
            {open[p.id] && (
              <div style={{ marginTop: 12 }}>
                {(comments[p.id] || []).length === 0 && <p className="muted">{t("comments_empty")}</p>}
                {(comments[p.id] || []).map((c) => (
                  <div key={c.id} style={{ borderLeft: "3px solid #A50044", paddingLeft: 10, marginBottom: 10 }}>
                    <strong>{c.author}</strong>
                    <span className="muted" style={{ marginLeft: 8, fontSize: 12 }}>
                      {new Date(c.created_at).toLocaleString("ru-RU")}
                    </span>
                    <p style={{ margin: "4px 0 0" }}>{c.content}</p>
                  </div>
                ))}
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <input
                    className="input"
                    placeholder={username ? t("comments_placeholder") : t("comments_login")}
                    disabled={!username}
                    value={drafts[p.id] || ""}
                    onChange={(e) => setDrafts((dr) => ({ ...dr, [p.id]: e.target.value }))}
                  />
                  <button className="btn" onClick={() => send(p.id)} disabled={!username}>
                    {t("comments_send")}
                  </button>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </>
  );
}