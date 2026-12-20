// The figure of this article that needs more than common.js.
(function () {
  "use strict";
  var each = window.faix.each;
  function $(id) { return document.getElementById(id); }

  // ---------- positions: the slider, or the pointer over any wave ----------
  var fig = $("fig-positions"), pos = $("pos");
  function place() {
    $("pos-n").textContent = pos.value;
    each(fig, ".at", function (a) { a.style.left = pos.value + "%"; });
    $("sim").style.transform = "translateX(" + pos.value + "px)";
  }
  pos.addEventListener("input", place);
  each(fig, ".wave", function (w) {
    ["pointermove", "pointerdown"].forEach(function (t) {
      w.addEventListener(t, function (e) {
        var box = w.getBoundingClientRect();
        pos.value = Math.round((e.clientX - box.left) / box.width * 100);
        place();
      });
    });
  });
})();
