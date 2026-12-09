// Credencial nomeada do clasp usada para enviar e implantar (clasp -u <conta>).
// Vem de implantacao.json ("conta"); o padrao e "gestaoaf".
const fs = require('fs');
const path = require('path');

let conta = 'gestaoaf';
try {
  const impl = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'implantacao.json'), 'utf8'));
  if (impl.conta && /^[\w.-]+$/.test(impl.conta)) conta = impl.conta;
} catch (e) { /* usa o padrao */ }
module.exports = conta;
