/*
 * 20_Acesso.js - login do painel de acompanhamento.
 *
 * A senha nao aparece no codigo publico. O arquivo src/Segredo.js (fora do
 * git, gerado por `npm run senha`) guarda so o usuario normalizado, um sal e
 * o SHA-256 da senha. O login devolve um token assinado (HMAC-SHA256) que
 * vale 12 horas; trocar a senha ou rodar encerrarSessoes() invalida todos.
 */
var VALIDADE_SESSAO_HORAS = 12;
var LIMITE_FALHAS = 25;            // tentativas erradas aceitas por janela
var JANELA_FALHAS_SEG = 15 * 60;   // janela de 15 minutos

function acesso_() {
  return typeof ACESSO !== 'undefined' && ACESSO && ACESSO.usuario && ACESSO.sal && ACESSO.hash ? ACESSO : null;
}

function entrar_(corpo) {
  var cfg = acesso_();
  if (!cfg) return { ok: false, erro: 'O acesso ao painel ainda não foi configurado.' };
  var cache = CacheService.getScriptCache();
  var falhas = Number(cache.get('falhas_login')) || 0;
  if (falhas >= LIMITE_FALHAS) return { ok: false, erro: 'Muitas tentativas erradas. Aguarde 15 minutos e tente de novo.' };
  var usuario = CATALOGO.normalizarUsuario(String(corpo.usuario || '').slice(0, 100));
  var senha = CATALOGO.normalizarSenha(String(corpo.senha || '').slice(0, 200));
  if (!(iguais_(usuario, cfg.usuario) && iguais_(hash_(cfg.sal, senha), cfg.hash))) {
    cache.put('falhas_login', String(falhas + 1), JANELA_FALHAS_SEG);
    Utilities.sleep(700);
    return { ok: false, erro: 'Usuário ou senha incorretos.' };
  }
  var expira = Date.now() + VALIDADE_SESSAO_HORAS * 3600 * 1000;
  return { ok: true, token: assinar_(expira), expira: new Date(expira).toISOString() };
}

function comSessao_(corpo, fn) {
  if (!validarToken_(corpo.token)) return { ok: false, sessao: false, erro: 'Sessão expirada. Entre de novo.' };
  return fn(corpo);
}

// Token = "<expira em ms>.<assinatura>". A assinatura cobre um pedaco do hash
// da senha, entao uma senha nova derruba as sessoes abertas.
function assinar_(expira) {
  var msg = 'painel.' + expira + '.' + acesso_().hash.slice(0, 16);
  var bytes = Utilities.computeHmacSha256Signature(msg, segredo_());
  return expira + '.' + Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}
function validarToken_(token) {
  if (!acesso_() || typeof token !== 'string' || token.length > 200) return false;
  var partes = token.split('.');
  if (partes.length !== 2 || !/^\d{13}$/.test(partes[0])) return false;
  var expira = Number(partes[0]), agora = Date.now();
  if (expira < agora || expira > agora + (VALIDADE_SESSAO_HORAS + 1) * 3600 * 1000) return false;
  return iguais_(assinar_(expira), token);
}

function segredo_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('SEGREDO_TOKEN');
  if (!s) {
    s = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props.setProperty('SEGREDO_TOKEN', s);
  }
  return s;
}
// Mesmo calculo de scripts/senha.js: SHA-256 hex de "<sal>:<senha normalizada>".
function hash_(sal, senha) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + ':' + senha, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
// Comparacao em tempo constante.
function iguais_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Manutencao: rode no editor para derrubar todas as sessoes abertas do painel.
function encerrarSessoes() {
  PropertiesService.getScriptProperties().deleteProperty('SEGREDO_TOKEN');
  console.log('Sessões encerradas. Todos precisarão entrar de novo no painel.');
}
