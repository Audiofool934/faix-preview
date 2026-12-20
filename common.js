// What every article page can do. A page is complete without it: each figure
// already shows one state, and this script lets the reader choose another.
(function () {
  "use strict";
  function each(root, sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), fn); }

  // Show the parts whose data-<key> equals v, and press the matching button.
  function choose(root, parts, buttons, key, v) {
    each(root, parts, function (e) { e.classList.toggle("on", e.dataset[key] === v); });
    each(root, buttons, function (b) { b.setAttribute("aria-pressed", b.dataset[key] === v); });
  }
  window.faix = { each: each, choose: choose };

  // ---------- a diagram's blocks: point at one to read what it does ----------
  each(document, ".blocks", function (box) {
    each(box, ".blk", function (b) {
      ["pointerenter", "focus", "click"].forEach(function (t) {
        b.addEventListener(t, function () { choose(box, ".info, .blk", ".blk", "b", b.dataset.b); });
      });
    });
  });

  // ---------- a figure's tabs ----------
  each(document, ".fig", function (fig) {
    each(fig, ".fig-bar button[data-k]", function (b) {
      b.addEventListener("click", function () { choose(fig, ".kind, .run", ".fig-bar button", "k", b.dataset.k); });
    });
  });

  // ---------- a chart with a crosshair: pick a point by pointer or arrow keys ----------
  each(document, ".fig", function (fig) {
    var out = fig.querySelector(".pick");
    if (!out) return;
    var keys = [], xs = [], now = 0;
    each(fig.querySelector(".panel"), ".st", function (st, i) {
      keys.push(st); xs.push(parseFloat(st.style.left));
      if (st.classList.contains("on")) now = i;
    });
    function pick(i) {
      now = i;
      each(fig, ".st, .pv", function (e) { e.classList.toggle("on", e.dataset.d === keys[i].dataset.d); });
      out.textContent = keys[i].dataset.label || keys[i].dataset.d;
    }
    each(fig, ".area", function (area) {
      ["pointermove", "pointerdown"].forEach(function (t) {
        area.addEventListener(t, function (e) {
          var box = area.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * 100, best = 0;
          for (var i = 1; i < xs.length; i++) if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i;
          if (best !== now) pick(best);
        });
      });
    });
    fig.querySelector(".panels").addEventListener("keydown", function (e) {
      var to = now + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0);
      if (to !== now && keys[to]) { pick(to); e.preventDefault(); }
    });
  });

  // ---------- copy the code ----------
  if (navigator.clipboard) each(document, ".copy", function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      navigator.clipboard.writeText(b.closest(".code").querySelector("code").textContent).then(function () {
        b.textContent = "已复制";
        setTimeout(function () { b.textContent = "复制"; }, 1500);
      });
    });
  });

  // ---------- the contents: mark the section being read ----------
  var heads = document.querySelectorAll("h2[id]"), ticking = false;
  function mark() {
    ticking = false;
    var now = null;
    Array.prototype.forEach.call(heads, function (h) { if (h.getBoundingClientRect().top < innerHeight * 0.3) now = h.id; });
    each(document, ".toc a", function (a) {
      if (a.hash === "#" + now) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(mark); } }, { passive: true });
  mark();
})();
