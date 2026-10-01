import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { authApi, type User } from "./api";

interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Set a password from an invite link; logs the user in on success. */
  acceptInvite: (token: string, password: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // User info still stored in localStorage for quick access (not the token)
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem("user"));
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  });

  // The stored user is only a cache: re-read it from the server on load so a role change
  // (or a revoked session, which the api.ts 401 handler turns into a redirect) shows at once.
  useEffect(() => {
    if (!isAuthenticated) return;
    authApi
      .me()
      .then((res) => {
        localStorage.setItem("user", JSON.stringify(res.data));
        setUser(res.data);
      })
      .catch(() => {
        /* 401 is handled globally in api.ts */
      });
  }, [isAuthenticated]);

  const login = async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    // Cookie is set by the server automatically — we just save user info
    localStorage.setItem("user", JSON.stringify(res.data.user));
    setUser(res.data.user);
    setIsAuthenticated(true);
  };

  const acceptInvite = async (token: string, password: string) => {
    const res = await authApi.setPassword(token, password);
    localStorage.setItem("user", JSON.stringify(res.data.user));
    setUser(res.data.user);
    setIsAuthenticated(true);
  };

  const logout = async () => {
    try {
      await authApi.logout(); // clears the HttpOnly cookie server-side
    } catch {
      // ignore errors on logout
    }
    localStorage.removeItem("user");
    setUser(null);
    setIsAuthenticated(false);
  };

  const refreshUser = async () => {
    const res = await authApi.me();
    localStorage.setItem("user", JSON.stringify(res.data));
    setUser(res.data);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, user, login, logout, acceptInvite, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
