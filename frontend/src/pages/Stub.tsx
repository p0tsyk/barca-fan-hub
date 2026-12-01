import { Link } from "react-router-dom";
import { useLang } from "../i18n";

export default function Stub({ title }: { title?: string }) {
  const { t } = useLang();
  return (
    <>
      <h1>{title ?? t("stub_title")}</h1>
      <p className="muted">
        {t("stub_hint")}: <Link to="/" style={{ color: "#A50044" }}>{t("nav_home")}</Link>
      </p>
    </>
  );
}