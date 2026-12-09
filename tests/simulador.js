/**
 * simulador.js - roda o codigo do Apps Script (src/) no Node, com uma
 * planilha em memoria no lugar do Google Sheets. Usado pelos testes e pelo
 * servidor local em modo simulado (npm run dev -- --simulado).
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('../docs/js/catalogo.js');

const raiz = path.join(__dirname, '..');
const ehData = v => Object.prototype.toString.call(v) === '[object Date]';

// Objeto que aceita qualquer metodo de formatacao (setFontColor, protect...)
// e devolve a si mesmo, para encadear como no Apps Script.
function flexivel(alvo) {
  const p = new Proxy(alvo, {
    get(t, k) {
      if (k in t) return typeof t[k] === 'function' ? t[k].bind(t) : t[k];
      if (typeof k === 'symbol') return undefined;
      return () => p;
    }
  });
  alvo.eu = p;
  return p;
}

// Como a planilha interpreta o que recebe: apostrofo inicial = texto literal;
// texto com cara de numero vira numero; "=" vira formula (aqui: erro).
function interpretar(v) {
  if (v == null) return '';
  if (typeof v === 'number' || ehData(v)) return v;
  const s = String(v);
  if (s.startsWith("'")) return s.slice(1);
  if (/^[=+@]/.test(s)) throw new Error('Texto gravado sem proteção virou fórmula: ' + s);
  if (/^-?\d+([.,]\d+)?$/.test(s)) return Number(s.replace(',', '.'));
  return s;
}

function criarAba(nome) {
  return flexivel({
    nome, linhas: [], maxLinhas: 1000, maxColunas: 26,
    getName() { return this.nome; },
    setName(n) { this.nome = n; return this.eu; },
    getLastRow() { return this.linhas.length; },
    getLastColumn() {
      return this.linhas.reduce((m, l) => { let i = l.length; while (i && (l[i - 1] === '' || l[i - 1] == null)) i--; return Math.max(m, i); }, 0);
    },
    getMaxRows() { return this.maxLinhas; },
    getMaxColumns() { return this.maxColunas; },
    insertColumnsAfter(c, n) { this.maxColunas += n; return this.eu; },
    getRange(r, c, nr = 1, nc = 1) {
      if (r < 1 || c < 1 || r + nr - 1 > this.maxLinhas || c + nc - 1 > this.maxColunas) throw new Error('Intervalo fora da aba ' + this.nome);
      return criarIntervalo(this, r, c, nr, nc);
    },
    appendRow(valores) {
      const r = this.linhas.length + 1;
      if (r > this.maxLinhas) this.maxLinhas = r;
      this.escrever(r, 1, [valores]);
      return this.eu;
    },
    deleteRow(r) { this.linhas.splice(r - 1, 1); this.maxLinhas--; return this.eu; },
    getBandings() { return []; },
    getProtections() { return []; },
    getConditionalFormatRules() { return []; },
    escrever(r, c, matriz) {
      matriz.forEach((linha, i) => linha.forEach((v, j) => {
        while (this.linhas.length < r + i) this.linhas.push([]);
        this.linhas[r - 1 + i][c - 1 + j] = interpretar(v);
      }));
      while (this.linhas.length && this.linhas[this.linhas.length - 1].every(v => v === '' || v == null)) this.linhas.pop();
    },
    ler(r, c, nr, nc) {
      const m = [];
      for (let i = 0; i < nr; i++) {
        const l = this.linhas[r - 1 + i] || [], out = [];
        for (let j = 0; j < nc; j++) { const v = l[c - 1 + j]; out.push(v == null ? '' : ehData(v) ? new Date(v.getTime()) : v); }
        m.push(out);
      }
      return m;
    }
  });
}
function criarIntervalo(aba, r, c, nr, nc) {
  return flexivel({
    getValues() { return aba.ler(r, c, nr, nc); },
    getDisplayValues() { return aba.ler(r, c, nr, nc).map(l => l.map(String)); },
    setValues(m) {
      if (m.length !== nr || m.some(l => l.length !== nc)) throw new Error('setValues: dimensões erradas');
      aba.escrever(r, c, m);
      return this.eu;
    },
    setValue(v) { aba.escrever(r, c, [[v]]); return this.eu; },
    getColumn() { return c; },
    getRow() { return r; }
  });
}

/**
 * Ambiente do Apps Script com planilha em memoria.
 * acesso: { usuario, senha } do login do painel (so para o simulador).
 */
function criarAmbiente(acesso) {
  const abas = [criarAba('Página1')];
  const props = {}, cache = {}, logs = [];
  const planilha = flexivel({
    getSheetByName(n) { return abas.find(a => a.getName() === n) || null; },
    insertSheet(n) { const a = criarAba(n); abas.push(a); return a; },
    getSheets() { return abas.slice(); },
    getId() { return 'planilha-simulada'; },
    getName() { return 'Planilha'; },
    getUrl() { return 'https://docs.google.com/spreadsheets/d/planilha-simulada/edit'; }
  });
  const bytes = buf => Array.from(buf, b => (b > 127 ? b - 256 : b)); // Byte[] do Java
  const sandbox = {
    console: { log: m => logs.push(String(m)), error: m => logs.push('ERRO ' + m), warn: m => logs.push(String(m)) },
    SpreadsheetApp: flexivel({
      openById: () => planilha, getActiveSpreadsheet: () => planilha, flush() {},
      newConditionalFormatRule: () => flexivel({}),
      BandingTheme: { LIGHT_GREY: 'LIGHT_GREY' }, ProtectionType: { RANGE: 'RANGE' }
    }),
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in props ? props[k] : null), setProperty(k, v) { props[k] = String(v); return this; }, deleteProperty(k) { delete props[k]; return this; }
    }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
      computeDigest: (alg, s) => bytes(crypto.createHash('sha256').update(s, 'utf8').digest()),
      computeHmacSha256Signature: (msg, chave) => bytes(crypto.createHmac('sha256', chave).update(msg, 'utf8').digest()),
      base64EncodeWebSafe: b => Buffer.from(b.map(x => x & 255)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      getUuid: () => crypto.randomUUID(),
      sleep() {}
    },
    ContentService: { MimeType: { JSON: 'JSON' }, createTextOutput: t => ({ texto: t, setMimeType() { return this; } }) }
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(raiz, 'docs', 'js', 'catalogo.js'), 'utf8'), ctx, { filename: 'Catalogo.js' });
  ['00_Api.js', '10_Planilha.js', '20_Acesso.js', '30_Configurar.js'].forEach(f =>
    vm.runInContext(fs.readFileSync(path.join(raiz, 'src', f), 'utf8'), ctx, { filename: f }));
  const sal = crypto.randomBytes(8).toString('hex');
  const hash = crypto.createHash('sha256').update(sal + ':' + C.normalizarSenha(acesso.senha), 'utf8').digest('hex');
  vm.runInContext('var ACESSO = ' + JSON.stringify({ usuario: C.normalizarUsuario(acesso.usuario), sal, hash }) + ';', ctx);

  const postTexto = texto => ctx.doPost({ postData: { contents: texto } }).texto;
  const post = corpo => JSON.parse(postTexto(typeof corpo === 'string' ? corpo : JSON.stringify(corpo)));
  const aba = nome => abas.find(x => x.getName() === nome);
  const tabela = nome => {
    const [cab, ...linhas] = aba(nome).linhas;
    return linhas.map(l => Object.fromEntries(cab.map((t, i) => [t, l[i] == null ? '' : l[i]])));
  };
  return { ctx, post, postTexto, tabela, aba, abas, props, logs };
}

module.exports = { criarAmbiente, ehData };
