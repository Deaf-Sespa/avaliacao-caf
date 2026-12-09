// API do Apps Script (src/) rodando no Node com uma planilha simulada em memoria.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../docs/js/catalogo.js');
const sim = require('./simulador.js');
const { ehData } = sim;

const criarAmbiente = () => sim.criarAmbiente({ usuario: 'Equipe/Teste', senha: 'Café#123' });

function respostas(extra) {
  const a = { 68: '=HIPERLINK("x")', 69: 'Farmacêutica', 70: 'Coordenação da CAF', 71: 'CAF Municipal', 72: '91988887777', 1: 'belem', 2: 'Metropolitana I' };
  C.TODOS.forEach(n => { if (!(n in a)) a[n] = C.opcoes(n)[0]; });
  a[5] = '120,5'; a[7] = '4'; a[37] = 'Não'; a[57] = 'Não possui';
  return Object.assign(a, extra || {});
}
const andamento = extra => Object.assign({ acao: 'andamento', rascunho: 'rascunho-0001', municipio: 'belem', regiao: 'Metropolitana I', nome: 'Pessoa', cargo: 'Cargo', funcao: 'Função', unidade: 'Unidade', telefone: '91 98888 7777', etapa: 2, progresso: 15 }, extra);

test('configurar prepara as abas sem erro', () => {
  const { ctx, abas, props } = criarAmbiente();
  ctx.configurar();
  assert.deepEqual(abas.map(a => a.getName()), ['Respostas', 'Andamento']);
  assert.equal(abas[0].linhas[0].length, 12 + C.PERGUNTAS_IDS.length - 2);
  assert.equal(props.PLANILHA_ID, 'planilha-simulada');
  assert.ok(props.SEGREDO_TOKEN);
});

test('requisições inválidas', () => {
  const { post } = criarAmbiente();
  assert.equal(post({ acao: 'ping' }).ok, true);
  assert.equal(post('não é json').ok, false);
  assert.equal(post({ acao: 'apagarTudo' }).ok, false);
  assert.equal(post(andamento({ municipio: 'Cidade Inventada' })).ok, false);
  assert.equal(post({ acao: 'enviar', envioId: 'envio-0001', respostas: respostas({ 72: '123' }) }).erro.includes('Telefone'), true);
  assert.equal(post({ acao: 'enviar', respostas: respostas() }).ok, false);
});

test('andamento, envio, reenvio, login e leitura do painel', () => {
  const { post, tabela } = criarAmbiente();

  assert.equal(post(andamento()).ok, true);
  assert.equal(post(andamento({ etapa: 3, progresso: 30 })).ok, true);
  let and = tabela('Andamento');
  assert.equal(and.length, 1, 'um rascunho = uma linha');
  assert.equal(and[0]['Município'], 'Belém');
  assert.equal(and[0]['Situação'], 'Preenchendo');
  assert.equal(and[0]['Etapa atual (de 8)'], 3);
  assert.equal(and[0]['Telefone'], '(91) 98888-7777');

  const r1 = post({ acao: 'enviar', envioId: 'envio-0001', rascunho: 'rascunho-0001', respostas: respostas() });
  assert.equal(r1.ok, true, r1.erro);
  assert.equal(r1.protocolo, 'CAF-0001');
  const repetido = post({ acao: 'enviar', envioId: 'envio-0001', rascunho: 'rascunho-0001', respostas: respostas() });
  assert.equal(repetido.protocolo, 'CAF-0001');
  assert.equal(tabela('Respostas').length, 1, 'envio repetido não duplica');

  const linha = tabela('Respostas')[0];
  assert.equal(linha['Situação'], 'Vigente');
  assert.equal(linha['Nome'], '=HIPERLINK("x")', 'texto livre gravado como texto');
  assert.equal(linha[C.rotuloColuna(5)], 120.5);
  assert.equal(linha[C.rotuloColuna(7)], 4);
  assert.equal(linha[C.rotuloColuna(38)], 'Não se aplica');
  assert.equal(linha[C.rotuloColuna(60)], 'Não se aplica');
  assert.equal(linha[C.rotuloColuna(3)], 'Até 10 mil');
  assert.ok(ehData(linha['Recebido em']));

  and = tabela('Andamento');
  assert.equal(and[0]['Situação'], 'Enviado');
  assert.equal(and[0]['Protocolo do envio'], 'CAF-0001');
  assert.equal(post(andamento({ etapa: 8, progresso: 100 })).ok, true);
  assert.equal(tabela('Andamento')[0]['Situação'], 'Enviado', 'aviso atrasado da revisão é ignorado');

  const r2 = post({ acao: 'enviar', envioId: 'envio-0002', rascunho: 'rascunho-0002', respostas: respostas({ 6: 'Não' }) });
  assert.equal(r2.protocolo, 'CAF-0002');
  assert.deepEqual(tabela('Respostas').map(l => l['Situação']), ['Substituída', 'Vigente']);
  assert.equal(tabela('Andamento').length, 2);

  // Login
  assert.equal(post({ acao: 'dados' }).sessao, false);
  assert.equal(post({ acao: 'entrar', usuario: 'Equipe/Teste', senha: 'café#123' }).ok, false);
  const login = post({ acao: 'entrar', usuario: 'equipe teste', senha: 'Cafe#123' });
  assert.equal(login.ok, true, login.erro);
  assert.ok(Date.parse(login.expira) > Date.now());
  const adulterado = login.token.replace(/.$/, c => (c === 'A' ? 'B' : 'A'));
  assert.equal(post({ acao: 'dados', token: adulterado }).sessao, false);
  assert.equal(post({ acao: 'dados', token: (Date.now() - 1000) + '.' + login.token.split('.')[1] }).sessao, false);

  const d = post({ acao: 'dados', token: login.token });
  assert.equal(d.ok, true);
  assert.equal(d.respostas.length, 2);
  const vig = d.respostas.find(x => x.situacao === 'Vigente');
  assert.equal(vig.protocolo, 'CAF-0002');
  assert.equal(vig.municipio, 'Belém');
  assert.equal(vig.telefone, '(91) 98888-7777');
  assert.equal(vig.respostas[6], 'Não');
  assert.equal(vig.respostas[5], 120.5);
  assert.equal(vig.respostas[38], 'Não se aplica');
  assert.ok(!isNaN(Date.parse(vig.recebidoEm)));
  assert.equal(d.andamento.length, 2);
  assert.ok(d.andamento.every(a => a.situacao === 'Enviado' && a.etapa === 8 && a.progresso === 100));
});

test('envios de teste ensaiam a gravação sem deixar linhas', () => {
  const { post, tabela, props } = criarAmbiente();
  const t = post({ acao: 'enviar', teste: true, envioId: 'teste-0001', rascunho: 'teste-rasc-01', respostas: respostas({ 1: 'Marabá' }) });
  assert.equal(t.ok, true, t.erro);
  assert.match(t.protocolo, /^TESTE-/);
  assert.equal(post({ acao: 'enviar', teste: true, envioId: 'teste-0002', respostas: respostas({ 72: '123' }) }).ok, false, 'teste também valida');
  const a = post(andamento({ teste: true, rascunho: 'teste-rasc-02', municipio: 'Breves' }));
  assert.equal(a.ok, true);
  assert.equal(a.teste, true);
  assert.equal(tabela('Respostas').length, 0);
  assert.equal(tabela('Andamento').length, 0);
  assert.equal(props.SEQ_PROTOCOLO, undefined, 'teste não consome protocolo');

  const real = post({ acao: 'enviar', envioId: 'envio-0009', respostas: respostas({ 1: 'Marabá' }) });
  assert.equal(real.protocolo, 'CAF-0001');
  post({ acao: 'enviar', teste: true, envioId: 'teste-0003', respostas: respostas({ 1: 'Marabá' }) });
  assert.deepEqual(tabela('Respostas').map(l => [l.Protocolo, l['Situação']]), [['CAF-0001', 'Vigente']], 'teste não substitui envio real');
});

test('limite de tentativas de login', () => {
  const { post } = criarAmbiente();
  for (let i = 0; i < 25; i++) post({ acao: 'entrar', usuario: 'x', senha: 'errada' });
  const r = post({ acao: 'entrar', usuario: 'Equipe/Teste', senha: 'Café#123' });
  assert.equal(r.ok, false);
  assert.match(r.erro, /Muitas tentativas/);
});
