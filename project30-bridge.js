/* Compatibility layer: existing Calendar and Analytics can read Today results. */
(() => {
  "use strict";
  const app = window.Project30;
  const data = window.Project30Data;
  if (!app || !data) return;
  const oldState = app.stateOf;
  const oldMonthData = app.monthData;
  app.stateOf = date => date > data.today() ? null : (data.isManagedDate(date) ? data.summary(date).outcome : oldState(date));
  app.monthData = month => {
    const legacy = oldMonthData(month);
    const entries = legacy.entries.map(entry => ({ ...entry, state: app.stateOf(entry.date) }));
    const good = entries.filter(entry => entry.state === "good").length;
    const bad = entries.filter(entry => entry.state === "bad").length;
    const attempted = good + bad;
    return { ...legacy, entries, good, bad, attempted, unmarked: legacy.days - attempted,
      consistency: attempted ? Math.round(100 * good / attempted) : null };
  };
  app.cumulativeData = endMonth => {
    const startMonth = "2026-12";
    let month = startMonth, totalGood = 0, totalBad = 0, activeMonths = 0;
    const series = [];
    while (month <= endMonth) {
      const current = app.monthData(month);
      totalGood += current.good; totalBad += current.bad;
      if (current.attempted) activeMonths++;
      series.push({ ...current, cumulativeGood: totalGood, cumulativeBad: totalBad });
      month = app.offsetMonth(month, 1);
    }
    const attempted = totalGood + totalBad;
    return { startMonth, endMonth, startLabel: app.monthInfo(startMonth).label,
      endLabel: app.monthInfo(endMonth).label, series, totalGood, totalBad,
      activeMonths, attempted, consistency: attempted ? Math.round(100 * totalGood / attempted) : null };
  };
  // Give every existing page Today and Focus links without duplicating existing HTML links.
  const nav = document.querySelector(".page-nav");
  if (nav && !nav.querySelector('a[href^="today.html"]')) {
    const link = document.createElement("a");
    link.className = "nav-link";
    link.href = "today.html";
    link.textContent = "Today";
    const calendar = nav.querySelector('a[href^="index.html"]');
    if (calendar) calendar.after(link); else nav.prepend(link);
  }
  if (nav && !nav.querySelector('a[href^="focus.html"]')) {
    const link = document.createElement("a");
    link.className = "nav-link";
    link.href = "focus.html";
    link.textContent = "Focus";
    const today = nav.querySelector('a[href^="today.html"]');
    if (today) today.after(link); else nav.append(link);
  }
})();
