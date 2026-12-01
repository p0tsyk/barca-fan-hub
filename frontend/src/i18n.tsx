import { createContext, useContext, useState, type ReactNode } from "react";

export type Lang = "ru" | "en";

// [ru, en]
const STRINGS: Record<string, [string, string]> = {
  nav_home: ["Главная", "Home"],
  nav_matches: ["Матчи", "Matches"],
  nav_squad: ["Состав", "Squad"],
  nav_builder: ["Конструктор состава", "Lineup Builder"],
  nav_my_lineups: ["Мои составы", "My lineups"],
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

  pp_back: ["← Назад к составу", "← Back to squad"],
  pp_avg_rating: ["средняя оценка болельщиков", "average fan rating"],
  pp_total_votes: ["всего голосов", "total votes"],
  pp_by_match: ["Оценки по матчам", "Ratings by match"],
  pp_no_votes: ["Пока нет голосов за этого игрока. Проголосуй на странице матча!", "No votes for this player yet. Vote on the match page!"],
  pp_to_match: ["к матчу", "to match"],
  pp_available: ["доступен", "available"],

  home_title: ["Медиа-пульс", "Media Pulse"],
  home_hint: ["Главные новости клуба из проверенных источников", "Top club news from verified sources"],

  tribune_hint: ["Обсуждаем последние новости, инсайды и составы", "Discussing the latest news, insiders and lineups"],
  comments_title: ["Комментарии", "Comments"],
  comments_show: ["Показать комментарии", "Show comments"],
  comments_hide: ["Скрыть комментарии", "Hide comments"],
  comments_placeholder: ["Написать комментарий...", "Write a comment..."],
  comments_send: ["Отправить", "Send"],
  comments_login: ["Войди, чтобы оставить комментарий", "Log in to comment"],
  comments_empty: ["Пока нет комментариев", "No comments yet"],

  builder_reset: ["Сброс", "Reset"],
  builder_save: ["Сохранить", "Save"],
  builder_on_pitch: ["На поле", "On pitch"],
  builder_hint: ["Зажми фишку игрока и перетащи на слот: она поплывёт за курсором. Брось на скамейку — игрок вернётся в пул. Клик по игроку → клик по слоту тоже работает.", "Press a player chip and drag it onto a slot: it will follow your cursor. Drop it on the bench to return it to the pool. Click player → click slot also works."],
  builder_bench: ["Скамейка", "Bench"],
  builder_selected: ["Выбран", "Selected"],
  builder_saved: ["Состав сохранён на сервере!", "Lineup saved to the server!"],
  builder_need11: ["Расставь всех 11 игроков, чтобы сохранить", "Place all 11 players to save"],
  builder_incompatible: ["не подходит на позицию", "does not fit the position"],

  ml_login_hint: ["войди, чтобы увидеть сохранённые составы", "log in to see your saved lineups"],
  ml_empty: ["Сохранённых составов пока нет. Собери первый в конструкторе!", "No saved lineups yet. Build your first one in the Builder!"],
  ml_delete: ["Удалить", "Delete"],
  ml_public: ["публичный", "public"],
  ml_private: ["приватный", "private"],
  ml_likes: ["лайков", "likes"],
  ml_load_error: ["Не удалось загрузить составы", "Failed to load lineups"],
  ml_delete_error: ["Не удалось удалить состав", "Failed to delete the lineup"],
  ml_login_again: ["Войди заново", "Log in again"],

  mo_login: ["войди, чтобы увидеть свои заказы", "log in to see your orders"],
  mo_empty: ["Заказов пока нет", "No orders yet"],
  mo_order: ["Заказ", "Order"],
  mo_size: ["размер", "size"],
  mo_total: ["Итого с доставкой", "Total with delivery"],
  mo_load_error: ["Не удалось загрузить заказы", "Failed to load orders"],

  stub_title: ["Страница не найдена", "Page not found"],
  stub_hint: ["Вернись на главную", "Go back home"],

  shop_title: ["Фан-шоп", "Fan Shop"],
  shop_no_size: ["нет размера в наличии", "no size in stock"],
  shop_added: ["в корзине", "in cart"],
  shop_size: ["Размер", "Size"],
  shop_in_stock: ["в наличии", "in stock"],
  shop_out_of_stock: ["нет в наличии", "out of stock"],
  shop_add: ["В корзину", "Add to cart"],

  cart_title: ["Корзина", "Cart"],
  cart_empty: ["Корзина пуста. Загляни в фан-шоп.", "Your cart is empty. Visit the fan shop."],
  cart_size: ["Размер", "Size"],
  cart_items: ["Товары", "Items"],
  cart_delivery: ["доставка", "delivery"],
  cart_total: ["Итого", "Total"],
  cart_checkout: ["Оформить заказ", "Checkout"],
  cart_clear: ["Очистить", "Clear"],
  cart_order_ok: ["Заказ оформлен! Трек-номер", "Order placed! Tracking number"],
  cart_error: ["Ошибка оформления заказа", "Checkout error"],

  auth_login_title: ["Вход", "Log in"],
  auth_register_title: ["Регистрация", "Sign up"],
  auth_nickname: ["Никнейм", "Nickname"],
  auth_email: ["Email", "Email"],
  auth_password: ["Пароль (от 6 символов)", "Password (6+ chars)"],
  auth_submit_login: ["Войти", "Log in"],
  auth_submit_register: ["Создать аккаунт", "Create account"],
  auth_no_account: ["Нет аккаунта?", "No account?"],
  auth_has_account: ["Уже есть аккаунт?", "Already have an account?"],
  auth_demo: ["Демо-вход: fan@fanhub.dev / fan123", "Demo login: fan@fanhub.dev / fan123"],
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