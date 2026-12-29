/* Role Radar front-end behaviour. No build step; GSAP is optional (CDN). */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGsap = typeof window.gsap !== "undefined";

  function revealAll() {
    document.documentElement.classList.remove("js-hold");
  }

  /* ---------- Radar sweep ---------- */
  // Blips sit at fixed polar positions; each lights up as the beam passes it.
  function initRadar(radar) {
    var sweep = radar.querySelector(".radar-sweep");
    var blips = Array.prototype.slice.call(radar.querySelectorAll(".blip"));
    var period = 4200; // ms per revolution

    blips.forEach(function (b) {
      var a = parseFloat(b.dataset.angle) * Math.PI / 180;
      var r = parseFloat(b.dataset.radius);
      var x = 50 + r * Math.sin(a);
      var y = 50 - r * Math.cos(a);
      b.style.setProperty("--x", x + "%");
      b.style.setProperty("--y", y + "%");
      if (x > 58) b.classList.add("flip");
    });

    if (reduceMotion) {
      sweep.style.setProperty("--angle", "40deg");
      blips.forEach(function (b) { b.classList.add("is-lit"); });
      return;
    }

    var start = performance.now();
    var last = 0;
    function frame(now) {
      var angle = ((now - start) % period) / period * 360;
      sweep.style.setProperty("--angle", angle + "deg");
      blips.forEach(function (b) {
        var a = parseFloat(b.dataset.angle);
        var crossed = last <= angle ? (a > last && a <= angle) : (a > last || a <= angle);
        if (crossed) {
          b.classList.add("is-lit");
          setTimeout(function () { b.classList.remove("is-lit"); }, 90);
        }
      });
      last = angle;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Drag row (lerp-smoothed, keyboard friendly) ---------- */
  function initDragRow(row) {
    var track = row.querySelector(".drag-track");
    var current = 0, target = 0, startX = 0, startTarget = 0, moved = 0;
    var dragging = false, running = false;

    function bounds() { return Math.min(0, row.clientWidth - track.scrollWidth); }
    function clamp(v) { return Math.max(bounds(), Math.min(0, v)); }

    function tick() {
      current += (target - current) * (reduceMotion ? 1 : 0.14);
      if (Math.abs(target - current) < 0.1) current = target;
      track.style.transform = "translate3d(" + current + "px,0,0)";
      if (current !== target || dragging) requestAnimationFrame(tick);
      else running = false;
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(tick); } }

    row.addEventListener("pointerdown", function (e) {
      dragging = true; moved = 0;
      startX = e.clientX; startTarget = target;
      row.classList.add("is-dragging");
      kick();
    });
    window.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      target = clamp(startTarget + dx * 1.2);
    });
    window.addEventListener("pointerup", function () {
      dragging = false;
      row.classList.remove("is-dragging");
    });
    // A drag shouldn't count as a click on the chip under the pointer.
    row.addEventListener("click", function (e) {
      if (moved > 6) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    row.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      target = clamp(target - e.deltaX);
      kick();
    }, { passive: false });
    // Keep focused chips in view for keyboard users.
    row.addEventListener("focusin", function (e) {
      var el = e.target;
      var left = el.offsetLeft + target, right = left + el.offsetWidth;
      if (left < 0) target = clamp(-el.offsetLeft);
      else if (right > row.clientWidth) target = clamp(row.clientWidth - el.offsetLeft - el.offsetWidth - 24);
      kick();
    });
    window.addEventListener("resize", function () { target = clamp(target); kick(); });
  }

  function initExamples() {
    document.querySelectorAll("[data-fill]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        var input = document.getElementById(chip.dataset.fill);
        input.value = chip.textContent.trim();
        input.focus();
      });
    });
  }

  /* ---------- Search loader ---------- */
  function initLoader() {
    var loader = document.getElementById("loader");
    if (!loader) return;
    var timeEl = loader.querySelector("[data-elapsed]");
    var termEl = loader.querySelector("[data-term]");
    var timer;

    function fmt(s) { return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

    document.querySelectorAll("form[data-search]").forEach(function (form) {
      form.addEventListener("submit", function () {
        var domain = form.querySelector("[name=domain]").value.trim();
        termEl.textContent = domain;
        var s = 0;
        timeEl.textContent = fmt(0);
        clearInterval(timer);
        timer = setInterval(function () { s += 1; timeEl.textContent = fmt(s); }, 1000);
        loader.hidden = false;
      });
    });

    window.addEventListener("pageshow", function () {
      loader.hidden = true;
      clearInterval(timer);
    });
  }

  /* ---------- Headline line reveal (GSAP SplitText) ---------- */
  function initReveal() {
    var heads = document.querySelectorAll("[data-reveal]");
    if (!heads.length) return;
    if (!hasGsap || reduceMotion || typeof window.SplitText === "undefined") { revealAll(); return; }

    gsap.registerPlugin(SplitText);
    document.fonts.ready.then(function () {
      heads.forEach(function (el) {
        SplitText.create(el, {
          type: "lines",
          mask: "lines",
          linesClass: "line",
          autoSplit: true,
          onSplit: function (self) {
            return gsap.from(self.lines, {
              yPercent: 105,
              duration: 1.1,
              ease: "expo.out",
              stagger: 0.09
            });
          }
        });
      });
      revealAll();
      var after = document.querySelectorAll("[data-reveal-after]");
      if (after.length) {
        gsap.from(after, { autoAlpha: 0, y: 14, duration: 0.8, ease: "power3.out", delay: 0.35, stagger: 0.08 });
      }
    });
  }

  /* ---------- Score odometer + bar fill ---------- */
  function buildOdometer(el) {
    var value = String(el.dataset.value);
    el.setAttribute("aria-label", value);
    el.textContent = "";
    var wrap = document.createElement("span");
    wrap.className = "odo";
    wrap.setAttribute("aria-hidden", "true");
    var cols = [];
    value.split("").forEach(function (d) {
      var col = document.createElement("span");
      col.className = "odo-col";
      for (var i = 0; i <= 9; i++) {
        var n = document.createElement("span");
        n.textContent = i;
        col.appendChild(n);
      }
      col.dataset.digit = d;
      wrap.appendChild(col);
      cols.push(col);
    });
    el.appendChild(wrap);
    return cols;
  }

  function initScores() {
    var rows = Array.prototype.slice.call(document.querySelectorAll(".person"));
    if (!rows.length || !hasGsap || reduceMotion) return;

    var tl = gsap.timeline({ delay: 0.15 });
    rows.slice(0, 20).forEach(function (row, i) {
      var bar = row.querySelector(".score-bar i");
      var num = row.querySelector(".score-num");
      var cols = buildOdometer(num);
      var at = i * 0.05;
      tl.from(bar, { scaleX: 0, duration: 1.2, ease: "expo.out" }, at);
      cols.forEach(function (col) {
        tl.fromTo(col, { yPercent: 0 }, {
          yPercent: -(parseInt(col.dataset.digit, 10) * 10),
          duration: 1.3,
          ease: "expo.out"
        }, at);
      });
    });
  }

  /* ---------- Results filter + hide ---------- */
  function initResults() {
    var list = document.querySelector(".ranking");
    if (!list) return;
    var filters = document.querySelectorAll(".filter");
    var countEl = document.querySelector("[data-count]");

    function visibleRows(src) {
      return list.querySelectorAll('.person:not([data-removed])' + (src && src !== "all" ? '[data-source="' + src + '"]' : ""));
    }

    function refreshCounts() {
      filters.forEach(function (f) {
        f.querySelector("span").textContent = visibleRows(f.dataset.filter).length;
      });
      if (countEl) countEl.textContent = visibleRows("all").length;
    }

    filters.forEach(function (btn) {
      btn.addEventListener("click", function () {
        filters.forEach(function (f) { f.setAttribute("aria-pressed", String(f === btn)); });
        var src = btn.dataset.filter;
        list.querySelectorAll(".person:not([data-removed])").forEach(function (row) {
          row.hidden = !(src === "all" || row.dataset.source === src);
        });
      });
    });

    list.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-hide]");
      if (!btn) return;
      var row = btn.closest(".person");
      row.dataset.removed = "";
      fetch("/opt-out/" + encodeURIComponent(row.dataset.id), { method: "POST" }).catch(function () {});

      var done = function () { row.hidden = true; refreshCounts(); };
      if (reduceMotion || !row.animate) { done(); return; }
      var h = row.offsetHeight;
      row.style.overflow = "hidden";
      row.animate([
        { height: h + "px", opacity: 1 },
        { height: h + "px", opacity: 0, offset: 0.4 },
        { height: "0px", opacity: 0, paddingTop: "0px", paddingBottom: "0px" }
      ], { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }).onfinish = done;
    });
  }

  document.querySelectorAll(".radar").forEach(initRadar);
  document.querySelectorAll(".drag-row").forEach(initDragRow);
  initExamples();
  initLoader();
  initReveal();
  initScores();
  initResults();
})();
