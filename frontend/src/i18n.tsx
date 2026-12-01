import { createContext, useContext, useState, type ReactNode } from "react";

export type Lang = "ru" | "en";

// [ru, en]
const STRINGS: Record<string, [string, string]> = {
  nav_home: ["Главная", "Home"],
  nav_matches: ["Матчи", "Matches"],
  nav_squad: ["Состав", "Squad"],
  nav_builder: ["Конструктор состава", "Lineup Builder"],
  nav_my_lineups: ["Мои составы", "My lineups"],
  nav_top_lineups: ["Топ составов", "Top lineups"],
  nav_shop: ["Магазин", "Shop"],
  nav_my_orders: ["Мои заказы", "My orders"],
  nav_tribune: ["Трибуна", "Tribune"],
  nav_cart: ["Корзина", "Cart"],
  auth_login: ["Войти", "Log in"],
  auth_logout: ["Выйти", "Log out"],

  matches_title: ["Матч-центр", "Match Center"],
  matches_hint: ["Кликни по матчу, чтобы открыть детали и голосование MVP", "Click a match to open details and MVP voting"],
  status_scheduled: ["Запланирован", "Scheduled"],
  status_live: ["LIVE", "LIVE"],
  status_finished: ["Завершён", "Finished"],
  matches_stadium_tba: ["стадион уточняется", "venue TBA"],

  md_mvp: ["MVP матча", "Match MVP"],
  md_rating: ["Рейтинг игроков", "Player ratings"],
  md_no_votes: ["Пока нет голосов", "No votes yet"],
  md_vote_opens: ["Голосование откроется после завершения матча", "Voting opens after the match ends"],
  md_choose_hint: ["Выберите лучшего игрока и оцените его выступление (1–10)", "Pick the best player and rate their performance (1–10)"],
  md_player: ["Игрок", "Player"],
  md_select: ["-- Выберите --", "-- Select --"],
  md_rating_label: ["Оценка", "Rating"],
  md_submit: ["Проголосовать", "Submit vote"],
  md_login_to_vote: ["Войдите, чтобы голосовать", "Log in to vote"],
  md_choose_player: ["Выберите игрока", "Select a player"],
  md_vote_ok: ["Голос принят", "Vote accepted"],
  md_avg: ["средний", "avg"],

  squad_title: ["Состав команды", "Squad"],
  squad_hint: ["Кликни по игроку, чтобы открыть профиль с оценками болельщиков", "Click a player to open their profile with fan ratings"],
  squad_injured: ["травма", "injured"],
};

const LangContext = createContext<{
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: string) => string;
}>({ lang: "ru", setLang: () => {}, t: (k) => k });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(
    () => (localStorage.getItem("lang") as Lang) || "ru",
  );
  const setLang = (l: Lang) => {
    localStorage.setItem("lang", l);
    setLangState(l);
  };
  const t = (k: string) => (STRINGS[k] ? STRINGS[k][lang === "ru" ? 0 : 1] : k);
  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export const useLang = () => useContext(LangContext);

export const pluralVotes = (n: number, lang: Lang) => {
  if (lang === "ru") {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return "голос";
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return "голоса";
    return "голосов";
  }
  return n === 1 ? "vote" : "votes";
};