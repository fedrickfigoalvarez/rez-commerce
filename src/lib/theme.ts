export const THEME_STORAGE_KEY = "theme";

export const themeInitScript = `
(function () {
  var root = document.documentElement;
  var media = window.matchMedia("(prefers-color-scheme: dark)");

  function getStoredTheme() {
    try {
      var value = localStorage.getItem("${THEME_STORAGE_KEY}");
      return value === "light" || value === "dark" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function applyTheme(theme) {
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  }

  applyTheme(getStoredTheme() || (media.matches ? "dark" : "light"));

  media.addEventListener("change", function (event) {
    if (!getStoredTheme()) {
      applyTheme(event.matches ? "dark" : "light");
    }
  });
})();
`;
