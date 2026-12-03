(() => {
  const { org, people, projects } = window.SITE;
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const avatar = (h, size) => `https://github.com/${h}.png?size=${size}`;
  const anchor = (p) => (p.capstone ? "capstone" : `week-${p.week}`);
  const label = (p) => (p.capstone ? `Capstone: ${p.name}` : `Week ${p.week}: ${p.name}`);
  const displayName = (h) => people.find((p) => p.handle === h)?.name || h;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.documentElement.classList.add("js");
  $("#stat-projects").textContent = projects.filter((p) => !p.capstone).length;
  $("#stat-people").textContent = people.length;

  /* ---------- Ruler ---------- */
  const ruler = $("#ruler");
  const tip = $("#ruler-tip");
  const byWeek = Object.fromEntries(projects.filter((p) => p.week).map((p) => [p.week, p]));
  let i = 0;
  for (let w = 2; w <= 27; w++) {
    const p = byWeek[w];
    ruler.insertAdjacentHTML("beforeend", p
      ? `<a class="tick has" data-repo="${p.repo}" style="--i:${i++}" href="#${anchor(p)}" aria-label="${esc(label(p))}"><span>${w}</span></a>`
      : `<div class="tick" aria-hidden="true"></div>`);
  }
  const cap = projects.find((p) => p.capstone);
  if (cap) {
    ruler.insertAdjacentHTML("beforeend",
      `<a class="tick has capstone" data-repo="${cap.repo}" style="--i:${i}" href="#capstone" aria-label="${esc(label(cap))}"><span>Capstone</span></a>`);
  }
  const ticks = [...ruler.querySelectorAll(".tick.has")];
  const showTip = (el) => { tip.textContent = el ? el.getAttribute("aria-label") : ""; };
  ticks.forEach((t) => {
    t.addEventListener("mouseenter", () => showTip(t));
    t.addEventListener("focus", () => showTip(t));
    t.addEventListener("mouseleave", () => showTip(null));
    t.addEventListener("blur", () => showTip(null));
  });

  /* ---------- People ---------- */
  const projectsFor = (h) => projects.filter((p) => p.who.includes(h));
  $("#people-list").innerHTML = people.map(({ handle, name, role }) => {
    const n = projectsFor(handle).length;
    const meta = role || (n ? `${n} project${n === 1 ? "" : "s"}` : "Group member");
    return `<li>
      <button type="button" class="person-btn" data-handle="${esc(handle)}" aria-pressed="false" ${n ? "" : "disabled"}>
        <img src="${avatar(handle, 112)}" alt="" width="52" height="52" loading="lazy">
        <span><span class="person-name">${esc(name || handle)}</span><span class="person-meta">${esc(meta)}</span></span>
      </button>
    </li>`;
  }).join("");

  /* ---------- Projects ---------- */
  const badge = (repo, branch) =>
    `<a href="https://github.com/${org}/${repo}/actions/workflows/${branch}.yml"><img alt="${branch} branch tests" height="20" src="https://img.shields.io/github/actions/workflow/status/${org}/${repo}/${branch}.yml?branch=${branch}&label=${branch}"></a>`;

  $("#project-list").innerHTML = projects.map((p) => `
    <li class="project${p.capstone ? " capstone" : ""}" id="${anchor(p)}" data-repo="${p.repo}" data-who="${p.who.join(" ")}">
      <div class="week">${p.capstone ? "Capstone" : p.week}<small>${p.capstone ? "2024" : "week"}</small></div>
      <div>
        <h3>${esc(p.name)}</h3>
        <p>${esc(p.desc)}</p>
        <ul class="tags">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      </div>
      <div class="meta">
        <div class="avatars">${p.who.map((h) => `<a href="https://github.com/${h}" title="${esc(displayName(h))}"><img src="${avatar(h, 64)}" alt="${esc(displayName(h))}" width="32" height="32" loading="lazy"></a>`).join("")}</div>
        <div class="links">
          <a href="https://github.com/${org}/${p.repo}">View the code</a>
          ${p.hasOriginal ? `<a href="https://github.com/${org}/${p.repo}/compare/original...main">See what we changed</a>` : ""}
          ${p.capstone ? "" : `<div class="badges">${badge(p.repo, "main")}${p.hasOriginal ? badge(p.repo, "original") : ""}</div>`}
        </div>
      </div>
    </li>`).join("");

  const rows = [...document.querySelectorAll(".project")];

  // Spotlight follows the cursor
  rows.forEach((row) => {
    row.addEventListener("pointermove", (e) => {
      const r = row.getBoundingClientRect();
      row.style.setProperty("--mx", `${e.clientX - r.left}px`);
      row.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });

  // Hovering a project lights its tick on the ruler
  rows.forEach((row) => {
    const tick = ruler.querySelector(`[data-repo="${row.dataset.repo}"]`);
    row.addEventListener("mouseenter", () => tick?.classList.add("hot"));
    row.addEventListener("mouseleave", () => tick?.classList.remove("hot"));
  });

  // Reveal rows once as they scroll in
  if (!reduceMotion && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("in"); en.target.classList.remove("pre"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    rows.forEach((row) => {
      if (row.getBoundingClientRect().top > innerHeight) { row.classList.add("pre"); io.observe(row); }
    });
  }

  /* ---------- Filter by person ---------- */
  const bar = $("#filter-bar");
  const barLabel = $("#filter-label");
  let active = null;

  function applyFilter(handle) {
    active = handle;
    document.querySelectorAll(".person-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.handle === handle)));
    const mine = new Set(handle ? projectsFor(handle).map((p) => p.repo) : projects.map((p) => p.repo));
    rows.forEach((r) => { r.classList.toggle("hidden", !mine.has(r.dataset.repo)); r.classList.remove("pre"); });
    ticks.forEach((t) => t.classList.toggle("dim", handle !== null && !mine.has(t.dataset.repo)));
    bar.hidden = !handle;
    if (handle) {
      const n = mine.size;
      barLabel.textContent = `Showing ${n} project${n === 1 ? "" : "s"} with commits from ${displayName(handle)}`;
    }
    history.replaceState(null, "", handle ? `#by-${handle}` : location.pathname);
  }

  document.querySelectorAll(".person-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const h = btn.dataset.handle;
      applyFilter(active === h ? null : h);
      if (active) $("#projects").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
    });
  });
  $("#filter-clear").addEventListener("click", () => applyFilter(null));

  const fromHash = location.hash.match(/^#by-(.+)$/);
  if (fromHash && people.some((p) => p.handle === fromHash[1])) applyFilter(fromHash[1]);

  /* ---------- Top bar: shadow, progress, active section ---------- */
  const topbar = document.querySelector(".topbar");
  const navLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')];
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute("href")));

  let ticking = false;
  function onScroll() {
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    topbar.classList.toggle("scrolled", y > 8);
    topbar.style.setProperty("--p", max > 0 ? (y / max).toFixed(4) : 0);
    let current = null;
    sections.forEach((s, idx) => { if (s && s.getBoundingClientRect().top < innerHeight * 0.35) current = navLinks[idx]; });
    navLinks.forEach((a) => a.classList.toggle("active", a === current));
    ticking = false;
  }
  addEventListener("scroll", () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
  onScroll();
})();
