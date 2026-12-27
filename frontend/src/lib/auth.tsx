import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";
import {
  clearTokens,
  getRefreshToken,
  getStoredUser,
  storeTokens,
  tokenStore,
  toApiError,
  api,
} from "./api";
import { connectNotifications } from "./sse";
import type { MeResponse, TokenResponse, User } from "../types/api";

interface AuthContextValue {
  user: User | null;
  profile: MeResponse["profile"];
  booted: boolean;
  restoring: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser<User>());
  const [profile, setProfile] = useState<MeResponse["profile"]>(null);
  const [booted, setBooted] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const disconnectRef = useRef<(() => void) | null>(null);

  const applySession = useCallback((me: MeResponse) => {
    setUser(me.user);
    setProfile(me.profile);
    try {
      localStorage.setItem("meditrack_user", JSON.stringify(me.user));
    } catch {
      /* storage unavailable */
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const { data } = await api.get<MeResponse>("/auth/me");
    applySession(data);
  }, [applySession]);

  /* Restore session on boot: access token first, else refresh token. */
  useEffect(() => {
    let cancelled = false;

    async function bootstrap(): Promise<void> {
      const access = tokenStore.get();
      const refresh = getRefreshToken();
      try {
        if (access) {
          await refreshMe();
        } else if (refresh) {
          const { data } = await api.post<TokenResponse>("/auth/refresh", {
            refreshToken: refresh,
          });
          storeTokens(data);
          await refreshMe();
        }
        if (!cancelled && tokenStore.get()) {
          disconnectRef.current?.();
          disconnectRef.current = connectNotifications();
        }
      } catch {
        clearTokens();
        if (!cancelled) {
          setUser(null);
          setProfile(null);
        }
      } finally {
        if (!cancelled) {
          setBooted(true);
          setRestoring(false);
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
      disconnectRef.current?.();
      disconnectRef.current = null;
    };
  }, [refreshMe]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const { data } = await api.post<TokenResponse>("/auth/login", { email, password });
    storeTokens(data);
    setUser(data.user);
    try {
      const me = await api.get<MeResponse>("/auth/me");
      setProfile(me.data.profile);
    } catch {
      setProfile(null);
    }
    disconnectRef.current?.();
    disconnectRef.current = connectNotifications();
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    const refresh = getRefreshToken();
    try {
      if (refresh) await api.post("/auth/logout", { refreshToken: refresh });
    } catch {
      /* best effort */
    }
    disconnectRef.current?.();
    disconnectRef.current = null;
    clearTokens();
    setUser(null);
    setProfile(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, profile, booted, restoring, login, logout, refreshMe }),
    [user, profile, booted, restoring, login, logout, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}

/**
 * Bind an API error's `details[].field` entries onto react-hook-form.
 * Returns a fallback banner message when nothing was field-specific.
 */
export function applyApiErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): string {
  const apiError = toApiError(error);
  let bound = false;
  for (const detail of apiError.details) {
    if (!detail.field) continue;
    setError(detail.field as FieldPath<T>, { type: "server", message: detail.message });
    bound = true;
  }
  return bound ? "" : apiError.message;
}
