/* Közös beállítások: az index.html és a cart.html is ezt tölti be. */

window.DUNASTAR = {
  // A Google Apps Script webalkalmazás címe (rendelések + készlet). Ha új telepítést csinálsz, csak itt kell átírni.
  SHEET_URL: 'https://script.google.com/macros/s/AKfycby5lE097mXnta7N7Yf_k26Cz-uWTluswtE-HalC4nA5c1SahziHgmw1EpWRvTReSlresg/exec',
  // Ennyi vagy ennél kevesebb tasaknál írja ki az oldal, hogy mennyi maradt
  LOW_STOCK: 5
};

/* ---- innentől a kód ---- */

// Lekéri a készletet a táblázatból. Eredmény: { blueberry: 12, passion: 0, peach: null }
// (szám = maradék tasak, 0 = elfogyott, null = nincs korlát). Ha nem sikerül, null-t ad vissza: az oldal ilyenkor korlátozás nélkül működik.
window.loadStock = function () {
  var url = window.DUNASTAR.SHEET_URL;
  if (!url || typeof fetch !== 'function') return Promise.resolve(null);
  var ctl = (typeof AbortController === 'function') ? new AbortController() : null;
  var timer = ctl ? setTimeout(function () { ctl.abort(); }, 7000) : null;
  return fetch(url + '?stock=1&t=' + Date.now(), ctl ? { signal: ctl.signal } : {})
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (!j || typeof j !== 'object') return null;
      var out = {};
      ['blueberry', 'passion', 'peach'].forEach(function (k) {
        var v = j[k];
        out[k] = (v === null || v === undefined || v === '' || !isFinite(Number(v))) ? null : Math.max(0, Math.floor(Number(v)));
      });
      return out;
    })
    .catch(function () { return null; })
    .then(function (v) { if (timer) clearTimeout(timer); return v; });
};
