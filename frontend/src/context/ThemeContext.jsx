import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  // Load saved preference from localStorage ("light", "dark", or "system")
  const [themePreference, setThemePreference] = useState(() => {
    return localStorage.getItem("lelo_theme") || "system";
  });

  const [resolvedTheme, setResolvedTheme] = useState("dark");

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      let activeTheme = themePreference;
      if (themePreference === "system") {
        activeTheme = mediaQuery.matches ? "dark" : "light";
      }
      setResolvedTheme(activeTheme);
      document.documentElement.setAttribute("data-theme", activeTheme);
    };

    applyTheme();
    localStorage.setItem("lelo_theme", themePreference);

    // Listen for OS theme changes when "system" is selected
    mediaQuery.addEventListener("change", applyTheme);
    return () => mediaQuery.removeEventListener("change", applyTheme);
  }, [themePreference]);

  return (
    <ThemeContext.Provider
      value={{ themePreference, setThemePreference, resolvedTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
