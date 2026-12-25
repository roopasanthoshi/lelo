import { useTheme } from "../context/ThemeContext";

// Simple segmented button group for Light, Dark, and System theme options
function ThemeToggle() {
  const { themePreference, setThemePreference } = useTheme();

  const options = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "system", label: "System" },
  ];

  return (
    <div className="theme-toggle" role="group" aria-label="Theme switcher">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`theme-btn ${
            themePreference === opt.value ? "active" : ""
          }`}
          onClick={() => setThemePreference(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export default ThemeToggle;
