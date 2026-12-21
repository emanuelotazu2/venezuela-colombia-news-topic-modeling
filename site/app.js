/* Venezuela en la prensa colombiana: scrollytelling charts, explorer and tables.
   Data: window.DATOS from data.js (built by R/build_site_data.R). Plain JS + SVG, no libraries. */
(function () {
  "use strict";
  /* ---------- back to the portfolio ----------
     The portfolio links here with ?desde=es|pt|en; the button returns to that language's home,
     or straight back to the exact portfolio page when the visitor came from it. */
  (function backLinks() {
    const HOME = { es: "https://emanuelotazu.com/", pt: "https://emanuelotazu.com/pt/", en: "https://emanuelotazu.com/en/" };
    const LABEL = { es: "Volver al portafolio", pt: "Voltar ao portfólio", en: "Back to portfolio" };
    const q = new URLSearchParams(location.search).get("desde");
    let lang = q && HOME[q] ? q : null;
    try { if (lang) sessionStorage.setItem("desde", lang); else lang = sessionStorage.getItem("desde"); } catch (e) { /* storage blocked */ }
    if (!HOME[lang]) lang = "es";
    const todos = new URLSearchParams(location.search).get("pag") === "todos";
    const dest = HOME[lang] + (todos ? "archive.html" : "") + "#venezuela-colombia";
    document.querySelectorAll("[data-back]").forEach((a) => {
      a.href = dest;
      const s = a.querySelector("span");
      if (s) s.textContent = LABEL[lang];
    });
  })();

  /* ---------- índice: current chapter, phone menu, progress ---------- */
  (function toc() {
    const nav = document.getElementById("indice");
    if (!nav) return;
    const links = [...nav.querySelectorAll("a")];
    const secs = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
    const btn = document.querySelector(".toc-toggle");
    const bar = document.querySelector(".toc-progress span");
    const visible = new Set();
    function mark() {
      const cur = secs.filter((s) => visible.has(s)).pop();
      links.forEach((a) => {
        if (cur && a.hash === "#" + cur.id) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    }
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => {
        es.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
        mark();
      }, { rootMargin: "-45% 0px -54% 0px" });
      secs.forEach((s) => io.observe(s));
    }
    function setOpen(open, focusBtn) {
      nav.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
      if (open) (nav.querySelector("a[aria-current]") || links[0]).focus();
      else if (focusBtn) btn.focus();
    }
    btn.addEventListener("click", () => setOpen(btn.getAttribute("aria-expanded") !== "true"));
    links.forEach((a) => a.addEventListener("click", () => { if (nav.classList.contains("is-open")) setOpen(false); }));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("is-open")) setOpen(false, true); });
    document.addEventListener("click", (e) => {
      if (nav.classList.contains("is-open") && !nav.contains(e.target) && e.target !== btn) setOpen(false);
    });
    let ticking = false;
    function onScroll() {
      ticking = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      if (bar) bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, scrollY / max) : 0) + ")";
      btn.classList.toggle("is-shown", scrollY > 240);
    }
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    addEventListener("resize", () => { if (matchMedia("(min-width: 1200px)").matches) setOpen(false); onScroll(); });
    onScroll();
  })();

  const D = window.DATOS;
  if (!D) return;
  const NS = "http://www.w3.org/2000/svg";
  const YEARS = D.anios;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- formatting (es) ---------- */
  const fmtN = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fmtP = (p, d = 1) => (Math.round(p * 10 ** d) / 10 ** d).toFixed(d).replace(".", ",") + " %";
  const fmtDec = (x, d) => x.toFixed(d).replace(".", ",");
  const col = (slot) => `var(--c${slot})`;

  /* ---------- helpers ---------- */
  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function h(tag, attrs, html) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function niceMax(v) {
    const p = 10 ** Math.floor(Math.log10(v));
    for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------- tooltip ---------- */
  const tip = document.querySelector(".tooltip");
  function showTip(html, ev) {
    tip.innerHTML = html;
    tip.hidden = false;
    const pad = 14, r = tip.getBoundingClientRect();
    let x = ev.clientX + pad, y = ev.clientY + pad;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - pad;
    if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - pad;
    tip.style.left = Math.max(8, x) + "px";
    tip.style.top = Math.max(8, y) + "px";
  }
  const hideTip = () => { tip.hidden = true; };
  function bindTip(node, fn) {
    node.addEventListener("pointermove", (e) => showTip(fn(), e));
    node.addEventListener("pointerleave", hideTip);
    node.addEventListener("pointerdown", (e) => { showTip(fn(), e); });
  }
  window.addEventListener("scroll", hideTip, { passive: true });

  /* =====================================================================
     StoryChart: one SVG that morphs between
       total  - one bar per year, neutral color, article counts
       count  - the same bars split by topic
       share  - 100 % stacked bars
       slope  - share of each topic across years, one highlighted
     ===================================================================== */
  function StoryChart(figure, items, unitLabel) {
    const box = figure.querySelector(".chart");
    const legend = figure.querySelector(".legend");
    const totals = YEARS.map((_, i) => items.reduce((s, it) => s + it.n[i], 0));
    const maxPct = Math.max(...items.flatMap((it) => it.pct));
    const state = { mode: "total", hl: null };
    let W = 0, H = 0, M, narrow = false;

    // legend
    items.forEach((it) => {
      const s = h("span", { "data-id": it.id }, `<i style="background:${col(it.slot)}"></i>${esc(it.nombre)}`);
      legend.appendChild(s);
    });

    const svg = el("svg", { width: "100%", height: "100%" }, box);
    const gGrid = el("g", { class: "grid" }, svg);
    const gAxis = el("g", { class: "axis" }, svg);
    const gBars = el("g", { class: "layer bars" }, svg);
    const gTot = el("g", { class: "layer" }, svg);
    const gDl = el("g", { class: "layer" }, svg);
    const gSlope = el("g", { class: "layer off" }, svg);
    const gX = el("g", {}, svg);
    const base = el("line", { class: "base" }, svg);

    // bar segments
    const segs = [];
    YEARS.forEach((y, yi) => {
      items.forEach((it) => {
        const r = el("rect", { class: "seg-rect" }, gBars);
        const seg = { r, it, yi, cur: null };
        bindTip(r, () => state.mode === "total"
          ? `<b>${y}</b><br>${fmtN(totals[yi])} ${unitLabel}`
          : `<b>${esc(it.nombre)}</b> · ${y}<br>${fmtN(it.n[yi])} ${unitLabel} · ${fmtP(it.pct[yi])} del año`);
        segs.push(seg);
      });
    });
    const totLabels = YEARS.map(() => el("text", { class: "tot-label", "text-anchor": "middle" }, gTot));
    const xLabels = YEARS.map((y) => { const t = el("text", { class: "xlab", "text-anchor": "middle" }, gX); t.textContent = y; return t; });

    // slope elements
    const lines = items.map((it) => {
      const g = el("g", {}, gSlope);
      const path = el("path", { class: "sl-line" }, g);
      const dots = YEARS.map((y, yi) => {
        const c = el("circle", { class: "sl-dot", r: 4 }, g);
        const hit = el("circle", { class: "hit", r: 14 }, g);
        bindTip(hit, () => `<b>${esc(it.nombre)}</b> · ${y}<br>${fmtP(it.pct[yi])} del año (${fmtN(it.n[yi])} ${unitLabel})`);
        hit.addEventListener("click", () => setState({ mode: "slope", hl: it.id }, false));
        return c;
      });
      const vals = YEARS.map(() => el("text", { class: "sl-val", "text-anchor": "middle" }, g));
      const name = el("text", { class: "sl-name" }, g);
      name.textContent = it.nombre;
      return { it, g, path, dots, vals, name };
    });

    function measure() {
      const r = box.getBoundingClientRect();
      W = Math.max(260, r.width);
      H = Math.max(220, r.height);
      narrow = W < 520;
      M = { t: 26, r: narrow ? 104 : 150, b: 30, l: narrow ? 40 : 50 };
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    }
    const xC = (yi) => {
      const pw = W - M.l - M.r;
      return M.l + pw * (yi + 0.5) / YEARS.length;
    };

    function drawAxis(max, fmt) {
      gGrid.textContent = ""; gAxis.textContent = "";
      const step = niceMax(max / 4);
      for (let v = 0; v <= max + 1e-9; v += step) {
        const y = M.t + (H - M.t - M.b) * (1 - v / max);
        if (v > 0) el("line", { x1: M.l, x2: W - M.r + 8, y1: y, y2: y }, gGrid);
        const t = el("text", { x: M.l - 8, y: y + 4, "text-anchor": "end" }, gAxis);
        t.textContent = fmt(v);
      }
      base.setAttribute("x1", M.l); base.setAttribute("x2", W - M.r + 8);
      base.setAttribute("y1", H - M.b); base.setAttribute("y2", H - M.b);
    }

    function barTargets() {
      const ph = H - M.t - M.b;
      const pw = W - M.l - M.r;
      const bw = Math.min(pw / YEARS.length * 0.58, 120);
      const isShare = state.mode === "share";
      const max = isShare ? 100 : niceMax(Math.max(...totals) * 1.08);
      const out = new Map();
      YEARS.forEach((_, yi) => {
        let acc = 0;
        items.forEach((it) => {
          const v = isShare ? (it.n[yi] / totals[yi]) * 100 : it.n[yi];
          const y0 = M.t + ph * (1 - acc / max);
          acc += v;
          const y1 = M.t + ph * (1 - acc / max);
          const gap = state.mode === "total" ? 0 : (y0 - y1 > 3 ? 1 : 0);
          out.set(it.id + yi, { x: xC(yi) - bw / 2, y: y1 + gap, w: bw, h: Math.max(0, y0 - y1 - 2 * gap) });
        });
      });
      return { out, max, bw };
    }

    let anim = null;
    function render(animate) {
      const m = state.mode;
      const isBars = m !== "slope";
      gBars.classList.toggle("off", !isBars);
      gTot.classList.toggle("off", !(m === "total" || m === "count"));
      gDl.classList.toggle("off", m !== "share");
      gSlope.classList.toggle("off", isBars);
      legend.classList.toggle("has-hl", m === "slope" && !!state.hl);
      legend.querySelectorAll("span").forEach((s) => s.classList.toggle("on", s.dataset.id === state.hl));
      legend.style.visibility = m === "total" ? "hidden" : "visible";

      YEARS.forEach((_, yi) => {
        xLabels[yi].setAttribute("x", xC(yi));
        xLabels[yi].setAttribute("y", H - M.b + 20);
      });

      if (isBars) {
        const { out, max, bw } = barTargets();
        drawAxis(max, m === "share" ? (v) => v + " %" : (v) => fmtN(v));
        // totals above bars
        YEARS.forEach((_, yi) => {
          const top = M.t + (H - M.t - M.b) * (1 - totals[yi] / max);
          totLabels[yi].setAttribute("x", xC(yi));
          totLabels[yi].setAttribute("y", top - 8);
          totLabels[yi].textContent = fmtN(totals[yi]);
        });
        // direct labels on the right of the last bar (share mode), only where they fit
        gDl.textContent = "";
        if (m === "share") {
          const li = YEARS.length - 1;
          let lastY = -Infinity;
          items.forEach((it) => {
            const g = out.get(it.id + li);
            if (g.h < 13) return;
            const cy = g.y + g.h / 2 + 4;
            if (cy - lastY < 13 && lastY !== -Infinity) return;
            const t = el("text", { class: "dlabel", x: xC(li) + bw / 2 + 8, y: cy }, gDl);
            t.textContent = shortName(it.nombre);
          });
        }
        segs.forEach((s) => s.r.setAttribute("fill", m === "total" ? "var(--neutral)" : col(s.it.slot)));
        tween(out, animate);
      } else {
        drawAxis(niceMax(maxPct * 1.1), (v) => v + " %");
        drawSlope();
      }
    }

    function shortName(n) {
      if (!narrow) return n;
      return n.replace("Diplomacia Colombia–Venezuela", "Diplomacia").replace("Migrantes venezolanos y EE. UU.", "Migrantes y EE. UU.")
        .replace("Crisis migratoria venezolana", "Crisis migratoria").replace("Degradación ambiental", "Ambiente")
        .replace("Política venezolana", "Política venez.").replace("Seguridad en la frontera", "Frontera");
    }

    function tween(targets, animate) {
      if (anim) cancelAnimationFrame(anim);
      const from = segs.map((s) => s.cur || { ...targets.get(s.it.id + s.yi), y: H - M.b, h: 0 });
      const to = segs.map((s) => targets.get(s.it.id + s.yi));
      const apply = (k) => segs.forEach((s, i) => {
        const a = from[i], b = to[i];
        const g = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k };
        s.cur = g;
        s.r.setAttribute("x", g.x); s.r.setAttribute("y", g.y);
        s.r.setAttribute("width", Math.max(0, g.w)); s.r.setAttribute("height", Math.max(0, g.h));
      });
      if (!animate || reduceMotion) { apply(1); return; }
      const t0 = performance.now(), dur = 700;
      const frame = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        apply(ease(k));
        if (k < 1) anim = requestAnimationFrame(frame);
      };
      anim = requestAnimationFrame(frame);
    }

    function drawSlope() {
      const max = niceMax(maxPct * 1.1);
      const ph = H - M.t - M.b;
      const yS = (p) => M.t + ph * (1 - p / max);
      const hl = state.hl;
      // end-label positions with simple collision avoidance
      const ends = lines.map((L) => ({ L, y: yS(L.it.pct[YEARS.length - 1]) })).sort((a, b) => a.y - b.y);
      const gapMin = narrow ? 13 : 15;
      for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < gapMin) ends[i].y = ends[i - 1].y + gapMin;
      const overflow = ends.length ? ends[ends.length - 1].y - (H - M.b) : 0;
      if (overflow > 0) ends.forEach((e) => (e.y -= overflow));
      const endY = new Map(ends.map((e) => [e.L.it.id, e.y]));

      lines.forEach((L) => {
        const on = hl === L.it.id;
        const dim = hl && !on;
        const pts = YEARS.map((_, yi) => [xC(yi), yS(L.it.pct[yi])]);
        L.path.setAttribute("d", "M" + pts.map((p) => p.join(",")).join("L"));
        L.path.style.stroke = dim ? "var(--muted-line)" : col(L.it.slot);
        L.path.style.strokeWidth = on ? 3.5 : 2;
        L.dots.forEach((c, yi) => {
          c.setAttribute("cx", pts[yi][0]); c.setAttribute("cy", pts[yi][1]);
          c.setAttribute("r", on ? 5.5 : 4);
          c.style.fill = dim ? "var(--muted-line)" : col(L.it.slot);
        });
        L.g.querySelectorAll(".hit").forEach((c, yi) => { c.setAttribute("cx", pts[yi][0]); c.setAttribute("cy", pts[yi][1]); });
        L.vals.forEach((t, yi) => {
          t.setAttribute("x", pts[yi][0]);
          t.setAttribute("y", pts[yi][1] - 12);
          t.textContent = fmtP(L.it.pct[yi]);
          t.style.opacity = on ? 1 : 0;
        });
        L.name.setAttribute("x", xC(YEARS.length - 1) + 14);
        L.name.setAttribute("y", endY.get(L.it.id) + 4);
        L.name.textContent = shortName(L.it.nombre);
        L.name.classList.toggle("on", on);
        L.name.style.opacity = dim ? 0.55 : 1;
        if (on) gSlope.appendChild(L.g); // bring to front
      });
    }

    function setState(s, animate = true) {
      const prev = state.mode;
      state.mode = s.mode || "total";
      state.hl = s.hl || null;
      render(animate && (prev !== "slope" || state.mode !== "slope"));
    }

    measure();
    render(false);
    new ResizeObserver(() => { measure(); render(false); }).observe(box);
    return { setState };
  }

  /* ---------- scrollytelling controller ---------- */
  function initScrolly(section, chart) {
    const steps = [...section.querySelectorAll(".step")];
    let active = null;
    const activate = (step) => {
      if (step === active) return;
      active = step;
      steps.forEach((s) => s.classList.toggle("is-active", s === step));
      chart.setState({ mode: step.dataset.mode, hl: step.dataset.hl });
    };
    // The active step is the last card whose top has crossed the trigger line
    // (middle of the screen on desktop, near the bottom on mobile, under the sticky chart).
    const mobile = window.matchMedia("(max-width: 860px)");
    const cards = steps.map((s) => s.querySelector(".card"));
    let ticking = false;
    const check = () => {
      ticking = false;
      const line = innerHeight * (mobile.matches ? 0.86 : 0.55);
      let idx = 0;
      cards.forEach((c, i) => { if (c.getBoundingClientRect().top < line) idx = i; });
      activate(steps[idx]);
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    activate(steps[0]);
    check();
  }

  const chartTemas = StoryChart(document.querySelector('[data-chart="temas"]'), D.temas, "artículos");
  const chartSub = StoryChart(document.querySelector('[data-chart="subtemas"]'), D.subtemas, "artículos");
  initScrolly(document.getElementById("temas-tiempo"), chartTemas);
  initScrolly(document.getElementById("migracion"), chartSub);

  /* =====================================================================
     Explorer
     ===================================================================== */
  const INFO = {
    diplomacia: { d: "Relaciones entre los gobiernos: Petro, Maduro, la oposición venezolana, elecciones y la cumbre sobre Venezuela que Petro organizó en Bogotá en 2023. También entran debates de política colombiana en el Congreso." },
    migracion: { d: "La situación de los migrantes venezolanos en Colombia y en tránsito: frontera, salud, pandemia, el Darién y la política migratoria de Estados Unidos. La sección 3 lo divide en ocho subtemas." },
    futbol: { d: "Partidos, selecciones, torneos y fichajes. Venezuela aparece en notas deportivas, no en la relación entre los países.", c: "Los titulares más representativos son coberturas en vivo del mercado de fichajes. El modelo los agrupa por vocabulario deportivo, aunque Venezuela sea un dato menor en ellos." },
    guerrilla: { d: "Conflicto armado y justicia: ELN, FARC, Fiscalía, procesos de paz y casos judiciales contra políticos, como el de Álvaro Uribe o la fuga de Aida Merlano.", c: "El nombre viene del vocabulario (eln, farc, paz), pero los titulares más típicos son judiciales: el tema mezcla guerra y tribunales." },
    politica: { d: "Lo que pasa dentro de Venezuela: el gobierno de Maduro, Caracas, la Fiscalía venezolana y el caso de Álex Saab, señalado por corrupción en negocios con el gobierno venezolano." },
    ambiente: { d: "La Amazonía, la pérdida de biodiversidad, el carbono y la transición energética en la región, junto con el papel de las empresas.", c: "Sus palabras más probables son generales (países, región, millones). Es el tema con el nombre más interpretativo." },
    crisis: { d: "El encuadre general de la migración: cuántos venezolanos llegan, cifras, regularización (el ETPV), integración y su efecto en Colombia." },
    covid: { d: "Migrantes durante la pandemia: contagios, cuarentenas, toques de queda y cierres de frontera.", c: "Los 10 artículos de 2017 son anteriores a la pandemia: tratan de fiebre aftosa en el ganado, un caso de rabia y alertas sanitarias en la frontera. Comparten vocabulario de salud, no el tema." },
    salud: { d: "Salud y ciudad: el sistema de salud, médicos venezolanos que buscan convalidar sus títulos y alertas por calidad del aire en Bogotá.", c: "Varios titulares típicos (calidad del aire, traslados escolares) no hablan de migración: el modelo los agrupa por vocabulario urbano y de salud." },
    frontera: { d: "Muertes y riesgos en el trayecto: naufragios de migrantes venezolanos, operativos policiales y, en algunos casos, hechos en la frontera de Estados Unidos." },
    trata: { d: "Trata, explotación sexual y violencia de género. Las víctimas que aparecen son sobre todo mujeres, y también niños." },
    darien: { d: "El cruce de la selva entre Colombia y Panamá: riesgos, coyotes, mafias y la economía que se arma alrededor de los migrantes." },
    eeuu: { d: "Colombia como país de tránsito hacia Estados Unidos: el fin del Título 42, asilo, visas y los centros que Estados Unidos abrió en Colombia para tramitar casos." },
    gaza: { d: "La guerra entre Israel y Hamás y el desplazamiento de la población de Gaza.", c: "No menciona a migrantes venezolanos: el modelo lo une a migración por el vocabulario de desplazamiento forzado y vulnerabilidad." },
  };

  const exp = document.getElementById("explorador");
  const chipsBox = exp.querySelector(".chips");
  const panel = exp.querySelector(".panel");
  const ex = { grupo: "temas", id: "diplomacia", allKw: false };

  function renderChips() {
    chipsBox.textContent = "";
    D[ex.grupo].forEach((it) => {
      const b = h("button", { class: "chip", type: "button", "aria-pressed": String(it.id === ex.id) },
        `<i style="background:${col(it.slot)}"></i>${esc(it.nombre)}`);
      b.addEventListener("click", () => { ex.id = it.id; ex.allKw = false; renderChips(); renderPanel(); });
      chipsBox.appendChild(b);
    });
  }

  function renderPanel() {
    const list = D[ex.grupo];
    const it = list.find((x) => x.id === ex.id);
    const info = INFO[it.id] || {};
    const c = col(it.slot);
    const parent = ex.grupo === "temas" ? "del año" : "de la migración del año";
    const maxPct = Math.max(...list.flatMap((x) => x.pct));
    const kw = ex.allKw ? it.palabras : it.palabras.slice(0, 10);
    const maxB = it.palabras[0].b;
    const total = it.n.reduce((a, b) => a + b, 0);

    panel.innerHTML = `
      <header>
        <h3><i style="background:${c}"></i>${esc(it.nombre)}</h3>
        <p>${esc(info.d || "")}</p>
      </header>
      <div>
        <h4>Peso en cada año</h4>
        ${YEARS.map((y, i) => `
          <div class="yr"><span>${y}</span>
            <span class="track"><span class="fill" style="width:0;background:${c}" data-w="${(it.pct[i] / maxPct) * 100}"></span></span>
            <span class="v"><b>${fmtP(it.pct[i])}</b> · ${fmtN(it.n[i])}</span></div>`).join("")}
        <p class="explain">Porcentaje de los artículos ${parent} y cantidad de artículos. Total: ${fmtN(total)}.</p>
      </div>
      <div>
        <h4>Palabras más probables</h4>
        <ul class="kw">
          ${kw.map((p) => `<li><span>${esc(p.t)}</span><span class="bar" style="width:0;background:${c}" data-w="${(p.b / maxB) * 100}"></span><span class="b">${fmtDec(p.b * 100, 2)}</span></li>`).join("")}
        </ul>
        <button class="kw-more" type="button">${ex.allKw ? "Ver menos" : "Ver las 20 palabras"}</button>
        <p class="explain">Probabilidad de la palabra dentro del tema (beta), en %. Las palabras están lematizadas.</p>
      </div>
      <div class="full">
        <h4>Titulares más representativos</h4>
        <ol class="heads">
          ${it.titulares.map((t) => `<li>${esc(t.t)}<span class="g">probabilidad del tema en el artículo (gamma): ${fmtDec(t.g, 3)}</span></li>`).join("")}
        </ol>
      </div>
      ${info.c ? `<p class="caveat"><strong>Ojo:</strong> ${esc(info.c)}</p>` : ""}`;

    panel.querySelector(".kw-more").addEventListener("click", () => { ex.allKw = !ex.allKw; renderPanel(); });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      panel.querySelectorAll("[data-w]").forEach((n) => { n.style.width = n.dataset.w + "%"; });
    }));
  }

  exp.querySelectorAll(".seg button").forEach((b) => {
    b.addEventListener("click", () => {
      ex.grupo = b.dataset.grupo;
      ex.id = D[ex.grupo][0].id;
      ex.allKw = false;
      exp.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      renderChips(); renderPanel();
    });
  });
  renderChips();
  renderPanel();

  /* =====================================================================
     Gamma histogram
     ===================================================================== */
  (function gammaChart() {
    const box = document.querySelector(".chart.gamma");
    const G = D.gamma;
    const svg = el("svg", { width: "100%", height: "100%" }, box);
    function draw() {
      svg.textContent = "";
      const W = box.clientWidth, H = box.clientHeight;
      const M = { t: 30, r: 10, b: 30, l: 42 };
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const pw = W - M.l - M.r, ph = H - M.t - M.b;
      const x = (v) => M.l + pw * v;
      const ymax = niceMax(Math.max(...G.bins.n) * 1.05);
      const y = (v) => M.t + ph * (1 - v / ymax);
      const gg = el("g", { class: "grid" }, svg), ga = el("g", { class: "axis" }, svg);
      const step = niceMax(ymax / 4);
      for (let v = 0; v <= ymax; v += step) {
        if (v) el("line", { x1: M.l, x2: W - M.r, y1: y(v), y2: y(v) }, gg);
        el("text", { x: M.l - 6, y: y(v) + 4, "text-anchor": "end" }, ga).textContent = fmtN(v);
      }
      const lo = Math.min(...G.umbrales), hi = Math.max(...G.umbrales);
      el("rect", { x: x(lo), y: M.t - 8, width: x(hi) - x(lo), height: ph + 8, fill: "var(--band)" }, svg);
      const lab = el("text", { x: x(hi) + 6, y: M.t - 14, class: "ylab" }, svg);
      lab.textContent = narrowLabel(W) ? "umbrales" : "umbrales por tema (0,119–0,224)";
      const bw = pw * 0.05;
      G.bins.n.forEach((n, i) => {
        if (!n) return;
        const x0 = x(G.bins.desde[i]);
        const r = el("rect", { x: x0 + 1, y: y(n), width: bw - 2, height: y(0) - y(n), rx: 2, fill: "var(--c1)" }, svg);
        const a = G.bins.desde[i];
        bindTip(r, () => `gamma ${fmtDec(a, 2)}–${fmtDec(a + 0.05, 2)}<br><b>${fmtN(n)}</b> artículos`);
      });
      el("line", { class: "base", x1: M.l, x2: W - M.r, y1: y(0), y2: y(0) }, svg);
      [0, 0.2, 0.4, 0.6, 0.8, 1].forEach((v) => {
        el("text", { x: x(v), y: H - M.b + 18, "text-anchor": "middle", class: "ylab" }, svg).textContent = fmtDec(v, 1);
      });
    }
    const narrowLabel = (W) => W < 420;
    draw();
    new ResizeObserver(draw).observe(box);
  })();

  /* =====================================================================
     Data tables (accessible view of every chart)
     ===================================================================== */
  (function tables() {
    const box = document.querySelector(".datatables .tables");
    const mk = (title, list, unit) => {
      const tot = YEARS.map((_, i) => list.reduce((s, it) => s + it.n[i], 0));
      return `<table><caption>${title}</caption>
        <thead><tr><th>${unit}</th>${YEARS.map((y) => `<th>${y}</th><th>%</th>`).join("")}</tr></thead>
        <tbody>${list.map((it) => `<tr><td>${esc(it.nombre)}</td>${YEARS.map((_, i) => `<td>${fmtN(it.n[i])}</td><td>${fmtP(it.pct[i])}</td>`).join("")}</tr>`).join("")}
        <tr><th>Total</th>${tot.map((t) => `<th>${fmtN(t)}</th><th>100 %</th>`).join("")}</tr></tbody></table>`;
    };
    box.innerHTML = mk("Artículos por tema y año", D.temas, "Tema") +
      mk("Artículos de migración por subtema y año", D.subtemas, "Subtema");
  })();
})();
