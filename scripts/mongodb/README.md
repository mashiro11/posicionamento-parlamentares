# Dados no MongoDB

O botão **"Baixar dados (MongoDB)"**, no detalhamento de cada deputado, gera o arquivo
`deputado-<id>-<nome>.mongodb.json`, já no formato das coleções que a aplicação usa. Este
script importa esses arquivos em um banco MongoDB (por exemplo, um cluster gratuito do
MongoDB Atlas).

## Como importar

1. Crie uma conta no [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) e um cluster **Free**.
2. Em *Database Access*, crie um usuário com senha; em *Network Access*, libere o seu IP.
3. Copie a string de conexão (*Connect → Drivers*), no formato
   `mongodb+srv://usuario:senha@cluster.xxxxx.mongodb.net`.
4. Nesta pasta (`scripts/mongodb`):

```bash
npm install

# opcional: confere os arquivos e mostra quanto vão ocupar (não conecta no banco)
node importar.js --verificar ~/Downloads

# importa (Windows PowerShell: $env:MONGODB_URI="mongodb+srv://..."; node importar.js C:\Users\voce\Downloads)
MONGODB_URI="mongodb+srv://usuario:senha@cluster.xxxxx.mongodb.net" node importar.js ~/Downloads
```

O script aceita arquivos ou pastas (lê todos os `*.mongodb.json` da pasta). Cada documento é
gravado pelo `_id`, então importar de novo o arquivo de um deputado **substitui** os dados
dele, sem duplicar. O banco padrão é `posicionamento-parlamentares` (mude com `MONGODB_DB`).
No fim, o script mostra o espaço usado e quanto isso representa dos 512 MB da conta gratuita.

## Coleções

| Coleção | Um documento por | Conteúdo | Usado para |
|---|---|---|---|
| `deputados` | deputado (`_id` = id da Câmara) | dados básicos, legislaturas em que participou, total e totais por categoria de cada legislatura, contadores de projetos | cartões, agrupamentos por estado/partido e ordenação, **sem** carregar as despesas |
| `despesas` | deputado + legislatura (`_id` = `"ID-LEG"`) | totais, fornecedores e cada gasto, agrupados por categoria | gráficos e listas do detalhamento (a mesma unidade em que o app baixa os gastos) |
| `projetos` | deputado | projetos de autoria e coautoria com a situação atual | aba "Projetos" |

Índices criados: `despesas {idDeputado, idLegislatura}`, `projetos {idDeputado}`,
`deputados {siglaUf}` e `{siglaPartido}`.

### Formato compacto dos gastos

Para caber na conta gratuita, cada gasto (`despesas.categorias[].itens[]`) usa nomes curtos.
`src/exportacao/mongodb.js` documenta os campos e tem `expandirDespesas()`, que devolve o
formato usado pela aplicação. A conversão foi testada com 664 gastos reais: todos voltam iguais.

| Campo | Significado | Campo | Significado |
|---|---|---|---|
| `a`, `m` | ano e mês | `vl` | valor líquido |
| `cd` | código do documento | `vd` | valor do documento (só se diferente de `vl`) |
| `td` | tipo do documento (0 NF, 1 Recibo, 2 Exterior, 4 NF-e) | `vg` | glosa (se houver) |
| `dt` | data do documento (Date) | `f` | índice em `fornecedores` (nome `n` e CNPJ/CPF `c`) |
| `nd` | número do documento | `u` | documento: `n` (NF-e), `p` (PDF) ou a URL completa |
| `sc` | `true` se o sinal do valor foi corrigido | `fn` | nome do fornecedor nesta nota, se diferente |

## Conta gratuita do MongoDB Atlas (cluster Free, antigo M0)

Limites oficiais ([documentação](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/), consultada em dez/2026):

- **Armazenamento: 512 MB**, contando os documentos em BSON **sem compressão** + os índices. É um limite rígido: ao atingir, as gravações falham.
- 100 operações por segundo; 500 conexões; 100 bancos e 500 coleções.
- 10 GB de transferência de entrada e 10 GB de saída a cada 7 dias.
- Documento de no máximo 16 MB (limite geral do MongoDB).
- Um cluster gratuito por projeto; pausado após 30 dias sem nenhuma conexão.

## Quanto espaço os dados ocupam

Estimativa para os 513 deputados atuais, com os gastos de **todas** as legislaturas em que
participaram desde 2008 (início dos dados da cota) e os projetos. Feita a partir dos arquivos
anuais oficiais da cota (2009, 2012, 2016, 2020, 2024 e 2025), medindo o tamanho BSON de cada
documento no formato acima, e de uma amostra de 26 deputados para os projetos.

| Parte | Itens | Formato compacto | Com nomes de campo completos |
|---|---|---|---|
| Gastos – 57ª legislatura (2023–2026) | ~874 mil | ~95 MB | ~338 MB |
| Gastos – 56ª (2019–2022) | ~470 mil | ~52 MB | ~181 MB |
| Gastos – 55ª (2015–2018) | ~452 mil | ~48 MB | ~164 MB |
| Gastos – 54ª (2011–2014) | ~298 mil | ~31 MB | ~93 MB |
| Gastos – 53ª (2008–2010) | ~77 mil | ~8 MB | ~24 MB |
| Projetos (média de 150 por deputado) | ~77 mil | ~48 MB | ~48 MB |
| Deputados + índices | ~2 mil documentos | ~3 MB | ~3 MB |
| **Total** | | **~286 MB (≈ 53% de 512 MB)** | **~850 MB (não cabe)** |

O formato compacto cabe na conta gratuita com folga de ~225 MB. Valores aproximados: a
quantidade de deputados que mudam de legislatura e os gastos de 2025–2026 foram estimados.
