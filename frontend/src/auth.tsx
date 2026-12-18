import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

type TokenPair = {
  access_token: string;
  refresh_token: string;
  token_type?: string;
  username?: string;
  role?: string;
};

type AuthState = {
  token: string | null;
  username: string | null;
  role: string | null;
  login: (email: string, password: string) => Promise<string | null>;
  register: (u: string, email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);
const AUTH_CHANGE = "barca-auth-change";

/** Учебный проект: access и refresh храним в localStorage (см. лекцию, slide 27). */
function saveTokens(data: TokenPair) {
  localStorage.setItem("token", data.access_token);
  localStorage.setItem("refresh_token", data.refresh_token);
  if (data.username) localStorage.setItem("username", data.username);
  if (data.role) localStorage.setItem("role", data.role);
  window.dispatchEvent(new Event(AUTH_CHANGE));
}

function clearTokens() {
  localStorage.removeItem("token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("username");
  localStorage.removeItem("role");
  window.dispatchEvent(new Event(AUTH_CHANGE));
}

async function refreshTokens(): Promise<boolean> {
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) return false;
  const res = await fetch("/api/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refresh }),
  });
  if (!res.ok) {
    clearTokens();
    return false;
  }
  saveTokens(await res.json() as TokenPair);
  return true;
}

/** fetch с Authorization: Bearer; при 401 один раз обновляет access и повторяет запрос. */
export async function authFetch(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = localStorage.getItem("token");
  if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(path, { ...init, headers });
  if (res.status === 401 && retry && localStorage.getItem("refresh_token")) {
    if (await refreshTokens()) return authFetch(path, init, false);
  }
  return res;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("token"));
  const [username, setUsername] = useState<string | null>(() => localStorage.getItem("username"));
  const [role, setRole] = useState<string | null>(() => localStorage.getItem("role"));

  useEffect(() => {
    const sync = () => {
      setToken(localStorage.getItem("token"));
      setUsername(localStorage.getItem("username"));
      setRole(localStorage.getItem("role"));
    };
    window.addEventListener(AUTH_CHANGE, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUTH_CHANGE, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const login = async (email: string, password: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) return data.error ?? "Ошибка входа";
    saveTokens(data as TokenPair);
    return null;
  };

  const register = async (u: string, email: string, password: string) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: u, email, password }),
    });
    const data = await res.json();
    if (!res.ok) return data.error ?? "Ошибка регистрации";
    return login(email, password);
  };

  /** Выход: отзываем refresh на сервере и забываем оба токена в браузере. */
  const logout = async () => {
    const refresh = localStorage.getItem("refresh_token");
    if (refresh) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refresh }),
        });
      } catch {
        // сеть недоступна — локально всё равно разлогиниваемся
      }
    }
    clearTokens();
  };

  return (
    <AuthContext.Provider value={{ token, username, role, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth вне AuthProvider");
  return ctx;
}
