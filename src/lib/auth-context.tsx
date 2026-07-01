"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { apiUrl } from "@/lib/api";
import type { User } from "./types";

interface AuthContextType {
  currentUser: User | null;
  setCurrentUser: (user: User) => void;
  users: User[];
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  setCurrentUser: () => {},
  users: [],
  loading: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(apiUrl("/api/users"))
      .then((res) => res.json())
      .then((data) => {
        setUsers(data);
        const savedId = localStorage.getItem("currentUserId");
        const saved = savedId ? data.find((u: User) => u.id === savedId) : null;
        setCurrentUser(saved || data[0] || null);
        if (saved || data[0]) {
          localStorage.setItem("currentUserId", (saved || data[0]).id);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleSetCurrentUser = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem("currentUserId", user.id);
  };

  return (
    <AuthContext.Provider
      value={{ currentUser, setCurrentUser: handleSetCurrentUser, users, loading }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
