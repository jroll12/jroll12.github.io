/* ============================================================
   Barcode scanning + product lookup.

   Decoding: the native BarcodeDetector where the browser has it
   (Chrome/Android), otherwise the vendored ZXing build, which is
   lazy-loaded on first use so it costs nothing until you scan.
   Safari/iOS has no BarcodeDetector, so that is the ZXing path.

   Lookup: Open Food Facts, a free public database, no key needed.
   Results are cached locally so a rescan works with no signal.
   Anything not found falls through to manual entry.
   ============================================================ */

const Scanner = (function () {

  let zxingPromise = null;
  let controls = null;       // active ZXing stream controls
  let stream = null;         // active getUserMedia stream
  let detectLoop = null;

  function nativeAvailable() { return typeof window.BarcodeDetector !== 'undefined'; }

  function loadZXing() {
    if (window.ZXing) return Promise.resolve(window.ZXing);
    if (zxingPromise) return zxingPromise;
    zxingPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/zxing.min.js';
      s.onload = () => window.ZXing ? resolve(window.ZXing) : reject(new Error('ZXing failed to load'));
      s.onerror = () => reject(new Error('Could not load the scanner'));
      document.head.appendChild(s);
    });
    return zxingPromise;
  }

  /* Start decoding into `video`. Calls onResult(code) once, then stops. */
  async function start(video, onResult, onError) {
    stop();
    try {
      if (nativeAvailable()) return await startNative(video, onResult, onError);
      return await startZXing(video, onResult, onError);
    } catch (e) {
      onError(friendly(e));
    }
  }

  async function startNative(video, onResult, onError) {
    const detector = new window.BarcodeDetector({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39']
    });
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });
    video.srcObject = stream;
    await video.play();

    let done = false;
    detectLoop = setInterval(async () => {
      if (done) return;
      try {
        const found = await detector.detect(video);
        if (found && found.length) {
          done = true;
          stop();
          onResult(found[0].rawValue);
        }
      } catch (e) { /* a dropped frame is not fatal, keep looking */ }
    }, 250);
  }

  async function startZXing(video, onResult, onError) {
    const ZX = await loadZXing();
    const hints = new Map();
    hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, [
      ZX.BarcodeFormat.EAN_13, ZX.BarcodeFormat.EAN_8,
      ZX.BarcodeFormat.UPC_A,  ZX.BarcodeFormat.UPC_E,
      ZX.BarcodeFormat.CODE_128, ZX.BarcodeFormat.CODE_39
    ]);
    const reader = new ZX.BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 200 });
    controls = reader;
    reader.decodeFromConstraints(
      { video: { facingMode: 'environment' } },
      video,
      (result, err) => {
        if (result) { stop(); onResult(result.getText()); }
      }
    ).catch(e => onError(friendly(e)));
  }

  function stop() {
    if (detectLoop) { clearInterval(detectLoop); detectLoop = null; }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (controls) { try { controls.reset(); } catch (e) {} controls = null; }
  }

  function friendly(e) {
    const msg = String((e && e.message) || e || '');
    if (/NotAllowedError|Permission/i.test(msg)) return 'Camera permission was denied. Allow camera access, or type the barcode number instead.';
    if (/NotFoundError|no camera|DevicesNotFound/i.test(msg)) return 'No camera found. Type the barcode number instead.';
    if (/secure|https/i.test(msg)) return 'The camera needs a secure (https) connection.';
    return 'Scanner could not start: ' + msg + ' — you can type the barcode number instead.';
  }

  /* ---------- product lookup ---------- */

  /* Open Food Facts reports per-100g, and sometimes per-serving. Field
     names vary by product, so read defensively and verify before trusting. */
  function parseProduct(json, code) {
    const p = json && json.product;
    if (!p) return null;
    const n = p.nutriments || {};
    const num = v => (typeof v === 'number' && isFinite(v)) ? v : null;

    const per100 = {
      cal: num(n['energy-kcal_100g']) != null ? num(n['energy-kcal_100g'])
         : (num(n.energy_100g) != null ? num(n.energy_100g) / 4.184 : null),
      p: num(n.proteins_100g),
      f: num(n.fat_100g),
      c: num(n.carbohydrates_100g)
    };
    if (per100.p == null && per100.cal == null) return null;

    let servingG = num(p.serving_quantity);
    if (!servingG && typeof p.serving_size === 'string') {
      const m = p.serving_size.match(/([\d.]+)\s*g/i);
      if (m) servingG = parseFloat(m[1]);
    }

    return {
      code: code,
      name: (p.product_name || p.generic_name || 'Unnamed product').trim(),
      brand: (p.brands || '').split(',')[0].trim(),
      per100: per100,
      servingG: servingG || null,
      servingText: p.serving_size || null
    };
  }

  /* A UPC-A barcode is an EAN-13 whose leading zero is not printed, and
     scanners disagree about which form they hand back — ZXing returns the
     12-digit form for a 13-digit code beginning with 0. The database may
     hold either, so on a miss try the other spelling before giving up. */
  function codeVariants(code) {
    const out = [code];
    if (/^\d{12}$/.test(code)) out.push('0' + code);
    else if (/^0\d{12}$/.test(code)) out.push(code.slice(1));
    return out;
  }

  async function fetchOne(code) {
    const url = 'https://world.openfoodfacts.org/api/v2/product/' +
      encodeURIComponent(code) +
      '.json?fields=product_name,generic_name,brands,nutriments,serving_size,serving_quantity';
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
    /* Open Food Facts answers 404 for a barcode it simply does not carry —
       that is a miss, not a failure, and gets the gentler path. */
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('the database returned ' + res.status);
    return parseProduct(await res.json(), code);
  }

  async function lookup(code) {
    const cached = Store.cachedBarcode(code);
    if (cached) return { product: cached, cached: true };

    let lastErr = null;
    for (const variant of codeVariants(code)) {
      try {
        const product = await fetchOne(variant);
        if (product) {
          /* Cache under what was scanned, so the next scan is an instant hit. */
          Store.cacheBarcode(code, product);
          return { product: product, cached: false };
        }
      } catch (e) { lastErr = e; }
    }
    if (lastErr) throw lastErr;
    return { product: null, cached: false };
  }

  /* Convert a looked-up product plus a gram amount into a log entry. */
  function toEntry(product, grams) {
    const k = grams / 100;
    const r1 = v => Math.round(v * 10) / 10;
    const per = product.per100;
    return {
      name: (product.brand ? product.brand + ' ' : '') + product.name,
      qty: grams,
      unit: 'g',
      cal: Math.round((per.cal || 0) * k),
      p: r1((per.p || 0) * k),
      f: r1((per.f || 0) * k),
      c: r1((per.c || 0) * k),
      src: 'barcode',
      foodId: 'barcode:' + product.code
    };
  }

  return { start, stop, lookup, toEntry, nativeAvailable };
})();
