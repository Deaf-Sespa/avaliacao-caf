/*
 * painel.js - painel de acompanhamento da Avaliacao das CAFs municipais.
 * Entra com usuario e senha (conferidos no Apps Script), le respostas e
 * andamento, e monta indicadores, graficos, tabela, detalhe por municipio e
 * a planilha .xlsx formatada (ExcelJS, carregado so na hora de exportar).
 */
(function () {
'use strict';

const C = window.CATALOGO;
const API = (window.CAF_CONFIG && window.CAF_CONFIG.api) || '';
const CHAVE_SESSAO = 'caf.painel.sessao';
const $ = s => document.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paths = {
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 0 1 5.5.5c0 2-2.8 2.2-2.8 4M12 17h.01"/>',
  home: '<path d="m3 11 9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>', chev: '<path d="m9 6 6 6-6 6"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  login: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M14 17l5-5-5-5M19 12H8"/>',
  form: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 3h6v4H9Zm-1 9h8m-8 4h8"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', minus: '<path d="M7 12h10"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>'
};
const I = k => '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[k] || '') + '</svg>';

const SIT = { enviado: ['Enviado', 'check'], andamento: ['Em andamento', 'clock'], nao: ['Não iniciado', 'minus'] };
const ORDEM_SIT = { enviado: 0, andamento: 1, nao: 2 };
const ORD5 = ['var(--o-1)', 'var(--o-2)', 'var(--o-3)', 'var(--o-4)', 'var(--o-5)'];
const ORD4 = ['var(--o4-1)', 'var(--o4-2)', 'var(--o4-3)', 'var(--o4-4)'];
const CAT4 = ['var(--s-sim)', 'var(--s-nao)', 'var(--s-3)', 'var(--s-4)'];

let sessao = lerSessao(), modelo = null, carregando = false, tema = 1, timerBusca = 0, toastTimer = 0, larguraEvo = 0;
const filtro = { regiao: '', situacao: '', busca: '' };
const ordem = { col: 'regiao', dir: 1 };
const verTabela = { regioes: false, evolucao: false, temas: false };

// ---- utilitarios ---------------------------------------------------------
const fmtN = n => Number(n).toLocaleString('pt-BR');
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const conta = (ls, sit) => ls.filter(l => l.situacao === sit).length;
const dataCurta = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const dataHora = d => d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const hora = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const diaKey = d => d.getFullYear() + '-' + C.pad2(d.getMonth() + 1) + '-' + C.pad2(d.getDate());
const filtroAtivo = () => !!(filtro.regiao || filtro.situacao || filtro.busca.trim());
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true }, 3800) }
function anunciar(t) { $('#ann').textContent = t }
function errNote(t) { return '<div class="note bad-note" role="alert">' + I('info') + '<span>' + esc(t) + '</span></div>' }
function lerSessao() { try { const s = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO) || 'null'); if (s && s.token && Date.parse(s.expira) > Date.now()) return s } catch (e) { /* sem sessao */ } return null }
function salvarSessao() { try { sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao)) } catch (e) { /* aba privada: segue so na memoria */ } }
function limparSessao() { sessao = null; try { sessionStorage.removeItem(CHAVE_SESSAO) } catch (e) { /* nada */ } }

// Corpo em text/plain: requisicao simples, sem preflight de CORS.
async function api(body) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 45000) : 0;
  try {
    const res = await fetch(API, { method: 'POST', body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined });
    if (!res.ok) throw Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer) }
}

// ---- telas -----------------------------------------------------------------
function mostrarLogin(msg) {
  $('#painel').hidden = true; $('#sair').hidden = true; $('#login').hidden = false;
  $('#loginErr').innerHTML = msg ? errNote(msg) : '';
  setTimeout(() => $('#usuario').focus(), 0);
}
function mostrarPainel() { $('#login').hidden = true; $('#painel').hidden = false; $('#sair').hidden = false }

async function carregar(manual) {
  if (!sessao) { mostrarLogin(); return }
  if (carregando) return; carregando = true;
  $('#dash').classList.add('loading'); $('#atualizar').disabled = true;
  try {
    const r = await api({ acao: 'dados', token: sessao.token });
    if (!r || !r.ok) {
      if (r && r.sessao === false) { limparSessao(); modelo = null; mostrarLogin('Sua sessão expirou. Entre de novo.'); return }
      throw Object.assign(Error((r && r.erro) || 'Não foi possível carregar os dados.'), { server: true });
    }
    modelo = montarModelo(r); $('#erroCarga').innerHTML = ''; mostrarPainel(); render();
    if (manual) toast('Dados atualizados.');
  } catch (err) {
    mostrarPainel();
    const msg = err.server ? err.message : 'Sem conexão com o servidor. Confira a internet e clique em Atualizar.';
    if (!modelo) $('#erroCarga').innerHTML = errNote(msg); else toast(msg);
  } finally { carregando = false; $('#dash').classList.remove('loading'); $('#atualizar').disabled = false }
}

// ---- modelo: uma linha por municipio (os 144) ---------------------------
function montarModelo(r) {
  const envios = (r.respostas || []).map(x => Object.assign({}, x, { data: new Date(x.recebidoEm) })).filter(x => !isNaN(x.data)).sort((a, b) => a.data - b.data);
  const andamento = (r.andamento || []).map(x => Object.assign({}, x, { data: new Date(x.atualizadoEm), etapa: Number(x.etapa) || 0, progresso: Number(x.progresso) || 0 })).filter(x => !isNaN(x.data));
  const porMun = new Map(C.MUNICIPIOS.map(m => [m, { envios: [], vigente: null, andamento: null }]));
  envios.forEach(e => { const m = porMun.get(e.municipio); if (!m) return; m.envios.push(e); if (e.situacao === 'Vigente') m.vigente = e });
  andamento.forEach(a => { const m = porMun.get(a.municipio); if (!m) return; if (!m.andamento || a.data > m.andamento.data) m.andamento = a });
  const linhas = C.MUNICIPIOS.map(mun => {
    const m = porMun.get(mun);
    if (!m.vigente && m.envios.length) m.vigente = m.envios[m.envios.length - 1];
    const v = m.vigente, a = m.andamento, f = v || a || {};
    return {
      municipio: mun, regiao: C.GEO[mun], situacao: v ? 'enviado' : a ? 'andamento' : 'nao',
      nome: f.nome || '', cargo: f.cargo || '', funcao: f.funcao || '', unidade: f.unidade || '', telefone: f.telefone || '',
      regiaoInformada: f.regiao || '', data: v ? v.data : a ? a.data : null, protocolo: v ? v.protocolo : '',
      envios: m.envios, vigente: v, andamento: a
    };
  });
  return { linhas, envios, andamento, geradoEm: new Date(r.geradoEm || Date.now()) };
}
function filtradas() {
  const b = C.norm(filtro.busca);
  return modelo.linhas.filter(l => (!filtro.regiao || l.regiao === filtro.regiao) && (!filtro.situacao || l.situacao === filtro.situacao) && (!b || C.norm(l.municipio).includes(b) || C.norm(l.nome).includes(b)));
}
function render() {
  if (!modelo) return;
  const ls = filtradas();
  renderKpis(ls); renderRegioes(ls); renderEvolucao(ls); renderRecentes(ls); renderTabela(ls); renderTemas(ls);
  $('#atualizado').textContent = 'Atualizado às ' + hora(modelo.geradoEm);
}

// ---- pecas comuns ------------------------------------------------------------
// Segmentos proporcionais (flex-grow = quantidade). Parte zero nao desenha nada.
function segs(partes) { return partes.filter(p => p[0] > 0).map(p => '<i style="flex-grow:' + p[0] + ';background:' + p[1] + '"></i>').join('') }
function legenda(itens) { return itens.map(([t, cor]) => '<span><i class="sw" style="background:' + cor + '"></i>' + esc(t) + '</span>').join('') }
function badge(sit) { return '<span class="badge ' + sit + '"><span class="dot">' + I(SIT[sit][1]) + '</span>' + SIT[sit][0] + '</span>' }
function telefone(t) {
  if (!t) return '—';
  const tel = C.linkTelefone(t), wa = C.linkWhatsApp(t);
  return '<span class="tel">' + (tel ? '<a href="' + tel + '">' + esc(t) + '</a>' : esc(t)) + (wa ? '<a class="wa" href="' + wa + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' : '') + '</span>';
}
function tabelaSimples(cab, linhas, numericas) {
  return '<div class="innerTable"><table class="data"><thead><tr>' + cab.map((h, i) => '<th scope="col"' + (numericas.includes(i) ? ' style="text-align:right"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
    linhas.map(l => '<tr>' + l.map((c, i) => '<td' + (numericas.includes(i) ? ' class="num"' : '') + '>' + (i === 0 ? '<b>' + esc(c) + '</b>' : esc(c)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}
function tile(cls, rot, valor, sub, extra) { return '<div class="tile ' + cls + '"><span class="tl">' + rot + '</span><span class="tv">' + esc(valor) + '</span>' + (extra || '') + '<span class="ts">' + esc(sub) + '</span></div>' }

// ---- indicadores -----------------------------------------------------------
function renderKpis(ls) {
  const tot = ls.length, env = conta(ls, 'enviado'), and = conta(ls, 'andamento'), nao = tot - env - and;
  const envios = ls.reduce((s, l) => s + l.envios.length, 0);
  let ult = null; ls.forEach(l => l.envios.forEach(e => { if (!ult || e.data > ult) ult = e.data }));
  const meter = '<span class="tmeter" role="img" aria-label="' + env + ' enviados, ' + and + ' em andamento, ' + nao + ' não iniciados">' + segs([[env, 'var(--env)'], [and, 'var(--and)'], [nao, 'var(--track)']]) + '</span>';
  $('#kpis').innerHTML =
    tile('hero-tile', 'Cobertura', pct(env, tot) + '%', fmtN(env) + ' de ' + fmtN(tot) + ' municípios enviaram a avaliação', meter) +
    tile('', 'Em andamento', fmtN(and), 'municípios preenchendo') +
    tile('', 'Não iniciados', fmtN(nao), 'sem nenhum registro ainda') +
    tile('', 'Envios recebidos', fmtN(envios), 'inclui reenvios de correção') +
    tile('', 'Último envio', ult ? dataCurta(ult) : '—', ult ? 'às ' + hora(ult) : 'nenhum envio ainda');
}

// ---- cobertura por regiao (lista de medidores) ---------------------------
function linhasRegiao(ls) {
  const grupos = new Map();
  ls.forEach(l => { if (!grupos.has(l.regiao)) grupos.set(l.regiao, []); grupos.get(l.regiao).push(l) });
  return [...grupos].map(([regiao, g]) => { const env = conta(g, 'enviado'), and = conta(g, 'andamento'); return { regiao, tot: g.length, env, and, nao: g.length - env - and } });
}
function renderRegioes(ls) {
  const el = $('#regioes');
  const rows = linhasRegiao(ls).sort((a, b) => b.env / b.tot - a.env / a.tot || b.and / b.tot - a.and / a.tot || a.regiao.localeCompare(b.regiao, 'pt-BR'));
  if (!rows.length) { el.innerHTML = '<p class="empty">Nenhum município no filtro atual.</p>'; return }
  if (verTabela.regioes) { el.innerHTML = tabelaSimples(['Região de Saúde', 'Municípios', 'Enviado', 'Em andamento', 'Não iniciado', 'Cobertura'], rows.map(r => [r.regiao, r.tot, r.env, r.and, r.nao, pct(r.env, r.tot) + '%']), [1, 2, 3, 4, 5]); return }
  el.innerHTML = rows.map(r => {
    const partes = [[r.env, 'var(--env)'], [r.and, 'var(--and)'], [r.nao, 'var(--track)']];
    const tip = { t: r.regiao + ' · ' + r.tot + ' municípios', r: [[fmtN(r.env), 'enviaram', 'var(--env)'], [fmtN(r.and), 'em andamento', 'var(--and)'], [fmtN(r.nao), 'não iniciados', 'var(--track)']] };
    const ativo = filtro.regiao === r.regiao;
    return '<div class="mrow" tabindex="0" role="button" aria-pressed="' + ativo + '" data-regiao="' + esc(r.regiao) + '" data-tip="' + esc(JSON.stringify(tip)) + '" aria-label="' + esc(r.regiao + ': ' + r.env + ' de ' + r.tot + ' municípios enviaram, ' + r.and + ' em andamento, ' + r.nao + ' não iniciados. ' + (ativo ? 'Ativar para tirar o filtro.' : 'Ativar para filtrar por esta região.')) + '">' +
      '<span class="mname">' + esc(r.regiao) + '<small>' + r.tot + ' municípios</small></span><span class="mbar">' + segs(partes) + '</span><span class="mval">' + pct(r.env, r.tot) + '%</span></div>';
  }).join('');
}

// ---- evolucao (linha acumulada) ----------------------------------------
function serieEvolucao(ls) {
  const primeiros = ls.filter(l => l.envios.length).map(l => +l.envios[0].data);
  if (!primeiros.length) return null;
  const novos = {}, enviosDia = {};
  primeiros.forEach(t => { const k = diaKey(new Date(t)); novos[k] = (novos[k] || 0) + 1 });
  let ultimo = Date.now();
  ls.forEach(l => l.envios.forEach(e => { const k = diaKey(e.data); enviosDia[k] = (enviosDia[k] || 0) + 1; if (+e.data > ultimo) ultimo = +e.data }));
  const ini = new Date(Math.min.apply(null, primeiros)); ini.setHours(12, 0, 0, 0); ini.setDate(ini.getDate() - 1);
  const fim = new Date(ultimo); fim.setHours(12, 0, 0, 0);
  const dias = []; let acc = 0;
  for (const d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) { const k = diaKey(d); acc += novos[k] || 0; dias.push({ data: new Date(d), novos: novos[k] || 0, envios: enviosDia[k] || 0, acc }) }
  return dias;
}
function niceMax(v) { if (v <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(v))); for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= v) return k * p; return 10 * p }
function renderEvolucao(ls) {
  const el = $('#evolucao');
  const dias = serieEvolucao(ls);
  if (!dias) { el.innerHTML = '<p class="empty">Nenhuma avaliação enviada ainda' + (filtroAtivo() ? ' no filtro atual' : '') + '.</p>'; return }
  if (verTabela.evolucao) { el.innerHTML = tabelaSimples(['Dia', 'Novos municípios', 'Total acumulado', 'Envios no dia'], dias.filter(d => d.novos || d.envios).map(d => [d.data.toLocaleDateString('pt-BR'), d.novos, d.acc, d.envios]), [1, 2, 3]); return }
  desenharEvolucao(el, dias);
}
function desenharEvolucao(el, dias) {
  el.innerHTML = '<div class="lineChart" tabindex="0" role="img"></div>';
  const box = el.firstChild, W = Math.max(260, Math.floor(box.clientWidth)), H = 236, m = { t: 16, r: 46, b: 28, l: 38 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b, n = dias.length, ultimo = dias[n - 1];
  const max = niceMax(Math.max(1, ultimo.acc)), passo = max / (max % 5 === 0 ? 5 : 4);
  const x = i => m.l + (n === 1 ? pw / 2 : i * pw / (n - 1)), y = v => m.t + ph - v / max * ph;
  const r1 = v => Math.round(v * 10) / 10;
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">';
  for (let v = 0; v <= max + 1e-9; v += passo) s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + r1(y(v)) + '" y2="' + r1(y(v)) + '" stroke="' + (v === 0 ? 'var(--axis)' : 'var(--grid)') + '" stroke-width="1" shape-rendering="crispEdges"/><text x="' + (m.l - 8) + '" y="' + r1(y(v) + 4) + '" text-anchor="end">' + fmtN(v) + '</text>';
  const passoX = Math.max(1, Math.ceil(n / 6)), marcas = [];
  for (let i = 0; i < n; i += passoX) marcas.push(i);
  if (marcas[marcas.length - 1] !== n - 1) { if (n - 1 - marcas[marcas.length - 1] < passoX * 0.6) marcas.pop(); marcas.push(n - 1) }
  marcas.forEach(i => { s += '<text x="' + r1(x(i)) + '" y="' + (H - 8) + '" text-anchor="middle">' + dataCurta(dias[i].data) + '</text>' });
  const pts = dias.map((d, i) => r1(x(i)) + ',' + r1(y(d.acc)));
  s += '<path d="M' + pts.join('L') + 'L' + r1(x(n - 1)) + ',' + r1(y(0)) + 'L' + r1(x(0)) + ',' + r1(y(0)) + 'Z" fill="var(--s-sim)" fill-opacity=".1"/>';
  s += '<path d="M' + pts.join('L') + '" fill="none" stroke="var(--s-sim)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  s += '<line class="cx" stroke="#8a9aa1" stroke-width="1" visibility="hidden"/>';
  s += '<circle cx="' + r1(x(n - 1)) + '" cy="' + r1(y(ultimo.acc)) + '" r="4" fill="var(--s-sim)" stroke="#fff" stroke-width="2"/>';
  s += '<text class="endlab" x="' + r1(x(n - 1) + 9) + '" y="' + r1(y(ultimo.acc) + 4) + '">' + fmtN(ultimo.acc) + '</text>';
  s += '<circle class="cp" r="4" fill="var(--s-sim)" stroke="#fff" stroke-width="2" visibility="hidden"/>';
  s += '<rect x="' + m.l + '" y="' + m.t + '" width="' + pw + '" height="' + ph + '" fill="transparent"/></svg>';
  box.innerHTML = s;
  box.setAttribute('aria-label', fmtN(ultimo.acc) + ' municípios com avaliação enviada até ' + ultimo.data.toLocaleDateString('pt-BR') + '. Os valores de cada dia estão em Ver tabela.');
  const svg = box.querySelector('svg'), lx = svg.querySelector('.cx'), pt = svg.querySelector('.cp');
  let atual = n - 1;
  function marcar(i, cx, cy) {
    atual = i; const d = dias[i];
    lx.setAttribute('x1', r1(x(i))); lx.setAttribute('x2', r1(x(i))); lx.setAttribute('y1', m.t); lx.setAttribute('y2', m.t + ph); lx.setAttribute('visibility', 'visible');
    pt.setAttribute('cx', r1(x(i))); pt.setAttribute('cy', r1(y(d.acc))); pt.setAttribute('visibility', 'visible');
    mostrarTip({ t: d.data.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }), r: [[fmtN(d.acc), 'municípios no total', 'var(--s-sim)'], [fmtN(d.novos), 'novos no dia'], [fmtN(d.envios), 'envios no dia']] }, cx, cy);
  }
  function limpar() { lx.setAttribute('visibility', 'hidden'); pt.setAttribute('visibility', 'hidden'); esconderTip() }
  function teclado(i) { const r = svg.getBoundingClientRect(), k = r.width / W; marcar(i, r.left + x(i) * k, r.top + y(dias[i].acc) * k) }
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) * (W / r.width); const i = n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((sx - m.l) / (pw / (n - 1))))); marcar(i, e.clientX, e.clientY) });
  svg.addEventListener('pointerleave', limpar);
  box.addEventListener('focus', () => teclado(atual));
  box.addEventListener('blur', limpar);
  box.addEventListener('keydown', e => {
    let i = atual;
    if (e.key === 'ArrowLeft') i--; else if (e.key === 'ArrowRight') i++; else if (e.key === 'Home') i = 0; else if (e.key === 'End') i = n - 1; else return;
    e.preventDefault(); teclado(Math.max(0, Math.min(n - 1, i)));
  });
}

// Envios mais recentes (inclui reenvios); clicar abre o detalhe do municipio.
function renderRecentes(ls) {
  const el = $('#recentes'), todos = [];
  ls.forEach(l => l.envios.forEach((e, i) => todos.push({ l, e, reenvio: i > 0 })));
  if (!todos.length) { el.innerHTML = '<li><span class="when">Nenhum envio ainda' + (filtroAtivo() ? ' no filtro atual' : '') + '.</span></li>'; return }
  todos.sort((a, b) => b.e.data - a.e.data);
  el.innerHTML = todos.slice(0, 8).map(({ l, e, reenvio }) => '<li><span><button type="button" class="linkbtn" data-ver="' + esc(l.municipio) + '" aria-label="Ver detalhes de ' + esc(l.municipio) + '">' + esc(l.municipio) + '</button><small>' + esc(l.regiao) + ' · ' + esc(e.protocolo) + (reenvio ? ' · reenvio' : '') + '</small></span><span class="when">' + esc(dataHora(e.data)) + '</span></li>').join('');
}

// ---- tabela de quem esta respondendo -----------------------------------
const COLUNAS = [['municipio', 'Município'], ['regiao', 'Região'], ['situacao', 'Situação'], ['nome', 'Responsável'], ['telefone', 'Contato'], ['data', 'Envio ou andamento'], ['protocolo', 'Protocolo'], ['', '']];
function comparar(a, b) {
  const k = ordem.col, d = ordem.dir, desempate = a.municipio.localeCompare(b.municipio, 'pt-BR');
  if (k === 'situacao') return (ORDEM_SIT[a.situacao] - ORDEM_SIT[b.situacao]) * d || desempate;
  if (k === 'data') return ((a.data ? +a.data : 0) - (b.data ? +b.data : 0)) * d || desempate;
  const va = String(a[k] || ''), vb = String(b[k] || '');
  if (!va && vb) return 1; if (va && !vb) return -1;
  return va.localeCompare(vb, 'pt-BR') * d || desempate;
}
function linhaTabela(l) {
  const cargo = [l.cargo, l.funcao].filter(Boolean).join(' · ');
  let quando = '—';
  if (l.situacao === 'enviado') quando = esc(dataHora(l.data)) + (l.envios.length > 1 ? '<small>' + l.envios.length + ' envios</small>' : '');
  else if (l.situacao === 'andamento') quando = 'Etapa ' + l.andamento.etapa + ' de 8 · ' + l.andamento.progresso + '%<small>atualizado em ' + esc(dataHora(l.data)) + '</small>';
  return '<tr><td><b>' + esc(l.municipio) + '</b></td><td>' + esc(l.regiao) + '</td><td>' + badge(l.situacao) + '</td><td>' + (l.nome ? esc(l.nome) + (cargo ? '<small>' + esc(cargo) + '</small>' : '') : '—') + '</td><td>' + telefone(l.telefone) + '</td><td>' + quando + '</td><td>' + esc(l.protocolo || '—') + '</td><td>' + (l.situacao !== 'nao' ? '<button type="button" class="linkbtn" data-ver="' + esc(l.municipio) + '" aria-label="Ver detalhes de ' + esc(l.municipio) + '">Ver</button>' : '') + '</td></tr>';
}
function renderTabela(ls) {
  $('#contagem').textContent = 'Mostrando ' + fmtN(ls.length) + ' de ' + fmtN(modelo.linhas.length) + ' municípios. Clique no título de uma coluna para ordenar.';
  if (!ls.length) { $('#tabela').innerHTML = '<p class="empty">Nenhum município no filtro atual.</p>'; return }
  const ord = ls.slice().sort(comparar);
  $('#tabela').innerHTML = '<table class="data"><thead><tr>' + COLUNAS.map(([k, t]) => '<th scope="col"' + (k && ordem.col === k ? ' aria-sort="' + (ordem.dir > 0 ? 'ascending' : 'descending') + '"' : '') + '>' + (k ? '<button type="button" data-ordem="' + k + '">' + t + (ordem.col === k ? (ordem.dir > 0 ? ' ▲' : ' ▼') : '') + '</button>' : '<span class="sr">Ações</span>') + '</th>').join('') + '</tr></thead><tbody>' + ord.map(linhaTabela).join('') + '</tbody></table>';
}

// ---- resultados por tema ---------------------------------------------------
function coresOpcoes(q) {
  if (q === 3) return C.POP.map((o, i) => [o, ORD5[i]]);
  if (q === 28) return C.OPCOES[28].map((o, i) => [o, ORD4[i]]);
  if (q === 57) return C.OPCOES[57].map((o, i) => [o, ORD4[3 - i]]);
  if (q === 4) return C.OPCOES[4].map((o, i) => [o, CAT4[i]]);
  const base = [['Sim', 'var(--s-sim)'], ['Não', 'var(--s-nao)']];
  if (C.podeNaoSeAplicar(q)) base.push([C.NAO_SE_APLICA, 'var(--s-na)']);
  return base;
}
const numero = v => Number(String(v == null ? '' : v).replace(',', '.'));
const fmtDec = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
function resumoNumerico(q, vig) {
  const vals = vig.map(a => a[q]).filter(v => v !== undefined && v !== null && String(v).trim() !== '').map(numero).filter(v => isFinite(v)).sort((a, b) => a - b);
  if (!vals.length) return null;
  const meio = Math.floor(vals.length / 2), med = vals.length % 2 ? vals[meio] : (vals[meio - 1] + vals[meio]) / 2;
  return { med, min: vals[0], max: vals[vals.length - 1], n: vals.length };
}
function perguntasDoTema() { return C.ETAPAS[tema][3].flat().filter(n => !C.PESSOA[n] && n !== 1 && n !== 2) }
function renderTemas(ls) {
  const vig = ls.filter(l => l.vigente).map(l => l.vigente.respostas || {});
  const qs = perguntasDoTema(), n = vig.length, el = $('#temas');
  const binarias = qs.filter(q => !C.OPCOES[q] && q !== 5 && q !== 7);
  $('#legTema').innerHTML = binarias.length ? legenda([['Sim', 'var(--s-sim)'], ['Não', 'var(--s-nao)']].concat(binarias.some(C.podeNaoSeAplicar) ? [[C.NAO_SE_APLICA, 'var(--s-na)']] : [])) : '';
  if (!n) { el.innerHTML = '<p class="empty">Os resultados aparecem quando houver avaliações enviadas' + (filtroAtivo() ? ' no filtro atual' : '') + '.</p>'; return }
  if (verTabela.temas) {
    const linhas = [];
    qs.forEach(q => {
      const rot = C.pad2(q) + ' · ' + C.rotulo(q);
      if (q === 5 || q === 7) { const r = resumoNumerico(q, vig); linhas.push([rot, 'Mediana', r ? fmtDec(r.med) : '—', r ? r.n : 0]); return }
      coresOpcoes(q).forEach(([o]) => { const c = vig.filter(a => a[q] === o).length; linhas.push([rot, o, c, pct(c, n) + '%']) });
    });
    el.innerHTML = tabelaSimples(['Pergunta', 'Resposta', 'Municípios', '%'], linhas, [2, 3]);
    return;
  }
  el.innerHTML = '<p class="ts" style="font-size:.8rem;color:var(--mut);margin:0 0 6px">Base: ' + fmtN(n) + ' avaliação' + (n > 1 ? 'ões' : '') + ' enviada' + (n > 1 ? 's' : '') + '.</p>' + qs.map(q => linhaPergunta(q, vig)).join('');
}
function linhaPergunta(q, vig) {
  const n = vig.length, rot = C.rotulo(q);
  const head = '<div class="qtext"><span class="qidx">' + C.pad2(q) + '</span>' + esc(rot) + '</div>';
  if (q === 5 || q === 7) {
    const r = resumoNumerico(q, vig), un = q === 5 ? ' m²' : '';
    return '<div class="qrow">' + head + '<div class="qnum">' + (r ? 'Mediana <b>' + fmtDec(r.med) + un + '</b> · de ' + fmtDec(r.min) + ' a ' + fmtDec(r.max) + un + ' · ' + r.n + ' respostas' : 'Sem respostas') + '</div></div>';
  }
  const cont = coresOpcoes(q).map(([o, cor]) => [vig.filter(a => a[q] === o).length, o, cor]);
  const multi = !!C.OPCOES[q];
  const tip = { t: C.pad2(q) + ' · ' + rot, r: cont.map(c => [fmtN(c[0]) + ' (' + pct(c[0], n) + '%)', c[1], c[2]]) };
  return '<div class="qrow" tabindex="0" data-tip="' + esc(JSON.stringify(tip)) + '" aria-label="' + esc(rot + ': ' + cont.map(c => c[1] + ' ' + c[0]).join(', ')) + '">' + head +
    '<span class="sbar">' + segs(cont.map(c => [c[0], c[2]])) + '</span><span class="qfig">' + (multi ? '' : pct(cont[0][0], n) + '% sim') + '</span>' +
    (multi ? '<div class="qleg">' + cont.map(c => '<span><i class="sw" style="background:' + c[2] + '"></i>' + esc(c[1]) + ' · ' + c[0] + '</span>').join('') + '</div>' : '') + '</div>';
}

// ---- detalhe de um municipio -------------------------------------------
function textoResposta(q, v) {
  if (v === C.NAO_SE_APLICA) return '<span class="unneeded">Não se aplica</span>';
  if (v === undefined || v === null || String(v) === '') return '<span class="unneeded">Sem resposta</span>';
  return esc((q === 5 ? String(v).replace('.', ',') : String(v)) + C.unidade(q));
}
function respostasHtml(a) {
  return C.ETAPAS.map((s, i) => {
    const qs = s[3].flat().filter(n => !C.PESSOA[n] && n !== 1 && n !== 2);
    return '<details class="summary"' + (i === 0 ? ' open' : '') + '><summary>' + C.pad2(i + 1) + ' · ' + esc(i === 0 ? 'Identificação da CAF' : s[0]) + '</summary><dl>' + qs.map(q => '<div class="record"><dt>' + C.pad2(q) + '. ' + esc(C.rotulo(q)) + '</dt><dd>' + textoResposta(q, a[q]) + '</dd></div>').join('') + '</dl></details>';
  }).join('');
}
const dlg = $('#dlg');
function abrirDetalhe(mun) {
  const l = modelo.linhas.find(x => x.municipio === mun); if (!l) return;
  let h = '<div class="dmeta">' + badge(l.situacao) + '<span>' + esc(l.regiao) + '</span>' + (l.regiaoInformada && l.regiaoInformada !== l.regiao ? '<span>(região informada: ' + esc(l.regiaoInformada) + ')</span>' : '') + '</div>';
  h += '<dl class="contact">' + [['Responsável', esc(l.nome || '—')], ['Telefone', telefone(l.telefone)], ['Cargo', esc(l.cargo || '—')], ['Função', esc(l.funcao || '—')], ['Unidade', esc(l.unidade || '—')]].map(([t, v]) => '<div><dt>' + t + '</dt><dd>' + v + '</dd></div>').join('') + '</dl>';
  if (l.vigente) h += '<p class="dmeta">Protocolo <b>' + esc(l.vigente.protocolo) + '</b> · enviado em ' + esc(dataHora(l.vigente.data)) + '</p>' + respostasHtml(l.vigente.respostas || {});
  else if (l.andamento) h += '<p class="dmeta">Preenchendo: etapa ' + l.andamento.etapa + ' de 8 · ' + l.andamento.progresso + '% · atualizado em ' + esc(dataHora(l.andamento.data)) + '</p><div class="note">' + I('info') + '<span>As respostas aparecem aqui depois que o município concluir e enviar a avaliação.</span></div>';
  if (l.envios.length > 1) h += '<details class="summary"><summary>Histórico de envios (' + l.envios.length + ')</summary><dl>' + l.envios.slice().reverse().map(e => '<div class="record"><dt>' + esc(e.protocolo) + ' · ' + esc(dataHora(e.data)) + '</dt><dd>' + esc(e.situacao) + (e.nome ? ' · ' + esc(e.nome) : '') + '</dd></div>').join('') + '</dl></details>';
  $('#dlgTitle').textContent = mun; $('#dlgContent').innerHTML = h;
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.xbtn').focus();
}

// ---- dica flutuante (valores primeiro, rotulo depois) -------------------
const tip = $('#tip');
function mostrarTip(dados, px, py) {
  tip.textContent = '';
  if (dados.t) { const t = document.createElement('div'); t.className = 'tt'; t.textContent = dados.t; tip.append(t) }
  (dados.r || []).forEach(([valor, rotulo, cor]) => {
    const linha = document.createElement('div'); linha.className = 'tr';
    const k = document.createElement('span'); k.className = cor === 'var(--track)' ? 'key track' : 'key'; if (cor) k.style.background = cor; linha.append(k);
    const b = document.createElement('b'); b.textContent = valor; const s = document.createElement('span'); s.textContent = rotulo;
    linha.append(b, s); tip.append(linha);
  });
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = px + 14, top = py + 14;
  if (left + w > window.innerWidth - 8) left = px - w - 14;
  if (top + h > window.innerHeight - 8) top = py - h - 14;
  tip.style.left = Math.max(8, left) + 'px'; tip.style.top = Math.max(8, top) + 'px';
}
function esconderTip() { tip.hidden = true }

// ---- planilha .xlsx formatada -------------------------------------------
const XL = { cab: 'FF0D5759', branco: 'FFFFFFFF', linha: 'FFDCE5E6', zebra: 'FFF6FAFA', cinza: 'FF526772', enviado: 'FFDDF3E1', andamento: 'FFFFF1CC', nao: 'FFEEF1F2' };
// O ExcelJS grava datas em UTC; desloca para o horario local aparecer certo.
const xlData = d => d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000) : null;
function carregarExcelJS() {
  if (window.ExcelJS) return Promise.resolve();
  return new Promise((ok, falha) => { const s = document.createElement('script'); s.src = 'vendor/exceljs.min.js'; s.onload = ok; s.onerror = () => falha(Error('Falha ao carregar o ExcelJS')); document.head.append(s) });
}
function estiloCab(row, altura) {
  row.height = altura;
  row.eachCell(c => { c.font = { bold: true, color: { argb: XL.branco } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL.cab } }; c.alignment = { vertical: 'middle', wrapText: true } });
}
// colunas: [{t: titulo, w: largura, fmt: formato, wrap}]
function abaTabela(wb, nome, colunas, linhas, opc) {
  const ws = wb.addWorksheet(nome);
  ws.columns = colunas.map(c => ({ header: c.t, width: c.w }));
  estiloCab(ws.getRow(1), opc.alturaCab || 32);
  linhas.forEach((l, i) => {
    const row = ws.addRow(l);
    for (let j = 1; j <= colunas.length; j++) {
      const c = row.getCell(j), col = colunas[j - 1];
      if (col.fmt) c.numFmt = col.fmt;
      c.alignment = { vertical: 'top', wrapText: !!col.wrap };
      c.border = { bottom: { style: 'hair', color: { argb: XL.linha } } };
      if (i % 2 === 1) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL.zebra } };
    }
  });
  ws.views = [{ state: 'frozen', xSplit: opc.fixas || 1, ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colunas.length } };
  return ws;
}
const PERGUNTAS_XL = () => C.PERGUNTAS_IDS.filter(n => n !== 1 && n !== 2);
function valorXL(q, a) {
  const v = a[q];
  if (v === undefined || v === null || String(v) === '') return null;
  if (q === 5 || q === 7) { const x = numero(v); return isFinite(x) ? x : String(v) }
  return String(v);
}
function colunasRespostas(comSituacao) {
  const fixas = [{ t: 'Protocolo', w: 12 }, { t: 'Recebido em', w: 17, fmt: 'dd/mm/yyyy hh:mm' }];
  if (comSituacao) fixas.push({ t: 'Situação', w: 13 });
  return fixas.concat([{ t: 'Município', w: 24 }, { t: 'Região de Saúde', w: 19 }, { t: 'Nome', w: 28, wrap: true }, { t: 'Cargo', w: 18, wrap: true }, { t: 'Função', w: 20, wrap: true }, { t: 'Unidade', w: 28, wrap: true }, { t: 'Telefone', w: 17 }])
    .concat(PERGUNTAS_XL().map(q => ({ t: C.rotuloColuna(q), w: q === 5 || q === 7 ? 14 : 22, fmt: q === 5 ? '#,##0.0' : q === 7 ? '0' : undefined })));
}
function linhaResposta(e, comSituacao) {
  const a = e.respostas || {};
  const ini = [e.protocolo, xlData(e.data)];
  if (comSituacao) ini.push(e.situacao);
  return ini.concat([e.municipio, e.regiao, e.nome, e.cargo, e.funcao, e.unidade, e.telefone]).concat(PERGUNTAS_XL().map(q => valorXL(q, a)));
}
function abaResumo(wb) {
  const ws = wb.addWorksheet('Resumo', { properties: { tabColor: { argb: XL.cab } } });
  ws.getColumn(1).width = 36; for (let i = 2; i <= 6; i++) ws.getColumn(i).width = 15;
  ws.mergeCells('A1:F1'); ws.getCell('A1').value = 'Avaliação das CAFs municipais · resumo'; ws.getCell('A1').font = { bold: true, size: 15, color: { argb: XL.cab } };
  ws.mergeCells('A2:F2'); ws.getCell('A2').value = 'Gerado em ' + dataHora(new Date()) + ' · todos os ' + modelo.linhas.length + ' municípios do Pará, sem filtros.'; ws.getCell('A2').font = { color: { argb: XL.cinza } };
  const ls = modelo.linhas, env = conta(ls, 'enviado'), and = conta(ls, 'andamento');
  ws.addRow([]);
  estiloCab(ws.addRow(['Indicador', 'Valor']), 22);
  [['Municípios do Pará', ls.length], ['Avaliações enviadas', env], ['Em andamento', and], ['Não iniciados', ls.length - env - and], ['Cobertura', ls.length ? env / ls.length : 0], ['Envios recebidos (inclui reenvios)', modelo.envios.length]]
    .forEach((r, i) => { const row = ws.addRow(r); if (i === 4) row.getCell(2).numFmt = '0%'; row.getCell(1).border = row.getCell(2).border = { bottom: { style: 'hair', color: { argb: XL.linha } } } });
  ws.addRow([]);
  estiloCab(ws.addRow(['Região de Saúde', 'Municípios', 'Enviado', 'Em andamento', 'Não iniciado', 'Cobertura']), 22);
  const regs = linhasRegiao(ls).sort((a, b) => a.regiao.localeCompare(b.regiao, 'pt-BR'));
  const ini = ws.lastRow.number + 1;
  regs.forEach(r => { const row = ws.addRow([r.regiao, r.tot, r.env, r.and, r.nao, r.tot ? r.env / r.tot : 0]); row.getCell(6).numFmt = '0%'; row.eachCell(c => { c.border = { bottom: { style: 'hair', color: { argb: XL.linha } } } }) });
  const fim = ws.lastRow.number;
  const tot = ws.addRow(['Total', ls.length, env, and, ls.length - env - and, ls.length ? env / ls.length : 0]);
  tot.font = { bold: true }; tot.getCell(6).numFmt = '0%'; tot.eachCell(c => { c.border = { top: { style: 'thin', color: { argb: XL.cab } } } });
  ws.addConditionalFormatting({ ref: 'F' + ini + ':F' + fim, rules: [{ type: 'colorScale', priority: 1, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: [{ argb: 'FFFFFFFF' }, { argb: 'FF84B9F3' }] }] });
}
function abaSituacao(wb) {
  const ls = modelo.linhas.slice().sort((a, b) => a.regiao.localeCompare(b.regiao, 'pt-BR') || a.municipio.localeCompare(b.municipio, 'pt-BR'));
  const ws = abaTabela(wb, 'Situação por município', [
    { t: 'Município', w: 26 }, { t: 'Região de Saúde', w: 19 }, { t: 'Situação', w: 15 }, { t: 'Responsável', w: 28, wrap: true }, { t: 'Cargo', w: 20, wrap: true }, { t: 'Função', w: 22, wrap: true },
    { t: 'Unidade', w: 30, wrap: true }, { t: 'Telefone', w: 17 }, { t: 'Enviado ou atualizado em', w: 19, fmt: 'dd/mm/yyyy hh:mm' }, { t: 'Protocolo', w: 12 }, { t: 'Nº de envios', w: 10 },
    { t: 'Etapa atual (de 8)', w: 11 }, { t: 'Progresso', w: 11, fmt: '0%' }
  ], ls.map(l => [l.municipio, l.regiao, SIT[l.situacao][0], l.nome || null, l.cargo || null, l.funcao || null, l.unidade || null, l.telefone || null, xlData(l.data), l.protocolo || null, l.envios.length || null,
    l.situacao === 'andamento' ? l.andamento.etapa : null, l.situacao === 'andamento' ? l.andamento.progresso / 100 : l.situacao === 'enviado' ? 1 : null]), { fixas: 1 });
  ws.eachRow((row, i) => { if (i === 1) return; const c = row.getCell(3), cor = { Enviado: XL.enviado, 'Em andamento': XL.andamento, 'Não iniciado': XL.nao }[c.value]; if (cor) { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cor } }; c.font = { bold: true } } });
}
function abaDicionario(wb) {
  const linhas = C.PESSOA_IDS.map(n => ['—', 'Identificação', C.PESSOA[n][1], n === 72 ? 'Telefone com DDD' : 'Texto', ''])
    .concat(C.PERGUNTAS_IDS.map(n => {
      const resp = n === 1 ? 'Município do Pará (lista oficial)' : n === 2 ? 'Texto (sugerida pelo município)' : n === 5 ? 'Número, em m²' : n === 7 ? 'Número inteiro' : C.opcoes(n).join(' / ');
      const obs = n === 38 ? 'Não se aplica quando a pergunta 37 = Não' : n >= 43 && n <= 49 ? 'Não se aplica quando a pergunta 42 = Não' : n >= 58 && n <= 67 ? 'Não se aplica quando a pergunta 57 = Não possui' : '';
      const e = C.etapaDe(n);
      return [C.pad2(n), e === 0 ? 'Identificação da CAF' : C.ETAPAS[e][0], C.Q[n], resp, obs];
    }));
  abaTabela(wb, 'Dicionário', [{ t: 'Código', w: 8 }, { t: 'Tema', w: 24 }, { t: 'Pergunta', w: 70, wrap: true }, { t: 'Respostas possíveis', w: 42, wrap: true }, { t: 'Observação', w: 36, wrap: true }], linhas, { fixas: 1 });
}
async function exportar() {
  if (!modelo) return;
  const b = $('#exportar'), html = b.innerHTML; b.disabled = true; b.textContent = 'Gerando planilha…';
  try {
    await carregarExcelJS();
    const wb = new window.ExcelJS.Workbook();
    wb.creator = 'Painel da Avaliação das CAFs'; wb.created = new Date();
    abaResumo(wb);
    abaSituacao(wb);
    const vig = modelo.linhas.filter(l => l.vigente).map(l => l.vigente).sort((a, b) => a.regiao.localeCompare(b.regiao, 'pt-BR') || a.municipio.localeCompare(b.municipio, 'pt-BR'));
    abaTabela(wb, 'Respostas (vigentes)', colunasRespostas(false), vig.map(e => linhaResposta(e, false)), { fixas: 3, alturaCab: 96 });
    abaTabela(wb, 'Histórico de envios', colunasRespostas(true), modelo.envios.map(e => linhaResposta(e, true)), { fixas: 4, alturaCab: 96 });
    abaTabela(wb, 'Andamento', [{ t: 'Atualizado em', w: 17, fmt: 'dd/mm/yyyy hh:mm' }, { t: 'Município', w: 24 }, { t: 'Região de Saúde', w: 19 }, { t: 'Nome', w: 28, wrap: true }, { t: 'Cargo', w: 18, wrap: true }, { t: 'Função', w: 20, wrap: true }, { t: 'Unidade', w: 28, wrap: true }, { t: 'Telefone', w: 17 }, { t: 'Etapa atual (de 8)', w: 11 }, { t: 'Progresso', w: 11, fmt: '0%' }, { t: 'Situação', w: 14 }, { t: 'Protocolo do envio', w: 13 }],
      modelo.andamento.slice().sort((a, b) => b.data - a.data).map(a => [xlData(a.data), a.municipio, a.regiao, a.nome, a.cargo, a.funcao, a.unidade, a.telefone, a.etapa, a.progresso / 100, a.situacao, a.protocolo || null]), { fixas: 2 });
    abaDicionario(wb);
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = 'Avaliacao-CAF-municipal-' + diaKey(new Date()) + '.xlsx'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 15000);
    toast('Planilha gerada.');
  } catch (err) {
    console.error(err); toast('Não foi possível gerar a planilha. Tente de novo.');
  } finally { b.disabled = false; b.innerHTML = html }
}

// ---- eventos -------------------------------------------------------------
function aplicarRegiao(r) {
  filtro.regiao = filtro.regiao === r ? '' : r; $('#fRegiao').value = filtro.regiao; render();
  anunciar(filtro.regiao ? 'Filtrando pela região ' + filtro.regiao + '.' : 'Filtro de região removido.');
}
function init() {
  document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = I(el.dataset.icon) });
  $('#fRegiao').insertAdjacentHTML('beforeend', C.REGIOES.map(r => '<option>' + esc(r) + '</option>').join(''));
  $('#fTema').innerHTML = C.ETAPAS.map((s, i) => '<option value="' + i + '"' + (i === tema ? ' selected' : '') + '>Tema ' + C.pad2(i + 1) + ' · ' + esc(i === 0 ? 'Identificação da CAF' : s[0]) + '</option>').join('');

  $('#formLogin').addEventListener('submit', async e => {
    e.preventDefault();
    const u = $('#usuario').value.trim(), s = $('#senha').value;
    if (!u || !s) { $('#loginErr').innerHTML = errNote('Informe o usuário e a senha.'); return }
    if (!API) { $('#loginErr').innerHTML = errNote('O painel ainda não está ligado à planilha.'); return }
    const b = $('#btnEntrar'), h = b.innerHTML; b.disabled = true; b.textContent = 'Entrando…'; $('#loginErr').innerHTML = '';
    try {
      const r = await api({ acao: 'entrar', usuario: u, senha: s });
      if (!r || !r.ok) throw Object.assign(Error((r && r.erro) || 'Não foi possível entrar.'), { server: true });
      sessao = { token: r.token, expira: r.expira }; salvarSessao(); $('#senha').value = '';
      await carregar();
    } catch (err) {
      $('#loginErr').innerHTML = errNote(err.server ? err.message : 'Sem conexão com o servidor. Confira a internet e tente de novo.');
    } finally { b.disabled = false; b.innerHTML = h }
  });
  $('#sair').addEventListener('click', () => { limparSessao(); modelo = null; mostrarLogin(); toast('Você saiu do painel.') });
  $('#atualizar').addEventListener('click', () => carregar(true));
  $('#exportar').addEventListener('click', exportar);
  $('#fRegiao').addEventListener('change', e => { filtro.regiao = e.target.value; render() });
  $('#fSituacao').addEventListener('change', e => { filtro.situacao = e.target.value; render() });
  $('#fBusca').addEventListener('input', e => { clearTimeout(timerBusca); timerBusca = setTimeout(() => { filtro.busca = e.target.value; render() }, 200) });
  $('#fTema').addEventListener('change', e => { tema = +e.target.value; if (modelo) renderTemas(filtradas()) });
  $('#limpar').addEventListener('click', () => { filtro.regiao = filtro.situacao = filtro.busca = ''; $('#fRegiao').value = ''; $('#fSituacao').value = ''; $('#fBusca').value = ''; render(); anunciar('Filtros limpos.') });

  document.addEventListener('click', e => {
    const reg = e.target.closest('.mrow'); if (reg) { aplicarRegiao(reg.dataset.regiao); return }
    const ver = e.target.closest('[data-ver]'); if (ver) { abrirDetalhe(ver.dataset.ver); return }
    const ord = e.target.closest('[data-ordem]');
    if (ord) { const k = ord.dataset.ordem; if (ordem.col === k) ordem.dir *= -1; else { ordem.col = k; ordem.dir = k === 'data' ? -1 : 1 } renderTabela(filtradas()); return }
    const tb = e.target.closest('[data-tabela]');
    if (tb) { const k = tb.dataset.tabela; verTabela[k] = !verTabela[k]; tb.setAttribute('aria-pressed', verTabela[k]); tb.innerHTML = I(verTabela[k] ? 'chart' : 'table') + '<span>' + (verTabela[k] ? 'Ver gráfico' : 'Ver tabela') + '</span>'; esconderTip(); render(); return }
    if (e.target.closest('[data-close]')) dlg.close();
  });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('mrow')) { e.preventDefault(); aplicarRegiao(e.target.dataset.regiao) } });
  document.addEventListener('pointermove', e => {
    if (e.target.closest && e.target.closest('.lineChart')) return;
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) { esconderTip(); return }
    mostrarTip(JSON.parse(el.dataset.tip), e.clientX, e.clientY);
  });
  document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); mostrarTip(JSON.parse(el.dataset.tip), r.left + Math.min(r.width / 2, 220), r.bottom - 4) } });
  document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-tip]')) esconderTip() });
  window.addEventListener('scroll', esconderTip, { passive: true });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close() });
  // Redesenha a linha so quando a largura do cartao muda de fato.
  if (typeof ResizeObserver === 'function') new ResizeObserver(entradas => {
    const w = Math.round(entradas[0].contentRect.width);
    if (!w || w === larguraEvo) return;
    larguraEvo = w;
    if (modelo && !verTabela.evolucao) renderEvolucao(filtradas());
  }).observe($('#evolucao'));
  setInterval(() => { if (sessao && modelo && document.visibilityState === 'visible') carregar() }, 5 * 60 * 1000);

  if (!API) { mostrarLogin('O painel ainda não está ligado à planilha (falta a URL do Web App em js/config.js).'); return }
  if (sessao) carregar(); else mostrarLogin();
}
init();
})();
