/*
 * Exportação dos dados de um deputado para o MongoDB.
 *
 * Os documentos já vêm organizados como a aplicação os consome, para que ela possa
 * ler do banco em vez de refazer milhares de consultas à API da Câmara:
 *
 *   deputados  1 documento por deputado: tudo o que os cartões e os grupos usam
 *              (legislaturas, totais por legislatura e categoria, contadores de projetos).
 *   despesas   1 documento por deputado + legislatura (_id "ID-LEG"), a mesma unidade em
 *              que o app baixa e exibe os gastos, com os totais já calculados.
 *   projetos   1 documento por deputado com a situação de cada projeto.
 *
 * Os gastos são guardados em formato compacto (nomes de campo curtos, fornecedores e
 * categorias agrupados, datas em BSON Date, URL do documento remontada a partir do
 * código). Com nomes completos, todas as legislaturas ocupariam ~800 MB; compactado,
 * ~234 MB, o que cabe na conta gratuita do MongoDB Atlas (512 MB). Ver
 * scripts/mongodb/README.md. expandirDespesas() devolve o formato usado pelo app.
 *
 * Campos de cada gasto (categorias[].itens[]):
 *   a   ano                 m   mês                   cd  codDocumento
 *   td  tipo do documento (0 Nota Fiscal, 1 Recibos/Outros, 2 Despesa no Exterior,
 *       4 Nota Fiscal Eletrônica; texto se for outro)
 *   dt  data do documento (BSON Date)   ds  data, se não estiver no formato padrão
 *   nd  número do documento   vl  valor líquido   vd  valor do documento (se ≠ vl)
 *   vg  glosa (se houver)     f   índice em "fornecedores"   fn  nome do fornecedor nesta nota (se ≠ do cadastro)
 *   u   documento original: "n" (NF-e), "p" (PDF na pasta do deputado) ou a URL completa
 *   sc  true se o sinal do valor foi corrigido (a API devolveu reembolso como negativo)
 */

export const FORMATO = 'posicionamento-parlamentares/mongodb'
export const VERSAO = 1

const TIPOS_DOCUMENTO = { 'Nota Fiscal': 0, 'Recibos/Outros': 1, 'Despesa no Exterior': 2, 'Nota Fiscal Eletrônica': 4 }
const NOMES_TIPO_DOCUMENTO = Object.fromEntries(Object.entries(TIPOS_DOCUMENTO).map(([k, v]) => [v, k]))

const URL_NFE = 'https://www.camara.leg.br/cota-parlamentar/nota-fiscal-eletronica?ideDocumentoFiscal='
const URL_PDF = 'https://www.camara.leg.br/cota-parlamentar/documentos/publ/'
const DATA_PADRAO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/

const chaveFornecedor = (d) => {
  const doc = String(d.cnpjCpfFornecedor || '').replace(/\D/g, '')
  return doc ? `doc:${doc}` : `nome:${d.nomeFornecedor || ''}`
}

// Pasta onde a Câmara publica os PDFs do deputado (é sempre a mesma para cada deputado)
const pastaDosPdfs = (despesas) => {
  for (const d of despesas) {
    const u = d.urlDocumento || ''
    if (u.startsWith(URL_PDF)) return u.slice(URL_PDF.length).split('/')[0]
  }
  return null
}

const compactarUrl = (d, pasta) => {
  const u = d.urlDocumento
  if (!u) return undefined
  if (u === URL_NFE + d.codDocumento) return 'n'
  if (pasta && u === `${URL_PDF}${pasta}/${d.ano}/${d.codDocumento}.pdf`) return 'p'
  return u // ~2% dos casos (ex.: nota emitida no ano seguinte ao do gasto)
}

const expandirUrl = (it, pasta) => {
  if (!it.u) return null
  if (it.u === 'n') return URL_NFE + it.cd
  if (it.u === 'p') return `${URL_PDF}${pasta}/${it.a}/${it.cd}.pdf`
  return it.u
}

const arred = (v) => Math.round(v * 100) / 100

/** Um documento da coleção "despesas" (deputado + legislatura), a partir da entrada do app. */
export const montarDocumentoDespesas = (entry, agora) => {
  const despesas = entry.despesas || []
  const pasta = pastaDosPdfs(despesas)
  const fornecedores = []
  const indiceFornecedor = new Map()
  const categorias = new Map()

  despesas.forEach((d) => {
    const chave = chaveFornecedor(d)
    if (!indiceFornecedor.has(chave)) {
      indiceFornecedor.set(chave, fornecedores.length)
      // CNPJ/CPF como veio da API (só dígitos); o agrupamento usa só os dígitos
      fornecedores.push(d.cnpjCpfFornecedor ? { n: d.nomeFornecedor || '', c: d.cnpjCpfFornecedor } : { n: d.nomeFornecedor || '' })
    }
    const fi = indiceFornecedor.get(chave)
    const it = { a: d.ano, m: d.mes, cd: d.codDocumento }
    const td = TIPOS_DOCUMENTO[d.tipoDocumento]
    if (td !== undefined) it.td = td
    else if (d.tipoDocumento) it.td = d.tipoDocumento
    if (d.dataDocumento) {
      if (DATA_PADRAO.test(d.dataDocumento)) it.dt = { $date: `${d.dataDocumento}.000Z` }
      else it.ds = d.dataDocumento
    }
    if (d.numDocumento) it.nd = d.numDocumento
    it.vl = d.valorLiquido
    const vd = Number(d.valorDocumento)
    if (d.valorDocumento !== null && d.valorDocumento !== undefined && vd !== d.valorLiquido) it.vd = vd
    if (Number(d.valorGlosa)) it.vg = Number(d.valorGlosa)
    it.f = fi
    if ((d.nomeFornecedor || '') !== fornecedores[fi].n) it.fn = d.nomeFornecedor
    const u = compactarUrl(d, pasta)
    if (u !== undefined) it.u = u
    if (d.sinalCorrigido) it.sc = true

    const c = categorias.get(d.tipoDespesa) || { tipoDespesa: d.tipoDespesa, total: 0, itens: [] }
    c.total += d.valorLiquido
    c.itens.push(it)
    categorias.set(d.tipoDespesa, c)
  })

  const doc = {
    _id: `${entry.id}-${entry.idLegislatura}`,
    idDeputado: entry.id,
    idLegislatura: entry.idLegislatura,
    total: arred(entry.total),
    porCategoria: Object.fromEntries(Object.entries(entry.byCategory || {}).map(([k, v]) => [k, arred(v)])),
    nDespesas: despesas.length,
  }
  if (pasta) doc.pastaPdf = pasta
  doc.fornecedores = fornecedores
  doc.categorias = Array.from(categorias.values()).map((c) => ({ ...c, total: arred(c.total) }))
  doc.atualizadoEm = { $date: agora }
  return doc
}

/** Converte um documento da coleção "despesas" de volta para a entrada usada pelo app. */
export const expandirDespesas = (doc) => {
  const lerData = (it) => {
    if (it.ds) return it.ds
    if (!it.dt) return null
    const iso = typeof it.dt === 'string' ? it.dt : it.dt.$date || (it.dt instanceof Date ? it.dt.toISOString() : String(it.dt))
    return iso.replace(/\.\d{3}Z$/, '').replace(/Z$/, '')
  }
  const despesas = []
  ;(doc.categorias || []).forEach((c) => c.itens.forEach((it) => {
    const forn = doc.fornecedores[it.f] || {}
    despesas.push({
      ano: it.a,
      mes: it.m,
      tipoDespesa: c.tipoDespesa,
      codDocumento: it.cd,
      tipoDocumento: typeof it.td === 'number' ? NOMES_TIPO_DOCUMENTO[it.td] : (it.td || null),
      dataDocumento: lerData(it),
      numDocumento: it.nd || null,
      valorDocumento: it.vd !== undefined ? it.vd : it.vl,
      valorLiquido: it.vl,
      sinalCorrigido: !!it.sc,
      valorGlosa: it.vg || 0,
      urlDocumento: expandirUrl(it, doc.pastaPdf),
      nomeFornecedor: it.fn !== undefined ? it.fn : forn.n,
      cnpjCpfFornecedor: forn.c || null,
    })
  }))
  return {
    key: doc._id,
    id: doc.idDeputado,
    idLegislatura: doc.idLegislatura,
    status: 'done',
    detalhado: true,
    resumoOnly: false,
    despesas,
    progress: 1,
    total: doc.total,
    byCategory: { ...doc.porCategoria },
    error: null,
  }
}

/** Documento da coleção "projetos". */
export const montarDocumentoProjetos = (idDeputado, projEntry, agora) => ({
  _id: idDeputado,
  idDeputado,
  itens: Object.values((projEntry && projEntry.itens) || {}),
  atualizadoEm: { $date: agora },
})

/** Documento da coleção "deputados": o que os cartões e os grupos precisam, sem as despesas. */
export const montarDocumentoDeputado = ({ deputado, todasLegislaturas, entradas, resumoProjetos, agora }) => ({
  _id: deputado.id,
  nome: deputado.nome,
  siglaPartido: deputado.siglaPartido,
  siglaUf: deputado.siglaUf,
  idLegislatura: deputado.idLegislatura,
  urlFoto: deputado.urlFoto,
  email: deputado.email || null,
  legislaturas: todasLegislaturas,
  resumo: {
    porLegislatura: entradas.map((e) => ({
      idLegislatura: e.idLegislatura,
      total: arred(e.total),
      porCategoria: Object.fromEntries(Object.entries(e.byCategory || {}).map(([k, v]) => [k, arred(v)])),
      nDespesas: (e.despesas || []).length,
    })),
    projetos: resumoProjetos && {
      protocolados: resumoProjetos.principal.total,
      aprovadosESancionados: resumoProjetos.principal.aprovadosESancionados,
      sancionados: resumoProjetos.principal.sancionados.length,
      emTramitacao: resumoProjetos.principal.tramitacao.length,
      coautoria: resumoProjetos.coautoria.total,
    },
  },
  atualizadoEm: { $date: agora },
})

/** Arquivo completo de um deputado, pronto para scripts/mongodb/importar.js. */
export const montarArquivoExportacao = ({ deputado, todasLegislaturas, entradas, projEntry, resumoProjetos }) => {
  const agora = new Date().toISOString()
  return {
    formato: FORMATO,
    versao: VERSAO,
    geradoEm: agora,
    fonte: 'API de Dados Abertos da Câmara dos Deputados (https://dadosabertos.camara.leg.br)',
    colecoes: {
      deputados: [montarDocumentoDeputado({ deputado, todasLegislaturas, entradas, resumoProjetos, agora })],
      despesas: entradas.map((e) => montarDocumentoDespesas(e, agora)),
      projetos: projEntry ? [montarDocumentoProjetos(deputado.id, projEntry, agora)] : [],
    },
  }
}

export const nomeDoArquivo = (deputado) => {
  const slug = String(deputado.nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `deputado-${deputado.id}-${slug}.mongodb.json`
}
