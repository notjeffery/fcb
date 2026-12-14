"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemePreference = "system" | "light" | "dark";
type Resolved = "light" | "dark";

const STORAGE_KEY = "fcb-theme";

const ThemeContext = createContext<{
  preference: ThemePreference; // what the user chose (system by default)
  theme: Resolved; // what is actually showing right now
  setPreference: (p: ThemePreference) => void;
  toggleTheme: () => void;
}>({
  preference: "system",
  theme: "dark",
  setPreference: () => {},
  toggleTheme: () => {},
});

function systemTheme(): Resolved {
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPrefState] = useState<ThemePreference>("system");
  const [theme, setTheme] = useState<Resolved>("dark");

  // Apply to the html element: an explicit choice sets data-theme; "system"
  // removes it so the prefers-color-scheme rules in globals.css take over.
  const apply = useCallback((pref: ThemePreference) => {
    const root = document.documentElement;
    if (pref === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", pref);
    setTheme(pref === "system" ? systemTheme() : pref);
  }, []);

  useEffect(() => {
    let stored: ThemePreference = "system";
    try {
      const v = window.localStorage.getItem(STORAGE_KEY);
      if (v === "light" || v === "dark") stored = v;
    } catch {}
    setPrefState(stored);
    apply(stored);

    // Follow the phone/OS setting live while on "system".
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => {
      let current: string | null = null;
      try {
        current = window.localStorage.getItem(STORAGE_KEY);
      } catch {}
      if (current !== "light" && current !== "dark") setTheme(systemTheme());
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [apply]);

  const setPreference = useCallback(
    (p: ThemePreference) => {
      setPrefState(p);
      try {
        if (p === "system") window.localStorage.removeItem(STORAGE_KEY);
        else window.localStorage.setItem(STORAGE_KEY, p);
      } catch {}
      apply(p);
    },
    [apply]
  );

  const toggleTheme = useCallback(() => {
    setPreference(theme === "dark" ? "light" : "dark");
  }, [theme, setPreference]);

  return (
    <ThemeContext.Provider value={{ preference, theme, setPreference, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}