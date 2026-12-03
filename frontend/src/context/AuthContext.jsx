import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from "../services/api";
import { authService } from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const applySession = useCallback((accessToken, userData) => {
    setStoredSession(accessToken, userData);
    setToken(accessToken);
    setUser(userData);
  }, []);

  const clearSession = useCallback(() => {
    clearStoredSession();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      clearSession();
    };
    window.addEventListener("queueless:unauthorized", onUnauthorized);
    return () => {
      window.removeEventListener("queueless:unauthorized", onUnauthorized);
    };
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await authService.getProfile();
        if (active && data?.user) {
          setStoredSession(token, data.user);
          setUser(data.user);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const registerCustomer = async (payload) => {
    const data = await authService.register(payload);
    applySession(data.access_token, data.user);
    return data.user;
  };

  const loginCustomer = async (payload) => {
    const data = await authService.loginCustomer(payload);
    applySession(data.access_token, data.user);
    return data.user;
  };

  const loginAdmin = async (payload) => {
    const data = await authService.loginAdmin(payload);
    applySession(data.access_token, data.user);
    return data.user;
  };

  const refreshProfile = async () => {
    const data = await authService.getProfile();
    if (data?.user && token) {
      applySession(token, data.user);
    }
    return data?.user;
  };

  const updateUser = (updatedUser) => {
    if (token && updatedUser) {
      applySession(token, updatedUser);
    }
  };

  const logout = async () => {
    try {
      if (token) {
        await authService.logout();
      }
    } catch {
      // Stateless JWT logout; always clear client session
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        registerCustomer,
        loginCustomer,
        loginAdmin,
        refreshProfile,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
