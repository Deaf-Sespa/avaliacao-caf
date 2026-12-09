/**
 * verificar.js (npm run verificar) - confere o Web App publicado sem sujar a
 * planilha e sem usar a senha do painel:
 *   status (GET), ping, login errado recusado, sessao exigida para os dados,
 *   validacao de um envio invalido e ensaio de gravacao ("teste": true) nas
 *   abas Andamento e Respostas (a linha e gravada e apagada na hora).
 */
const C = require('../docs/js/catalogo.js');
const fs = require('fs');
const path = require('path');

let url = '';
try { url = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'implantacao.json'), 'utf8')).webApp; } catch (e) { /* sem implantacao */ }
if (!url) { console.error('Sem Web App em implantacao.json. Rode npm run implantar.'); process.exit(1); }

async function chamar(corpo) {
  const r = await fetch(url, corpo ? { method: 'POST', body: JSON.stringify(corpo) } : {});
  const t = await r.text();
  try { return JSON.parse(t); } catch (e) { throw new Error('resposta não é JSON (HTTP ' + r.status + '): ' + t.replace(/\s+/g, ' ').slice(0, 160)); }
}
function respostas(extra) {
  const a = { 68: 'Verificação automática', 69: 'Teste', 70: 'Teste', 71: 'Teste', 72: '(91) 99999-0000', 1: 'Belém', 2: 'Metropolitana I', 5: '100', 7: '3' };
  C.TODOS.forEach(n => { if (!(n in a)) a[n] = C.opcoes(n)[0]; });
  return Object.assign(a, extra || {});
}
const id = () => 'verif-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const checagens = [
  ['status do Web App (GET)', async () => (await chamar()).ok === true],
  ['ping', async () => (await chamar({ acao: 'ping' })).ok === true],
  ['login errado é recusado', async () => {
    const r = await chamar({ acao: 'entrar', usuario: 'verificacao', senha: 'senha-errada-' + id() });
    return r.ok === false && /incorretos|tentativas/.test(r.erro);
  }],
  ['dados exigem login', async () => (await chamar({ acao: 'dados' })).sessao === false],
  ['envio inválido é recusado pelo servidor', async () => {
    const r = await chamar({ acao: 'enviar', teste: true, envioId: id(), respostas: respostas({ 72: '123' }) });
    return r.ok === false && /Telefone/.test(r.erro);
  }],
  ['grava e apaga na aba Andamento', async () => {
    const r = await chamar({ acao: 'andamento', teste: true, rascunho: id(), municipio: 'Belém', etapa: 1, progresso: 0 });
    return r.ok === true && r.teste === true;
  }],
  ['grava e apaga na aba Respostas', async () => {
    const r = await chamar({ acao: 'enviar', teste: true, envioId: id(), rascunho: id(), respostas: respostas() });
    return r.ok === true && r.teste === true && /^TESTE-/.test(r.protocolo);
  }]
];

(async () => {
  console.log('  ' + url + '\n');
  let falhas = 0;
  for (const [nome, fn] of checagens) {
    const ini = Date.now();
    let ok = false, erro = '';
    try { ok = await fn(); } catch (e) { erro = e.message; }
    if (!ok) falhas++;
    console.log('  ' + (ok ? 'ok   ' : 'FALHA') + '  ' + nome + '  (' + (Date.now() - ini) + ' ms)' + (erro ? '\n         ' + erro : ''));
  }
  console.log(falhas ? '\n  ' + falhas + ' falha(s).' : '\n  Tudo certo.');
  process.exit(falhas ? 1 : 0);
})();
