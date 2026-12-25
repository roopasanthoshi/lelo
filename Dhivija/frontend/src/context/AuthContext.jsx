import { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem("lelo_token"));
  const [loading, setLoading] = useState(true);

  // When the app loads (or token changes), verify the token with GET /api/auth/me
  useEffect(() => {
    const verifySession = async () => {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const data = await apiRequest("/api/auth/me");
        setUser(data.user);
      } catch (error) {
        // Token is expired or invalid -> clear stored session
        localStorage.removeItem("lelo_token");
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, [token]);

  // Save JWT token and user state after successful login
  const login = (userData, newToken) => {
    localStorage.setItem("lelo_token", newToken);
    setToken(newToken);
    setUser(userData);
  };

  // Clear JWT token and user state on logout
  const logout = () => {
    localStorage.removeItem("lelo_token");
    setToken(null);
    setUser(null);
  };

  // Update user info in context (used after profile updates)
  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
