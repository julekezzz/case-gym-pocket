/* Case Gym sync code: a short text that carries gym results from the pocket gym (any browser or phone) to the home Mac.
 * Format: "CG1." + base64url(deflate-raw(JSON array of compact records)). Decoded at home by tools/import_code.py.
 * Works in the browser (window.GymSync) and in node (module.exports). No network. */
(function (root, factory) {
  var mod = factory();
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymSync = mod; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PREFIX = 'CG1.';
  var KEYS = ['id', 'date', 'module', 'items', 'correct', 'seconds', 'accuracy', 'median_seconds', 'level_start', 'level_end', 'lvl_win', 'completed', 'round', 'tags', 'head_correct', 'results'];

  function compact(records) {
    return records.map(function (r) {
      var o = {};
      KEYS.forEach(function (k) { if (r[k] !== undefined) { o[k] = r[k]; } });
      o.source = 'pocket';
      return o;
    });
  }
  function b64url(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) { s += String.fromCharCode(bytes[i]); }
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(text) {
    var t = text.replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) { t += '='; }
    var s = atob(t), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) { out[i] = s.charCodeAt(i); }
    return out;
  }
  function pipe(bytes, stream) {
    var w = stream.writable.getWriter();
    w.write(bytes);
    w.close();
    return new Response(stream.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function encode(records) {
    if (typeof CompressionStream === 'undefined') { return Promise.reject(new Error('This browser cannot compress; use Export JSON instead.')); }
    var json = JSON.stringify(compact(records));
    return pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw')).then(function (z) { return PREFIX + b64url(z); });
  }
  function decode(code) {
    code = String(code).replace(/\s+/g, '');
    if (code.indexOf(PREFIX) !== 0) { return Promise.reject(new Error('Not a Case Gym sync code (it should start with CG1.).')); }
    return pipe(unb64url(code.slice(PREFIX.length)), new DecompressionStream('deflate-raw')).then(function (b) {
      return JSON.parse(new TextDecoder().decode(b));
    });
  }
  return { encode: encode, decode: decode, compact: compact, PREFIX: PREFIX };
});
