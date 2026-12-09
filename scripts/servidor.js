/**
 * servidor.js - serve docs/ em http://localhost:8080, como no GitHub Pages.
 *
 *   npm run dev                  usa o Web App real (docs/js/config.js)
 *   npm run dev -- --simulado    usa o Apps Script de src/ com uma planilha
 *                                em memoria e dados ficticios, para testar o
 *                                formulario e o painel sem tocar na planilha.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const pasta = path.join(__dirname, '..', 'docs');
const porta = Number(process.env.PORT) || 8080;
const simulado = process.argv.includes('--simulado');
const LOGIN_SIMULADO = { usuario: 'Equipe/Teste', senha: 'teste123' };
const tipos = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};

let amb = null;
if (simulado) {
  amb = require('../tests/simulador.js').criarAmbiente(LOGIN_SIMULADO);
  amb.ctx.configurar();
  semear(amb);
}

// Dados ficticios: envios espalhados nas ultimas 3 semanas e alguns rascunhos.
function semear(amb) {
  const C = require('../docs/js/catalogo.js');
  let s = 20261209;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const um = l => l[Math.floor(rnd() * l.length)];
  const nomes = ['Ana Souza', 'Bruno Lima', 'Carla Nunes', 'Diego Costa', 'Elisa Rocha', 'Fábio Melo', 'Gisele Pinto', 'Hugo Alves', 'Iara Lopes', 'João Reis'];
  const muns = C.MUNICIPIOS.slice().sort(() => rnd() - 0.5);
  const telefone = () => '(9' + (1 + Math.floor(rnd() * 4)) + ') 9' + String(Math.floor(rnd() * 1e8)).padStart(8, '0').replace(/^(\d{4})/, '$1-');
  const pessoa = m => ({ 68: um(nomes), 69: um(['Farmacêutico(a)', 'Coordenador(a)', 'Técnico(a) em farmácia']), 70: 'Coordenação da CAF', 71: 'CAF Municipal de ' + m, 72: telefone() });
  const dia = 86400000, hoje = Date.now();
  const mudarData = (aba, titulo, quando) => {
    const a = amb.aba(aba), col = a.linhas[0].indexOf(titulo);
    a.linhas[a.linhas.length - 1][col] = new Date(quando);
  };
  muns.slice(0, 46).forEach((m, i) => {
    const r = Object.assign({ 1: m, 2: C.GEO[m], 5: String(30 + Math.round(rnd() * 370)), 7: String(1 + Math.floor(rnd() * 12)) }, pessoa(m));
    C.TODOS.forEach(n => { if (!(n in r)) r[n] = C.OPCOES[n] ? um(C.OPCOES[n]) : (rnd() < 0.62 ? 'Sim' : 'Não'); });
    const quando = hoje - Math.pow(rnd(), 1.6) * 21 * dia;
    amb.post({ acao: 'enviar', envioId: 'demo-envio-' + i, rascunho: 'demo-rasc-' + i, respostas: r });
    mudarData('Respostas', 'Recebido em', quando);
    mudarData('Andamento', 'Atualizado em', quando);
    if (i % 15 === 3) {
      r[6] = r[6] === 'Sim' ? 'Não' : 'Sim';
      amb.post({ acao: 'enviar', envioId: 'demo-envio-b' + i, rascunho: 'demo-rasc-' + i, respostas: r });
      mudarData('Respostas', 'Recebido em', Math.min(hoje, quando + 2 * dia));
    }
  });
  muns.slice(46, 66).forEach((m, i) => {
    const p = pessoa(m), etapa = 1 + Math.floor(rnd() * 8);
    amb.post({ acao: 'andamento', rascunho: 'demo-and-' + i, municipio: m, regiao: C.GEO[m], nome: p[68], cargo: p[69], funcao: p[70], unidade: p[71], telefone: p[72], etapa, progresso: Math.round(etapa * 11 + rnd() * 10) });
    mudarData('Andamento', 'Atualizado em', hoje - rnd() * 3 * dia);
  });
}

http.createServer((req, res) => {
  const rota = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (simulado && rota === '/api' && req.method === 'POST') {
    let corpo = '';
    req.setEncoding('utf8');
    req.on('data', p => { corpo += p; });
    req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(amb.postTexto(corpo));
    });
    return;
  }
  if (simulado && rota === '/js/config.js') {
    res.writeHead(200, { 'Content-Type': tipos['.js'], 'Cache-Control': 'no-store' });
    res.end('window.CAF_CONFIG = { api: "/api" };\n');
    return;
  }
  const arquivo = path.join(pasta, path.normalize(rota.endsWith('/') ? rota + 'index.html' : rota));
  if (!arquivo.startsWith(pasta)) { res.writeHead(403); res.end(); return; }
  fs.readFile(arquivo, (err, dados) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Não encontrado'); return; }
    res.writeHead(200, { 'Content-Type': tipos[path.extname(arquivo).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(dados);
  });
}).listen(porta, () => {
  console.log('Formulário: http://localhost:' + porta + '/');
  console.log('Painel:     http://localhost:' + porta + '/painel.html');
  if (simulado) console.log('Modo simulado: planilha em memória com dados fictícios. Login: ' + LOGIN_SIMULADO.usuario + ' / ' + LOGIN_SIMULADO.senha);
});
