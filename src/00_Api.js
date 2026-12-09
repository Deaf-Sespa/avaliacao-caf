/*
 * 00_Api.js - porta de entrada do Web App.
 *
 * O formulario e o painel (GitHub Pages) chamam doPost com um JSON enviado
 * como text/plain (requisicao simples, sem preflight de CORS):
 *   { acao: 'ping' }
 *   { acao: 'andamento', rascunho, municipio, ..., etapa, progresso }   formulario
 *   { acao: 'enviar', envioId, rascunho, respostas }                    formulario
 *   { acao: 'entrar', usuario, senha }                                  painel
 *   { acao: 'dados', token }                                            painel
 *   { acao: 'limparTestes', token }                                     manutencao
 * A resposta e sempre JSON: { ok: true, ... } ou { ok: false, erro }.
 */
var TAMANHO_MAXIMO = 100000; // bytes do corpo; um envio completo tem ~10 kB

function doGet() {
  return json_({ ok: true, servico: 'Avaliação das CAFs municipais', hora: new Date().toISOString() });
}

function doPost(e) {
  var texto = (e && e.postData && e.postData.contents) || '';
  if (!texto || texto.length > TAMANHO_MAXIMO) return json_({ ok: false, erro: 'Requisição inválida.' });
  var corpo;
  try { corpo = JSON.parse(texto); } catch (err) { return json_({ ok: false, erro: 'Requisição inválida.' }); }
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return json_({ ok: false, erro: 'Requisição inválida.' });
  try {
    return json_(rotear_(corpo));
  } catch (err) {
    console.error('Falha em "' + corpo.acao + '": ' + (err && err.stack ? err.stack : err));
    return json_({ ok: false, erro: 'Erro no servidor. Tente de novo em instantes.' });
  }
}

function rotear_(corpo) {
  switch (corpo.acao) {
    case 'ping': return { ok: true, hora: new Date().toISOString() };
    case 'andamento': return registrarAndamento_(corpo);
    case 'enviar': return receberEnvio_(corpo);
    case 'entrar': return entrar_(corpo);
    case 'dados': return comSessao_(corpo, lerDados_);
    case 'limparTestes': return comSessao_(corpo, limparTestes_);
    default: return { ok: false, erro: 'Ação desconhecida.' };
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
