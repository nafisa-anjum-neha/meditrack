import { useEffect, useState } from "react";
import { Toaster as SonnerToaster } from "sonner";

const THEME_KEY = "meditrack-theme";
const THEME_EVENT = "meditrack-theme-change";

function readTheme(): "light" | "dark" {
  try {
    return document.documentElement.classList.contains("dark") ? "dark" : "light";
  } catch {
    return "light";
  }
}

/** App-wide theme helpers: `.dark` class on <html>, persisted in localStorage. */
export function applyTheme(theme: "light" | "dark"): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT));
}

export function useTheme(): { theme: "light" | "dark"; toggle: () => void } {
  const [theme, setTheme] = useState<"light" | "dark">(readTheme);

  useEffect(() => {
    const sync = (): void => setTheme(readTheme());
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    theme,
    toggle: () => applyTheme(theme === "dark" ? "light" : "dark"),
  };
}

export function Toaster() {
  const [theme, setTheme] = useState<"light" | "dark">(readTheme);

  useEffect(() => {
    const sync = (): void => setTheme(readTheme());
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  return (
    <SonnerToaster
      position="top-right"
      theme={theme}
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast: "rounded-xl border-border text-sm",
        },
      }}
    />
  );
}
