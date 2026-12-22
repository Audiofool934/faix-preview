// Which cells share a mean and a variance with the one pointed at.
(function () {
  "use strict";
  var each = window.faix.each;
  var same = {
    bn: function (r, c, R, C) { return c === C; },
    ln: function (r, c, R) { return r === R; },
    gn: function (r, c, R, C) { return r === R && c >> 2 === C >> 2; }
  };
  var fig = document.getElementById("fig-axes");
  function show(R, C) {
    each(fig, ".kind", function (k) {
      each(k, "td", function (td) {
        var r = Number(td.dataset.r), c = Number(td.dataset.c);
        td.classList.toggle("open", same[k.dataset.k](r, c, R, C));
        td.classList.toggle("me", r === R && c === C);
        td.tabIndex = r === R && c === C ? 0 : -1;
      });
    });
  }
  var arrows = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
  each(fig, "td", function (td) {
    ["pointerenter", "click"].forEach(function (t) {
      td.addEventListener(t, function () { show(Number(td.dataset.r), Number(td.dataset.c)); });
    });
    td.addEventListener("keydown", function (e) {
      var by = arrows[e.key];
      if (!by) return;
      var r = Number(td.dataset.r) + by[0], c = Number(td.dataset.c) + by[1];
      var next = td.closest("table").querySelector('td[data-r="' + r + '"][data-c="' + c + '"]');
      if (next) { show(r, c); next.focus(); e.preventDefault(); }
    });
  });
  var me = fig.querySelector("td.me");
  show(Number(me.dataset.r), Number(me.dataset.c));
})();
