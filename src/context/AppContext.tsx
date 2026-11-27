"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { StudentProfile } from "@/types";

export interface SubjectInfo {
  id: string;
  name: string;
  category: string;
  color: string;
  topics: string[];
}

export interface SystemStatus {
  database: string;
  aiConfigured: boolean;
  aiProvider: string;
  aiModel: string;
  searchProvider: string;
}

interface AppContextValue {
  loading: boolean;
  authenticated: boolean;
  profile: StudentProfile | null;
  subjects: SubjectInfo[];
  system: SystemStatus | null;
  theme: "light" | "dark";
  toggleTheme: () => void;
  setThemeMode: (mode: "light" | "dark" | "system") => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [subjects, setSubjects] = useState<SubjectInfo[]>([]);
  const [system, setSystem] = useState<SystemStatus | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const applyThemeClass = useCallback((mode: "light" | "dark" | "system") => {
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved: "light" | "dark" =
      mode === "system" ? (prefersDark ? "dark" : "light") : mode;
    setTheme(resolved);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", resolved === "dark");
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAuthenticated(Boolean(data.authenticated));
        setProfile(data.profile ?? null);
        setSubjects(data.subjects ?? []);
        setSystem(data.system ?? null);

        const stored =
          typeof window !== "undefined"
            ? (localStorage.getItem("studymate_theme") as "light" | "dark" | "system" | null)
            : null;
        const pref = stored || data.profile?.theme_preference || "light";
        applyThemeClass(pref);
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, [applyThemeClass]);

  useEffect(() => {
    const stored =
      typeof window !== "undefined"
        ? (localStorage.getItem("studymate_theme") as "light" | "dark" | "system" | null)
        : null;
    if (stored) applyThemeClass(stored);
    refreshSession();
  }, [applyThemeClass, refreshSession]);

  const setThemeMode = useCallback(
    (mode: "light" | "dark" | "system") => {
      if (typeof window !== "undefined") {
        localStorage.setItem("studymate_theme", mode);
      }
      applyThemeClass(mode);
    },
    [applyThemeClass]
  );

  const toggleTheme = useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    setThemeMode(next);
  }, [theme, setThemeMode]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setProfile(null);
    window.location.href = "/auth/login";
  }, []);

  return (
    <AppContext.Provider
      value={{
        loading,
        authenticated,
        profile,
        subjects,
        system,
        theme,
        toggleTheme,
        setThemeMode,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
