/**
 * sincronizar.js (npm run build)
 *
 * 1. Copia docs/js/catalogo.js para src/Catalogo.js: o Apps Script valida
 *    cada envio com as mesmas regras do formulario.
 * 2. Gera docs/js/config.js com a URL do Web App guardada em implantacao.json.
 */
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const arq = (...p) => path.join(raiz, ...p);

const catalogo = fs.readFileSync(arq('docs', 'js', 'catalogo.js'), 'utf8');
fs.writeFileSync(arq('src', 'Catalogo.js'),
  '// GERADO por scripts/sincronizar.js a partir de docs/js/catalogo.js. Nao edite aqui.\n' + catalogo);

let impl = {};
try { impl = JSON.parse(fs.readFileSync(arq('implantacao.json'), 'utf8')); } catch (e) { /* ainda sem implantacao */ }
const config = '// GERADO por scripts/sincronizar.js (npm run build): endereco do Web App do Apps Script.\n' +
  'window.CAF_CONFIG = ' + JSON.stringify({ api: impl.webApp || '' }, null, 2) + ';\n';
fs.writeFileSync(arq('docs', 'js', 'config.js'), config);

console.log('  src/Catalogo.js atualizado');
console.log('  docs/js/config.js -> ' + (impl.webApp || '(sem Web App ainda: rode npm run implantar)'));
