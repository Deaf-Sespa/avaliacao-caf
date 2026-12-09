// Regras do catalogo (docs/js/catalogo.js), as mesmas no formulario e no servidor.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../docs/js/catalogo.js');

function respostasCompletas(extra) {
  const a = { 68: 'Pessoa de Teste', 69: 'Farmacêutica', 70: 'Coordenação da CAF', 71: 'CAF Municipal', 72: '91988887777', 1: 'belem', 2: 'Metropolitana I' };
  C.TODOS.forEach(n => { if (!(n in a)) a[n] = C.opcoes(n)[0]; });
  a[5] = '120,5';
  a[7] = '4';
  return Object.assign(a, extra || {});
}

test('144 municípios em 13 Regiões de Saúde', () => {
  assert.equal(C.MUNICIPIOS.length, 144);
  assert.equal(C.REGIOES.length, 13);
  C.MUNICIPIOS.forEach(m => assert.ok(C.REGIOES.includes(C.GEO[m]), m));
});

test('cada pergunta aparece uma única vez nas etapas', () => {
  const esperado = C.PERGUNTAS_IDS.concat(C.PESSOA_IDS).sort((a, b) => a - b);
  assert.deepEqual(C.TODOS.slice().sort((a, b) => a - b), esperado);
  assert.equal(new Set(C.TODOS).size, C.TODOS.length);
});

test('títulos de coluna da planilha são únicos', () => {
  const fixos = ['Protocolo', 'Recebido em', 'Situação', 'Município', 'Região de Saúde', 'Nome', 'Cargo', 'Função', 'Unidade', 'Telefone', 'ID do envio', 'ID do rascunho'];
  const titulos = fixos.concat(C.PERGUNTAS_IDS.filter(n => n > 2).map(C.rotuloColuna));
  assert.equal(new Set(titulos).size, titulos.length);
  assert.equal(C.rotuloColuna(8).slice(0, 5), '08 · ');
  assert.match(C.rotuloColuna(5), /\(m²\)$/);
});

test('envio completo é aceito e normalizado', () => {
  const r = C.validarEnvio(respostasCompletas());
  assert.equal(r.ok, true, r.erro);
  assert.equal(r.respostas[1], 'Belém');
  assert.equal(r.respostas[72], '(91) 98888-7777');
  assert.equal(r.respostas[5], '120,5');
});

test('envio sem telefone ou com município fora da lista é recusado', () => {
  const semTel = respostasCompletas(); delete semTel[72];
  assert.equal(C.validarEnvio(semTel).campo, 72);
  assert.equal(C.validarEnvio(respostasCompletas({ 1: 'Cidade Inventada' })).campo, 1);
  assert.equal(C.validarEnvio(null).ok, false);
});

test('telefone: celular com 9, fixo de 2 a 5, sempre com DDD', () => {
  assert.equal(C.telefoneValido('(91) 98888-7777'), true);
  assert.equal(C.telefoneValido('+55 91 98888-7777'), true);
  assert.equal(C.telefoneValido('(91) 3222-1111'), true);
  assert.equal(C.telefoneValido('98888-7777'), false);
  assert.equal(C.telefoneValido('(91) 8888-7777'), false);
  assert.equal(C.telefoneValido('(01) 98888-7777'), false);
  assert.equal(C.formatarTelefone('91 32221111'), '(91) 3222-1111');
  assert.equal(C.linkWhatsApp('(91) 98888-7777'), 'https://wa.me/5591988887777');
  assert.equal(C.linkWhatsApp('(91) 3222-1111'), '');
  assert.equal(C.linkTelefone('(91) 3222-1111'), 'tel:+559132221111');
});

test('perguntas que não se aplicam são descartadas', () => {
  const r = C.validarEnvio(respostasCompletas({ 37: 'Não', 42: 'Não', 57: 'Não possui' }));
  assert.equal(r.ok, true, r.erro);
  [38, 43, 44, 45, 46, 47, 48, 49, 58, 63, 67].forEach(n => assert.equal(n in r.respostas, false, 'pergunta ' + n));
  const faltando = respostasCompletas({ 42: 'Sim' }); delete faltando[45];
  assert.equal(C.validarEnvio(faltando).campo, 45);
});

test('área e número de profissionais', () => {
  assert.equal(C.validarEnvio(respostasCompletas({ 5: '0' })).campo, 5);
  assert.equal(C.validarEnvio(respostasCompletas({ 5: 'cem' })).campo, 5);
  assert.equal(C.validarEnvio(respostasCompletas({ 7: '2,5' })).campo, 7);
  assert.equal(C.validarEnvio(respostasCompletas({ 7: '0' })).ok, true);
});

test('login: usuário tolerante, senha diferencia maiúsculas mas não acento', () => {
  assert.equal(C.normalizarUsuario('Equipe/Teste'), 'equipeteste');
  assert.equal(C.normalizarUsuario(' EQUIPE teste '), 'equipeteste');
  assert.equal(C.normalizarUsuario('Ação-Ética'), 'acaoetica');
  assert.equal(C.normalizarSenha('Café#123'), C.normalizarSenha('Cafe#123'));
  assert.notEqual(C.normalizarSenha('Café#123'), C.normalizarSenha('café#123'));
});
