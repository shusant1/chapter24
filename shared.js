/* Shared calendar data and month navigation. Reads the original website's
   calendar_day_YYYY-MM-DD keys without altering old saved entries. */
(() => {
  "use strict";

  const DAY_PREFIX = "calendar_day_";
  const DAY_STATES = [null, "good", "bad"];

  function pad(n) { return String(n).padStart(2, "0"); }

  function monthKey(year, month) { return `${year}-${pad(month)}`; }

  function compareMonth(a, b) {
    return a.localeCompare(b);
  }

  function todayMonth() {
    const now = new Date();
    return monthKey(now.getFullYear(), now.getMonth() + 1);
  }

  function validMonth(value) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value || "")) return null;
    const year = Number(value.slice(0, 4));
    return year >= 1900 && year <= 2100 ? value : null;
  }

  function selectedMonth() {
    const params = new URLSearchParams(window.location.search);
    return validMonth(params.get("month")) || todayMonth();
  }

  function offsetMonth(value, change) {
    const [year, month] = value.split("-").map(Number);
    const date = new Date(year, month - 1 + change, 1);
    return monthKey(date.getFullYear(), date.getMonth() + 1);
  }

  function monthInfo(value) {
    const [year, month] = value.split("-").map(Number);
    const first = new Date(year, month - 1, 1);
    return {
      year, month,
      days: new Date(year, month, 0).getDate(),
      mondayOffset: (first.getDay() + 6) % 7,
      label: first.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
      shortLabel: first.toLocaleDateString(undefined, { month: "short" }),
      miniLabel: first.toLocaleDateString(undefined, { month: "short", year: "2-digit" })
    };
  }

  function dayKey(value, day) { return `${value}-${pad(day)}`; }

  function stateOf(dateKey) {
    try {
      const saved = localStorage.getItem(DAY_PREFIX + dateKey);
      return saved === "good" || saved === "bad" ? saved : null;
    } catch (_) { return null; }
  }

  function setState(dateKey, next) {
    try {
      if (next) localStorage.setItem(DAY_PREFIX + dateKey, next);
      else localStorage.removeItem(DAY_PREFIX + dateKey);
    } catch (_) {
      return false;
    }
    window.dispatchEvent(new CustomEvent("project30:calendar-changed", { detail: { dateKey, state: next } }));
    return true;
  }

  function cycleState(dateKey) {
    const current = stateOf(dateKey);
    const next = DAY_STATES[(DAY_STATES.indexOf(current) + 1) % DAY_STATES.length];
    return setState(dateKey, next) ? next : current;
  }

  function monthData(value) {
    const info = monthInfo(value);
    const entries = Array.from({ length: info.days }, (_, i) => ({
      day: i + 1, date: dayKey(value, i + 1), state: stateOf(dayKey(value, i + 1))
    }));
    const good = entries.filter(item => item.state === "good").length;
    const bad = entries.filter(item => item.state === "bad").length;
    const attempted = good + bad;
    return {
      ...info, monthKey: value, entries, good, bad, attempted,
      unmarked: info.days - attempted,
      consistency: attempted ? Math.round(100 * good / attempted) : null
    };
  }

  function allStoredEntries() {
    const results = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(DAY_PREFIX)) continue;
        const dateKey = key.slice(DAY_PREFIX.length);
        const match = dateKey.match(/^(\d{4}-\d{2})-(\d{2})$/);
        if (!match) continue;
        const state = localStorage.getItem(key);
        if (state !== "good" && state !== "bad") continue;
        results.push({
          monthKey: match[1],
          day: Number(match[2]),
          dateKey,
          state
        });
      }
    } catch (_) {
      return [];
    }
    results.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return results;
  }

  function monthsBetween(start, end) {
    const months = [];
    let current = start;
    while (compareMonth(current, end) <= 0) {
      months.push(current);
      current = offsetMonth(current, 1);
    }
    return months;
  }

  function cumulativeData(endMonth) {
    // Version 2.0 begins in December 2026. Preserve prior calendar entries in storage,
    // but the long-term journey never starts earlier or resets in January.
    const startMonth = "2026-12";
    const months = compareMonth(endMonth, startMonth) < 0 ? [] : monthsBetween(startMonth, endMonth);
    let totalGood = 0;
    let totalBad = 0;
    let activeMonths = 0;
    const series = months.map(month => {
      const data = monthData(month);
      totalGood += data.good;
      totalBad += data.bad;
      if (data.attempted > 0) activeMonths += 1;
      return {
        ...data,
        cumulativeGood: totalGood,
        cumulativeBad: totalBad
      };
    });
    const attempted = totalGood + totalBad;
    return {
      startMonth,
      endMonth,
      startLabel: monthInfo(startMonth).label,
      endLabel: monthInfo(endMonth).label,
      series,
      totalGood,
      totalBad,
      activeMonths,
      attempted,
      consistency: attempted ? Math.round(100 * totalGood / attempted) : null
    };
  }

  function updateNavLinks(month) {
    document.querySelectorAll("[data-nav-page]").forEach(link => {
      const page = link.getAttribute("data-nav-page");
      link.href = `${page}?month=${encodeURIComponent(month)}`;
    });
  }

  function updateUrlMonth(month) {
    const url = new URL(window.location.href);
    url.searchParams.set("month", month);
    window.history.replaceState({}, "", url);
    updateNavLinks(month);
  }

  window.Project30 = {
    todayMonth, selectedMonth, offsetMonth, monthInfo, dayKey,
    stateOf, cycleState, monthData, updateNavLinks, updateUrlMonth,
    allStoredEntries, cumulativeData, compareMonth
  };
})();
