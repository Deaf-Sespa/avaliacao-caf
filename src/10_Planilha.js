/*
 * 10_Planilha.js - gravacao e leitura das respostas na planilha.
 *
 * Abas:
 *   Respostas  um envio por linha. O envio mais recente de cada municipio
 *              fica "Vigente"; os anteriores do mesmo municipio viram
 *              "Substituída" (correcoes e reenvios nao se perdem).
 *   Andamento  um rascunho por linha, atualizado a cada etapa do formulario,
 *              para o painel mostrar quem esta preenchendo.
 *
 * As colunas sao localizadas pelo TITULO: podem ser reordenadas ou ganhar
 * colunas novas na planilha, mas os titulos existentes nao devem mudar.
 */
var ABA_RESPOSTAS = 'Respostas';
var ABA_ANDAMENTO = 'Andamento';
var SITUACAO = { vigente: 'Vigente', substituida: 'Substituída', teste: 'Teste', preenchendo: 'Preenchendo', enviado: 'Enviado' };
var COL = {
  protocolo: 'Protocolo', recebido: 'Recebido em', situacao: 'Situação', municipio: 'Município', regiao: 'Região de Saúde',
  nome: 'Nome', cargo: 'Cargo', funcao: 'Função', unidade: 'Unidade', telefone: 'Telefone',
  envio: 'ID do envio', rascunho: 'ID do rascunho',
  atualizado: 'Atualizado em', etapa: 'Etapa atual (de 8)', progresso: 'Progresso (%)', protocoloEnvio: 'Protocolo do envio'
};
var CONTATO = ['nome', 'cargo', 'funcao', 'unidade', 'telefone'];
var PESSOA_COL = { 68: 'nome', 69: 'cargo', 70: 'funcao', 71: 'unidade', 72: 'telefone' };

// Perguntas com coluna propria (1 e 2 ja estao em Municipio e Regiao de Saude).
function perguntasPlanilha_() {
  return CATALOGO.PERGUNTAS_IDS.filter(function (n) { return n !== 1 && n !== 2; });
}
function colunasRespostas_() {
  return [COL.protocolo, COL.recebido, COL.situacao, COL.municipio, COL.regiao, COL.nome, COL.cargo, COL.funcao,
    COL.unidade, COL.telefone, COL.envio, COL.rascunho]
    .concat(perguntasPlanilha_().map(function (n) { return CATALOGO.rotuloColuna(n); }));
}
function colunasAndamento_() {
  return [COL.rascunho, COL.atualizado, COL.situacao, COL.municipio, COL.regiao, COL.nome, COL.cargo, COL.funcao,
    COL.unidade, COL.telefone, COL.etapa, COL.progresso, COL.protocoloEnvio];
}

// ---- acesso a planilha -------------------------------------------------
var planilhaAtual_ = null;
function planilha_() {
  if (planilhaAtual_) return planilhaAtual_;
  var id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  planilhaAtual_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!planilhaAtual_) throw new Error('Planilha não configurada: rode configurar() no editor do Apps Script.');
  return planilhaAtual_;
}
// Devolve a aba (criando e formatando se faltar) e o mapa titulo -> indice.
function aba_(nome, colunas) {
  var ss = planilha_(), aba = ss.getSheetByName(nome);
  if (!aba) {
    aba = ss.insertSheet(nome);
    formatarAba_(aba, colunas, nome === ABA_RESPOSTAS);
  }
  return { aba: aba, mapa: garantirColunas_(aba, colunas) };
}
// Acrescenta no fim os titulos que faltarem. mapa._n = total de colunas lidas.
function garantirColunas_(aba, colunas) {
  var n = aba.getLastColumn();
  var atual = n ? aba.getRange(1, 1, 1, n).getDisplayValues()[0].map(function (t) { return String(t).trim(); }) : [];
  var faltam = colunas.filter(function (t) { return atual.indexOf(t) < 0; });
  if (faltam.length) {
    var total = atual.length + faltam.length;
    if (aba.getMaxColumns() < total) aba.insertColumnsAfter(aba.getMaxColumns(), total - aba.getMaxColumns());
    aba.getRange(1, atual.length + 1, 1, faltam.length).setValues([faltam]);
    atual = atual.concat(faltam);
  }
  var mapa = { _n: atual.length };
  atual.forEach(function (t, i) { if (t && !(t in mapa)) mapa[t] = i; });
  return mapa;
}
function lerTabela_(aba, mapa) {
  var ultima = aba.getLastRow();
  return ultima < 2 ? [] : aba.getRange(2, 1, ultima - 1, mapa._n).getValues();
}
// Numero da linha (2 em diante) cujo valor na coluna `titulo` e `valor`, ou 0.
function acharLinha_(aba, mapa, titulo, valor) {
  var ultima = aba.getLastRow();
  if (ultima < 2 || !(titulo in mapa)) return 0;
  var col = aba.getRange(2, mapa[titulo] + 1, ultima - 1, 1).getValues();
  for (var i = col.length - 1; i >= 0; i--) if (String(col[i][0]) === valor) return i + 2;
  return 0;
}
function gravarLinha_(aba, linha, valores) {
  if (linha) aba.getRange(linha, 1, 1, valores.length).setValues([valores]);
  else aba.appendRow(valores);
}
function linhaVazia_(mapa) { var l = []; for (var i = 0; i < mapa._n; i++) l.push(''); return l; }
function por_(linha, mapa, titulo, valor) { if (titulo in mapa) linha[mapa[titulo]] = valor; }
function cel_(linha, mapa, titulo) { return titulo in mapa ? linha[mapa[titulo]] : ''; }

// ---- valores ---------------------------------------------------------------
// Texto livre vai com apostrofo: a planilha guarda como texto e nunca o
// interpreta como formula, numero ou data. O apostrofo nao aparece na celula.
function txt_(v) { v = v == null ? '' : String(v).trim(); return v ? "'" + v : ''; }
function curto_(v) { return typeof v === 'string' ? v.trim().slice(0, 150) : ''; }
function inteiro_(v, min, max) { return Math.min(max, Math.max(min, Math.round(Number(v)) || 0)); }
function idValido_(v) { return typeof v === 'string' && /^[\w-]{8,64}$/.test(v) ? v : ''; }
function ehData_(v) { return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime()); }
function iso_(v) { return ehData_(v) ? v.toISOString() : (v == null ? '' : String(v)); }
function texto_(v) { return v == null ? '' : String(v); }
function valorCelula_(n, a) {
  if (CATALOGO.naoSeAplica(n, a)) return CATALOGO.NAO_SE_APLICA;
  var v = a[n];
  if (v == null || v === '') return '';
  if (n === 5) return Number(String(v).replace(',', '.'));
  if (n === 7) return Number(v);
  return txt_(v);
}

// ---- envio final -----------------------------------------------------------
function receberEnvio_(corpo) {
  var envioId = idValido_(corpo.envioId), rascunho = idValido_(corpo.rascunho);
  if (!envioId) return { ok: false, erro: 'Envio sem identificação. Recarregue a página e tente de novo.' };
  var v = CATALOGO.validarEnvio(corpo.respostas);
  if (!v.ok) return { ok: false, erro: v.campo ? 'Confira "' + v.rotulo + '": ' + v.erro : v.erro };
  var a = v.respostas, teste = corpo.teste === true;

  var trava = LockService.getScriptLock();
  if (!trava.tryLock(25000)) return { ok: false, erro: 'O servidor está ocupado. Tente de novo em instantes.' };
  try {
    var t = aba_(ABA_RESPOSTAS, colunasRespostas_()), aba = t.aba, mapa = t.mapa;
    var linhas = lerTabela_(aba, mapa);
    // Mesmo envio chegando de novo (internet instavel): devolve o protocolo ja dado.
    for (var i = 0; i < linhas.length; i++) {
      if (texto_(cel_(linhas[i], mapa, COL.envio)) === envioId) {
        return { ok: true, protocolo: texto_(cel_(linhas[i], mapa, COL.protocolo)), recebidoEm: iso_(cel_(linhas[i], mapa, COL.recebido)), repetido: true };
      }
    }
    if (!teste) {
      for (var j = 0; j < linhas.length; j++) {
        if (cel_(linhas[j], mapa, COL.municipio) === a[1] && cel_(linhas[j], mapa, COL.situacao) === SITUACAO.vigente) {
          aba.getRange(j + 2, mapa[COL.situacao] + 1).setValue(SITUACAO.substituida);
        }
      }
    }
    var agora = new Date();
    var protocolo = teste ? 'TESTE-' + Utilities.getUuid().slice(0, 6).toUpperCase() : proximoProtocolo_(linhas, mapa);
    var linha = linhaVazia_(mapa);
    por_(linha, mapa, COL.protocolo, protocolo);
    por_(linha, mapa, COL.recebido, agora);
    por_(linha, mapa, COL.situacao, teste ? SITUACAO.teste : SITUACAO.vigente);
    por_(linha, mapa, COL.municipio, txt_(a[1]));
    por_(linha, mapa, COL.regiao, txt_(a[2]));
    Object.keys(PESSOA_COL).forEach(function (n) { por_(linha, mapa, COL[PESSOA_COL[n]], txt_(a[n])); });
    por_(linha, mapa, COL.envio, txt_(envioId));
    por_(linha, mapa, COL.rascunho, txt_(rascunho));
    perguntasPlanilha_().forEach(function (n) { por_(linha, mapa, CATALOGO.rotuloColuna(n), valorCelula_(n, a)); });
    aba.appendRow(linha);
    marcarAndamentoEnviado_(rascunho, a, protocolo, agora, teste);
    SpreadsheetApp.flush();
    return { ok: true, protocolo: protocolo, recebidoEm: agora.toISOString() };
  } finally {
    trava.releaseLock();
  }
}
// CAF-0001, CAF-0002... O contador fica nas propriedades do script, mas o
// maior protocolo ja gravado tambem conta (o contador nunca volta atras).
function proximoProtocolo_(linhas, mapa) {
  var props = PropertiesService.getScriptProperties();
  var n = Number(props.getProperty('SEQ_PROTOCOLO')) || 0;
  linhas.forEach(function (l) {
    var m = /^CAF-(\d+)$/.exec(texto_(cel_(l, mapa, COL.protocolo)));
    if (m && Number(m[1]) > n) n = Number(m[1]);
  });
  n += 1;
  props.setProperty('SEQ_PROTOCOLO', String(n));
  return 'CAF-' + (n < 10000 ? ('000' + n).slice(-4) : String(n));
}

// ---- andamento -------------------------------------------------------------
function valoresAndamento_(mapa, d) {
  var l = linhaVazia_(mapa);
  por_(l, mapa, COL.rascunho, txt_(d.rascunho));
  por_(l, mapa, COL.atualizado, d.atualizado);
  por_(l, mapa, COL.situacao, d.situacao);
  por_(l, mapa, COL.municipio, txt_(d.municipio));
  por_(l, mapa, COL.regiao, txt_(d.regiao));
  CONTATO.forEach(function (k) { por_(l, mapa, COL[k], txt_(d[k])); });
  por_(l, mapa, COL.etapa, d.etapa);
  por_(l, mapa, COL.progresso, d.progresso);
  por_(l, mapa, COL.protocoloEnvio, d.protocolo || '');
  return l;
}
function registrarAndamento_(corpo) {
  var rascunho = idValido_(corpo.rascunho), municipio = CATALOGO.municipioOficial(corpo.municipio);
  if (!rascunho || !municipio) return { ok: false, erro: 'Andamento incompleto.' };
  var etapa = inteiro_(corpo.etapa, 1, 8), teste = corpo.teste === true;

  var trava = LockService.getScriptLock();
  if (!trava.tryLock(10000)) return { ok: false, erro: 'O servidor está ocupado.' };
  try {
    var t = aba_(ABA_ANDAMENTO, colunasAndamento_()), aba = t.aba, mapa = t.mapa;
    var linha = acharLinha_(aba, mapa, COL.rascunho, rascunho);
    var anterior = linha ? aba.getRange(linha, 1, 1, mapa._n).getValues()[0] : null;
    // Aviso atrasado da tela de revisao chegando depois do envio: ignora.
    if (anterior && cel_(anterior, mapa, COL.situacao) === SITUACAO.enviado && etapa === 8) return { ok: true };
    gravarLinha_(aba, linha, valoresAndamento_(mapa, {
      rascunho: rascunho, atualizado: new Date(), situacao: teste ? SITUACAO.teste : SITUACAO.preenchendo,
      municipio: municipio, regiao: curto_(corpo.regiao), nome: curto_(corpo.nome), cargo: curto_(corpo.cargo),
      funcao: curto_(corpo.funcao), unidade: curto_(corpo.unidade), telefone: CATALOGO.formatarTelefone(curto_(corpo.telefone)),
      etapa: etapa, progresso: inteiro_(corpo.progresso, 0, 100),
      protocolo: anterior ? texto_(cel_(anterior, mapa, COL.protocoloEnvio)) : ''
    }));
    return { ok: true };
  } finally {
    trava.releaseLock();
  }
}
// Chamado dentro da trava do envio.
function marcarAndamentoEnviado_(rascunho, a, protocolo, agora, teste) {
  var t = aba_(ABA_ANDAMENTO, colunasAndamento_());
  var linha = rascunho ? acharLinha_(t.aba, t.mapa, COL.rascunho, rascunho) : 0;
  gravarLinha_(t.aba, linha, valoresAndamento_(t.mapa, {
    rascunho: rascunho, atualizado: agora, situacao: teste ? SITUACAO.teste : SITUACAO.enviado,
    municipio: a[1], regiao: a[2], nome: a[68], cargo: a[69], funcao: a[70], unidade: a[71], telefone: a[72],
    etapa: 8, progresso: 100, protocolo: protocolo
  }));
}

// ---- leitura para o painel -------------------------------------------------
function lerDados_() {
  return { ok: true, geradoEm: new Date().toISOString(), respostas: lerRespostas_(), andamento: lerAndamento_() };
}
function contato_(l, mapa, obj) {
  obj.municipio = texto_(cel_(l, mapa, COL.municipio));
  obj.regiao = texto_(cel_(l, mapa, COL.regiao));
  CONTATO.forEach(function (k) { obj[k] = texto_(cel_(l, mapa, COL[k])); });
  return obj;
}
function lerRespostas_() {
  var t = aba_(ABA_RESPOSTAS, colunasRespostas_()), mapa = t.mapa;
  var qs = perguntasPlanilha_().map(function (n) { return [n, CATALOGO.rotuloColuna(n)]; });
  return lerTabela_(t.aba, mapa).filter(function (l) {
    var s = cel_(l, mapa, COL.situacao);
    return (s === SITUACAO.vigente || s === SITUACAO.substituida) && cel_(l, mapa, COL.municipio) !== '';
  }).map(function (l) {
    var r = {};
    qs.forEach(function (q) {
      var v = cel_(l, mapa, q[1]);
      if (v !== '' && v != null) r[q[0]] = typeof v === 'number' ? v : texto_(v);
    });
    return contato_(l, mapa, {
      protocolo: texto_(cel_(l, mapa, COL.protocolo)), recebidoEm: iso_(cel_(l, mapa, COL.recebido)),
      situacao: cel_(l, mapa, COL.situacao), respostas: r
    });
  });
}
function lerAndamento_() {
  var t = aba_(ABA_ANDAMENTO, colunasAndamento_()), mapa = t.mapa;
  return lerTabela_(t.aba, mapa).filter(function (l) {
    var s = cel_(l, mapa, COL.situacao);
    return (s === SITUACAO.preenchendo || s === SITUACAO.enviado) && cel_(l, mapa, COL.municipio) !== '';
  }).map(function (l) {
    return contato_(l, mapa, {
      atualizadoEm: iso_(cel_(l, mapa, COL.atualizado)), situacao: cel_(l, mapa, COL.situacao),
      etapa: Number(cel_(l, mapa, COL.etapa)) || 0, progresso: Number(cel_(l, mapa, COL.progresso)) || 0,
      protocolo: texto_(cel_(l, mapa, COL.protocoloEnvio))
    });
  });
}

// ---- manutencao ------------------------------------------------------------
// Apaga as linhas marcadas "Teste" nas duas abas (usado pelo teste de ponta a ponta).
function limparTestes_() {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(25000)) return { ok: false, erro: 'O servidor está ocupado.' };
  try {
    var removidas = 0;
    [[ABA_RESPOSTAS, colunasRespostas_()], [ABA_ANDAMENTO, colunasAndamento_()]].forEach(function (x) {
      var t = aba_(x[0], x[1]), linhas = lerTabela_(t.aba, t.mapa);
      for (var i = linhas.length - 1; i >= 0; i--) {
        if (cel_(linhas[i], t.mapa, COL.situacao) === SITUACAO.teste) { t.aba.deleteRow(i + 2); removidas++; }
      }
    });
    SpreadsheetApp.flush();
    return { ok: true, removidas: removidas };
  } finally {
    trava.releaseLock();
  }
}
