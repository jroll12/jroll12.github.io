# Vendored third-party code

## zxing.min.js

`@zxing/library` v0.21.3, UMD browser build (`umd/index.min.js`), unmodified.
Apache License 2.0 — https://github.com/zxing-js/library

Used only for barcode decoding, and only where the browser has no native
`BarcodeDetector` (notably Safari/iOS). It is **lazy-loaded** — nothing
fetches this file until you actually open the scanner, so it costs nothing
on a normal page load.
