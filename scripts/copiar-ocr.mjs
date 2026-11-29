// Copia para public/ocr os arquivos que o OCR do navegador precisa (worker, núcleo WASM e idioma português),
// para não depender de CDN em produção. Roda antes do build e do dev; a pasta public/ocr não vai para o git.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";

const destino = "public/ocr";
const nucleo = "node_modules/tesseract.js-core";
const worker = "node_modules/tesseract.js/dist/worker.min.js";
const idioma = "node_modules/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz";

if (![nucleo, worker, idioma].every(existsSync)) {
  console.warn("[ocr] pacotes do OCR não instalados; a sugestão automática de tarjas ficará indisponível.");
  process.exit(0);
}
mkdirSync(`${destino}/lang`, { recursive: true });
copyFileSync(worker, `${destino}/worker.min.js`);
copyFileSync(idioma, `${destino}/lang/por.traineddata.gz`);
for (const f of readdirSync(nucleo)) if (/-lstm\.wasm\.js$/.test(f)) copyFileSync(`${nucleo}/${f}`, `${destino}/${f}`);
console.log("[ocr] arquivos copiados para public/ocr");
