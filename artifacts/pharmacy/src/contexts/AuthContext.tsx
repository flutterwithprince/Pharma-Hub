import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import type { User } from "@workspace/api-client-react/src/generated/api.schemas";
import { useLocation } from "wouter";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("token"));
  const [, setLocation] = useLocation();

  // If token changes, we rely on the custom fetch to read it from localStorage.
  // We just sync state here.
  const { data: user, isLoading, refetch } = useGetMe({
    query: {
      enabled: !!token,
      retry: false,
    }
  });

  const logoutMutation = useLogout();

  const handleLogin = (newToken: string, user: User) => {
    localStorage.setItem("token", newToken);
    setToken(newToken);
    refetch();
  };

  const handleLogout = async () => {
    try {
      if (token) {
        await logoutMutation.mutateAsync();
      }
    } catch (err) {
      // Ignore errors on logout
    } finally {
      localStorage.removeItem("token");
      setToken(null);
      setLocation("/login");
    }
  };

  useEffect(() => {
    if (token && !isLoading && !user) {
      // Token might be invalid
      handleLogout();
    }
  }, [token, isLoading, user]);

  return (
    <AuthContext.Provider
      value={{
        user: user || null,
        isLoading,
        login: handleLogin,
        logout: handleLogout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
