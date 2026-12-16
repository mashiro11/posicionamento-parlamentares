# Dados estáticos no GitHub Pages

O app pode ler os dados de arquivos JSON pré-gerados e publicados junto com ele, em vez de
fazer centenas de consultas à API da Câmara para cada deputado. Com eles:

- a lista mostra **na hora** os totais de todos os deputados, e a ordenação e os gráficos
  dos grupos (estado/partido) já vêm completos, sem precisar de "Carregar todos";
- ao abrir um deputado, os gastos e projetos são lidos de **um arquivo** por legislatura;
- não há servidor nem banco de dados: nada para manter no ar, nenhuma senha exposta.

A API continua sendo usada quando um arquivo não existe (ex.: deputado que acabou de tomar
posse) e quando o usuário clica em **"Buscar dados mais recentes na API da Câmara"** na
tela do deputado. Sem nenhum arquivo publicado, o app funciona exatamente como antes.

## Arquivos

```
dados/
  meta.json                   quando e como foram gerados, contagens e problemas
  indice.json                 todos os deputados: legislaturas, totais por legislatura e
                              categoria, contadores de projetos
  despesas/<id>/<leg>.json    gastos do deputado na legislatura (≈ 100–500 KB)
  projetos/<id>.json          projetos do deputado com a situação de cada um
```

Os arquivos de despesas usam o **mesmo formato compacto da exportação para o MongoDB**
(`src/exportacao/mongodb.js`, explicado em `scripts/mongodb/README.md`), com o sinal dos
reembolsos já corrigido. No `indice.json`, os nomes das categorias aparecem uma vez
(`categorias`) e cada deputado usa a posição: `"c": [[0, 1234.5], [3, 99.9]]`.

Tamanho estimado com todos os deputados (legislaturas 53ª–57ª): **~290 MB**, dentro do
limite de 1 GB do GitHub Pages. Cada legislatura nova acrescenta ~100 MB.

## Gerar

```bash
npm ci                                   # o script usa o axios do projeto
npm run dados -- --max 10                # 10 deputados em public/dados (para testar com npm start)
node scripts/dados-estaticos/gerar.mjs --saida public/dados --deputados 204554,220593
node scripts/dados-estaticos/gerar.mjs --help
```

O script carrega os próprios módulos do app (`src/services/despesasLoader.js`,
`src/exportacao/mongodb.js`, `src/projetos.js`...), então a forma de baixar, a correção de
sinal e o formato são sempre os mesmos do app.

**Atualização incremental** (`--anterior <pasta>` ou `--anterior-url <site>/dados`):

| Dado | O que acontece |
|---|---|
| Gastos de legislaturas passadas | copiados da execução anterior (não mudam mais) |
| Gastos da legislatura atual | consultados de novo |
| Projetos sancionados ou encerrados | copiados (a situação não muda mais) |
| Projetos em tramitação, aprovados e novos | consultados de novo |
| Falha ao consultar algo | mantém a versão anterior daquele arquivo |

Cada execução trabalha em duas etapas: primeiro os **gastos de todos os deputados** (até 60%
do tempo), depois os **projetos**, começando pelos atualizados há mais tempo. Se a API da
Câmara falhar para 10 deputados seguidos (fora do ar ou lenta demais), a etapa para de
consultá-la e os demais mantêm os dados anteriores. Uma falha nunca apaga dados já
publicados, e uma resposta com bem menos despesas do que a versão anterior (resposta vazia
ou incompleta da API) é descartada. A legislatura atual com **0 despesas** também é tratada como
resposta vazia da API: o arquivo não é publicado (e o app, ao encontrar um arquivo assim de
versões anteriores, consulta a API ao vivo). Legislaturas antigas publicadas vazias são
consultadas de novo na execução seguinte. O `meta.json` traz as contagens de cada etapa e a lista
de problemas. Cada requisição espera até 60 s (`--timeout-segundos`).

A primeira execução completa (sem dados anteriores) faz ~170 mil consultas, a maior parte
para os detalhes dos projetos, e pode passar do limite de 6 horas de um job do GitHub
Actions. Por isso há `--limite-minutos` (padrão 300): ao atingir o limite, os deputados
restantes mantêm os dados anteriores (ou ficam sem arquivo e o app usa a API para eles) e
são os **primeiros** da próxima execução. Em dois ou três dias tudo fica completo; daí
em diante, cada execução diária consulta só a legislatura atual e os projetos em aberto.

## Publicação (GitHub Actions)

O workflow `.github/workflows/pages.yml`:

- **todo dia às 03:17 (Brasília)** e pelo botão *Run workflow*: atualiza os dados e publica;
- **a cada push na `main`**: publica o app novo com os dados já existentes, sem consultar a API.

Os dados **não vão para o git** (o histórico cresceria centenas de MB a cada atualização).
Entre as execuções eles ficam no cache do GitHub Actions; se o cache tiver expirado, o
script lê os arquivos do próprio site publicado.

### Configuração do repositório (uma vez)

1. **Settings → Pages → Build and deployment → Source: "GitHub Actions"**.
   A publicação pelo branch `gh-pages` (`npm run deploy`) deixa de ser usada.
2. Envie o workflow para a `main`. Na aba **Actions**, rode *Publicar no GitHub Pages*
   manualmente uma primeira vez (modo `atualizar`) para não esperar o horário agendado.

### Limites a ter em mente

- GitHub Pages: site de até **1 GB**, ~100 GB de tráfego por mês (limite flexível),
  publicação em até 10 minutos; uso não comercial.
- GitHub Actions: gratuito em repositório público; cada job dura no máximo 6 horas.
- **Agendamentos são desativados após 60 dias sem atividade no repositório** (as
  publicações automáticas não contam como atividade). O GitHub avisa por e-mail; basta
  reativar o workflow na aba Actions ou fazer qualquer commit.

## Usar os dados publicados durante o desenvolvimento

Sem gerar nada localmente, aponte o app para o site publicado:

```bash
REACT_APP_DADOS_URL=https://mashiro11.github.io/posicionamento-parlamentares/dados npm start
```

(no Windows/PowerShell: `$env:REACT_APP_DADOS_URL="..."; npm start`). Sem essa variável, o
app procura `<PUBLIC_URL>/dados`, ou seja, `public/dados` no `npm start` e a pasta
publicada no GitHub Pages.
