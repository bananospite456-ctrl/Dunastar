/* Közös beállítások: az index.html és a cart.html is ezt tölti be. */

window.DUNASTAR = {
  // A Google Apps Script webalkalmazás címe (rendelések + készlet). Ha új telepítést csinálsz, csak itt kell átírni.
  SHEET_URL: 'https://script.google.com/macros/s/AKfycbyEs0vxlKnPexiH_F-wbD8zgh1tr82Y0QcrkXPSdYcKD9WI5KFiRaBRLLN8a0mdlenciQ/exec',
  // Ennyi vagy ennél kevesebb tasaknál írja ki az oldal, hogy mennyi maradt
  LOW_STOCK: 5,

  // ---- ISKOLAI MERCH ----
  // A merch rész a weboldalon alapból REJTVE. Nem itt kapcsolod be: a Könyvelés táblázat "Merch" fülén a J7 pipa dönt
  // (a rendelés-script adja át az oldalnak). Itt csak azt adod meg, mit lehet rendelni.
  // Egy tétel: id (egyedi, ékezet nélkül), name (SK és HU), price (euró, szám; amíg null, a tétel NEM jelenik meg),
  // sizes (méretek; üres lista = nincs méretválasztás), colors (színek; üres lista = nincs színválasztás; egy szín: { id, name: { sk, hu }, hex }),
  // img (kép elérési útja; üres = helykitöltő rajz). Egy szín is kaphat saját img-t: ha a vevő azt a színt választja, az a kép látszik.
  MERCH_ITEMS: [
    { id: 'pulover1', name: { sk: 'Školská mikina 1', hu: 'Iskolai pulóver 1' }, price: 25, sizes: ['S', 'M', 'L', 'XL'], colors: [{ id: 'szurke', name: { sk: 'Sivá', hu: 'Szürke' }, hex: '#b9b9b9' }, { id: 'fekete', name: { sk: 'Čierna', hu: 'Fekete' }, hex: '#111111' }, { id: 'sotetkek', name: { sk: 'Tmavomodrá', hu: 'Sötétkék' }, hex: '#1b2547' }, { id: 'bordo', name: { sk: 'Bordová', hu: 'Bordó' }, hex: '#5e0f1f' }, { id: 'rozsaszin', name: { sk: 'Ružová', hu: 'Rózsaszín' }, hex: '#f7b9d2' }], img: '' },
    { id: 'pulover2', name: { sk: 'Školská mikina 2', hu: 'Iskolai pulóver 2' }, price: 25, sizes: ['S', 'M', 'L', 'XL'], colors: [{ id: 'pink', name: { sk: 'Ružová', hu: 'Pink' }, hex: '#e6177f', img: 'img/merch-pulover2-pink.png' }, { id: 'fekete', name: { sk: 'Čierna', hu: 'Fekete' }, hex: '#111111', img: 'img/merch-pulover2-black.png' }], img: 'img/merch-pulover2-pink.png' }
  ]
};

/* ---- innentől a kód ---- */

// Lekéri a készletet a táblázatból. Eredmény: { blueberry: 12, passion: 0, peach: null, merch: false }
// (szám = maradék tasak, 0 = elfogyott, null = nincs korlát; merch = be van-e kapcsolva az iskolai merch). Ha nem sikerül, null-t ad vissza:
// az oldal ilyenkor korlátozás nélkül működik, a merch pedig rejtve marad.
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
      out.merch = j.merch === true;
      return out;
    })
    .catch(function () { return null; })
    .then(function (v) { if (timer) clearTimeout(timer); return v; });
};

/* ---- merch segédek (az index.html és a cart.html közös használja) ---- */

// A rendelhető tételek: csak amelyiknek van pozitív ára
window.merchItems = function () {
  return (window.DUNASTAR.MERCH_ITEMS || []).filter(function (it) {
    return it && it.id && typeof it.price === 'number' && isFinite(it.price) && it.price > 0;
  });
};
window.merchItem = function (id) {
  var l = window.merchItems();
  for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
  return null;
};
// Egy tétel színe id alapján (null, ha nincs ilyen)
window.merchColor = function (it, id) {
  var l = (it && it.colors) || [];
  for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
  return null;
};
// A merch kosár külön kulcson van (a tasak-kosár érintetlen): [{ id, size, color, qty }]
var MERCH_CART_KEY = 'dunastar-merch';
window.readMerchCart = function () {
  try {
    var a = JSON.parse(localStorage.getItem(MERCH_CART_KEY) || '[]');
    if (!Array.isArray(a)) return [];
    return a.map(function (r) {
      var it = r && window.merchItem(r.id);
      if (!it) return null;
      var size = String(r.size || ''), color = String(r.color || '');
      if (it.sizes && it.sizes.length ? it.sizes.indexOf(size) === -1 : size !== '') return null;
      if (it.colors && it.colors.length ? !window.merchColor(it, color) : color !== '') return null;
      var qty = Math.min(20, Math.max(0, parseInt(r.qty, 10) || 0));
      return qty ? { id: it.id, size: size, color: color, qty: qty } : null;
    }).filter(Boolean);
  } catch (e) { return []; }
};
window.saveMerchCart = function (a) {
  try { localStorage.setItem(MERCH_CART_KEY, JSON.stringify(a)); return true; } catch (e) { return false; }
};
window.merchCount = function () {
  return window.readMerchCart().reduce(function (s, r) { return s + r.qty; }, 0);
};
