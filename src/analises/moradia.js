/*
 * Moradia dos deputados em Brasília: dias em apartamento funcional, auxílio-moradia recebido e
 * complemento do aluguel pago com a cota parlamentar, por ano.
 *
 * Fonte: pesquisa "Imóveis funcionais e auxílio-moradia" do portal da Câmara
 * (https://www.camara.leg.br/moradia). A página de resultados
 *   /moradia/detalhamento?legislatura=57&deputado=Todos&dataInicial=MM/AAAA&dataFinal=MM/AAAA&...
 * mostra 20 linhas por vez, mas traz a lista completa do período em `window.dadosCompletos`
 * (usada pelo botão "Baixar"): uma requisição por ano basta. Campos de cada deputado:
 *   ideCadastro (o mesmo id da API), diasDeOcupacaoImovelNoIntervalo,
 *   diasDeOcupacaoIrregularImovelNoIntervalo (a Câmara não explica o critério: guardado, não exibido),
 *   auxilioMoradiaRecebidoNoIntervalo, auxilioMoradiaRecebidoMedianteComplementoNoIntervalo ("R$ 1.234,56").
 * O detalhe por período de cada deputado fica em /moradia/<leg>/<ano>/<ano>/<mês inicial>/<mês final>/<id>.
 */

export const URL_MORADIA = 'https://www.camara.leg.br/moradia'
const dois = (n) => String(n).padStart(2, '0')

/** Meses do ano dentro da legislatura (fev a dez no 1º ano; só janeiro no último). */
export const periodoDoAno = ({ inicio, fim }, ano) => ({
  mesInicial: ano === inicio ? 2 : 1,
  mesFinal: ano === fim ? 1 : 12,
})

export const urlPesquisa = (idLegislatura, ano, { mesInicial, mesFinal }) =>
  `${URL_MORADIA}/detalhamento?legislatura=${idLegislatura}&deputado=Todos&situacao=todos&cargo=deputado&ordenacao=nome` +
  `&dataInicial=${dois(mesInicial)}/${ano}&dataFinal=${dois(mesFinal)}/${ano}`

export const urlDetalhe = (idLegislatura, ano, { mesInicial, mesFinal }, id) =>
  `${URL_MORADIA}/${idLegislatura}/${ano}/${ano}/${dois(mesInicial)}/${dois(mesFinal)}/${id}`

/** "R$ 20.715,30" -> 20715.3 */
export const valorBR = (s) => {
  const n = Number(String(s || '').replace(/[^\d,-]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

/** Lista completa embutida na página de resultados (null se a página não a trouxer). */
export const lerDadosCompletos = (html) => {
  const m = String(html || '').match(/window\.dadosCompletos\s*=\s*(\[[\s\S]*?\]);/)
  if (!m) return null
  try {
    const lista = JSON.parse(m[1])
    return Array.isArray(lista) ? lista : null
  } catch (e) {
    return null
  }
}

/**
 * { [id]: [dias em imóvel funcional, auxílio-moradia (R$), complemento pela cota (R$), dias "irregulares"] }
 * Entram todos os deputados da lista, inclusive os que não usaram nada (zeros): quem não está na
 * lista não exerceu o mandato no período.
 */
export const montarAno = (lista) => {
  const out = {}
  for (const x of lista || []) {
    const id = Number(x && x.ideCadastro)
    if (!id) continue
    const r = [
      Number(x.diasDeOcupacaoImovelNoIntervalo) || 0,
      valorBR(x.auxilioMoradiaRecebidoNoIntervalo),
      valorBR(x.auxilioMoradiaRecebidoMedianteComplementoNoIntervalo),
      Number(x.diasDeOcupacaoIrregularImovelNoIntervalo) || 0,
    ]
    out[id] = r
  }
  return out
}

/** Anos de um deputado, do mais recente: [{ ano, dias, auxilio, complemento, periodo }] */
export const moradiaDoDeputado = (dados, id) => {
  if (!dados || !dados.anos) return []
  return Object.keys(dados.anos).map(Number).sort((a, b) => b - a)
    .filter((ano) => dados.anos[ano].deputados && dados.anos[ano].deputados[id])
    .map((ano) => {
      const a = dados.anos[ano]
      const r = a.deputados[id]
      return { ano, dias: r[0], auxilio: r[1], complemento: r[2], periodo: a.periodo }
    })
}
