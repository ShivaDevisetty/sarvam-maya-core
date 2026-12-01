// offline.html's script, in its own file: the Content-Security-Policy runs no inline scripts (lib/csp.ts). Cached with it
// (SHELL_ASSETS). Runs before the body is drawn.
try {
  var t = localStorage.getItem("ui.themePref") || "system", s = JSON.parse(localStorage.getItem("ui.scheme.v2") || "null");
  var m = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  var v = s && s[m];
  if (v) for (var k of ["--bg", "--text", "--text-muted"]) if (v[k]) document.documentElement.style.setProperty(k, v[k]);
  if (v && v["--bg"]) document.querySelector('meta[name="theme-color"]').setAttribute("content", v["--bg"]);
} catch (e) {}
addEventListener("DOMContentLoaded", function () { document.querySelector("button").addEventListener("click", function () { location.reload(); }); });
