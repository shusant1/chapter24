/* Additional Analytics tabs: keep existing Overview chart untouched. */
(() => {
  "use strict";
  const store = window.Project30Data;
  const main = document.querySelector(".analytics-content");
  if (!store || !main) return;
  const heading = main.querySelector(".analytics-hero");
  if (!heading) return;
  const bar = document.createElement("div");
  bar.className = "p30-analytics-tabs";
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Analytics sections");
  heading.after(bar);
  const overview = document.createElement("div");
  overview.className = "p30-tab-overview";
  while (bar.nextSibling) overview.append(bar.nextSibling);
  main.append(overview);
  const panels = { Overview: overview };
  const names = ["Overview","Tasks","Personal","Focus","Week","Growth"];
  const controls = {};
  const make = (tag,text,cls) => {
    const node = document.createElement(tag); node.textContent = text || "";
    if (cls) node.className = cls;
    return node;
  };
  for (const name of names.slice(1)) {
    const section = make("section", "", "p30-analytics-panel");
    section.id = `p30-tab-${name.toLowerCase()}`;
    section.hidden = true;
    section.setAttribute("role", "tabpanel");
    main.append(section); panels[name] = section;
  }
  function statsPanel(items) {
    const grid = make("div", "", "p30-stats");
    for (const [title,value] of items) {
      const card = make("div", "", "p30-panel");
      card.append(make("p", title, "p30-label"), make("strong", value));
      grid.append(card);
    }
    return grid;
  }
  function chartPanel(title, dates, key, max = 100, personal = false) {
    const card = make("div", "", "p30-panel");
    card.append(make("h2", title));
    const plot = make("div", "", "p30-plot");
    const start = store.startDate();
    for (const date of dates) {
      const day = store.summary(date);
      const value = date >= start && date <= store.today() ? key(day) : 0;
      const col = make("div", "", "p30-plot-column");
      const bar = make("span", "", "p30-plot-bar" + (personal ? " p30-plot-personal" : ""));
      bar.style.height = `${Math.max(2, Math.round(100 * value / max))}%`;
      bar.title = `${date}: ${value}${max === 100 ? "%" : ""}`;
      col.append(bar,make("span", date.slice(8), "p30-plot-label"));
      plot.append(col);
    }
    card.append(plot);
    return card;
  }
  function datesBack(count) {
    const now = new Date(); now.setHours(12,0,0,0);
    return Array.from({length: count},(_,i) => {
      const d = new Date(now); d.setDate(now.getDate() - (count - 1 - i));
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    });
  }
  function growthSimulator(){
    const card=make('section','','p30-growth-panel p30-panel');
    const top=make('div','','p30-growth-head');
    const title=make('h2','Potential growth');
    const subtitle=make('p','A simple illustration of compounding — not measured skill improvement.','p30-growth-subtitle');
    const intro=make('div');intro.append(title,subtitle);top.append(intro);card.append(top);
    const controls=make('div','','p30-growth-controls');
    const rateBox=make('div','','p30-growth-control-group'),periodBox=make('div','','p30-growth-control-group');
    rateBox.append(make('span','Assumed monthly rate','p30-growth-label'));
    periodBox.append(make('span','Time horizon','p30-growth-label'));
    const rateControls=make('div','','p30-growth-buttons'),periodControls=make('div','','p30-growth-buttons');
    rateBox.append(rateControls);periodBox.append(periodControls);controls.append(rateBox,periodBox);card.append(controls);
    const hero=make('div','','p30-growth-result');
    const big=make('strong','+26.8%'),base=make('span','After 12 months · Index 126.8 from 100');
    hero.append(big,base);card.append(hero);
    const chart=make('div','','p30-growth-figure');chart.setAttribute('role','img');chart.setAttribute('aria-label','Illustrative compound growth');card.append(chart);
    card.append(make('p','Hypothetical rates only. Real improvement depends on the skill and practice quality. Completed hours are tracked separately.','p30-growth-disclaimer'));
    let rate=2,months=12;
    const buttons=(values,dest,selected,onChange,suffix)=>{
      for(const value of values){
        const button=make('button',`${value}${suffix}`);button.type='button';
        button.dataset.value=String(value);button.setAttribute('aria-pressed',String(value===selected));
        button.addEventListener('click',()=>onChange(value));dest.append(button);
      }
    };
    const sync=()=>{
      for(const b of rateControls.children)b.setAttribute('aria-pressed',String(Number(b.dataset.value)===rate));
      for(const b of periodControls.children)b.setAttribute('aria-pressed',String(Number(b.dataset.value)===months));
      const result=100*Math.pow(1+rate/100,months);
      big.textContent=`+${(result-100).toFixed(1)}%`;
      base.textContent=`After ${months} month${months===1?'':'s'} · Index ${result.toFixed(1)} from 100`;
      const width=560,height=190,left=40,right=14,top=18,bottom=34;
      const yMax=Math.max(105,Math.ceil(result/10)*10),x=m=>left+m/months*(width-left-right),y=v=>top+(yMax-v)/(yMax-100)*(height-top-bottom);
      const points=Array.from({length:months+1},(_,i)=>[x(i),y(100*Math.pow(1+rate/100,i))]);
      const path=points.map(([px,py],i)=>`${i?'L':'M'}${px.toFixed(2)} ${py.toFixed(2)}`).join(' ');
      const end=points[points.length-1];
      const area=path+` L${x(months)} ${height-bottom} L${x(0)} ${height-bottom} Z`;
      const svgNS='http://www.w3.org/2000/svg';
      const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
      svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
      function shape(tag,attrs){const elem=document.createElementNS(svgNS,tag);for(const [key,value] of Object.entries(attrs))elem.setAttribute(key,String(value));svg.append(elem);return elem;}
      for(let i=0;i<=3;i++){
        const value=100+(yMax-100)*i/3;const py=y(value);
        shape('line',{x1:left,y1:py,x2:width-right,y2:py,class:'p30-growth-grid-line'});
        const label=shape('text',{x:8,y:py+4,class:'p30-growth-axis-label'});label.textContent=value.toFixed(0);
      }
      shape('path',{d:area,class:'p30-growth-area'});
      shape('path',{d:path,class:'p30-growth-curve'});
      shape('circle',{cx:end[0],cy:end[1],r:5,class:'p30-growth-point'});
      for(const m of [0,Math.round(months/2),months]){
        const label=shape('text',{x:x(m),y:height-10,'text-anchor':m===0?'start':m===months?'end':'middle',class:'p30-growth-axis-label'});
        label.textContent=`Month ${m}`;
      }
      chart.replaceChildren(svg);
      chart.setAttribute('aria-label',`Hypothetical growth index rises from 100 to ${result.toFixed(1)} after ${months} months using an assumed ${rate}% monthly compounding rate`);
    };
    buttons([1,2,3],rateControls,rate,v=>{rate=v;sync();},'%');
    buttons([3,6,12,24],periodControls,months,v=>{months=v;sync();},'m');
    sync();return card;
  }
  function update() {
    const dates = datesBack(14);
    const start = store.startDate();
    const valid = dates.filter(date => start && date >= start && date <= store.today());
    const rows = valid.map(date => store.summary(date));
    const wins = rows.filter(d => d.outcome === "good").length;
    const totalRequired = rows.reduce((n,d) => n + d.requiredTotal, 0);
    const doneRequired = rows.reduce((n,d) => n + d.requiredDone, 0);
    const totalOptional = rows.reduce((n,d) => n + d.optionalTotal, 0);
    const doneOptional = rows.reduce((n,d) => n + d.optionalDone, 0);
    const taskPanel = panels.Tasks; taskPanel.replaceChildren();
    taskPanel.append(statsPanel([
      ["Commitment completion", totalRequired ? `${Math.round(100*doneRequired/totalRequired)}%` : "0%"],
      ["Optional completion", totalOptional ? `${Math.round(100*doneOptional/totalOptional)}%` : "0%"],
      ["Days met (14-day view)", `${wins} / ${rows.length}`]
    ]));
    taskPanel.append(chartPanel("Commitment completion · Last 14 days", dates, d => d.requiredPercent));
    taskPanel.append(chartPanel("Optional completion · Last 14 days", dates, d => d.optionalPercent));
    const personalWins = rows.filter(d => d.assessment === "good").length;
    const personalPanel = panels.Personal; personalPanel.replaceChildren();
    personalPanel.append(statsPanel([
      ["Personal days met", String(personalWins)],
      ["Personal days missed", String(rows.length-personalWins)],
      ["Agreement with commitments", rows.length ? `${Math.round(100 * rows.filter(d=>d.outcome === d.assessment).length/rows.length)}%` : "—"]
    ]));
    personalPanel.append(chartPanel("Personal Assessment · Last 14 days", dates, d => d.assessment === "good" ? 100 : 0, 100, true));
    // Count only confirmed Focus sessions. Drafts and review-pending sessions are excluded.
    const focusPanel = panels.Focus;
    focusPanel.replaceChildren();
    const engine = window.Project30Focus;
    if (engine) {
      const stats = engine.statistics();
      const tracked = engine.totalsForDates(dates);
      const showTime = ms => { const min = Math.round(ms/60000); return min>=60 ? `${Math.floor(min/60)}h ${String(min%60).padStart(2,"0")}m` : `${min}m`; };
      focusPanel.append(statsPanel([
        ["Total focus",showTime(stats.totalMs)],
        ["Sessions",String(stats.count)],
        ["Average session",stats.count?showTime(stats.averageMs):"—"]
      ]));
      if (stats.count) {
        const chart = make("div", "", "p30-panel");
        chart.append(make("h2", "Focus time · Last 14 days"));
        const plot = make("div", "", "p30-plot");
        const max = Math.max(30, ...dates.map(date => tracked[date]/60000));
        for (const date of dates) {
          const value = tracked[date]/60000;
          const col = make("div", "", "p30-plot-column");
          const bar = make("span", "", "p30-plot-bar");
          bar.style.height = `${Math.max(value>0?2:0,Math.round(value/max*100))}%`;
          bar.title = `${date}: ${Math.round(value)} min`;
          col.append(bar,make("span", date.slice(8), "p30-plot-label"));
          plot.append(col);
        }
        chart.append(plot);
        focusPanel.append(chart);
      } else {
        const empty = make("div", "", "p30-panel");
        empty.append(make("h2", "No sessions yet."));
        const link = make("a", "Open Focus", "p30-button p30-button-primary");
        link.href = "focus.html";
        empty.append(link);
        focusPanel.append(empty);
      }
    }
    // Weekly activity data is separate from locked daily Calendar results.
    const weekly = window.Project30Week;
    const weekPanel = panels.Week;
    weekPanel.replaceChildren();
    if (weekly) {
      const current = weekly.monday(weekly.dateOf(new Date()));
      const six = Array.from({length:6},(_,i)=>weekly.addDays(current,(i-5)*7));
      const rows = six.map(day=>({day, data:weekly.progress(day)}));
      // Keep completed history readable after an interest is deleted.
      const archived = weekly.deletedInterests().filter(a => rows.some(row => (row.data.counts[a.id]?.minutes||0)>0));
      const all = [...weekly.interests(), ...archived];
      const hours = rows.reduce((n,row)=>n+Object.values(row.data.counts).reduce((m,x)=>m+x.minutes,0),0)/60;
      const sessions = rows.reduce((n,row)=>n+Object.values(row.data.counts).reduce((m,x)=>m+x.sessions,0),0);
      const latest = rows[rows.length-1].data;
      const latestMinutes = Object.values(latest.counts).reduce((n,x)=>n+x.minutes,0);
      weekPanel.append(statsPanel([
        ["This week's recorded time",`${(latestMinutes/60).toFixed(1)}h`],
        ["Last 6 weeks",`${hours.toFixed(1)}h`],
        ["Completed blocks / entries",String(sessions)]
      ]));
      const card = make("div","","p30-panel p30-analytics-week-card");
      card.append(make("h2","Weekly time by interest · Last 6 weeks"));
      const link = make("a","Open Coming Time · Week","p30-button p30-button-outline");link.href="index.html?month="+current.slice(0,7)+"&week="+current;
      card.append(link);
      if (!all.length) card.append(make("p","Add interests in Coming Time → Interests to track your weekly balance.","p30-week-analytics-muted"));
      for(const a of all){
        const values=rows.map(row=>(row.data.counts[a.id]?.minutes||0)/60),max=Math.max(1,...values);
        const section=make("div","","p30-analytics-week-row");
        const name=make("strong",a.name+(archived.some(x=>x.id===a.id)?' · Deleted':''));section.append(name);
        const plot=make("div","","p30-analytics-week-bars");
        values.forEach((v,i)=>{
          const col=make("div","","p30-analytics-week-col");
          const bar=make("div","","p30-analytics-week-bar");bar.style.height=`${v?Math.max(6,v/max*100):2}%`;bar.style.background=weekly.colorForInterest(a.id);bar.title=`Week ${rows[i].day}: ${v.toFixed(1)} hours`;
          const label=make("span",rows[i].day.slice(5),"p30-analytics-week-label");col.append(bar,label);plot.append(col);
        });
        section.append(plot);
        const totals=make("small",`${values.reduce((n,v)=>n+v,0).toFixed(1)} hours in six weeks`);section.append(totals);card.append(section);
      }
      weekPanel.append(card);

    }
  }
  // Independent tab: growth is immediately visible, not below six-week logs.
  panels.Growth.append(growthSimulator());
  function show(name) {
    document.body.classList.toggle("p30-analytics-growth-view",name === "Growth");
    for (const other of names) {
      const selected = other === name;
      panels[other].hidden = !selected;
      controls[other].setAttribute("aria-selected", String(selected));
      controls[other].tabIndex = selected ? 0 : -1;
    }
    if (name !== "Overview") update();
  }
  for (const name of names) {
    const control = make("button", name, "p30-button p30-button-outline");
    control.type = "button";
    control.setAttribute("role", "tab");
    control.setAttribute("aria-controls", name === "Overview" ? "p30-overview" : panels[name].id);
    control.addEventListener("click", () => show(name));
    controls[name] = control; bar.append(control);
  }
  overview.id = "p30-overview";
  show("Overview");
})();
