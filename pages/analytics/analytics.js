/* Analytics page: reads calendar data and turns it into a long-term cumulative view. */
(() => {
  "use strict";
  const app = window.Project30;
  const baseline = "2026-12";
  let month = app.selectedMonth();
  if (app.compareMonth(month, baseline) < 0) month = baseline;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const svg = document.getElementById("progress-chart");
  const chartWrap = svg.closest(".chart-wrap");
  const tooltip = document.createElement("div");
  tooltip.className = "chart-tooltip";
  tooltip.setAttribute("role", "status");
  tooltip.setAttribute("aria-live", "off");
  chartWrap.appendChild(tooltip);
  let hoveredMonth = -1;

  function element(type, attributes, parent, text) {
    const node = document.createElementNS(SVG_NS, type);
    Object.entries(attributes || {}).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (text != null) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  function drawChart(cumulative) {
    tooltip.classList.remove("visible");
    hoveredMonth = -1;
    svg.replaceChildren();
    element("title", { id: "chart-svg-title" }, svg, `Cumulative calendar progress through ${cumulative.endLabel}`);
    element("desc", { id: "chart-description" }, svg,
      `${cumulative.totalGood} met days and ${cumulative.totalBad} missed days from ${cumulative.startLabel} through ${cumulative.endLabel}.`);

    const compact = window.matchMedia("(max-width: 560px)").matches;
    const W = compact ? 500 : 920, H = compact ? 300 : 320;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const left = compact ? 47 : 56, right = compact ? 13 : 22, top = 22, bottom = 40;
    const plotWidth = W - left - right;
    const plotHeight = H - top - bottom;
    const series = cumulative.series;
    const maxY = Math.max(4, Math.ceil(Math.max(cumulative.totalGood, cumulative.totalBad) / 4) * 4);
    const count = Math.max(1, series.length);
    // Include the zero baseline before the first month so December renders a line.
    const x = index => left + ((index + 1) / count) * plotWidth;
    const y = value => H - bottom - value / maxY * plotHeight;

    for (let index = 0; index <= 4; index++) {
      const value = maxY / 4 * index;
      const yy = y(value);
      element("line", { x1: left, y1: yy, x2: W - right, y2: yy, class: "chart-grid-line" }, svg);
      element("text", { x: left - 13, y: yy + 5, "text-anchor": "end", class: "chart-axis-text" }, svg, String(value));
    }

    const tickEvery = compact ? Math.max(1, Math.ceil(series.length / 4)) : (series.length > 12 ? Math.ceil(series.length / 8) : 1);
    series.forEach((point, index) => {
      if (index % tickEvery === 0 || index === series.length - 1) {
        const showYear = index === 0 || point.month === 1;
        const label = showYear ? point.miniLabel : point.shortLabel;
        element("text", { x: x(index), y: H - 8, "text-anchor": "middle", class: "chart-axis-text" }, svg, label);
      }
    });

    const goodPoints = [[left, y(0)], ...series.map((point, index) => [x(index), y(point.cumulativeGood)])];
    const badPoints = [[left, y(0)], ...series.map((point, index) => [x(index), y(point.cumulativeBad)])];
    const pathOf = points => points.map(([xx, yy], i) => `${i ? "L" : "M"} ${xx.toFixed(2)} ${yy.toFixed(2)}`).join(" ");
    element("path", { d: pathOf(goodPoints), class: "chart-line chart-good" }, svg);
    element("path", { d: pathOf(badPoints), class: "chart-line chart-bad" }, svg);

    series.forEach((point, index) => {
      const goodDot = element("circle", { cx: x(index), cy: y(point.cumulativeGood), r: 4.4, class: "chart-point chart-point-good" }, svg);
      element("title", {}, goodDot, `${point.label}: met total ${point.cumulativeGood}`);
      const badDot = element("circle", { cx: x(index), cy: y(point.cumulativeBad), r: 4.4, class: "chart-point chart-point-bad" }, svg);
      element("title", {}, badDot, `${point.label}: missed total ${point.cumulativeBad}`);
    });

    // Accessible hover, keyboard and touch inspection of individual months.
    // Keep hover surfaces in SVG so positions track responsive viewBox scaling.
    const guide = element("line", { x1: left, y1: top, x2: left, y2: H - bottom,
      class: "chart-hover-line", visibility: "hidden" }, svg);
    const hide = () => {
      tooltip.classList.remove("visible");
      guide.setAttribute("visibility", "hidden");
      hoveredMonth = -1;
    };
    const show = (point,index,clientX) => {
      const wrapRect = chartWrap.getBoundingClientRect();
      const scaledX = (x(index) / W) * wrapRect.width;
      guide.setAttribute("x1", x(index));
      guide.setAttribute("x2", x(index));
      guide.setAttribute("visibility", "visible");
      tooltip.replaceChildren();
      const heading = document.createElement("strong");
      heading.textContent = point.label;
      tooltip.appendChild(heading);
      for (const [name,value,kind] of [
        ["Met this month", point.good, "good"],
        ["Missed this month", point.bad, "bad"],
        ["Met total", point.cumulativeGood, "good"],
        ["Missed total", point.cumulativeBad, "bad"]
      ]) {
        const row = document.createElement("div");
        row.className = "tooltip-pair";
        const key = document.createElement("span");
        const val = document.createElement("b");
        key.textContent = name;
        val.textContent = value;
        val.className = `tooltip-${kind}`;
        row.append(key,val);
        tooltip.appendChild(row);
      }
      tooltip.style.left = `${Math.max(76,Math.min(wrapRect.width - 76,scaledX))}px`;
      tooltip.style.top = `${Math.max(80,Math.min(wrapRect.height,wrapRect.height*.76))}px`;
      tooltip.classList.add("visible");
      hoveredMonth = index;
    };
    series.forEach((point,index) => {
      const start = index===0 ? left : (x(index-1)+x(index))/2;
      const end = index===series.length-1 ? W-right : (x(index)+x(index+1))/2;
      const zone = element("rect", { x:start, y:top, width:Math.max(1,end-start),
        height:plotHeight, class:"chart-hover-zone",tabindex:0,role:"button",
        "aria-label":`${point.label}: ${point.good} met days, ${point.bad} missed days this month; ${point.cumulativeGood} good total and ${point.cumulativeBad} missed total.` },svg);
      zone.addEventListener("pointerenter",e=>show(point,index,e.clientX));
      zone.addEventListener("pointermove",e=>{if(hoveredMonth!==index) show(point,index,e.clientX);});
      zone.addEventListener("pointerleave",hide);
      zone.addEventListener("focus",()=>show(point,index));
      zone.addEventListener("blur",hide);
      zone.addEventListener("pointerdown",()=>show(point,index));
    });
    document.getElementById("chart-empty").hidden = cumulative.attempted !== 0;
  }

  function render() {
    const monthData = app.monthData(month);
    const cumulative = app.cumulativeData(month);
    document.getElementById("previous-month").disabled = app.compareMonth(month, baseline) <= 0;

    document.getElementById("month-label").textContent = monthData.label;
    document.getElementById("range-note").textContent = `${cumulative.startLabel} → ${cumulative.endLabel}`;
    document.getElementById("good-count").textContent = cumulative.totalGood;
    document.getElementById("bad-count").textContent = cumulative.totalBad;
    document.getElementById("consistency").textContent = cumulative.consistency === null ? "—" : `${cumulative.consistency}%`;
    document.getElementById("active-months").textContent = cumulative.activeMonths;
    document.getElementById("chart-subtitle").textContent = `From ${cumulative.startLabel} to ${cumulative.endLabel}`;
    document.getElementById("chart-footer-start").textContent = cumulative.startLabel;
    document.getElementById("chart-footer-end").textContent = cumulative.endLabel;

    document.getElementById("marked-summary").textContent = `${monthData.attempted} of ${monthData.days} days evaluated in ${monthData.label}`;
    document.getElementById("month-good-mini").textContent = monthData.good;
    document.getElementById("month-bad-mini").textContent = monthData.bad;
    document.getElementById("month-consistency-mini").textContent = monthData.consistency === null ? "—" : `${monthData.consistency}%`;
    ["good", "bad", "unmarked"].forEach(state => {
      document.getElementById(`${state}-segment`).style.width = `${monthData[state] / monthData.days * 100}%`;
      const name = state === "good" ? "Met" : state === "bad" ? "Missed" : "Not evaluated";
      document.getElementById(`${state}-label`).textContent = `${name} ${monthData[state]}`;
    });
    document.querySelector(".outcome-bar").setAttribute("aria-label",
      `${monthData.good} good, ${monthData.bad} missed, ${monthData.unmarked} not-evaluated days in ${monthData.label}`);
    drawChart(cumulative);
    app.updateUrlMonth(month);
  }

  document.getElementById("previous-month").addEventListener("click", () => {
    if (app.compareMonth(month, baseline) <= 0) return;
    month = app.offsetMonth(month, -1);
    render();
  });
  document.getElementById("next-month").addEventListener("click", () => {
    month = app.offsetMonth(month, 1);
    render();
  });
  document.getElementById("reset-month").addEventListener("click", () => {
    month = app.todayMonth();
    render();
  });
  window.addEventListener("storage", event => {
    if (event.key?.startsWith("calendar_day_") || event.key === null) render();
  });
  window.addEventListener("focus", render);
  window.addEventListener("resize", () => drawChart(app.cumulativeData(month)), { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) render();
  });
  render();
})();
