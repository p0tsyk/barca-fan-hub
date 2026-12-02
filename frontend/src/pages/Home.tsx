import { useEffect, useState } from "react";
import { useLang } from "../i18n";

type Post = {
  id: number; title: string; content: string; post_type: string;
  source?: { name?: string; tier?: number };
  source_name?: string; tier?: number;
};

const TIER_COLORS: Record<number, string> = {
  1: "#067647", 2: "#175CD3", 3: "#854D0E", 4: "#C2410C", 5: "#B42318",
};

export default function Home() {
  const { t } = useLang();
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    fetch("/api/posts").then((r) => r.json()).then(setPosts);
  }, []);

  return (
    <>
      <h1>{t("home_title")}</h1>
      <p className="muted">{t("home_hint")}</p>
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
            <p className="muted" style={{ margin: 0 }}>{p.content}</p>
          </article>
        );
      })}
    </>
  );
}