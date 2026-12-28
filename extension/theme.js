(function () {
  var theme = "light";
  try {
    var stored = localStorage.getItem("nearby-theme-choice");
    if (stored === "dark" || stored === "light") theme = stored;
  } catch (error) {
    theme = "light";
  }
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
})();
