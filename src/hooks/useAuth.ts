import { useEffect, useState } from "react";
import { getAuthTokenExpiryMs, loadAuthToken, loginApi, meApi, setAuthToken, signupApi, type AuthUser } from "@/lib/api";

export function useAuth() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const token = loadAuthToken();
      if (!token) {
        setReady(true);
        return;
      }
      try {
        const me = await meApi();
        setUser(me.user);
      } catch {
        setAuthToken(null);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!user) return;
    const expMs = getAuthTokenExpiryMs();
    if (!expMs) return;
    const msLeft = expMs - Date.now();
    if (msLeft <= 0) {
      setAuthToken(null);
      setUser(null);
      setError("Session expired. Please login again.");
      return;
    }
    const timer = window.setTimeout(() => {
      setAuthToken(null);
      setUser(null);
      setError("Session expired. Please login again.");
    }, msLeft);

    return () => window.clearTimeout(timer);
  }, [user]);

  const login = async (email: string, password: string) => {
    setError(null);
    try {
      const result = await loginApi(email, password);
      setUser(result.user);
      return true;
    } catch {
      setError("Invalid credentials or inactive account.");
      return false;
    }
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
  };

  const signup = async (name: string, email: string, password: string) => {
    setError(null);
    try {
      const result = await signupApi(name, email, password);
      setUser(result.user);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Signup failed");
      return false;
    }
  };

  const refreshMe = async () => {
    const me = await meApi();
    setUser(me.user);
    return me.user;
  };

  const applyUser = (nextUser: AuthUser) => {
    setUser(nextUser);
  };

  return {
    ready,
    user,
    error,
    login,
    signup,
    logout,
    refreshMe,
    applyUser,
  };
}
