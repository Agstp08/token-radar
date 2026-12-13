"use strict";
const DATA = window.RADAR || { as_of: "", rows: [] };
const board = document.getElementById("board");
const detail = document.getElementById("detail");
const q = document.getElementById("q");
const mode = document.getElementById("mode");
const sortSel = document.getElementById("sort");
document.getElementById("asof").textContent = DATA.as_of;

function money(n) {
  if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + n;
}

function growth(r) {
  if (r.change_7d === null || r.change_7d === undefined) return "";
  const cls = r.change_7d >= 0 ? "up" : "down";
  const sign = r.change_7d >= 0 ? "+" : "";
  return ' · <span class="' + cls + '">' + sign + r.change_7d.toFixed(1) + "% 7d</span>";
}

function visible(r) {
  if (mode.value === "pre" && r.has_token) return false;
  if (mode.value === "live" && !r.has_token) return false;
  if (mode.value === "watch" && !r.on_watchlist) return false;
  const needle = q.value.trim().toLowerCase();
  if (!needle) return true;
  const hay = (r.name + " " + (r.category || "") + " " + r.chains.join(" ")).toLowerCase();
  return hay.includes(needle);
}

function sorted(rows) {
  const key = {
    rank: (a, b) => a.rank - b.rank,
    tvl: (a, b) => b.tvl_usd - a.tvl_usd,
    growth: (a, b) => (b.change_7d ?? -999) - (a.change_7d ?? -999),
    age: (a, b) => b.age_years - a.age_years,
  }[sortSel.value];
  return rows.slice().sort(key);
}

function showDetail(r) {
  document.querySelectorAll(".row").forEach((el) =>
    el.classList.toggle("active", el.dataset.slug === r.slug));
  detail.innerHTML =
    "<h2>#" + r.rank + " " + r.name + "</h2>" +
    '<p class="meta">' + (r.category || "Uncategorised") + " · " +
    r.chains.join(", ") + " · listed " + (r.listed_at || "unknown") +
    " (" + r.age_years + " years)</p>" +
    "<p>Implied launch value <strong>" + money(r.implied_value_usd) +
    "</strong> on TVL " + money(r.tvl_usd) + growth(r) +
    (r.mcap_usd ? " · recorded mcap " + money(r.mcap_usd) : "") + "</p>" +
    "<h3>Farm plan</h3><ol>" +
    r.farm_steps.map((s) => "<li>" + s + "</li>").join("") +
    "</ol>";
}

function render() {
  const rows = sorted(DATA.rows.filter(visible));
  board.innerHTML = rows.map((r) =>
    '<div class="row" data-slug="' + r.slug + '">' +
    '<div class="rank">' + r.rank + "</div>" +
    '<div><span class="name">' + r.name + "</span>" +
    (r.has_token
      ? '<span class="badge live">token trades</span>'
      : '<span class="badge pre">pre-token</span>') +
    (r.on_watchlist ? '<span class="badge">watchlist</span>' : "") +
    '<div class="meta">' + (r.category || "—") + " · " +
    r.chains.slice(0, 3).join(", ") + " · " + r.age_years + "y tokenless</div></div>" +
    '<div><div class="value">' + money(r.implied_value_usd) + "</div>" +
    '<div class="tvl">implied value</div></div>' +
    '<div><div class="value">' + money(r.tvl_usd) + "</div>" +
    '<div class="tvl">TVL' + growth(r) + "</div></div>" +
    "</div>").join("") ||
    '<p class="hint">No protocol matches that filter.</p>';
  board.querySelectorAll(".row").forEach((el) => {
    el.addEventListener("click", () => {
      const r = DATA.rows.find((x) => x.slug === el.dataset.slug);
      if (r) showDetail(r);
    });
  });
}

[q, mode, sortSel].forEach((el) => el.addEventListener("input", render));
render();
if (DATA.rows.length) showDetail(DATA.rows[0]);
