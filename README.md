# Avaliação das CAFs municipais · SESPA/DEAF

Formulário de avaliação das Centrais de Abastecimento Farmacêutico (CAF) dos 144 municípios do Pará, com:

- **Formulário** (`docs/index.html`): 8 etapas, rascunho salvo no navegador, envio com protocolo (`CAF-0001`…).
- **Respostas no Google Sheets**: um Web App do Google Apps Script (`src/`) grava cada envio na planilha da equipe.
- **Painel de acompanhamento** (`docs/painel.html`, botão **Entrar** no canto superior direito do formulário): situação por município e por Região de Saúde, gráficos, filtros, contato de quem respondeu e download de tudo em planilha `.xlsx` formatada. O acesso pede o usuário e a senha da equipe.

As páginas são estáticas, publicadas pelo GitHub Pages a partir da pasta `docs/`.

## Como funciona

```
Navegador (GitHub Pages)                 Google Apps Script (Web App)          Google Sheets
formulário ── andamento / enviar ──────▶ doPost ── valida com catalogo.js ──▶ abas Respostas e Andamento
painel ────── entrar / dados ──────────▶ doPost ── confere login e token ──▶ leitura
```

- **Respostas**: um envio por linha. O envio mais recente de cada município fica **Vigente**; os anteriores do mesmo município passam a **Substituída**, então as correções não apagam o histórico.
- **Andamento**: uma linha por rascunho, atualizada a cada etapa (a partir do momento em que a identificação e o município estão preenchidos). É o que o painel usa para mostrar quem está **Em andamento**.
- As regras das perguntas (opções, “não se aplica”, telefone, lista de municípios) ficam em um único arquivo, `docs/js/catalogo.js`, usado pelo formulário, pelo painel e pelo servidor.
- Os títulos das colunas da planilha são usados para localizar os dados: as colunas podem ser reordenadas, mas **os títulos não devem ser renomeados**.

## Estrutura

```
docs/                 site publicado (GitHub Pages)
  index.html          formulário
  painel.html         painel de acompanhamento
  js/catalogo.js      perguntas, municípios e regras (fonte única)
  js/formulario.js    comportamento do formulário
  js/painel.js        painel, gráficos e exportação .xlsx
  js/config.js        endereço do Web App (gerado por npm run build)
  vendor/             ExcelJS 4.4.0 (licença MIT), carregado só ao exportar
src/                  Google Apps Script (enviado com clasp)
  00_Api.js           doGet/doPost e roteamento
  10_Planilha.js      gravação e leitura das abas
  20_Acesso.js        login do painel e token de sessão
  30_Configurar.js    configurar(): prepara e formata a planilha
  Catalogo.js         cópia gerada de docs/js/catalogo.js
  Segredo.js          login do painel (gerado, fora do git)
scripts/              build, envio, implantação, senha e servidor local
tests/                testes (node:test), incluindo a API com planilha simulada
```

## Uso local

Requer Node.js 18 ou mais novo. Não há dependências para instalar.

```bash
npm test          # regras do catálogo e API do Apps Script (planilha simulada)
npm run dev       # serve docs/ em http://localhost:8080
```

## Implantação

Requer o [clasp](https://github.com/google/clasp) instalado (`npm install -g @google/clasp`) e logado na conta Google da equipe com a credencial nomeada definida em `implantacao.json` (`"conta"`):

```bash
clasp login -u <conta>
```

O arquivo `.clasp.json` (com o ID do projeto Apps Script) não é versionado. Para recriá-lo, abra a planilha → **Extensões → Apps Script → Configurações do projeto**, copie o ID do script e crie na raiz:

```json
{ "scriptId": "<ID do script>", "rootDir": "src" }
```

Depois:

```bash
npm run senha -- "<usuário>" "<senha>"   # gera src/Segredo.js (só na primeira vez ou para trocar a senha)
npm run implantar                        # build + envio + nova versão do Web App (a URL não muda)
```

Na primeira implantação, autorize o script com a **conta que implantou** (a dona da planilha):

1. Abra uma janela anônima e entre **somente** com essa conta. Com várias contas abertas, o Google pode autorizar a conta errada.
2. Abra a planilha → **Extensões → Apps Script**, selecione a função **configurar** e clique em **Executar**.
3. Na tela do Google, escolha a conta, clique em **Avançado → Acessar (não seguro)**, marque as caixas de permissão que aparecerem e clique em **Continuar**. O registro de execução termina com “Planilha pronta”.

Isso formata a planilha e libera o Web App para gravar nela. Para conferir, abra o endereço do Web App (`webApp` em `implantacao.json`): deve aparecer `{"ok":true,…}`. Enquanto a conta que implantou não autorizar, o Web App responde **403 “Acesso negado”** e `npm run verificar` falha. O projeto pede uma única permissão (planilhas), fixada em `src/appsscript.json`.

Em seguida, publique as páginas: faça commit de `docs/js/config.js` (gerado com o endereço do Web App) e envie ao GitHub. O GitHub Pages serve a pasta `docs/` da branch `main`.

### Trocar a senha do painel

```bash
npm run senha -- "<usuário>" "<nova senha>"
npm run implantar
```

O usuário aceita variações de acento, maiúsculas e símbolos (`Equipe/Teste` = `equipe teste`). A senha diferencia maiúsculas, mas aceita com ou sem acento. A senha nunca vai para o repositório: `src/Segredo.js` guarda só um hash e é enviado apenas ao Apps Script. Trocar a senha encerra as sessões abertas; para encerrá-las sem trocar, rode `encerrarSessoes` no editor do Apps Script.

## Manutenção

- `npm run logs`: erros recentes do Web App.
- Requisições com `"teste": true` (ações `andamento` e `enviar`) só ensaiam a gravação: validam as respostas, gravam uma linha **Teste** e a apagam na hora, sem consumir protocolo. Servem para conferir o Web App em produção sem sujar a planilha.
- Depois de editar `docs/js/catalogo.js`, rode `npm test` e `npm run implantar` para o servidor validar com as mesmas regras.

## Privacidade

Nome, cargo e telefone de quem responde ficam somente na planilha da equipe, que não é pública. O painel só mostra esses dados depois do login. As páginas pedem aos buscadores para não serem indexadas (`noindex`).
