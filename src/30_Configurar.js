/*
 * 30_Configurar.js - preparo da planilha.
 *
 * Rode configurar() UMA VEZ e autorize o acesso: pelo menu da planilha
 * (Avaliação CAF > Autorizar e configurar) ou no editor do Apps Script
 * (selecione "configurar" e clique em Executar). Isso libera o Web App para
 * gravar nesta planilha. Rodar de novo e seguro: so reaplica a formatacao.
 */
var NOME_PLANILHA = 'Avaliação das CAFs municipais — Respostas';
var COR_CABECALHO = '#0d5759';
var AVISO_TITULOS = 'Títulos usados pelo formulário: não renomeie';

// Menu na planilha, para autorizar e configurar sem abrir o editor.
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Avaliação CAF').addItem('Autorizar e configurar', 'configurar').addToUi();
}

function configurar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Abra o script pela planilha (Extensões > Apps Script) e rode de novo.');
  PropertiesService.getScriptProperties().setProperty('PLANILHA_ID', ss.getId());
  if (ss.getName() !== NOME_PLANILHA) ss.rename(NOME_PLANILHA);
  ss.setSpreadsheetTimeZone('America/Belem');
  ss.setSpreadsheetLocale('pt_BR');
  segredo_();

  var respostas = ss.getSheetByName(ABA_RESPOSTAS);
  if (!respostas) {
    // Reaproveita a aba vazia que vem com a planilha nova ("Página1").
    var vazia = ss.getSheets().filter(function (s) { return s.getLastRow() === 0 && s.getName() !== ABA_ANDAMENTO; })[0];
    respostas = vazia ? vazia.setName(ABA_RESPOSTAS) : ss.insertSheet(ABA_RESPOSTAS);
  }
  formatarAba_(respostas, colunasRespostas_(), true);
  var andamento = ss.getSheetByName(ABA_ANDAMENTO) || ss.insertSheet(ABA_ANDAMENTO);
  formatarAba_(andamento, colunasAndamento_(), false);
  ss.setActiveSheet(respostas);
  ss.moveActiveSheet(1);
  ss.toast('Planilha pronta. O formulário já pode gravar respostas.', 'Avaliação CAF', 10);
  console.log('Planilha pronta: ' + ss.getUrl());
}

function formatarAba_(aba, colunas, ehRespostas) {
  var mapa = garantirColunas_(aba, colunas), n = mapa._n, linhas = aba.getMaxRows() - 1;
  var cab = aba.getRange(1, 1, 1, n);
  cab.setFontWeight('bold').setFontColor('#ffffff').setBackground(COR_CABECALHO).setVerticalAlignment('middle').setWrap(true);
  aba.setFrozenRows(1);
  aba.setFrozenColumns(4);
  aba.setRowHeight(1, ehRespostas ? 96 : 44);

  var larguras = {
    'Protocolo': 95, 'Recebido em': 140, 'Situação': 110, 'Município': 170, 'Região de Saúde': 140, 'Nome': 210,
    'Cargo': 150, 'Função': 170, 'Unidade': 210, 'Telefone': 130, 'ID do envio': 110, 'ID do rascunho': 110,
    'Atualizado em': 140, 'Etapa atual (de 8)': 90, 'Progresso (%)': 90, 'Protocolo do envio': 110
  };
  Object.keys(mapa).forEach(function (t) { if (t !== '_n') aba.setColumnWidth(mapa[t] + 1, larguras[t] || 230); });

  var coluna = function (titulo) { return titulo in mapa ? aba.getRange(2, mapa[titulo] + 1, linhas, 1) : null; };
  [COL.recebido, COL.atualizado].forEach(function (t) { var r = coluna(t); if (r) r.setNumberFormat('dd/MM/yyyy HH:mm:ss'); });
  [COL.envio, COL.rascunho].forEach(function (t) { var r = coluna(t); if (r) r.setFontColor('#7a8c93'); });
  if (ehRespostas) {
    var area = coluna(CATALOGO.rotuloColuna(5)), equipe = coluna(CATALOGO.rotuloColuna(7));
    if (area) area.setNumberFormat('#,##0.0');
    if (equipe) equipe.setNumberFormat('0');
  }
  aba.getRange(2, 1, linhas, n).setVerticalAlignment('top');

  // Cores da coluna Situacao (substitui as regras antigas dessa coluna).
  var sit = coluna(COL.situacao);
  if (sit) {
    var regras = aba.getConditionalFormatRules().filter(function (r) {
      return !r.getRanges().some(function (g) { return g.getColumn() === sit.getColumn(); });
    });
    [['Vigente', '#ddf3e1', '#14532d'], ['Enviado', '#ddf3e1', '#14532d'], ['Preenchendo', '#fff1cc', '#5c4300'],
      ['Substituída', '#eef1f2', '#5b6f78'], ['Teste', '#efe7fb', '#5b2a86']].forEach(function (x) {
      regras.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(x[0]).setBackground(x[1]).setFontColor(x[2]).setRanges([sit]).build());
    });
    aba.setConditionalFormatRules(regras);
  }

  aba.getBandings().forEach(function (b) { b.remove(); });
  aba.getRange(1, 1, aba.getMaxRows(), n).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, true, false)
    .setHeaderRowColor(COR_CABECALHO).setFirstRowColor('#ffffff').setSecondRowColor('#f6fafa');

  // Aviso (sem bloquear) se alguem tentar editar os titulos.
  aba.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) { if (p.getDescription() === AVISO_TITULOS) p.remove(); });
  cab.protect().setDescription(AVISO_TITULOS).setWarningOnly(true);
}
