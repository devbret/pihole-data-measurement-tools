const STORAGE_KEY = "hourly-summaries-theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");

export function currentTheme() {
  const forced = document.documentElement.dataset.theme;
  if (forced === "light" || forced === "dark") return forced;
  return media.matches ? "dark" : "light";
}

export function initTheme(button, onChange) {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) document.documentElement.dataset.theme = saved;

  const sync = () => {
    const theme = currentTheme();
    button.textContent = theme === "dark" ? "Light mode" : "Dark mode";
    button.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
  };

  button.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem(STORAGE_KEY, next);
    sync();
    onChange();
  });

  media.addEventListener("change", () => {
    sync();
    onChange();
  });

  sync();
}
