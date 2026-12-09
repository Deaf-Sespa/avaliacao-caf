// GERADO por scripts/sincronizar.js a partir de docs/js/catalogo.js. Nao edite aqui.
/*
 * catalogo.js - perguntas, opcoes, municipios e regras de validacao da
 * Avaliacao das CAFs municipais.
 *
 * FONTE UNICA. Este arquivo roda em tres lugares:
 *   - no navegador: docs/index.html (formulario) e docs/painel.html (painel);
 *   - no Apps Script: src/Catalogo.js e uma copia gerada por `npm run build`,
 *     usada para validar cada envio no servidor com as mesmas regras;
 *   - no Node: tests/ e scripts/senha.js.
 * Edite somente aqui. Depois rode `npm run build` (ou `npm run implantar`).
 *
 * Mantido em JavaScript simples (sem ?. nem ??) para rodar igual nos tres.
 */
var CATALOGO = (function () {
  'use strict';

  var Q = {
    1: 'Município',
    2: 'Região de Saúde',
    3: 'População do município',
    4: 'A CAF é:',
    5: 'Área aproximada da CAF:',
    6: 'Possui farmacêutico responsável?',
    7: 'Número de profissionais que atuam na CAF:',
    8: 'A estrutura física da CAF apresenta condições adequadas para o armazenamento dos medicamentos?',
    9: 'A área de armazenamento possui proteção contra incidência direta de luz solar?',
    10: 'O teto e as paredes apresentam condições adequadas de conservação?',
    11: 'Existem medidas para reduzir a transferência de calor do ambiente externo para a área de armazenamento?',
    12: 'Os medicamentos permanecem afastados do piso, paredes e teto?',
    13: 'A CAF apresenta boa circulação de ar?',
    14: 'Existem problemas de infiltração ou goteiras?',
    15: 'A CAF apresenta risco de entrada de água durante chuvas intensas?',
    16: 'A localização da CAF apresenta risco de alagamento ou inundação?',
    17: 'A área de recebimento e expedição protege os medicamentos contra exposição ao sol, chuva e calor?',
    18: 'A temperatura da CAF é monitorada regularmente?',
    19: 'A CAF possui equipamentos adequados para monitoramento da temperatura?',
    20: 'Os equipamentos de monitoramento estão calibrados ou possuem comprovação de confiabilidade?',
    21: 'O monitoramento ocorre nos períodos de maior temperatura do dia?',
    22: 'Existe registro histórico das temperaturas?',
    23: 'Os registros são mantidos pelo período estabelecido nos procedimentos da CAF?',
    24: 'A CAF realiza monitoramento da umidade relativa do ar quando necessário em função dos produtos armazenados?',
    25: 'Existem limites de alerta definidos para temperatura?',
    26: 'Existe procedimento estabelecido para situações de temperatura fora dos limites especificados?',
    27: 'A equipe sabe quais medidas devem ser adotadas quando ocorre uma excursão de temperatura?',
    28: 'A CAF já enfrentou situações em que a temperatura interna ultrapassou os limites estabelecidos para os medicamentos armazenados?',
    29: 'O sistema de climatização consegue manter condições adequadas durante períodos de calor extremo?',
    30: 'A CAF possui climatização dimensionada para as características climáticas do município?',
    31: 'Existe sistema alternativo em caso de falha do ar-condicionado?',
    32: 'Existe monitoramento reforçado durante ondas de calor?',
    33: 'A CAF recebe informações ou alertas meteorológicos que possam subsidiar ações preventivas?',
    34: 'Existe protocolo específico para períodos de calor extremo?',
    37: 'A CAF possui gerador de emergência?',
    38: 'O gerador possui capacidade para manter os equipamentos essenciais de armazenamento?',
    39: 'Existe nobreak ou fonte alternativa para equipamentos de monitoramento?',
    40: 'Existe protocolo para interrupções prolongadas de energia?',
    41: 'Existe local alternativo para transferência dos medicamentos em caso de falha prolongada da climatização?',
    42: 'A CAF armazena medicamentos que necessitam de refrigeração?',
    43: 'Os equipamentos de refrigeração são exclusivos para medicamentos?',
    44: 'Existe monitoramento contínuo da temperatura?',
    45: 'Existe sistema de alarme para temperaturas fora da faixa?',
    46: 'Existe fonte alternativa de energia?',
    47: 'Existe equipamento de refrigeração reserva?',
    48: 'Existe plano para transferência dos medicamentos em caso de falha do equipamento?',
    49: 'Existe procedimento para avaliação dos medicamentos após excursão de temperatura?',
    50: 'O município já sofreu eventos de chuvas intensas nos últimos cinco anos?',
    51: 'A CAF já sofreu entrada de água ou alagamento?',
    52: 'Já houve perda ou dano de medicamentos devido a água ou umidade?',
    53: 'Os medicamentos estão armazenados em altura suficiente para proteção contra eventual entrada de água?',
    54: 'Existem barreiras ou medidas estruturais para impedir a entrada de água?',
    55: 'Existe procedimento para retirada/proteção dos medicamentos antes ou durante eventos de chuva intensa?',
    56: 'Existe local alternativo para armazenamento em caso de inundação da CAF?',
    57: 'A Assistência Farmacêutica possui plano de contingência para eventos climáticos extremos?',
    58: 'O plano contempla ondas de calor?',
    59: 'Contempla interrupção de energia?',
    60: 'Contempla falha de equipamentos de refrigeração?',
    61: 'Contempla chuvas intensas?',
    62: 'Contempla alagamentos/inundações?',
    63: 'Contempla interrupção do transporte e abastecimento?',
    64: 'Define responsabilidades dos profissionais?',
    65: 'Define medicamentos prioritários para proteção?',
    66: 'Define local alternativo para armazenamento?',
    67: 'O plano já foi testado por meio de simulação ou exercício?'
  };

  // Municipio -> Regiao de Saude (144 municipios, 13 regioes).
  var GEO = {
    'Ananindeua': 'Metropolitana I', 'Belém': 'Metropolitana I', 'Benevides': 'Metropolitana I',
    'Marituba': 'Metropolitana I', 'Santa Bárbara do Pará': 'Metropolitana I',
    'Afuá': 'Marajó I', 'Cachoeira do Arari': 'Marajó I', 'Chaves': 'Marajó I', 'Muaná': 'Marajó I',
    'Ponta de Pedras': 'Marajó I', 'Salvaterra': 'Marajó I', 'Santa Cruz do Arari': 'Marajó I',
    'São Sebastião da Boa Vista': 'Marajó I', 'Soure': 'Marajó I',
    'Anajás': 'Marajó II', 'Bagre': 'Marajó II', 'Breves': 'Marajó II', 'Curralinho': 'Marajó II',
    'Gurupá': 'Marajó II', 'Melgaço': 'Marajó II', 'Portel': 'Marajó II',
    'Abaetetuba': 'Tocantins', 'Barcarena': 'Tocantins', 'Igarapé-Miri': 'Tocantins', 'Moju': 'Tocantins',
    'Baião': 'Tocantins', 'Cametá': 'Tocantins', 'Limoeiro do Ajuru': 'Tocantins', 'Mocajuba': 'Tocantins',
    'Oeiras do Pará': 'Tocantins',
    'Acará': 'Metropolitana II', 'Bujaru': 'Metropolitana II', 'Colares': 'Metropolitana II',
    'Concórdia do Pará': 'Metropolitana II', 'Santa Isabel do Pará': 'Metropolitana II',
    'Santo Antônio do Tauá': 'Metropolitana II', 'São Caetano de Odivelas': 'Metropolitana II',
    'Tomé-Açu': 'Metropolitana II', 'Vigia': 'Metropolitana II',
    'Castanhal': 'Metropolitana III', 'Curuçá': 'Metropolitana III', 'Igarapé-Açu': 'Metropolitana III',
    'Inhangapi': 'Metropolitana III', 'Magalhães Barata': 'Metropolitana III', 'Maracanã': 'Metropolitana III',
    'Marapanim': 'Metropolitana III', 'São Domingos do Capim': 'Metropolitana III',
    'São Francisco do Pará': 'Metropolitana III', 'São João da Ponta': 'Metropolitana III',
    'Terra Alta': 'Metropolitana III', 'Aurora do Pará': 'Metropolitana III', 'Capitão Poço': 'Metropolitana III',
    'Garrafão do Norte': 'Metropolitana III', 'Ipixuna do Pará': 'Metropolitana III', 'Irituia': 'Metropolitana III',
    'Mãe do Rio': 'Metropolitana III', 'Nova Esperança do Piriá': 'Metropolitana III',
    'Paragominas': 'Metropolitana III', 'Santa Maria do Pará': 'Metropolitana III',
    'São Miguel do Guamá': 'Metropolitana III', 'Ulianópolis': 'Metropolitana III',
    'Augusto Corrêa': 'Rio Caetés', 'Bonito': 'Rio Caetés', 'Bragança': 'Rio Caetés',
    'Cachoeira do Piriá': 'Rio Caetés', 'Capanema': 'Rio Caetés', 'Nova Timboteua': 'Rio Caetés',
    'Ourém': 'Rio Caetés', 'Peixe-Boi': 'Rio Caetés', 'Primavera': 'Rio Caetés', 'Quatipuru': 'Rio Caetés',
    'Salinópolis': 'Rio Caetés', 'Santa Luzia do Pará': 'Rio Caetés', 'Santarém Novo': 'Rio Caetés',
    'São João de Pirabas': 'Rio Caetés', 'Tracuateua': 'Rio Caetés', 'Viseu': 'Rio Caetés',
    'Almeirim': 'Baixo Amazonas', 'Belterra': 'Baixo Amazonas', 'Curuá': 'Baixo Amazonas',
    'Faro': 'Baixo Amazonas', 'Juruti': 'Baixo Amazonas', 'Mojuí dos Campos': 'Baixo Amazonas',
    'Monte Alegre': 'Baixo Amazonas', 'Óbidos': 'Baixo Amazonas', 'Oriximiná': 'Baixo Amazonas',
    'Placas': 'Baixo Amazonas', 'Prainha': 'Baixo Amazonas', 'Santarém': 'Baixo Amazonas',
    'Terra Santa': 'Baixo Amazonas', 'Alenquer': 'Baixo Amazonas',
    'Aveiro': 'Tapajós', 'Itaituba': 'Tapajós', 'Jacareacanga': 'Tapajós', 'Novo Progresso': 'Tapajós',
    'Rurópolis': 'Tapajós', 'Trairão': 'Tapajós',
    'Altamira': 'Xingu', 'Anapu': 'Xingu', 'Brasil Novo': 'Xingu', 'Medicilândia': 'Xingu',
    'Pacajá': 'Xingu', 'Porto de Moz': 'Xingu', 'Senador José Porfírio': 'Xingu', 'Uruará': 'Xingu',
    'Vitória do Xingu': 'Xingu',
    'Abel Figueiredo': 'Carajás', 'Bom Jesus do Tocantins': 'Carajás', 'Brejo Grande do Araguaia': 'Carajás',
    'Canaã dos Carajás': 'Carajás', 'Curionópolis': 'Carajás', 'Dom Eliseu': 'Carajás',
    'Eldorado dos Carajás': 'Carajás', 'Itupiranga': 'Carajás', 'Marabá': 'Carajás', 'Nova Ipixuna': 'Carajás',
    'Palestina do Pará': 'Carajás', 'Parauapebas': 'Carajás', 'Piçarra': 'Carajás',
    'Rondon do Pará': 'Carajás', 'São Domingos do Araguaia': 'Carajás', 'São Geraldo do Araguaia': 'Carajás',
    'São João do Araguaia': 'Carajás',
    'Breu Branco': 'Lago de Tucuruí', 'Goianésia do Pará': 'Lago de Tucuruí', 'Jacundá': 'Lago de Tucuruí',
    'Novo Repartimento': 'Lago de Tucuruí', 'Tailândia': 'Lago de Tucuruí', 'Tucuruí': 'Lago de Tucuruí',
    'Água Azul do Norte': 'Araguaia', 'Bannach': 'Araguaia', 'Conceição do Araguaia': 'Araguaia',
    'Cumaru do Norte': 'Araguaia', 'Floresta do Araguaia': 'Araguaia', 'Ourilândia do Norte': 'Araguaia',
    "Pau D'Arco": 'Araguaia', 'Redenção': 'Araguaia', 'Rio Maria': 'Araguaia',
    'Santa Maria das Barreiras': 'Araguaia', 'Santana do Araguaia': 'Araguaia',
    'São Félix do Xingu': 'Araguaia', 'Sapucaia': 'Araguaia', 'Tucumã': 'Araguaia', 'Xinguara': 'Araguaia'
  };

  var ORG = ['GOVERNO DO ESTADO DO PARÁ', 'SECRETARIA ESTADUAL DE SAÚDE DO PARÁ', 'DEPARTAMENTO ESTADUAL DE ASSISTÊNCIA FARMACÊUTICA'];
  var FONTE_REGIOES = 'https://www.saude.pa.gov.br/wp-content/uploads/2025/01/PLANO-DE-ANTECAO-ONCOLOGICA-DO-ESTADO-DO-PARA-1.pdf#page=104';

  // Identificacao de quem responde: id -> [chave, rotulo, exemplo].
  // A numeracao 1-67 do instrumento original e preservada; 68+ sao internos.
  var PESSOA = {
    68: ['nome', 'Nome completo', 'Seu nome completo'],
    69: ['cargo', 'Cargo', 'Ex.: farmacêutico'],
    70: ['funcao', 'Função exercida', 'Ex.: coordenação da CAF'],
    71: ['unidade', 'Unidade de atuação', 'Ex.: Central de Abastecimento Farmacêutico Municipal'],
    72: ['telefone', 'Telefone para contato (WhatsApp)', '(91) 98888-7777']
  };
  var PESSOA_IDS = Object.keys(PESSOA).map(Number);

  // Etapas: [titulo, icone, descricao, [paginas de perguntas]].
  var ETAPAS = [
    ['Respondente e CAF', 'pin', 'Informe o município, a região de saúde e o perfil da central.', [PESSOA_IDS, [1, 2, 3], [4, 5, 6, 7]]],
    ['Infraestrutura física', 'building', 'Considere as condições atuais dos ambientes de armazenamento, recebimento e expedição.', [[8, 9, 10], [11, 12, 13], [14, 15, 16, 17]]],
    ['Temperatura e umidade', 'thermo', 'Informe como a central monitora, registra e responde às condições ambientais.', [[18, 19, 20], [21, 22, 23, 24], [25, 26, 27]]],
    ['Ondas de calor', 'sun', 'Descreva a experiência da central e o preparo da equipe para períodos de calor extremo.', [[28, 29, 30], [31, 32, 33, 34]]],
    ['Energia elétrica', 'bolt', 'Informe os recursos disponíveis em caso de interrupção de energia ou falha de climatização.', [[37, 38, 39], [40, 41]]],
    ['Medicamentos termolábeis', 'snow', 'Considere os medicamentos que precisam ser mantidos sob refrigeração.', [[42], [43, 44, 45], [46, 47, 48, 49]]],
    ['Chuvas e alagamentos', 'rain', 'Avalie o histórico de ocorrências e as medidas de proteção da central.', [[50, 51, 52], [53, 54, 55, 56]]],
    ['Plano de contingência', 'shield', 'Informe a situação do plano municipal e as medidas que ele contempla.', [[57], [58, 59, 60, 61], [62, 63, 64], [65, 66, 67]]]
  ];

  var TODOS = [];
  ETAPAS.forEach(function (e) { e[3].forEach(function (pag) { pag.forEach(function (n) { TODOS.push(n); }); }); });
  var PERGUNTAS_IDS = Object.keys(Q).map(Number);

  var POP = ['Até 10 mil', '10.001 a 50 mil', '50.001 a 100 mil', '100.001 a 500 mil', 'Acima de 500 mil'];
  var OPCOES = {
    3: POP,
    4: ['Própria', 'Alugada', 'Compartilhada com outro serviço', 'Outro'],
    28: ['Nunca', 'Raramente', 'Algumas vezes', 'Frequentemente'],
    57: ['Sim, atualizado', 'Sim, mas desatualizado', 'Em elaboração', 'Não possui']
  };
  var SIM_NAO = ['Sim', 'Não'];
  var TEXTO = [1, 2, 5, 7].concat(PESSOA_IDS);
  var ROTULO_CURTO = { 4: 'Tipo de ocupação da CAF', 5: 'Área aproximada da CAF', 7: 'Número de profissionais que atuam na CAF' };
  var NAO_SE_APLICA = 'Não se aplica';

  function texto(v) { return v == null ? '' : String(v); }
  function norm(v) {
    return texto(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim();
  }
  function compararPt(a, b) { return a.localeCompare(b, 'pt-BR'); }
  function pad2(n) { return ('0' + n).slice(-2); }

  var MUNICIPIOS = Object.keys(GEO).sort(compararPt);
  var REGIOES = MUNICIPIOS.map(function (m) { return GEO[m]; })
    .filter(function (r, i, lista) { return lista.indexOf(r) === i; })
    .sort(compararPt);
  var BUSCA = {};
  MUNICIPIOS.forEach(function (m) { BUSCA[norm(m)] = m; });

  function municipioOficial(v) { return BUSCA[norm(v)] || ''; }
  function regiaoOficial(municipio) { var m = municipioOficial(municipio); return m ? GEO[m] : ''; }

  function presente(n, a) { return typeof a[n] === 'string' && a[n].trim() !== ''; }
  function opcoes(n) { return OPCOES[n] || SIM_NAO; }
  function ehTexto(n) { return TEXTO.indexOf(n) >= 0; }

  // Motivo pelo qual a pergunta n nao se aplica, ou '' se ela se aplica.
  function naoSeAplica(n, a) {
    if (n === 38 && a[37] === 'Não') return 'A CAF não possui gerador de emergência.';
    if (n >= 43 && n <= 49 && a[42] === 'Não') return 'A CAF não armazena medicamentos que necessitam de refrigeração.';
    if (n >= 58 && n <= 67 && a[57] === 'Não possui') return 'A Assistência Farmacêutica não possui plano de contingência.';
    return '';
  }
  // Perguntas que podem ficar como "Nao se aplica".
  function podeNaoSeAplicar(n) { return n === 38 || (n >= 43 && n <= 49) || (n >= 58 && n <= 67); }

  function digitosTelefone(v) {
    var d = texto(v).replace(/\D/g, '').replace(/^0+/, '');
    if ((d.length === 12 || d.length === 13) && d.slice(0, 2) === '55') d = d.slice(2);
    return d;
  }
  function telefoneValido(v) {
    var d = digitosTelefone(v);
    if (d.length !== 10 && d.length !== 11) return false;
    if (!/^[1-9][1-9]/.test(d)) return false;
    if (d.length === 11) return d.charAt(2) === '9';
    return /[2-5]/.test(d.charAt(2));
  }
  function formatarTelefone(v) {
    var d = digitosTelefone(v);
    if (!telefoneValido(d)) return texto(v).trim();
    var corpo = d.length === 11 ? d.slice(2, 7) + '-' + d.slice(7) : d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + corpo;
  }
  function linkWhatsApp(v) {
    var d = digitosTelefone(v);
    return telefoneValido(d) && d.length === 11 ? 'https://wa.me/55' + d : '';
  }
  function linkTelefone(v) {
    var d = digitosTelefone(v);
    return telefoneValido(d) ? 'tel:+55' + d : '';
  }

  // Mensagem de erro do campo n, ou '' se a resposta e valida.
  function erroCampo(n, a) {
    if (!presente(n, a)) return ehTexto(n) ? 'Preencha este campo para continuar.' : 'Selecione uma opção para continuar.';
    var v = a[n].trim();
    if ((n === 1 || n === 2 || PESSOA[n]) && v.length > 150) return 'Use até 150 caracteres.';
    if (n === 1 && !municipioOficial(v)) return 'Escolha um município do Pará na lista.';
    if (n === 5) {
      var area = Number(v.replace(',', '.'));
      if (!/^\d+([.,]\d+)?$/.test(v) || !isFinite(area) || area <= 0) return 'Informe uma área maior que zero, em m².';
    }
    if (n === 7 && (!/^\d+$/.test(v) || !Number.isSafeInteger(Number(v)))) return 'Informe um número inteiro igual ou maior que zero.';
    if (n === 72 && !telefoneValido(v)) return 'Informe um telefone com DDD. Ex.: (91) 98888-7777.';
    if (!ehTexto(n) && opcoes(n).indexOf(v) < 0) return 'Escolha uma das opções disponíveis.';
    return '';
  }

  // Valida um envio completo (usado pelo servidor). Normaliza municipio e
  // telefone, descarta respostas que nao se aplicam e devolve o primeiro erro.
  function validarEnvio(entrada) {
    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return { ok: false, erro: 'Respostas ausentes.' };
    var a = {};
    TODOS.forEach(function (n) {
      var v = entrada[n];
      if (typeof v === 'number' && isFinite(v)) v = String(v);
      if (typeof v === 'string') a[n] = v.trim().slice(0, 150);
    });
    if (a[1]) a[1] = municipioOficial(a[1]) || a[1];
    if (a[72]) a[72] = formatarTelefone(a[72]);
    TODOS.forEach(function (n) { if (naoSeAplica(n, a)) delete a[n]; });
    for (var i = 0; i < TODOS.length; i++) {
      var n = TODOS[i];
      if (naoSeAplica(n, a)) continue;
      var e = erroCampo(n, a);
      if (e) return { ok: false, campo: n, rotulo: rotulo(n), erro: e };
    }
    return { ok: true, respostas: a };
  }

  function rotulo(n) { return PESSOA[n] ? PESSOA[n][1] : (ROTULO_CURTO[n] || Q[n] || ''); }
  // Titulo da coluna na planilha: "08 · A estrutura fisica..."
  function rotuloColuna(n) {
    if (PESSOA[n]) return PESSOA[n][1];
    var t = ROTULO_CURTO[n] || Q[n];
    if (n === 5) t += ' (m²)';
    return pad2(n) + ' · ' + t;
  }
  function unidade(n) { return n === 5 ? ' m²' : n === 7 ? ' profissionais' : n === 3 ? ' habitantes' : ''; }
  // Indice (0-7) da etapa que contem a pergunta n.
  function etapaDe(n) {
    for (var i = 0; i < ETAPAS.length; i++) {
      for (var j = 0; j < ETAPAS[i][3].length; j++) if (ETAPAS[i][3][j].indexOf(n) >= 0) return i;
    }
    return -1;
  }

  // Login do painel: aceita "Equipe/Teste", "equipe teste", "EQUIPE-TESTE"...
  function normalizarUsuario(v) { return norm(v).replace(/[^a-z0-9]/g, ''); }
  // Senha: diferencia maiusculas, mas aceita com ou sem acento ("gestão" = "gestao").
  function normalizarSenha(v) { return texto(v).normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); }

  return {
    Q: Q, GEO: GEO, ORG: ORG, FONTE_REGIOES: FONTE_REGIOES,
    PESSOA: PESSOA, PESSOA_IDS: PESSOA_IDS, ETAPAS: ETAPAS, TODOS: TODOS, PERGUNTAS_IDS: PERGUNTAS_IDS,
    POP: POP, OPCOES: OPCOES, SIM_NAO: SIM_NAO, TEXTO: TEXTO, NAO_SE_APLICA: NAO_SE_APLICA,
    MUNICIPIOS: MUNICIPIOS, REGIOES: REGIOES,
    norm: norm, pad2: pad2, municipioOficial: municipioOficial, regiaoOficial: regiaoOficial,
    presente: presente, opcoes: opcoes, ehTexto: ehTexto,
    naoSeAplica: naoSeAplica, podeNaoSeAplicar: podeNaoSeAplicar, erroCampo: erroCampo, validarEnvio: validarEnvio,
    rotulo: rotulo, rotuloColuna: rotuloColuna, unidade: unidade, etapaDe: etapaDe,
    digitosTelefone: digitosTelefone, telefoneValido: telefoneValido, formatarTelefone: formatarTelefone,
    linkWhatsApp: linkWhatsApp, linkTelefone: linkTelefone,
    normalizarUsuario: normalizarUsuario, normalizarSenha: normalizarSenha
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CATALOGO;
