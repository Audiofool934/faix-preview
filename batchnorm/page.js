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
      });
    });
  }
  each(fig, "td", function (td) {
    ["pointerenter", "click"].forEach(function (t) {
      td.addEventListener(t, function () { show(Number(td.dataset.r), Number(td.dataset.c)); });
    });
  });
})();
