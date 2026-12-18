/* Calendar logic: original unmarked -> good -> missed -> unmarked cycle.
 * Uses the original calendar_day_YYYY-MM-DD localStorage keys. */
(() => {
  "use strict";
  const app=window.Project30;
  let month=app.selectedMonth();
  let changeTimer=0;
  const calendar=document.getElementById("calendar");
  const monthLabel=document.getElementById("month-label");
  const message=document.getElementById("calendar-message");
  const weekdays=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const stateText={good:"Good",bad:"Missed"};
  const reduceMotion=window.matchMedia("(prefers-reduced-motion: reduce)");

  function dateLabel(year,monthNumber,day) {
    return new Date(year,monthNumber-1,day).toLocaleDateString(undefined,{
      weekday:"long",month:"long",day:"numeric",year:"numeric"
    });
  }
  function applyStatus(cell,state) {
    cell.classList.toggle("good",state==="good");
    cell.classList.toggle("bad",state==="bad");
    cell.dataset.state=state||"unmarked";
    const status=stateText[state]||"Unmarked";
    cell.setAttribute("aria-label",`${cell.dataset.label}. ${status}. Click to change status.`);
    cell.title=`${cell.dataset.label}: ${status}`;
  }
  function paintCalendar(animate=false) {
    const data=app.monthData(month);
    monthLabel.textContent=data.label;
    calendar.replaceChildren();
    const fragment=document.createDocumentFragment();
    weekdays.forEach(name=>{
      const heading=document.createElement("div");
      heading.className="cal-dow";
      heading.textContent=name;
      fragment.appendChild(heading);
    });
    for(let i=0;i<data.mondayOffset;i++) {
      const filler=document.createElement("div");
      filler.className="cal-cell muted";
      filler.setAttribute("aria-hidden","true");
      fragment.appendChild(filler);
    }
    const now=new Date();
    data.entries.forEach(entry=>{
      const button=document.createElement("button");
      button.type="button";
      button.className="cal-cell";
      button.textContent=entry.day;
      button.dataset.date=entry.date;
      button.dataset.label=dateLabel(data.year,data.month,entry.day);
      if(month===app.todayMonth()&&entry.day===now.getDate())button.classList.add("today");
      applyStatus(button,entry.state);
      button.addEventListener("click",event=>{
        const result=app.cycleState(entry.date);
        applyStatus(button,result);
        message.textContent=`${button.dataset.label} · ${stateText[result]||"Unmarked"}`;
        window.P30Origin?.pulse(button,event);
        refreshTimeWidget();
        if(!reduceMotion.matches){
          document.querySelectorAll(".micro-stat").forEach(box=>{
            box.classList.remove("stat-updated");
            void box.offsetWidth;
            box.classList.add("stat-updated");
            setTimeout(()=>box.classList.remove("stat-updated"),380);
          });
        }
      });
      fragment.appendChild(button);
    });
    calendar.appendChild(fragment);
    calendar.classList.remove("month-out","month-in");
    if(animate&&!reduceMotion.matches){
      void calendar.offsetWidth;
      calendar.classList.add("month-in");
    }
    app.updateUrlMonth(month);
    refreshTimeWidget();
  }
  function refreshTimeWidget(){
    const now=new Date();
    document.getElementById("today-text").textContent=now.toLocaleDateString(undefined,{
      weekday:"short",month:"short",day:"numeric",year:"numeric"
    });
    const info=app.monthInfo(month);
    const monthsApart=(now.getFullYear()-info.year)*12+now.getMonth()+1-info.month;
    const elapsed=monthsApart===0?now.getDate():monthsApart>0?info.days:0;
    const percentage=elapsed/info.days*100;
    const data=app.monthData(month);
    document.getElementById("month-progress-percent").textContent=`${Math.round(percentage)}%`;
    document.getElementById("month-progress-sub").textContent=`${elapsed} of ${info.days} days elapsed · ${info.label}`;
    document.getElementById("month-progress-bar").style.width=`${percentage}%`;
    document.getElementById("mini-good").textContent=data.good;
    document.getElementById("mini-bad").textContent=data.bad;
    document.getElementById("mini-consistency").textContent=data.consistency===null?"—":`${data.consistency}%`;
  }
  function changeMonth(change,reset=false){
    month=reset?app.todayMonth():app.offsetMonth(month,change);
    clearTimeout(changeTimer);
    if(reduceMotion.matches){paintCalendar();return;}
    calendar.classList.remove("month-in");
    calendar.classList.add("month-out");
    changeTimer=setTimeout(()=>{changeTimer=0;paintCalendar(true);},140);
  }
  document.getElementById("previous-month").addEventListener("click",()=>changeMonth(-1));
  document.getElementById("next-month").addEventListener("click",()=>changeMonth(1));
  document.getElementById("reset-month").addEventListener("click",()=>changeMonth(0,true));
  window.addEventListener("storage",event=>{if(event.key?.startsWith("calendar_day_")||event.key===null)paintCalendar();});
  window.addEventListener("focus",()=>{if(!changeTimer)paintCalendar();});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!changeTimer)paintCalendar();});
  setInterval(()=>{if(!document.hidden)refreshTimeWidget();},60000);
  paintCalendar();
})();
