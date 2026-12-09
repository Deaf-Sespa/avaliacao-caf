/**
 * enviar.js (npm run push) - manda o src/ ao Apps Script e confere que foi mesmo.
 *
 * O clasp pula o envio calado quando acha que o manifesto mudou ("Skipping
 * push." com codigo 0), e acha que mudou por um byte: o Google guarda o
 * appsscript.json sem a quebra de linha final. Por isso ela sai antes.
 * So conta como enviado quando o clasp escreve "Pushed N files".
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const manifesto = path.join(raiz, 'src', 'appsscript.json');
const conta = require('./conta');
const comando = 'clasp -u ' + conta + ' push --force';

if (!fs.existsSync(path.join(raiz, 'src', 'Segredo.js'))) {
  console.error('Falta src/Segredo.js (login do painel). Gere com: npm run senha -- "<usuario>" "<senha>"');
  process.exit(1);
}
const texto = fs.readFileSync(manifesto, 'utf8');
if (/\s$/.test(texto)) fs.writeFileSync(manifesto, texto.replace(/\s+$/, ''));

console.log('  ' + comando);
const r = spawnSync(comando, { cwd: raiz, shell: true, encoding: 'utf8' });
const saida = String(r.stdout || '') + String(r.stderr || '');
process.stdout.write(saida);

if (/Skipping push/i.test(saida)) {
  console.error('\nNADA FOI ENVIADO: o clasp pulou o envio. Compare o manifesto do Google com o local.');
  process.exit(1);
}
if (r.status === 0 && /already up to date/i.test(saida)) {
  console.log('\n  Nada a enviar: o projeto ja tem este src/.');
  process.exit(0);
}
const enviados = saida.match(/Pushed (\d+) files?/i);
if (r.status !== 0 || !enviados) {
  console.error('\nO ENVIO FALHOU: o clasp nao confirmou "Pushed N files". Veja a mensagem acima.');
  process.exit(1);
}
console.log('\n  Enviado: ' + enviados[1] + ' arquivo(s).');
