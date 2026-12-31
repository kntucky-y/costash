// Runs before the page paints, so it never flashes the wrong theme.
(() => {
  const { light, dark } = document.currentScript.dataset;
  let saved = null;
  try {
    saved = localStorage.getItem("theme");
  } catch {
    // Storage can be blocked. The system setting still applies.
  }
  const isDark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", isDark);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", isDark ? dark : light);
})();
