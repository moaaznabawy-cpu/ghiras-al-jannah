# التسميع — إشعارات الترخيص

الشاشة دي بتستخدم محرك تتبع تلاوة مفتوح المصدر شغال على الجهاز.

## Tilawa (`@tilawa/core` 2.5.1)

- الكود والنماذج: MIT — https://github.com/yazinsai/tilawa
- النموذج المستخدم: `tilawa-v3-lite-c16-l256-int8` (٢٤.٩ ميجا)
- فحص النطق: `tilawa-v5-word-microscope-int8` (٢.٣ ميجا)
- مرجع النص: `ref-v3.json` — Tanzil Uthmani عبر quran-transcript 0.6.4 (MIT)
- sha256 لكل ملف مطابق لِما ينشره المشروع في `https://tilawa.dev/v3/manifest.json` وقت التنزيل.

## onnxruntime-web 1.30.0

- MIT — https://github.com/microsoft/onnxruntime
- نسخة WASM فقط: `ort-wasm-simd-threaded.wasm` + `ort-wasm-simd-threaded.mjs`

## نص الترخيص (MIT) للمحرك

Copyright (c) 2026 Tilawa contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction,
including without limitation the rights to use, copy, modify, merge, publish, distribute,
sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or
substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT
OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## ملاحظة

المحرك بيسمع وبيحدد. الحكم (يعني إيه «راجع») من عندنا، ومكتوب في `tasmee-ui.js`.
النموذج حفص بس، وأصوات الأطفال لسه مش مدعومة فيه بشكل موثوق.
