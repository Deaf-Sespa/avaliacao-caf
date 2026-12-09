/**
 * implantar.js (npm run implantar)
 *
 * build + push + implantacao do Web App. A primeira vez cria a implantacao;
 * nas seguintes atualiza a MESMA (a URL nao muda). Guarda o ID e a URL em
 * implantacao.json e regenera docs/js/config.js com a URL.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const arqImpl = path.join(raiz, 'implantacao.json');
const conta = require('./conta');

function rodar(comando) {
  console.log('  ' + comando);
  const r = spawnSync(comando, { cwd: raiz, shell: true, encoding: 'utf8' });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  process.stdout.write(saida);
  if (r.status !== 0) { console.error('\nFalhou: ' + comando); process.exit(1); }
  return saida;
}

rodar('node scripts/sincronizar.js');
rodar('node scripts/enviar.js');

let impl = {};
try { impl = JSON.parse(fs.readFileSync(arqImpl, 'utf8')); } catch (e) { /* primeira vez */ }
const descricao = '"Avaliacao CAF ' + new Date().toLocaleString('sv-SE').slice(0, 16) + '"';
let id = impl.deploymentId;
if (id) {
  rodar('clasp -u ' + conta + ' update-deployment ' + id + ' -d ' + descricao);
} else {
  const saida = rodar('clasp -u ' + conta + ' create-deployment -d ' + descricao);
  const m = saida.match(/AKfyc[\w-]{20,}/);
  if (!m) { console.error('\nNao encontrei o ID da implantacao na saida do clasp.'); process.exit(1); }
  id = m[0];
}
impl.conta = conta;
impl.deploymentId = id;
impl.webApp = 'https://script.google.com/macros/s/' + id + '/exec';
fs.writeFileSync(arqImpl, JSON.stringify(impl, null, 2) + '\n');
rodar('node scripts/sincronizar.js');
console.log('\n  Web App: ' + impl.webApp);
