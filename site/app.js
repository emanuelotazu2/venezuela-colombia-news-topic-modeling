/* Venezuela en la prensa colombiana: scrollytelling charts, explorer and tables.
   Data: window.DATOS from data.js (built by R/build_site_data.R). Plain JS + SVG, no libraries.
   Texts live in i18n/{es,pt,en}.json; index.html carries the Spanish version, tagged with data-i18n keys
   (tools/i18n_extract.py refreshes es.json from it). Press headlines and model keywords stay in Spanish: they are data.
   The language comes from ?desde=es|pt|en (the same parameter the portfolio uses), then from this tab's last choice, then Spanish. */
(function () {
  "use strict";
  const root = document.documentElement;
  root.classList.remove("no-js");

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

  /* ---------- language ---------- */
  const LANGS = ["es", "pt", "en"];
  const HOME = { es: "https://emanuelotazu.com/", pt: "https://emanuelotazu.com/pt/", en: "https://emanuelotazu.com/en/" };
  function initialLang() {
    const q = new URLSearchParams(location.search).get("desde");
    if (LANGS.includes(q)) return q;
    try { const s = sessionStorage.getItem("desde"); if (LANGS.includes(s)) return s; } catch (e) { /* storage blocked */ }
    return "es";
  }
  let lang = initialLang();
  let L = null; // the "js" part of the current language file
  const cache = {};
  function load(l) {
    if (!cache[l]) {
      cache[l] = fetch(`i18n/${l}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
      cache[l].catch(() => { delete cache[l]; });
    }
    return cache[l];
  }
  // "Back to portfolio": this project's card on the portfolio home in the reader's language,
  // or in "All projects" (archive.html) when the portfolio sent ?pag=todos.
  const fromArchive = new URLSearchParams(location.search).get("pag") === "todos";
  const backHref = (l) => HOME[l] + (fromArchive ? "archive.html" : "") + "#venezuela-colombia";
  function updateBack() { document.querySelectorAll("[data-back]").forEach((a) => { a.href = backHref(lang); }); }
  updateBack();
  const fill = (tpl, o) => tpl.replace(/\{(\w+)\}/g, (_, k) => (o[k] != null ? o[k] : ""));
  function setMeta(sel, v) { const m = document.querySelector(sel); if (m && v) m.setAttribute("content", v); }

  let components = null;
  function apply(d) {
    root.lang = d.meta.lang;
    document.title = d.meta.title;
    setMeta('meta[name="description"]', d.meta.description);
    setMeta('meta[property="og:title"]', d.meta.ogTitle);
    setMeta('meta[property="og:description"]', d.meta.ogDescription);
    setMeta('meta[property="og:locale"]', d.meta.ogLocale);
    document.querySelectorAll("[data-i18n]").forEach((n) => {
      const v = d.html[n.dataset.i18n];
      if (v != null && n.innerHTML !== v) n.innerHTML = v;
    });
    document.querySelectorAll("[data-i18n-attr]").forEach((n) => {
      const [attr, key] = n.dataset.i18nAttr.split(":");
      if (d.attr[key] != null) n.setAttribute(attr, d.attr[key]);
    });
    L = d.js;
    document.querySelectorAll("[data-back]").forEach((a) => {
      a.href = backHref(lang);
      const s = a.querySelector("span:not(.arr)");
      if (s) s.textContent = L.back;
    });
    document.querySelectorAll(".lang-switch").forEach((g) => {
      g.setAttribute("aria-label", L.langLabel);
      g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
    });
    if (!components) components = build();
    else components.forEach((c) => c());
  }

  // keep the reader on the same paragraph when the text around it changes length
  function anchorPoint() {
    const n = document.elementFromPoint(innerWidth / 2, innerHeight * 0.3);
    const a = n && n.closest("[data-i18n], section, figure, li, .card");
    return a ? { a, top: a.getBoundingClientRect().top } : null;
  }

  function setLang(l, first) {
    lang = l;
    try { sessionStorage.setItem("desde", l); } catch (e) { /* storage blocked */ }
    if (!first) {
      const u = new URL(location.href);
      u.searchParams.set("desde", l);
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    }
    updateBack();
    const keep = first ? null : anchorPoint();
    return load(l)
      .catch(() => (l === "es" ? Promise.reject() : load("es")))
      .then((d) => {
        apply(d);
        if (keep) scrollBy(0, keep.a.getBoundingClientRect().top - keep.top);
      })
      .catch(() => { /* keep the page as served (Spanish) */ })
      .finally(() => {
        root.classList.remove("i18n-wait");
        // a shared link to a chapter (#migracion, #metodo…): land there once the text and charts are in place
        if (first && location.hash.length > 1) {
          const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          const go = () => t.scrollIntoView({ behavior: "instant", block: "start" });
          // now, and again once the charts have laid out (rAF waits while the tab is in the background)
          if (t) { go(); requestAnimationFrame(go); }
        }
      });
  }
  document.querySelectorAll(".lang-switch button").forEach((b) => {
    b.addEventListener("click", () => { if (b.dataset.lang !== lang) setLang(b.dataset.lang); });
  });

  const D = window.DATOS;
  const NS = "http://www.w3.org/2000/svg";
  const YEARS = D ? D.anios : [];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- formatting, in the current language ---------- */
  const fmtN = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, L.num.th);
  const fmtDec = (x, d) => x.toFixed(d).replace(".", L.num.dec);
  const fmtP = (p, d = 1) => fmtDec(Math.round(p * 10 ** d) / 10 ** d, d) + L.num.pct;
  const fmtPct = (v) => v + L.num.pct;
  const col = (slot) => `var(--c${slot})`;
  const nm = (it) => (L.names && L.names[it.id]) || it.nombre;
  const arts = (n) => (n === 1 ? L.article : L.articles);
  const fmtFecha = (f) => { const [y, m, d] = f.split("-"); return fill(L.date, { d: +d, m: L.months[+m - 1].toLowerCase(), M: L.months[+m - 1], y }); };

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
  function StoryChart(figure, items) {
    const box = figure.querySelector(".chart");
    const legend = figure.querySelector(".legend");
    const totals = YEARS.map((_, i) => items.reduce((s, it) => s + it.n[i], 0));
    const maxPct = Math.max(...items.flatMap((it) => it.pct));
    const state = { mode: "total", hl: null };
    let W = 0, H = 0, M, narrow = false;

    function drawLegend() {
      legend.textContent = "";
      items.forEach((it) => {
        legend.appendChild(h("span", { "data-id": it.id }, `<i style="background:${col(it.slot)}"></i>${esc(nm(it))}`));
      });
    }
    drawLegend();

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
          ? `<b>${y}</b><br>${fmtN(totals[yi])} ${arts(totals[yi])}`
          : `<b>${esc(nm(it))}</b> · ${y}<br>${fmtN(it.n[yi])} ${arts(it.n[yi])} · ${fill(L.ui.ofYear, { p: fmtP(it.pct[yi]) })}`);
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
        bindTip(hit, () => `<b>${esc(nm(it))}</b> · ${y}<br>${fill(L.ui.ofYear, { p: fmtP(it.pct[yi]) })} (${fmtN(it.n[yi])} ${arts(it.n[yi])})`);
        hit.addEventListener("click", () => setState({ mode: "slope", hl: it.id }, false));
        return c;
      });
      const vals = YEARS.map(() => el("text", { class: "sl-val", "text-anchor": "middle" }, g));
      const name = el("text", { class: "sl-name" }, g);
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
        drawAxis(max, m === "share" ? fmtPct : (v) => fmtN(v));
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
            t.textContent = shortName(it);
          });
        }
        segs.forEach((s) => s.r.setAttribute("fill", m === "total" ? "var(--neutral)" : col(s.it.slot)));
        tween(out, animate);
      } else {
        drawAxis(niceMax(maxPct * 1.1), fmtPct);
        drawSlope();
      }
    }

    const shortName = (it) => (narrow && L.short && L.short[it.id]) || nm(it);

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

      lines.forEach((ln) => {
        const on = hl === ln.it.id;
        const dim = hl && !on;
        const pts = YEARS.map((_, yi) => [xC(yi), yS(ln.it.pct[yi])]);
        ln.path.setAttribute("d", "M" + pts.map((p) => p.join(",")).join("L"));
        ln.path.style.stroke = dim ? "var(--muted-line)" : col(ln.it.slot);
        ln.path.style.strokeWidth = on ? 3.5 : 2;
        ln.dots.forEach((c, yi) => {
          c.setAttribute("cx", pts[yi][0]); c.setAttribute("cy", pts[yi][1]);
          c.setAttribute("r", on ? 5.5 : 4);
          c.style.fill = dim ? "var(--muted-line)" : col(ln.it.slot);
        });
        ln.g.querySelectorAll(".hit").forEach((c, yi) => { c.setAttribute("cx", pts[yi][0]); c.setAttribute("cy", pts[yi][1]); });
        ln.vals.forEach((t, yi) => {
          t.setAttribute("x", pts[yi][0]);
          t.setAttribute("y", pts[yi][1] - 12);
          t.textContent = fmtP(ln.it.pct[yi]);
          t.style.opacity = on ? 1 : 0;
        });
        ln.name.setAttribute("x", xC(YEARS.length - 1) + 14);
        ln.name.setAttribute("y", endY.get(ln.it.id) + 4);
        ln.name.textContent = shortName(ln.it);
        ln.name.classList.toggle("on", on);
        ln.name.style.opacity = dim ? 0.55 : 1;
        if (on) gSlope.appendChild(ln.g); // bring to front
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
    return { setState, relabel() { drawLegend(); render(false); } };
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

  /* =====================================================================
     Explorer
     ===================================================================== */
  function explorer() {
    const exp = document.getElementById("explorador");
    const chipsBox = exp.querySelector(".chips");
    const panel = exp.querySelector(".panel");
    const ex = { grupo: "temas", id: "diplomacia", allKw: false, anio: -1 };

    function renderChips() {
      chipsBox.textContent = "";
      D[ex.grupo].forEach((it) => {
        const b = h("button", { class: "chip", type: "button", "aria-pressed": String(it.id === ex.id) },
          `<i style="background:${col(it.slot)}"></i>${esc(nm(it))}`);
        b.addEventListener("click", () => { ex.id = it.id; ex.allKw = false; renderChips(); renderPanel(); });
        chipsBox.appendChild(b);
      });
    }

    function renderPanel() {
      const U = L.ui;
      const list = D[ex.grupo];
      const it = list.find((x) => x.id === ex.id);
      const info = (L.info && L.info[it.id]) || {};
      const c = col(it.slot);
      const maxPct = Math.max(...list.flatMap((x) => x.pct));
      const kw = ex.allKw ? it.palabras : it.palabras.slice(0, 10);
      const maxB = it.palabras[0].b;
      const total = it.n.reduce((a, b) => a + b, 0);
      const heads = ex.anio >= 0 && it.por_anio ? it.por_anio[ex.anio] : it.titulares;
      // a short translation of the featured headline, in Portuguese and English
      const tr = ex.anio < 0 && L.headTr && L.headTr[it.id];

      panel.innerHTML = `
        <header>
          <h3><i style="background:${c}"></i>${esc(nm(it))}</h3>
          <p>${esc(info.d || "")}</p>
        </header>
        <div>
          <h4>${esc(U.weight)}</h4>
          ${YEARS.map((y, i) => `
            <div class="yr"><span>${y}</span>
              <span class="track"><span class="fill" style="width:0;background:${c}" data-w="${(it.pct[i] / maxPct) * 100}"></span></span>
              <span class="v"><b>${fmtP(it.pct[i])}</b> · ${fmtN(it.n[i])}</span></div>`).join("")}
          <p class="explain">${esc(fill(ex.grupo === "temas" ? U.weightExplain : U.weightExplainSub, { n: fmtN(total) }))}</p>
        </div>
        <div>
          <h4>${esc(U.kwTitle)}</h4>
          <ul class="kw" lang="es">
            ${kw.map((p) => `<li><span>${esc(p.t)}</span><span class="bar" style="width:0;background:${c}" data-w="${(p.b / maxB) * 100}"></span><span class="b">${fmtDec(p.b * 100, 2)}</span></li>`).join("")}
          </ul>
          <button class="kw-more" type="button">${esc(ex.allKw ? U.kwLess : U.kwMore)}</button>
          <p class="explain">${esc(U.kwExplain)}</p>
        </div>
        <div class="full">
          <h4>${esc(U.headsTitle)}</h4>
          ${U.headsNote ? `<p class="explain heads-note">${esc(U.headsNote)}</p>` : ""}
          ${it.por_anio ? `<div class="yr-seg" role="group" aria-label="${esc(U.yearsAria)}">
            ${[-1, 0, 1, 2].map((i) => `<button type="button" data-anio="${i}" aria-pressed="${ex.anio === i}">${i < 0 ? esc(U.allYears) : YEARS[i]}</button>`).join("")}
          </div>` : ""}
          ${heads.length ? `<ol class="heads">
            ${heads.map((t, k) => `<li><span lang="es">${esc(t.t)}</span>${k === 0 && tr ? `<span class="h-tr"><b>${esc(U.trLabel)}</b> ${esc(tr)}</span>` : ""}<span class="g">${t.f ? fmtFecha(t.f) + " · " : ""}${esc(U.gamma)}: ${fmtDec(t.g, 3)}</span></li>`).join("")}
          </ol>` : `<p class="note">${esc(fill(U.noneYear, { y: YEARS[ex.anio] }))}</p>`}
          ${ex.anio >= 0 && heads.length && heads.length < 5 ? `<p class="explain">${esc(fill(heads.length === 1 ? U.fewYear1 : U.fewYearN, { y: YEARS[ex.anio], n: heads.length }))}</p>` : ""}
        </div>
        ${info.c ? `<p class="caveat"><strong>${esc(U.caveat)}</strong> ${esc(info.c)}</p>` : ""}`;

      panel.querySelector(".kw-more").addEventListener("click", () => { ex.allKw = !ex.allKw; renderPanel(); });
      panel.querySelectorAll(".yr-seg button").forEach((bt) => bt.addEventListener("click", () => {
        ex.anio = +bt.dataset.anio; renderPanel();
        panel.querySelector(`.yr-seg button[data-anio="${ex.anio}"]`).focus();
      }));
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
    return () => { renderChips(); renderPanel(); };
  }

  /* =====================================================================
     Month by month
     ===================================================================== */
  function monthChart() {
    const M = D.mensual;
    const sec = document.getElementById("mes-a-mes");
    if (!M) { if (sec) sec.hidden = true; return () => {}; }
    const box = sec.querySelector(".month-chart");
    const chips = sec.querySelector(".month-chips");
    const peaksBox = sec.querySelector(".peaks");
    const T = D.temas;
    const byId = Object.fromEntries(T.map((t) => [t.id, t]));
    // Peaks checked against the headlines of each month (see R/build_site_data.R for the counts).
    // Their titles and texts are in the language files, js.peaks, in this order.
    const PEAKS = [
      { mes: "2020-02", tema: "diplomacia" },
      { mes: "2020-04", tema: "migracion" },
      { mes: "2023-04", tema: "diplomacia" },
      { mes: "2023-06", tema: "guerrilla" },
      { mes: "2023-09", tema: "futbol" },
    ];
    let sel = "todos";
    const val = (i) => (sel === "todos" ? T.reduce((a, t) => a + M.temas[t.id][i], 0) : M.temas[sel][i]);
    const mesLargo = (k) => { const [y, m] = M.meses[k].split("-"); return fill(L.monthYear, { M: L.months[+m - 1], y }); };

    function renderChips() {
      chips.textContent = "";
      [{ id: "todos" }, ...T].forEach((t) => {
        const b = h("button", { class: "chip", type: "button", "aria-pressed": String(t.id === sel) },
          `${t.slot ? `<i style="background:${col(t.slot)}"></i>` : ""}${esc(t.slot ? nm(t) : L.ui.allTopics)}`);
        b.addEventListener("click", () => { sel = t.id; renderChips(); draw(); renderPeaks(); });
        chips.appendChild(b);
      });
    }
    function visiblePeaks() { return PEAKS.map((p, i) => ({ ...p, ...L.peaks[i], n: i + 1 })).filter((p) => sel === "todos" || p.tema === sel); }
    function renderPeaks() {
      peaksBox.innerHTML = visiblePeaks().map((p) => `<li><span class="pk-n">${p.n}</span><div><p class="pk-when">${esc(mesLargo(M.meses.indexOf(p.mes)))} · <i style="background:${col(byId[p.tema].slot)}"></i>${esc(nm(byId[p.tema]))}</p><h3>${esc(p.t)}</h3><p>${esc(p.d)}</p></div></li>`).join("")
        || `<li class="pk-none">${esc(L.ui.noPeak)}</li>`;
    }

    const svg = el("svg", { width: "100%", height: "100%" }, box);
    function draw() {
      svg.textContent = "";
      const W = box.clientWidth, H = box.clientHeight;
      const small = W < 560;
      const m = { t: 26, r: 6, b: 40, l: small ? 30 : 38 };
      const gapYear = small ? 10 : 22;
      const iw = W - m.l - m.r - gapYear * 2, ih = H - m.t - m.b;
      const bw = iw / 36;
      const xOf = (k) => m.l + k * bw + Math.floor(k / 12) * gapYear;
      const vals = M.meses.map((_, k) => val(k));
      const ymax = niceMax(Math.max(...vals));
      const y = (v) => m.t + ih - (v / ymax) * ih;
      const g = el("g", { class: "grid" }, svg);
      const ax = el("g", { class: "axis" }, svg);
      [0, 0.5, 1].forEach((f) => {
        const v = ymax * f;
        el("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, g);
        el("text", { x: m.l - 6, y: y(v) + 4, "text-anchor": "end" }, ax).textContent = fmtN(Math.round(v));
      });
      YEARS.forEach((yr, j) => {
        const x0 = xOf(j * 12), x1 = xOf(j * 12 + 11) + bw;
        el("line", { x1: x0, x2: x1, y1: m.t + ih + 0.5, y2: m.t + ih + 0.5, class: "base" }, svg);
        const t = el("text", { x: (x0 + x1) / 2, y: H - 6, "text-anchor": "middle", class: "yr-lab" }, ax);
        t.textContent = yr;
        if (!small) L.monthLetters.forEach((ltr, k) => {
          el("text", { x: xOf(j * 12 + k) + bw / 2, y: m.t + ih + 15, "text-anchor": "middle", class: "mo-lab" }, ax).textContent = ltr;
        });
      });
      const pad = Math.max(1, bw * 0.16);
      const gb = el("g", {}, svg);
      M.meses.forEach((mes, k) => {
        const x = xOf(k) + pad / 2, w = Math.max(1, bw - pad);
        if (sel === "todos") {
          let acc = 0;
          T.forEach((t) => {
            const v = M.temas[t.id][k]; if (!v) return;
            el("rect", { x, y: y(acc + v), width: w, height: Math.max(0, y(acc) - y(acc + v)), fill: col(t.slot), class: "mseg" }, gb);
            acc += v;
          });
        } else if (vals[k]) {
          el("rect", { x, y: y(vals[k]), width: w, height: y(0) - y(vals[k]), fill: col(byId[sel].slot) }, gb);
        }
        const hit = el("rect", { x: xOf(k), y: m.t, width: bw, height: ih, fill: "transparent", class: "hit" }, svg);
        bindTip(hit, () => {
          const rows = sel === "todos"
            ? T.map((t) => ({ t, v: M.temas[t.id][k] })).filter((r) => r.v).sort((a, b) => b.v - a.v)
              .map((r) => `<div class="tr"><i style="background:${col(r.t.slot)}"></i>${esc(nm(r.t))}<b>${fmtN(r.v)}</b></div>`).join("")
            : "";
          const line = sel === "todos"
            ? `${fmtN(vals[k])} ${arts(vals[k])}`
            : fill(L.ui.monthTipOne, { n: fmtN(vals[k]), a: arts(vals[k]), t: nm(byId[sel]) });
          return `<strong>${esc(mesLargo(k))}</strong><div>${esc(line)}</div>${rows}`;
        });
      });
      visiblePeaks().forEach((p) => {
        const k = M.meses.indexOf(p.mes);
        const cx = xOf(k) + bw / 2, cy = y(vals[k]) - 13;
        el("circle", { cx, cy, r: 9, class: "pk-dot" }, svg);
        el("text", { x: cx, y: cy + 3.5, "text-anchor": "middle", class: "pk-num" }, svg).textContent = p.n;
      });
    }

    // data table (accessible alternative)
    const tb = sec.querySelector(".month-table");
    function table() {
      const U = L.ui;
      tb.innerHTML = `<table><caption>${esc(U.monthTable)}</caption><thead><tr><th>${esc(U.month)}</th>${T.map((t) => `<th>${esc(nm(t))}</th>`).join("")}<th>${esc(U.total)}</th></tr></thead><tbody>${
        M.meses.map((_, k) => `<tr><td>${esc(mesLargo(k))}</td>${T.map((t) => `<td>${fmtN(M.temas[t.id][k])}</td>`).join("")}<td>${fmtN(T.reduce((a, t) => a + M.temas[t.id][k], 0))}</td></tr>`).join("")}</tbody></table>`;
    }

    const all = () => { renderChips(); renderPeaks(); draw(); table(); };
    all();
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(draw, 120); });
    return all;
  }

  /* =====================================================================
     Headline search (index loaded on first use). Headlines are searched and shown in Spanish.
     ===================================================================== */
  function search() {
    const box = document.getElementById("buscador");
    if (!box || !D.mensual) { if (box) box.hidden = true; return () => {}; }
    const input = box.querySelector("#q");
    const out = box.querySelector(".search-out");
    const norm = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    let idx = null, loading = null, shown = 25, last = "";
    function load() {
      if (!loading) loading = fetch("titulares.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then((j) => { idx = j; idx.n = j.a.map((x) => norm(x[0])); return j; })
        .catch(() => { loading = null; out.innerHTML = `<p class="note">${esc(L.ui.loadErr)}</p>`; });
      return loading;
    }
    function hl(t, q) {
      // normalize character by character so positions map back to the original headline
      const chars = [...t], map = [];
      let n = "";
      chars.forEach((ch, k) => { const c = norm(ch); for (let j = 0; j < c.length; j++) map.push(k); n += c; });
      const i = n.indexOf(q);
      if (i < 0) return esc(t);
      const a = map[i], b = map[i + q.length - 1] + 1;
      return esc(chars.slice(0, a).join("")) + "<mark>" + esc(chars.slice(a, b).join("")) + "</mark>" + esc(chars.slice(b).join(""));
    }
    function run() {
      const U = L.ui;
      const raw = input.value.trim();
      const q = norm(raw);
      if (q !== last) shown = 25;
      last = q;
      if (q.length < 3) { out.innerHTML = q ? `<p class="note">${esc(U.min3)}</p>` : ""; return; }
      if (!idx) { out.innerHTML = `<p class="note">${esc(U.loading)}</p>`; load().then(() => idx && run()); return; }
      const hits = [];
      idx.n.forEach((n, i) => { if (n.includes(q)) hits.push(idx.a[i]); });
      if (!hits.length) { out.innerHTML = `<p class="note">${esc(fill(U.none, { q: raw }))}</p>`; return; }
      const porAnio = YEARS.map((yr) => hits.filter((x) => x[1].startsWith(String(yr))).length);
      const porTema = D.temas.map((t, i) => ({ t, v: hits.filter((x) => x[2] === i).length })).filter((r) => r.v).sort((a, b) => b.v - a.v);
      const maxA = Math.max(...porAnio);
      const list = hits.slice().sort((a, b) => (a[1] < b[1] ? 1 : -1));
      out.innerHTML = `
        <p class="s-sum">${fill(esc(hits.length === 1 ? U.sum1 : U.sumN), { n: `<strong>${fmtN(hits.length)}</strong>`, q: esc(raw) })}</p>
        <div class="s-grid">
          <div><h4>${esc(U.byYear)}</h4>${YEARS.map((yr, i) => `<div class="yr"><span>${yr}</span><span class="track"><span class="fill" style="width:${maxA ? (porAnio[i] / maxA) * 100 : 0}%"></span></span><span class="v"><b>${fmtN(porAnio[i])}</b></span></div>`).join("")}</div>
          <div><h4>${esc(U.byTopic)}</h4><ul class="s-temas">${porTema.map((r) => `<li><i style="background:${col(r.t.slot)}"></i>${esc(nm(r.t))}<b>${fmtN(r.v)}</b></li>`).join("")}</ul></div>
        </div>
        <ol class="s-list">${list.slice(0, shown).map((x) => {
          const t = D.temas[x[2]], s = x[3] >= 0 ? D.subtemas[x[3]] : null;
          return `<li><span class="s-meta">${fmtFecha(x[1])} · <i style="background:${col(t.slot)}"></i>${esc(nm(t))}${s ? " · " + esc(nm(s)) : ""}</span><span lang="es">${hl(x[0], q)}</span></li>`;
        }).join("")}</ol>
        ${list.length > shown ? `<button type="button" class="kw-more s-more">${esc(fill(U.more, { k: fmtN(Math.min(25, list.length - shown)), r: fmtN(list.length - shown) }))}</button>` : ""}`;
      const more = out.querySelector(".s-more");
      if (more) more.addEventListener("click", () => { shown += 25; run(); });
    }
    let t;
    input.addEventListener("focus", load, { once: true });
    input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(run, 160); });
    box.querySelectorAll(".search-try button").forEach((b) => b.addEventListener("click", () => { input.value = b.textContent; run(); }));
    return () => { if (input.value.trim()) run(); };
  }

  /* =====================================================================
     Gamma histogram
     ===================================================================== */
  function gammaChart() {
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
      lab.textContent = W < 420 ? L.ui.bandShort : fill(L.ui.band, { a: fmtDec(lo, 3), b: fmtDec(hi, 3) });
      const bw = pw * 0.05;
      G.bins.n.forEach((n, i) => {
        if (!n) return;
        const x0 = x(G.bins.desde[i]);
        const r = el("rect", { x: x0 + 1, y: y(n), width: bw - 2, height: y(0) - y(n), rx: 2, fill: "var(--c1)" }, svg);
        const a = G.bins.desde[i];
        bindTip(r, () => `gamma ${fmtDec(a, 2)}–${fmtDec(a + 0.05, 2)}<br><b>${fmtN(n)}</b> ${arts(n)}`);
      });
      el("line", { class: "base", x1: M.l, x2: W - M.r, y1: y(0), y2: y(0) }, svg);
      [0, 0.2, 0.4, 0.6, 0.8, 1].forEach((v) => {
        el("text", { x: x(v), y: H - M.b + 18, "text-anchor": "middle", class: "ylab" }, svg).textContent = fmtDec(v, 1);
      });
    }
    draw();
    new ResizeObserver(draw).observe(box);
    return draw;
  }

  /* =====================================================================
     Data tables (accessible view of every chart)
     ===================================================================== */
  function tables() {
    const box = document.querySelector(".datatables .tables");
    function draw() {
      const U = L.ui;
      const mk = (title, list, unit) => {
        const tot = YEARS.map((_, i) => list.reduce((s, it) => s + it.n[i], 0));
        return `<table><caption>${esc(title)}</caption>
          <thead><tr><th>${esc(unit)}</th>${YEARS.map((y) => `<th>${y}</th><th>%</th>`).join("")}</tr></thead>
          <tbody>${list.map((it) => `<tr><td>${esc(nm(it))}</td>${YEARS.map((_, i) => `<td>${fmtN(it.n[i])}</td><td>${fmtP(it.pct[i])}</td>`).join("")}</tr>`).join("")}
          <tr><th>${esc(U.total)}</th>${tot.map((t) => `<th>${fmtN(t)}</th><th>${fmtPct(100)}</th>`).join("")}</tr></tbody></table>`;
      };
      box.innerHTML = mk(U.tableTopics, D.temas, U.colTopic) + mk(U.tableSub, D.subtemas, U.colSub);
    }
    draw();
    return draw;
  }

  /* ---------- build everything once the first language file is in; re-render on each change ---------- */
  function build() {
    if (!D) return [];
    const chartTemas = StoryChart(document.querySelector('[data-chart="temas"]'), D.temas);
    const chartSub = StoryChart(document.querySelector('[data-chart="subtemas"]'), D.subtemas);
    initScrolly(document.getElementById("temas-tiempo"), chartTemas);
    initScrolly(document.getElementById("migracion"), chartSub);
    return [chartTemas.relabel, chartSub.relabel, explorer(), monthChart(), search(), gammaChart(), tables()];
  }

  setLang(lang, true);
})();
