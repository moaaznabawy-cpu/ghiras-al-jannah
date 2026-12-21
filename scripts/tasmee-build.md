# إزاي اتبنى `tasmee/tasmee.js`

الحزمة دي ملف واحد جاهز (٣٦٢ كيلوبايت) ومش محتاجة build وقت النشر. لو احتجت تعيد بناءه:

```bash
npm i esbuild@0.28.0 @tilawa/core@2.5.1 onnxruntime-web@1.30.0
cat > entry.js <<'JS'
import { createTilawa, prepareMicrophone } from "@tilawa/core/web";
export { createTilawa, prepareMicrophone };
const api = { createTilawa, prepareMicrophone };
window.TasmeeEngine = api;
export default api;
JS
cat > build.mjs <<'JS'
import * as esbuild from "esbuild";
await esbuild.build({
  entryPoints: ["entry.js"], bundle: true, format: "esm",
  target: ["chrome100", "safari15.4"], minify: true, legalComments: "none",
  alias: { "onnxruntime-web/all": "onnxruntime-web/wasm" },   // WASM فقط: ١٤.٢ ميجا بدل ٢٨.٣
  define: { "process.env.NODE_ENV": '"production"' },
  outfile: "tasmee/tasmee.js",
});
JS
node build.mjs
```

`alias` بيحوّل onnxruntime من نسخة JSEP/WebGPU (٢٨.٣ ميجا) لنسخة WASM (١٤.٢ ميجا). المحرك أصلًا بيستخدم WASM بس، فمفيش أي فقدان.
