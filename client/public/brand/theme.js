/* Shared day/night preference, including the standalone application form. */
(function () {
  "use strict";
  var root = document.documentElement;
  var key = "dz-color-theme";
  var system = window.matchMedia("(prefers-color-scheme: dark)");
  var preference = null;

  function readPreference() {
    try {
      var value = window.localStorage.getItem(key);
      return value === "dark" || value === "light" ? value : null;
    } catch (_) {
      return null;
    }
  }

  function apply() {
    var theme = preference || (system.matches ? "dark" : "light");
    root.dataset.dzTheme = theme;
  }

  preference = readPreference();
  apply();
  if (system.addEventListener) system.addEventListener("change", apply);
  else if (system.addListener) system.addListener(apply);

  window.addEventListener("storage", function (event) {
    if (event.key === key || event.key === null) {
      preference = readPreference();
      apply();
    }
  });

  document.addEventListener("click", function (event) {
    if (!(event.target instanceof Element) || !event.target.closest("[data-dz-theme-toggle]")) return;
    preference = root.dataset.dzTheme === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(key, preference);
    } catch (_) {}
    apply();
  });
})();
