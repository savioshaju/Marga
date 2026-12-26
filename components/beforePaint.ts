/**
 * Puts the saved theme and text size on <html> before the first paint, so neither of them flashes.
 * Without a saved theme it follows the phone's own dark mode setting.
 */
export const beforePaint = `(function () {
  var root = document.documentElement, theme, size;
  try {
    theme = localStorage.getItem("marga.theme");
    size = localStorage.getItem("marga.textSize");
  } catch (error) {}
  if (theme !== "dark" && theme !== "light") theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  root.dataset.theme = theme;
  if (size === "large" || size === "largest") root.dataset.textSize = size;
})();`;
