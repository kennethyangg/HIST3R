/* HIST3R project page interactions (no dependencies). */
(function () {
  "use strict";
  const V = "static/videos/";
  const METHODS = {
    streamvggt: { label: "StreamVGGT", color: "#9bbf8f" },
    infinitevggt: { label: "InfiniteVGGT", color: "#a7adb3" },
    point3r: { label: "Point3R", color: "#6f9fb0" },
    cut3r: { label: "CUT3R", color: "#80350e" },
    ttt3r: { label: "TTT3R", color: "#3b7d23" },
    ttsa3r: { label: "TTSA3R", color: "#c48c28" },
    hist3r: { label: "HIST3R (ours)", color: "#215f9a" },
  };
  const ORDER = ["streamvggt", "infinitevggt", "point3r", "cut3r", "ttt3r", "ttsa3r", "hist3r"];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  function setSrc(video, src, poster) {
    if (video.dataset.src === src) return;
    video.dataset.src = src;
    if (poster) video.poster = poster;
    video.src = src;
    video.load();
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
  }

  function segmented(root, onChange) {
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || !root.contains(b)) return;
      $$("button", root).forEach((x) => x.classList.toggle("on", x === b));
      onChange(b.dataset.v);
    });
  }

  fetch("static/data/site.json")
    .then((r) => r.json())
    .then(init)
    .catch((err) => console.error("site data", err));

  function init(data) {
    showcase(data.scenes);
    comparison(data.scenes);
    charts(data.curves);
  }

  /* ---------------------------------------------------------------- showcase */
  function showcase(scenes) {
    const src = $("#sc-src"), out = $("#sc-out"), thumbs = $("#sc-thumbs");
    if (!src) return;
    const list = scenes.filter((s) => s.showcase);
    list.forEach((s, i) => {
      const b = document.createElement("button");
      b.className = "thumb";
      b.type = "button";
      b.innerHTML = `<img src="${V}showcase/${s.id}/thumb.jpg" alt="" loading="lazy"><span>${s.label}</span>`;
      b.addEventListener("click", () => pick(i));
      thumbs.appendChild(b);
    });
    // keep the two streams in sync
    out.addEventListener("play", () => { src.currentTime = out.currentTime; src.play().catch(() => {}); });
    out.addEventListener("seeked", () => { src.currentTime = out.currentTime; });
    setInterval(() => {
      if (!out.paused && Math.abs(src.currentTime - out.currentTime) > 0.12) src.currentTime = out.currentTime;
    }, 1000);
    function pick(i) {
      const s = list[i];
      $$(".thumb", thumbs).forEach((t, j) => t.classList.toggle("on", j === i));
      setSrc(src, `${V}showcase/${s.id}/source.mp4`);
      setSrc(out, `${V}showcase/${s.id}/render.mp4`, `${V}showcase/${s.id}/render.jpg`);
    }
    pick(0);
  }

  /* ---------------------------------------------------------------- comparison */
  function comparison(scenes) {
    const video = $("#cmp-video"), sceneSeg = $("#cmp-scene"), table = $("#cmp-table");
    if (!video) return;
    const list = scenes.filter((s) => s.compare);
    const state = { scene: list[0].id, layout: "pair", kind: "render" };
    list.forEach((s, i) => {
      const b = document.createElement("button");
      b.dataset.v = s.id;
      b.textContent = s.short;
      if (i === 0) b.className = "on";
      sceneSeg.appendChild(b);
    });
    segmented(sceneSeg, (v) => { state.scene = v; update(); });
    segmented($("#cmp-layout"), (v) => { state.layout = v; update(); });
    segmented($("#cmp-kind"), (v) => { state.kind = v; update(); });
    function update() {
      const base = `${V}compare/${state.scene}/${state.kind}_${state.layout}`;
      setSrc(video, base + ".mp4", base + ".jpg");
      video.style.aspectRatio = state.layout === "pair" ? "1920 / 790" : "1920 / 1380";
      const s = list.find((x) => x.id === state.scene);
      const ms = state.layout === "pair" ? ["cut3r", "hist3r"] : ["cut3r", "ttt3r", "ttsa3r", "hist3r"];
      const best = Math.min(...ms.map((m) => s.ate[m]));
      const fmt = (v) => (v < 1 ? `${(v * 100).toFixed(1)} cm` : `${v.toFixed(2)} m`);
      table.innerHTML = `<span>${s.label} · ${s.frames} frames · ATE:</span>` + ms.map((m) =>
        `<span class="${s.ate[m] === best ? "best" : ""}">${METHODS[m].label.replace(" (ours)", "")} <b>${fmt(s.ate[m])}</b></span>`).join("");
    }
    update();
  }

  /* ---------------------------------------------------------------- charts */
  function charts(curves) {
    const el = $("#chart"), legend = $("#chart-legend"), note = $("#chart-note");
    if (!el) return;
    const SPECS = {
      ate_scannet: { d: curves.relpose_ate.scannet, oom: (curves.relpose_oom || {}).scannet, y: "ATE (m) ↓", fmt: (v) => v.toFixed(3) + " m" },
      ate_tum: { d: curves.relpose_ate.tum, oom: (curves.relpose_oom || {}).tum, y: "ATE (m) ↓", fmt: (v) => v.toFixed(3) + " m" },
      depth_bonn: { d: curves.depth_metric_abs_rel.bonn, oom: (curves.depth_metric_abs_rel_oom || {}).bonn, y: "Abs Rel (metric) ↓", fmt: (v) => v.toFixed(3) },
      depth_kitti: { d: curves.depth_metric_abs_rel.kitti, oom: (curves.depth_metric_abs_rel_oom || {}).kitti, y: "Abs Rel (metric) ↓", fmt: (v) => v.toFixed(3) },
      mem: { d: curves.eff_mem_gib, oom: curves.eff_oom, y: "Peak GPU memory (GiB) ↓", fmt: (v) => v.toFixed(1) + " GiB" },
      fps: { d: curves.eff_fps, oom: curves.eff_oom, y: "Throughput (FPS) ↑", fmt: (v) => v.toFixed(1) + " FPS" },
    };
    const hidden = new Set();
    let current = "ate_scannet";
    segmented($("#chart-tabs"), (v) => { current = v; draw(); });
    window.addEventListener("resize", debounce(draw, 150));
    draw();

    function draw() {
      const spec = SPECS[current];
      const methods = ORDER.filter((m) => spec.d[m] && Object.keys(spec.d[m]).length);
      // legend
      legend.innerHTML = "";
      methods.forEach((m) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = hidden.has(m) ? "off" : "";
        b.innerHTML = `<i style="background:${METHODS[m].color}"></i>${METHODS[m].label}`;
        b.addEventListener("click", () => { hidden.has(m) ? hidden.delete(m) : hidden.add(m); draw(); });
        legend.appendChild(b);
      });
      const series = methods.filter((m) => !hidden.has(m)).map((m) => ({
        m, pts: Object.entries(spec.d[m]).map(([x, y]) => [+x, +y]).filter((p) => isFinite(p[1])).sort((a, b) => a[0] - b[0]),
      }));
      const W = Math.max(320, el.clientWidth), H = Math.round(Math.min(440, Math.max(260, W * 0.46)));
      const P = { l: 62, r: 18, t: 14, b: 46 };
      const xs = series.flatMap((s) => s.pts.map((p) => p[0])), ys = series.flatMap((s) => s.pts.map((p) => p[1]));
      if (!xs.length) { el.innerHTML = ""; return; }
      const xmax = Math.max(...xs), xmin = 0;
      const ymaxRaw = Math.max(...ys), yminRaw = Math.min(...ys);
      const zeroBased = current !== "depth_bonn" && current !== "depth_kitti";
      const [y0, y1, step] = niceRange(zeroBased ? 0 : yminRaw * 0.9, ymaxRaw * 1.05);
      const X = (x) => P.l + ((x - xmin) / (xmax - xmin)) * (W - P.l - P.r);
      const Y = (y) => H - P.b - ((y - y0) / (y1 - y0)) * (H - P.t - P.b);
      let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${spec.y} versus number of frames">`;
      for (let v = y0; v <= y1 + 1e-9; v += step) {
        svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#eef0f2"/>`;
        svg += `<text x="${P.l - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#6b7682">${+v.toFixed(3)}</text>`;
      }
      const xt = niceRange(0, xmax)[2];
      for (let v = xt; v <= xmax + 1e-9; v += xt) {
        svg += `<text x="${X(v)}" y="${H - P.b + 18}" text-anchor="middle" font-size="11" fill="#6b7682">${v}</text>`;
      }
      svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}" stroke="#c9ced4"/>`;
      svg += `<text x="${(P.l + W - P.r) / 2}" y="${H - 6}" text-anchor="middle" font-size="12" fill="#3d4752">number of input frames</text>`;
      svg += `<text transform="translate(14 ${(P.t + H - P.b) / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="#3d4752">${spec.y}</text>`;
      series.forEach(({ m, pts }) => {
        const c = METHODS[m].color, w = m === "hist3r" ? 3.2 : 2;
        svg += `<polyline fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p) => `${X(p[0])},${Y(p[1])}`).join(" ")}"/>`;
        pts.forEach((p) => { svg += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${m === "hist3r" ? 3.2 : 2.4}" fill="${c}"/>`; });
        const oom = spec.oom && spec.oom[m];
        if (oom && oom.length && pts.length) {
          const last = pts[pts.length - 1];
          svg += `<text x="${X(last[0]) + 6}" y="${Y(last[1]) - 6}" font-size="11" font-weight="600" fill="${c}">OOM ✕</text>`;
        }
      });
      svg += `<line id="hover-line" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}" stroke="#9aa3ad" stroke-dasharray="3 3" opacity="0"/>`;
      svg += `<rect x="${P.l}" y="${P.t}" width="${W - P.l - P.r}" height="${H - P.t - P.b}" fill="transparent" id="hover-zone"/>`;
      svg += `</svg><div class="tip"></div>`;
      el.innerHTML = svg;
      const oomNames = Object.entries(spec.oom || {}).filter(([, v]) => v && v.length).map(([m]) => METHODS[m] ? METHODS[m].label : m);
      note.textContent = oomNames.length ? `OOM ✕: ${oomNames.join(", ")} run out of GPU memory on longer sequences.` : "";

      const zone = $("#hover-zone", el), line = $("#hover-line", el), tip = $(".tip", el);
      const allX = Array.from(new Set(xs)).sort((a, b) => a - b);
      zone.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect(), sx = W / r.width;
        const mx = (e.clientX - r.left) * sx;
        let best = allX[0];
        allX.forEach((x) => { if (Math.abs(X(x) - mx) < Math.abs(X(best) - mx)) best = x; });
        line.setAttribute("x1", X(best)); line.setAttribute("x2", X(best)); line.setAttribute("opacity", 1);
        const rows = series.map(({ m, pts }) => { const p = pts.find((q) => q[0] === best); return p ? { m, v: p[1] } : null; })
          .filter(Boolean).sort((a, b) => b.v - a.v);
        tip.innerHTML = `<b>${best} frames</b><br>` + rows.map((r) => `<i style="background:${METHODS[r.m].color}"></i>${METHODS[r.m].label}: ${spec.fmt(r.v)}`).join("<br>");
        tip.style.left = `${(X(best) / sx)}px`;
        tip.style.top = `${(P.t + 10) / sx}px`;
        tip.style.opacity = 1;
      });
      zone.addEventListener("mouseleave", () => { tip.style.opacity = 0; line.setAttribute("opacity", 0); });
    }
  }

  function niceRange(lo, hi) {
    const span = Math.max(hi - lo, 1e-9);
    const raw = span / 5, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => span / s <= 6);
    return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step, step];
  }
  function debounce(f, ms) { let t; return () => { clearTimeout(t); t = setTimeout(f, ms); }; }

  /* ---------------------------------------------------------------- bibtex copy */
  const copy = $("#copy-bib");
  if (copy) copy.addEventListener("click", () => {
    const txt = $("#bib-text").textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
      () => { copy.textContent = "Copied"; setTimeout(() => (copy.textContent = "Copy"), 1500); },
      () => { copy.textContent = "Select & copy"; });
  });
})();
