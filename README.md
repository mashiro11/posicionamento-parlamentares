# Posicionamento parlamentar

Gastos da cota parlamentar (CEAP) e projetos dos deputados federais, a partir da API de Dados Abertos da Câmara.

## Publicação e dados estáticos

O site é publicado no GitHub Pages pelo workflow `.github/workflows/pages.yml`, junto com arquivos JSON
pré-gerados (pasta `/dados`) que o app lê no lugar de milhares de consultas à API. A API continua
sendo usada quando os arquivos não existem e quando o usuário pede os dados mais recentes.

- Gerar os dados localmente (alguns deputados, para testar): `npm run dados -- --max 10`
- Detalhes, limites e configuração do repositório: [scripts/dados-estaticos/README.md](scripts/dados-estaticos/README.md)
- Exportação para o MongoDB: [scripts/mongodb/README.md](scripts/mongodb/README.md)

# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Comparações dos gastos com veículos

Nos detalhes do deputado, ao escolher a categoria **Combustíveis e lubrificantes** ou **Locação ou fretamento de
veículos automotores**, aparecem dois botões acima da lista de notas. Uma exclamação vermelha no botão indica
discrepância.

- **Combustível × ANP**: litros por mês estimados com o preço médio da gasolina comum no mês (levantamento de preços
  da ANP, no estado do deputado ou no DF, o maior dos dois). Discrepância: mês com mais de 500 litros
  (`LIMITE_LITROS_MES` em `src/analises/combustivel.js`).
- **Locação × colegas**: gasto médio por mês na legislatura comparado com o dos outros deputados que também alugaram
  veículos. Discrepância: mais de 2× a mediana dos colegas (`FATOR_DISCREPANCIA` em `src/analises/locacao.js`).

**Limitação dos dados (a melhorar no futuro):** a API da Câmara não informa o veículo alugado (modelo, ano, placa)
nem os litros, o preço por litro e o tipo de combustível das notas. Por isso não há comparação com a Tabela FIPE nem
conferência do preço por litro, como no projeto senadoEmDados; os litros são estimados. As notas digitalizadas
(PDF) têm essas informações e poderiam ser lidas no futuro.

Os preços da ANP vêm das planilhas mensais por estado (série histórica do levantamento de preços), baixadas pelo
gerador de dados e publicadas em `dados/anp.json` (`src/analises/anp.js`, leitor de XLSX sem dependências em
`src/analises/xlsx.js`). Sem os dados estáticos, o app usa o `anp.json` publicado no site.

## Presença nas votações

O cartão de cada deputado mostra a presença nas votações nominais do Plenário da legislatura atual (o mesmo índice
do senadoEmDados): votações em que registrou voto (Sim, Não, Abstenção, Obstrução, "Artigo 17" — quem presidia a
sessão — ou em branco) ÷ votações realizadas enquanto estava em exercício. A Câmara só publica quem votou; por isso
as ausências são deduzidas do histórico de exercício de cada deputado (`/deputados/<id>/historico`), que exclui
licenças e afastamentos e conta só o período em que um suplente esteve no cargo.

O gerador baixa os arquivos anuais `votacoes-<ano>.csv` e `votacoesVotos-<ano>.csv` dos Dados Abertos e grava
`dados/presenca.json` (`scripts/dados-estaticos/presenca.mjs`, cálculo em `src/analises/presenca.js`); se falhar,
fica o arquivo anterior. Sem os dados estáticos, o app lê o arquivo publicado no GitHub Pages.

## Moradia em Brasília

Os detalhes de cada deputado mostram, por ano da legislatura atual, os dias em apartamento funcional, o
auxílio-moradia recebido e o complemento do aluguel pago com a cota parlamentar, com link para o detalhe por
período no portal da Câmara. A fonte é a pesquisa de [imóveis funcionais e auxílio-moradia](https://www.camara.leg.br/moradia):
a página de resultados traz a lista completa do período embutida (`window.dadosCompletos`, a mesma do botão
"Baixar"), então o gerador faz uma consulta por ano (`scripts/dados-estaticos/moradia.mjs`, leitura em
`src/analises/moradia.js`) e grava `dados/moradia.json`. Os anos encerrados vêm do arquivo anterior. Se o portal
não responder, fica o arquivo anterior. O campo de dias de "ocupação irregular" é guardado, mas não exibido,
porque a Câmara não informa o critério.


## Emendas parlamentares

A aba *Emendas* dos detalhes mostra, por orçamento, as emendas individuais do deputado (empenhado, pago, quem
recebeu, municípios, entidades privadas e empresas, transferências especiais "Pix") e os apoios a emendas de
comissão (RP 8) e de relator (RP 9), comparados à mediana da Câmara. Fonte: Portal da Transparência (CGU),
`download-de-dados/emendas-parlamentares/UNICO` e `apoiamento-emendas-parlamentares-documentos/<ano>`.

O autor é ligado ao deputado pelo nome, pelos anos do mandato e pelo estado que mais recebeu (ver
`src/analises/emendas.js`, o mesmo arquivo do senadoEmDados). O gerador (`scripts/dados-estaticos/emendas.mjs`)
publica o agregado em `dados/emendas/portal.json.gz` e só baixa os arquivos do Portal de novo a cada
`--emendas-max-dias` (6), nunca no modo `reaproveitar`. Sem download nem agregado anterior, usa
`scripts/dados-estaticos/emendas-semente.json.gz` (arquivos do Portal de 17/12/2026). Com os zips já baixados:
`--emendas-local <pasta>`.
 A aba também mostra "para que foi o dinheiro": os objetos registrados nos convênios, nos repasses e
parcerias (inclui repasses fundo a fundo da saúde) e nos planos de trabalho das emendas Pix, todos dos arquivos
do Portal que o gerador já baixa. Com uma chave da API do Portal da Transparência (cadastro gratuito em
https://portaldatransparencia.gov.br/api-de-dados/cadastrar-email), guardada no GitHub como segredo
`PORTAL_TRANSPARENCIA_CHAVE` (Settings → Secrets and variables → Actions), o gerador lê aos poucos as notas de
empenho das emendas pagas diretamente a empresas e mostra, para cada empresa, o município de destino do gasto
e a descrição da compra. A leitura respeita o limite de requisições da API, dura até `--documentos-minutos`
(20) por execução, começa pelos orçamentos mais recentes e fica guardada num cache
(`emendas/documentos.json.gz`), então as emendas antigas são lidas uma vez só.


## Eleição

A aba *Eleição* mostra a votação do deputado em cada eleição que o levou a uma legislatura (desde 1994), por
município, com mapa (percentual do município, votos, ou onde foi o mais votado), posição no estado e concentração
dos votos. Fonte: TSE, "Votação nominal por município e zona". A votação passada não muda: vem da semente
`scripts/dados-estaticos/eleicoes-semente.json.gz` (com os nomes civis dos deputados, usados para achar o
candidato; o gerador busca na API os que faltarem e os guarda em `dados/eleicoes/nomes.json`). Os mapas (malha
municipal do IBGE) ficam em `public/mapas/<UF>.json`. Regras em `src/analises/eleicoes.js` (o mesmo arquivo do
senadoEmDados). Depois de uma eleição nova: `node scripts/dados-estaticos/tse-semente.mjs --saida
scripts/dados-estaticos/eleicoes-semente.json.gz --nomes <indice.json dos sites>` (lê o TSE por partes, ou `--zips <pasta>`).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

The page will reload if you make edits.\
You will also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can’t go back!**

If you aren’t satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you’re on your own.

You don’t have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn’t feel obligated to use this feature. However we understand that this tool wouldn’t be useful if you couldn’t customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
