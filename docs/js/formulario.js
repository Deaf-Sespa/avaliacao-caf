/*
 * formulario.js - comportamento do formulario da Avaliacao das CAFs municipais.
 * Depende de js/config.js (URL da API) e js/catalogo.js (perguntas e regras).
 *
 * O rascunho fica no localStorage deste navegador. Ao concluir, as respostas
 * vao para o Apps Script, que grava na planilha. A cada etapa, um "andamento"
 * leve (municipio, etapa, %) e enviado para o painel saber quem esta preenchendo.
 */
(function () {
'use strict';

const C = window.CATALOGO;
const API = (window.CAF_CONFIG && window.CAF_CONFIG.api) || '';
const ORG = C.ORG, SOURCE = C.FONTE_REGIOES;
const person = C.PESSOA, personIds = C.PESSOA_IDS, steps = C.ETAPAS;
const all = C.TODOS, nums = C.PERGUNTAS_IDS, opts = C.OPCOES, bin = C.SIM_NAO, strings = C.TEXTO;
const key = 'pa.sespa.deaf.caf.avaliacao.v1';
const fmt1 = 'br.pa.sespa.deaf.avaliacao-caf/1', fmt2 = 'br.pa.sespa.deaf.avaliacao-caf/2', fmt = 'br.pa.sespa.deaf.avaliacao-caf/3';
const idOk = v => typeof v === 'string' && /^[\w-]{8,64}$/.test(v);
const uid = () => (window.crypto && typeof crypto.randomUUID === 'function') ? crypto.randomUUID() : 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
const make = () => ({ schema: 2, legacyResume: false, a: {}, s: 0, p: 0, mode: 'form', stamp: null, closed: null, rid: uid(), envioId: null, protocolo: null });
let st = make(), durable = true, editFromReview = false, openingImport = null, toastTimer = 0, sending = false, lastBeat = '';
const norm = C.norm, towns = C.MUNICIPIOS, reg = C.REGIOES;
const present = (n, a = st.a) => C.presente(n, a);
const na = (n, a = st.a) => C.naoSeAplica(n, a);
const err = (n, a = st.a) => C.erroCampo(n, a);
const applicable = (s, a = st.a) => steps[s][3].flat().filter(n => !na(n, a));
const filled = n => !na(n) && !err(n);
const completed = s => applicable(s).every(n => !err(n));
function scope(s = st.s) { return steps[s][3].map((qs, p) => ({ p, qs: qs.filter(n => !na(n)) })).filter(x => x.qs.length) }
function clean() { nums.forEach(n => { if (na(n)) delete st.a[n] }) }
function allDone() { return steps.every((_, i) => completed(i)) }
function firstGap() { for (let s = 0; s < steps.length; s++) for (const x of scope(s)) if (x.qs.some(n => err(n))) return { s, p: x.p }; return null }
function repair() { clean(); if (!scope().some(x => x.p === st.p)) st.p = scope()[0].p; if (st.mode !== 'form' && !allDone()) { Object.assign(st, firstGap()); st.mode = 'form'; st.closed = null } }
function safeState(obj) {
  if (!obj || !obj.a || typeof obj.a !== 'object' || Array.isArray(obj.a)) throw Error();
  const z = make();
  for (const n of all) if (typeof obj.a[n] === 'string') { const v = obj.a[n].slice(0, 150); if (strings.includes(n) || (opts[n] || bin).includes(v)) z.a[n] = v }
  z.s = Number.isInteger(obj.s) && obj.s >= 0 && obj.s < 8 ? obj.s : 0;
  z.p = Number.isInteger(obj.p) && obj.p >= 0 && obj.p < 4 ? obj.p : 0;
  z.legacyResume = obj.legacyResume === true;
  z.mode = ['form', 'review', 'done'].includes(obj.mode) ? obj.mode : 'form';
  for (const k of ['stamp', 'closed']) if (typeof obj[k] === 'string' && Number.isFinite(Date.parse(obj[k]))) z[k] = new Date(obj[k]).toISOString();
  if (idOk(obj.rid)) z.rid = obj.rid;
  if (idOk(obj.envioId)) z.envioId = obj.envioId;
  if (typeof obj.protocolo === 'string' && /^[\w-]{3,32}$/.test(obj.protocolo)) z.protocolo = obj.protocolo;
  // Concluida na versao local antiga, mas nunca enviada: volta para a revisao.
  if (z.mode === 'done' && !z.protocolo) { z.mode = 'review'; z.closed = null }
  if (obj.schema !== 2) { z.legacyResume = nums.some(n => present(n, z.a)); z.s = 0; z.p = 0; z.mode = 'form'; z.closed = null }
  return z;
}
function persist() { st.stamp = new Date().toISOString(); try { localStorage.setItem(key, JSON.stringify(st)); durable = true } catch (e) { durable = false } badge() }
try { const raw = localStorage.getItem(key); if (raw) st = safeState(JSON.parse(raw)); const test = key + '.available'; localStorage.setItem(test, '1'); localStorage.removeItem(test) } catch (e) { durable = false }
repair();

const paths = {
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 0 1 5.5.5c0 2-2.8 2.2-2.8 4M12 17h.01"/>',
  home: '<path d="m3 11 9-7 9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>', steps: '<path d="M4 6h3m3 0h10M4 12h3m3 0h10M4 18h3m3 0h10"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  pin: '<path d="M19.5 10c0 5.2-7.5 11.2-7.5 11.2S4.5 15.2 4.5 10a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  map: '<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15m6-12v15"/>',
  building: '<path d="m3 9 9-6 9 6v11H3ZM8 20v-7h8v7M10 9h4"/>',
  thermo: '<path d="M9 14.5V5a3 3 0 0 1 6 0v9.5a5 5 0 1 1-6 0Z"/><path d="M12 8v9m-1 1h2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 10-14h-7Z"/>',
  snow: '<path d="M12 2v20M3.5 7l17 10m0-10-17 10M8 4l4 3 4-3M8 20l4-3 4 3M4 11l3-2-1-4m12 14-1-4 3-2M4 13l3 2-1 4m12-14-1 4 3 2"/>',
  rain: '<path d="M7 15a4 4 0 0 1-1-7.9 6 6 0 0 1 11.7-.7A4.4 4.4 0 0 1 18 15M8 17l-1 3m6-3-1 3m6-3-1 3"/>',
  shield: '<path d="m12 2 8 4v5c0 5-3.2 8.5-8 11-4.8-2.5-8-6-8-11V6Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>', save: '<path d="M5 3h12l3 3v15H4V3Zm3 0v6h8V3m-8 18v-8h8v8"/>',
  device: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4m-4-11 3 3 5-5"/>',
  list: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 3h6v4H9Zm-1 9h8m-8 4h8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>', download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>', print: '<path d="M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7Zm10-3h1"/>',
  phone: '<path d="M6.6 3.5h3l1.6 4.2-2.1 1.3a11.5 11.5 0 0 0 5.9 5.9l1.3-2.1 4.2 1.6v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"/>',
  login: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  send: '<path d="m4 12 16-8-4 16-4-7Zm8 1 8-9"/>'
};
const $ = s => document.querySelector(s), esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = k => '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[k] || '') + '</svg>';
const pad = C.pad2;
const btn = (act, txt, cls = 'secondary') => '<button type="button" data-act="' + act + '" class="' + cls + '">' + txt + '</button>';
const label = C.rotulo, unit = C.unidade;
const textVal = n => !na(n) && present(n) ? (n === 5 ? st.a[n].replace('.', ',') : st.a[n].trim()) + unit(n) : 'Sem resposta';
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true }, 3700) }
function say(t) { $('#ann').textContent = t }
function note(t) { return '<div class="note">' + I('info') + '<span>' + t + '</span></div>' }
function errNote(t) { return '<div class="note bad-note" role="alert">' + I('info') + '<span>' + esc(t) + '</span></div>' }
function personField(n) {
  const [k, title, placeholder] = person[n];
  const tel = k === 'telefone';
  const hints = { cargo: 'Cargo registrado no vínculo com o município.', funcao: 'Atividade que você desempenha na unidade.', telefone: 'Com DDD. De preferência um número com WhatsApp.' };
  return '<div class="field ' + ([69, 70, 72].includes(n) ? 'half' : '') + '" data-n="' + n + '"><label class="lbl" for="q' + n + '">' + esc(title) + '</label><div class="boxinput">' + (tel ? I('phone') : '') + '<input type="' + (tel ? 'tel' : 'text') + '" id="q' + n + '" name="q' + n + '" value="' + esc(st.a[n] || '') + '" placeholder="' + esc(placeholder) + '" maxlength="' + (tel ? 20 : 150) + '" required autocomplete="' + (k === 'nome' ? 'name' : tel ? 'tel-national' : 'off') + '"' + (tel ? ' inputmode="tel"' : '') + ' aria-describedby="' + (hints[k] ? 'hint' + n + ' ' : '') + 'err' + n + '"></div>' + (hints[k] ? '<span class="hint" id="hint' + n + '">' + hints[k] + '</span>' : '') + '<span class="fieldErr" id="err' + n + '" aria-live="polite"></span></div>';
}
function field(n) {
  if (person[n]) return personField(n);
  const v = st.a[n] || '', l = '<span class="qidx">' + pad(n) + '</span> ' + esc(label(n));
  const hintTxt = { 1: 'Digite e escolha na lista de municípios do Pará.', 2: 'Confira a região sugerida ou informe a sua.', 3: 'Selecione uma faixa de habitantes.' };
  const hint = hintTxt[n] ? '<span class="hint" id="hint' + n + '">' + hintTxt[n] + '</span>' : '';
  const e = '<span class="fieldErr" aria-live="polite" id="err' + n + '"></span>', desc = ' aria-describedby="' + (hintTxt[n] ? 'hint' + n + ' ' : '') + 'err' + n + '"';
  if (strings.includes(n)) {
    const places = { 1: 'Digite o município', 2: 'Informe a região', 5: 'Ex.: 120,5', 7: 'Ex.: 4' };
    return '<div class="field ' + ([1, 2].includes(n) ? 'half' : '') + '" data-n="' + n + '"><label class="lbl" for="q' + n + '">' + l + '</label><div class="boxinput ' + (n === 5 ? 'suffix' : '') + '">' + (n === 1 ? I('pin') : n === 2 ? I('map') : '') + '<input id="q' + n + '" name="q' + n + '" required type="text" maxlength="' + ([5, 7].includes(n) ? 22 : 150) + '" autocomplete="off" ' + (n === 1 ? 'list="towns"' : n === 2 ? 'list="regions"' : n === 5 ? 'inputmode="decimal"' : 'inputmode="numeric"') + ' placeholder="' + places[n] + '" value="' + esc(v) + '"' + desc + '>' + (n === 5 ? '<span>m²</span>' : '') + '</div>' + hint + e + '</div>';
  }
  const options = opts[n] || bin;
  return '<fieldset class="field" data-n="' + n + '"' + desc + '><legend>' + l + '</legend>' + (n === 3 ? '<span id="hint3" class="hint" style="margin:-3px 0 9px">' + hintTxt[3] + '</span>' : '') + '<div class="opts ' + (options === bin ? 'binary' : n === 3 ? 'pop' : '') + '">' + options.map(opt => '<label class="choice ' + (v === opt ? 'picked' : '') + '"><input type="radio" required name="q' + n + '" value="' + esc(opt) + '" ' + (v === opt ? 'checked' : '') + desc + '><span>' + esc(opt) + '</span></label>').join('') + '</div>' + e + '</fieldset>';
}
function badge() { for (const el of document.querySelectorAll('.save')) { el.classList.toggle('warn', !durable); el.innerHTML = I(durable ? 'device' : 'info') + '<span>' + (durable ? (st.stamp ? 'Rascunho salvo neste navegador' : 'Rascunho automático') : 'Sem salvamento automático') + '</span>' } }
function progress() {
  const valid = all.filter(n => !na(n)), pc = Math.round(100 * valid.filter(filled).length / valid.length);
  $('#fill').style.width = pc + '%'; $('#bar').setAttribute('aria-valuenow', pc); $('#percent').textContent = pc + '%';
  const ct = steps.filter((_, i) => completed(i)).length; $('#completed').textContent = ct + ' de 8 etapas concluídas';
  const gap = firstGap(); $('#stepList').innerHTML = steps.map((s, i) => {
    const on = st.mode === 'form' && i === st.s, ok = completed(i), can = st.mode !== 'done' && (on || ok || !gap || i <= gap.s);
    return '<li><button class="stepbtn' + (on ? ' on' : '') + '" data-sec="' + i + '" type="button" ' + (can ? '' : 'disabled') + ' ' + (on ? 'aria-current="step"' : '') + '><span class="' + (ok ? 'doneDot' : 'num') + '">' + (ok ? I('check') : pad(i + 1)) + '</span>' + s[0] + (ok ? '<span class="sr">, concluída</span>' : '') + '</button></li>';
  }).join('');
}
function head(icon, over, title, descr, pill = '') { return '<div class="cardHead"><div class="cardHeadTop"><span class="iconBox">' + I(icon) + '</span><div class="headinggrow"><div class="over">' + over + '</div><h2 tabindex="-1" id="formTitle">' + esc(title) + '</h2></div>' + (pill ? '<span class="partpill">' + pill + '</span>' : '') + '</div><p>' + descr + '</p></div>' }
const naNote = n => n === 38 ? 'A pergunta sobre a capacidade do gerador não se aplica à sua CAF.' : n === 43 ? 'A etapa termina aqui. As perguntas sobre refrigeração não se aplicam à sua CAF.' : 'A etapa termina aqui. Os detalhes do plano serão marcados como não aplicáveis.';
function noteFor() { return st.s === 4 && st.p === 0 && na(38) ? naNote(38) : st.s === 5 && st.p === 0 && na(43) ? naNote(43) : st.s === 7 && st.p === 0 && na(58) ? naNote(58) : '' }
function contextual() { const c = $('#conditional'); if (c) { const t = noteFor(); c.innerHTML = t ? note(t) : '' } }
function endLabel() { if (editFromReview && allDone()) return 'Voltar à revisão'; const pages = scope(), last = pages.at(-1).p === st.p; return st.s === 7 && last ? 'Revisar respostas' : last ? 'Próxima etapa' : 'Continuar' }
function personReview() { return '<details open class="summary"><summary>Identificação de quem responde</summary><dl>' + personIds.map(n => '<div class="record"><dt><button type="button" class="edit" data-edit="' + n + '" aria-label="Editar ' + esc(label(n)) + '">Editar</button>' + esc(label(n)) + '</dt><dd>' + esc(textVal(n)) + '</dd></div>').join('') + '</dl></details>' }
function personPrint() { return '<h2>Identificação de quem responde</h2>' + personIds.map(n => '<div class="prrow">' + esc(label(n)) + '<b>' + esc(textVal(n)) + '</b></div>').join('') }
function review() {
  return head('list', 'Conferência final', 'Revise suas respostas', 'Abra um tema para conferir os dados. Você pode editar qualquer resposta antes de enviar.') + '<div class="content">' + personReview() +
    steps.map((s, i) => '<details class="summary"><summary>' + pad(i + 1) + ' · ' + (i === 0 ? 'Identificação da CAF' : s[0]) + '</summary><dl>' + s[3].flat().filter(n => !person[n]).map(n => '<div class="record"><dt><button type="button" class="edit" data-edit="' + (na(n) ? (n === 38 ? 37 : n < 50 ? 42 : 57) : n) + '" aria-label="Editar resposta relacionada à pergunta ' + n + '">Editar</button>' + pad(n) + '. ' + esc(label(n)) + '</dt><dd>' + (na(n) ? '<span class="unneeded">Não se aplica · ' + esc(na(n)) + '</span>' : esc(textVal(n))) + '</dd></div>').join('') + '</dl></details>').join('') +
    note('Ao concluir, as respostas são enviadas à SESPA. Se precisar corrigir depois, é só revisar e enviar de novo: o envio mais recente substitui o anterior.') +
    '<div id="sendErr" aria-live="assertive"></div></div><div class="controls">' + btn('last', 'Voltar', 'quiet') + btn('finish', I('send') + ' Concluir e enviar', 'primary') + '</div>';
}
function done() {
  const quando = st.closed ? new Date(st.closed).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  return '<div class="finish"><div class="seal">' + I('check') + '</div><div class="over">Envio confirmado</div><h2 id="formTitle" tabindex="-1">Avaliação enviada</h2><p><b>' + esc(st.a[1]) + '</b> · ' + esc(st.a[2]) + '<br>Protocolo <b class="proto">' + esc(st.protocolo || '') + '</b>' + (quando ? ' · ' + esc(quando) : '') + '</p><p class="tiny">Guarde o número do protocolo. Se precisar corrigir alguma resposta, use <b>Revisar e reenviar</b>: o envio mais recente substitui o anterior.</p><div class="actionrow">' + btn('export', I('download') + ' Baixar cópia (JSON)', 'primary') + btn('print', I('print') + ' Imprimir ou salvar PDF') + '</div><div class="actionrow" style="margin-top:12px">' + btn('reopen', 'Revisar e reenviar', 'quiet') + btn('new', 'Iniciar outra avaliação', 'quiet') + '</div></div>';
}
function draw(dir = 'next', focus = false) {
  const card = $('#workspace'); let h = '';
  if (st.mode === 'done') h = done(); else if (st.mode === 'review') h = review(); else {
    const s = steps[st.s], pages = scope(), item = pages.find(x => x.p === st.p), index = pages.indexOf(item) + 1;
    const identifying = st.s === 0 && st.p === 0;
    h = head(identifying ? 'user' : s[1], 'Etapa ' + pad(st.s + 1) + ' de 08', identifying ? 'Quem está respondendo?' : st.s === 0 ? 'Identificação da CAF' : s[0], identifying ? 'Preencha seus dados profissionais e um telefone para contato. Eles acompanharão as respostas da unidade.' : s[2], 'Parte ' + index + ' de ' + pages.length) +
      '<form id="answers" novalidate><div class="content"><div class="fieldgrid" id="questions">' + item.qs.filter(n => n !== 38 || st.a[37] === 'Sim').map(field).join('') + '</div><div id="conditional"></div>' +
      (identifying ? note('Seu nome e telefone serão usados pela equipe da Assistência Farmacêutica (DEAF/SESPA) só para acompanhar esta avaliação e, se preciso, falar com você. Depois que você informar o município, a equipe consegue ver em que etapa o preenchimento está.') : '') +
      (!durable ? note('O navegador bloqueou o salvamento local. Baixe uma cópia em Ajuda antes de fechar.') : '') +
      '</div><div class="controls">' + (st.s || st.p ? btn('back', 'Voltar', 'quiet') : '') + '<span class="save"></span><button class="primary" type="submit" id="next">' + endLabel() + '</button></div></form>';
  }
  card.innerHTML = '<div class="pane ' + (dir === 'back' ? 'back' : '') + '">' + h + '</div>'; progress(); badge(); contextual();
  if (focus) { const el = $('#formTitle'); if (el) el.focus({ preventScroll: true }); card.scrollIntoView({ block: 'start', behavior: 'instant' }); say(st.mode === 'form' ? steps[st.s][0] + ', ' + $('.partpill').textContent : el ? el.textContent : '') }
}
function updateField(n, value, finalize = false) {
  const old = st.a[n] || ''; st.a[n] = value;
  if (n === 1) {
    const active = C.municipioOficial(value), oldTown = C.municipioOficial(old); let region = st.a[2] || '';
    if (active && norm(old) !== norm(value)) region = C.GEO[active]; else if (!active && oldTown && region === C.GEO[oldTown]) region = '';
    if (active && finalize) { st.a[1] = active; $('#q1').value = active; if (!region) region = C.GEO[active] }
    if (region !== (st.a[2] || '')) { $('#q2').value = region; st.a[2] = region; clearErr(2); if (region) say('Região de Saúde sugerida: ' + region) }
  }
  if (n === 72 && finalize) { const f = C.formatarTelefone(value); if (f !== value) { st.a[72] = f; const el = $('#q72'); if (el) el.value = f } }
  clean(); const f = document.querySelector('.field[data-n="' + n + '"]'); if (f) { f.querySelectorAll('.choice').forEach(l => l.classList.toggle('picked', l.querySelector('input').checked)); if (!err(n)) clearErr(n) }
  if (n === 37) { const place = $('#questions'), f38 = place.querySelector('[data-n="38"]'); if (na(38) && f38) f38.remove(); else if (!na(38) && !f38) { place.querySelector('[data-n="39"]').insertAdjacentHTML('beforebegin', field(38)) } }
  if ([42, 57].includes(n)) { const pages = scope(); $('.partpill').textContent = 'Parte ' + (pages.findIndex(x => x.p === st.p) + 1) + ' de ' + pages.length }
  contextual(); if ($('#next')) $('#next').textContent = endLabel(); persist(); progress();
}
function clearErr(n) { const f = document.querySelector('.field[data-n="' + n + '"]'); if (!f) return; f.classList.remove('bad'); f.querySelectorAll('input').forEach(i => i.removeAttribute('aria-invalid')); $('#err' + n).textContent = '' }
function check() { let bad = false; for (const n of scope().find(x => x.p === st.p).qs) { if (n === 38 && !present(37)) continue; const msg = err(n); if (!msg) continue; const f = document.querySelector('.field[data-n="' + n + '"]'); $('#err' + n).textContent = msg; f.classList.add('bad'); f.querySelectorAll('input').forEach(i => i.setAttribute('aria-invalid', 'true')); if (!bad) f.querySelector('input').focus(); bad = true } return !bad }
function formAt(s, p, dir = 'next') { st.mode = 'form'; st.s = s; st.p = p; persist(); draw(dir, true); beat() }
function reviewAt() { const gap = firstGap(); if (gap) { editFromReview = true; formAt(gap.s, gap.p); return } st.mode = 'review'; editFromReview = false; persist(); draw('next', true); beat() }
function advance() {
  if (!check()) return;
  if (st.legacyResume && st.s === 0 && st.p === 0) { st.legacyResume = false; const gap = firstGap(); if (gap) formAt(gap.s, gap.p); else reviewAt(); return }
  if (editFromReview) { const gap = firstGap(); if (!gap) { reviewAt(); return } formAt(gap.s, gap.p); return }
  const pages = scope(), j = pages.findIndex(x => x.p === st.p); if (j < pages.length - 1) { formAt(st.s, pages[j + 1].p); return }
  if (st.s < 7) { formAt(st.s + 1, scope(st.s + 1)[0].p); return } reviewAt();
}
function previous() { const pages = scope(), j = pages.findIndex(x => x.p === st.p); if (j > 0) formAt(st.s, pages[j - 1].p, 'back'); else if (st.s > 0) formAt(st.s - 1, scope(st.s - 1).at(-1).p, 'back') }

// ---- Comunicacao com o Apps Script -------------------------------------
// Corpo em text/plain (padrao do fetch para string): requisicao "simples",
// sem preflight de CORS, que o Apps Script nao responde.
async function api(body) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 30000) : 0;
  try {
    const res = await fetch(API, { method: 'POST', body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined });
    if (!res.ok) throw Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer) }
}
// Andamento: avisa o painel em que etapa este rascunho esta. Silencioso.
function beat() {
  if (!API || st.mode === 'done') return;
  if (personIds.some(n => err(n)) || err(1)) return;
  const valid = all.filter(n => !na(n)), pc = Math.round(100 * valid.filter(filled).length / valid.length);
  const body = { acao: 'andamento', rascunho: st.rid, municipio: st.a[1], regiao: (st.a[2] || '').trim(), nome: st.a[68], cargo: st.a[69], funcao: st.a[70], unidade: st.a[71], telefone: st.a[72], etapa: st.mode === 'review' ? 8 : st.s + 1, progresso: pc };
  const sig = JSON.stringify(body); if (sig === lastBeat) return; lastBeat = sig;
  api(body).then(r => { if (!r || !r.ok) lastBeat = '' }).catch(() => { lastBeat = '' });
}
function answersForSend() { const o = {}; for (const n of all) if (!na(n) && present(n)) o[n] = st.a[n].trim(); return o }
async function send(b) {
  if (sending) return;
  const box = $('#sendErr');
  if (!API) { if (box) box.innerHTML = errNote('O envio ainda não está configurado nesta página. Baixe uma cópia em Ajuda → Gerenciar rascunho.'); return }
  sending = true; if (box) box.innerHTML = '';
  const html = b.innerHTML; b.disabled = true; b.textContent = 'Enviando…'; say('Enviando a avaliação.');
  if (!st.envioId) { st.envioId = uid(); persist() }
  try {
    const r = await api({ acao: 'enviar', envioId: st.envioId, rascunho: st.rid, respostas: answersForSend() });
    if (!r || !r.ok) throw Object.assign(Error((r && r.erro) || 'O servidor recusou o envio.'), { server: true });
    st.mode = 'done'; st.closed = r.recebidoEm || new Date().toISOString(); st.protocolo = r.protocolo; editFromReview = false;
    persist(); draw('next', true); toast('Avaliação enviada. Protocolo ' + r.protocolo + '.');
  } catch (e) {
    b.disabled = false; b.innerHTML = html;
    const msg = e.server ? e.message : 'Não foi possível enviar agora. Confira a internet e tente de novo. Suas respostas continuam salvas neste navegador.';
    const el = $('#sendErr'); if (el) el.innerHTML = errNote(msg); say(msg);
  } finally { sending = false }
}

// ---- Copias, importacao e impressao ------------------------------------
function pack(final = false) {
  return {
    formato: fmt, tipo: final ? 'avaliacao' : 'rascunho', versao: 3,
    respondente: Object.fromEntries(personIds.map(n => [person[n][0], (st.a[n] || '').trim()])),
    situacao: st.mode === 'done' ? 'enviada' : 'rascunho', protocolo: st.protocolo,
    data_exportacao: new Date().toISOString(), data_conclusao: st.closed,
    municipio: (st.a[1] || '').trim(), regiao_saude: (st.a[2] || '').trim(),
    estado_preenchimento: { legacyResume: st.legacyResume, s: st.s, p: st.p, mode: st.mode },
    respostas: nums.map(n => {
      const a = st.a[n]; let val = present(n) ? a.trim() : null;
      if (val !== null && [5, 7].includes(n) && !err(n)) val = Number(val.replace(',', '.'));
      return { id: n, bloco: steps.findIndex(s => s[3].flat().includes(n)) + 1, pergunta: C.Q[n], situacao: na(n) ? 'nao_se_aplica' : val === null ? 'sem_resposta' : err(n) ? 'incompleta' : 'respondida', valor: na(n) ? null : val, ...(n === 5 ? { unidade: 'm²' } : n === 3 ? { unidade: 'habitantes' } : n === 7 ? { unidade: 'profissionais' } : {}), ...(na(n) ? { motivo: na(n) } : {}) };
    })
  };
}
function download(final = false) { const data = pack(final), slug = (norm(st.a[1]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'municipio'); const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }), u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = (final ? 'Avaliacao' : 'Rascunho') + '-CAF-' + slug + '-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); toast('Arquivo preparado para download.') }
function unpack(data) {
  const v1 = data?.formato === fmt1 && data?.versao === 1, v2 = data?.formato === fmt2 && data?.versao === 2, v3 = data?.formato === fmt && data?.versao === 3;
  if (!(v1 || v2 || v3) || !['rascunho', 'avaliacao'].includes(data.tipo) || !Array.isArray(data.respostas) || data.respostas.length !== nums.length) throw Error();
  const a = {}, seen = new Set();
  for (const r of data.respostas) { if (!nums.includes(r?.id) || seen.has(r.id)) throw Error(); seen.add(r.id); if (r.valor !== null) { if (!['number', 'string'].includes(typeof r.valor) || String(r.valor).length > 150) throw Error(); a[r.id] = String(r.valor); if (!strings.includes(r.id) && !(opts[r.id] || bin).includes(a[r.id])) throw Error() } }
  if (v2 || v3) { const p = data.respondente; if (!p || typeof p !== 'object' || Array.isArray(p)) throw Error(); for (const n of personIds) { const v = p[person[n][0]]; if (v === undefined && n === 72) continue; if (typeof v !== 'string' || v.length > 150) throw Error(); a[n] = v } }
  const e = data.estado_preenchimento || {};
  return safeState({ ...e, schema: v1 ? 1 : 2, a, closed: data.data_conclusao, protocolo: v3 ? data.protocolo : null });
}
function printDoc() { const logos = $('.logos').innerHTML; $('#printView').innerHTML = '<div class="prbrand">' + logos + '<p>' + ORG.map(esc).join('<br>') + '</p></div><h1>Avaliação das CAFs municipais</h1><p class="prmeta"><b>' + esc(st.a[1] || 'Município não informado') + '</b> · ' + esc(st.a[2] || 'Região não informada') + '<br>' + (st.mode === 'done' ? 'Enviada em ' + new Date(st.closed || st.stamp).toLocaleString('pt-BR') + ' · Protocolo ' + esc(st.protocolo || '') : 'Rascunho · ainda não enviado') + '</p>' + personPrint() + steps.map((s, i) => '<h2>' + pad(i + 1) + ' · ' + (i === 0 ? 'Identificação da CAF' : s[0]) + '</h2>' + s[3].flat().filter(n => !person[n]).map(n => '<div class="prrow">' + n + '. ' + esc(label(n)) + '<b>' + esc(na(n) ? 'Não se aplica · ' + na(n) : textVal(n)) + '</b></div>').join('')).join('') }
const dlg = $('#dlg');
function modal(t, html) { $('#dlgTitle').textContent = t; $('#dlgContent').innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.querySelector('.xbtn').focus() }
function draft() { modal('Gerenciar rascunho', '<p>O rascunho fica neste navegador e neste dispositivo. Para mudar de aparelho ou guardar uma cópia, baixe o arquivo JSON. Você pode carregá-lo novamente aqui.</p><div class="actionrow">' + btn('backup', I('download') + ' Baixar rascunho', 'primary') + btn('import', 'Carregar arquivo') + '</div><div class="actionrow">' + btn('new', 'Apagar e começar de novo', 'danger') + '</div>') }
function help() { modal('Como preencher', '<p>Comece identificando quem responde e a unidade de atuação. Depois, responda às perguntas sobre a situação atual da CAF. Use <b>Continuar</b> para avançar e <b>Voltar</b> para corrigir. No fim, revise os temas e clique em <b>Concluir e enviar</b>.</p><p>O rascunho fica salvo neste navegador, então dá para preencher aos poucos, mesmo sem internet. A internet só é necessária para enviar. Em computadores compartilhados, baixe uma cópia e apague os dados locais ao terminar.</p><div class="actionrow">' + btn('draft', 'Gerenciar rascunho', 'primary') + '</div><p class="tiny">A sugestão de Região de Saúde usa a relação de municípios publicada pela <a href="' + SOURCE + '" target="_blank" rel="noopener noreferrer">SESPA</a>. O campo permite correção.</p>') }
function askNew() { modal('Iniciar outra avaliação?', '<p>As respostas atuais serão apagadas deste navegador. Se precisar delas, baixe uma cópia antes de continuar.</p><div class="actionrow">' + btn('backup', 'Baixar cópia') + btn('close', 'Cancelar') + btn('reset', 'Apagar e iniciar', 'danger') + '</div>') }
function commitImport() { st = openingImport; openingImport = null; editFromReview = false; repair(); persist(); dlg.close(); draw('next', true); beat(); toast('Arquivo carregado neste navegador.') }
function closeMenu() { const b = $('#expandSteps'); b.setAttribute('aria-expanded', 'false'); b.textContent = 'Ver etapas'; $('#stepList').classList.remove('open') }

document.addEventListener('submit', ev => { if (ev.target.id === 'answers') { ev.preventDefault(); advance() } });
document.addEventListener('input', ev => { const t = ev.target; if ((t.type === 'text' || t.type === 'tel') && /^q\d+$/.test(t.name)) updateField(+t.name.slice(1), t.value) });
document.addEventListener('change', ev => { const t = ev.target; if (/^q\d+$/.test(t.name || '')) updateField(+t.name.slice(1), t.value, true) });
$('#expandSteps').onclick = () => { const b = $('#expandSteps'), on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(on)); b.textContent = on ? 'Ocultar etapas' : 'Ver etapas'; $('#stepList').classList.toggle('open', on) };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.sec !== undefined) { editFromReview = st.mode === 'review'; const s = +b.dataset.sec; closeMenu(); formAt(s, scope(s).find(x => x.qs.some(n => err(n)))?.p ?? scope(s)[0].p, 'back'); return }
  if (b.dataset.edit !== undefined) { const n = +b.dataset.edit; const s = steps.findIndex(s => s[3].flat().includes(n)); editFromReview = true; formAt(s, steps[s][3].findIndex(x => x.includes(n)), 'back'); document.querySelector('.field[data-n="' + n + '"] input')?.focus(); return }
  switch (b.dataset.act) {
    case 'help': help(); break; case 'close': dlg.close(); break; case 'draft': draft(); break; case 'back': previous(); break; case 'last': formAt(7, scope(7).at(-1).p, 'back'); break;
    case 'finish': if (!allDone()) { reviewAt(); break } send(b); break;
    case 'reopen': st.closed = null; st.envioId = null; st.protocolo = null; reviewAt(); break;
    case 'backup': download(st.mode === 'done'); break; case 'export': download(true); break; case 'print': printDoc(); window.print(); break;
    case 'new': askNew(); break;
    case 'reset': st = make(); editFromReview = false; lastBeat = ''; try { localStorage.removeItem(key) } catch (e) { durable = false } dlg.close(); draw('next', true); toast('Nova avaliação iniciada.'); break;
    case 'import': $('#importFile').click(); break; case 'importOK': if (openingImport) commitImport(); break;
  }
});
$('#importFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    if (f.size > 300000) throw Error(); openingImport = unpack(JSON.parse(await f.text()));
    modal('Carregar esta avaliação?', '<p>Município do arquivo: <b>' + esc(openingImport.a[1] || 'Sem identificação') + '</b>. O conteúdo substituirá as respostas deste navegador.</p><div class="actionrow">' + btn('close', 'Cancelar') + btn('importOK', 'Carregar avaliação', 'primary') + '</div>');
  } catch (err2) { openingImport = null; modal('Arquivo não reconhecido', '<p>Escolha um arquivo JSON de respostas ou de rascunho baixado por este formulário. As respostas atuais foram preservadas.</p>' + btn('draft', 'Voltar')) }
});
window.addEventListener('beforeprint', printDoc);
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = I(el.dataset.icon));
$('#towns').innerHTML = towns.map(t => '<option value="' + esc(t) + '"></option>').join(''); $('#regions').innerHTML = reg.map(t => '<option value="' + esc(t) + '"></option>').join('');
draw();
beat();
})();
