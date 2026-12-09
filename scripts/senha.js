/**
 * senha.js (npm run senha -- "<usuario>" "<senha>")
 *
 * Gera src/Segredo.js com o login do painel: usuario normalizado, sal
 * aleatorio e SHA-256 da senha. O arquivo fica FORA do git (o repositorio e
 * publico) e vai so para o Apps Script no `npm run push` / `npm run implantar`.
 *
 * Regras (as mesmas do servidor, em docs/js/catalogo.js):
 *   usuario: sem acento, maiusculas, espacos ou simbolos ("Equipe/Teste" = "equipeteste");
 *   senha: diferencia maiusculas, mas aceita com ou sem acento ("gestão" = "gestao").
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const C = require('../docs/js/catalogo.js');

const [usuario, senha] = process.argv.slice(2);
if (!usuario || !senha) {
  console.error('Uso: npm run senha -- "<usuario>" "<senha>"');
  process.exit(1);
}
const u = C.normalizarUsuario(usuario), s = C.normalizarSenha(senha);
if (!u || s.length < 6) {
  console.error('Usuario vazio ou senha com menos de 6 caracteres.');
  process.exit(1);
}
const sal = crypto.randomBytes(16).toString('hex');
const hash = crypto.createHash('sha256').update(sal + ':' + s, 'utf8').digest('hex');
const conteudo = '// GERADO por scripts/senha.js. NAO versionar (esta no .gitignore).\n' +
  '// Login do painel: usuario normalizado + SHA-256 de "<sal>:<senha normalizada>".\n' +
  'var ACESSO = ' + JSON.stringify({ usuario: u, sal: sal, hash: hash }, null, 2) + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'src', 'Segredo.js'), conteudo);
console.log('  src/Segredo.js gerado para o usuario "' + u + '". Rode npm run implantar para valer.');
