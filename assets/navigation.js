"use strict";
(() => {
  const sections = Array.from(document.querySelectorAll("main > section"));
  const links = Array.from(document.querySelectorAll("nav a"));
  const findPage = () => sections.find(s => "#" + s.id === location.hash) || sections[0];
  function renderRoute() {
    const page = findPage();
    const id = page.id;
    const portal = id.startsWith("hub") ? "hub" : id.startsWith("executive") ? "executive" :
      id.startsWith("field") || ["control","hmi","ladder","plc","tags","network","terminal","designer","diagnostics"].includes(id) ? "field" : "home";
    sections.forEach(s => { s.hidden = s !== page; });
    links.forEach(link => {
      if (link.getAttribute("href") === "#" + portal) link.setAttribute("aria-current", link.getAttribute("href") === "#" + id ? "page" : "location");
      else link.removeAttribute("aria-current");
    });
    document.title = page.querySelector("h1").textContent + " | NORDEK";
  }
  window.addEventListener("hashchange", renderRoute);
  renderRoute();
})();
