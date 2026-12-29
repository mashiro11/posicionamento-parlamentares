/*
 * Moradia dos deputados em Brasília (apartamento funcional, auxílio-moradia e complemento pela cota),
 * por ano da legislatura atual (ver src/analises/moradia.js).
 *
 *   moradia.json  { geradoEm, legislatura, fonte, anos: { <ano>: { periodo: { mesInicial, mesFinal },
 *                   atualizadoEm, deputados: { <id>: [dias, auxílio, complemento, dias irregulares] } } } }
 *
 * Uma página da pesquisa da Câmara por ano. Os anos já encerrados vêm do arquivo anterior (só o ano
 * atual, e o anterior em janeiro, são consultados de novo). Se a consulta falhar, fica o valor anterior.
 */
export async function gerarMoradia({ m, baixarTexto, legislatura, anterior, saida, agora, log = console.log }) {
  let ant = null
  try { ant = JSON.parse((await anterior.bytes('moradia.json')).toString('utf8')) } catch (e) { /* sem dados anteriores */ }
  if (ant && ant.legislatura !== legislatura.id) ant = null

  const hoje = new Date(agora)
  const anoAtual = hoje.getUTCFullYear()
  const renovarDesde = anoAtual - (hoje.getUTCMonth() === 0 ? 1 : 0)
  const anos = {}
  const falhas = []
  for (let ano = legislatura.inicio; ano <= Math.min(anoAtual, legislatura.fim); ano++) {
    const anterior = ant && ant.anos && ant.anos[ano]
    if (anterior && ano < renovarDesde) {
      anos[ano] = anterior
      continue
    }
    const periodo = m.periodoDoAno(legislatura, ano)
    try {
      const lista = m.lerDadosCompletos(await baixarTexto(m.urlPesquisa(legislatura.id, ano, periodo)))
      if (!lista || !lista.length) throw new Error('página sem a lista de deputados')
      anos[ano] = { periodo, atualizadoEm: agora, deputados: m.montarAno(lista) }
    } catch (e) {
      falhas.push(`${ano}: ${e.message}`)
      if (anterior) anos[ano] = anterior
    }
  }
  if (!Object.keys(anos).length) {
    log(`Moradia: nada obtido (${falhas.join('; ')}).`)
    return { atualizado: false, motivo: falhas.join('; ') || 'sem dados' }
  }
  saida.gravar('moradia.json', {
    geradoEm: agora,
    legislatura: legislatura.id,
    fonte: 'Câmara dos Deputados — pesquisa de imóveis funcionais e auxílio-moradia (https://www.camara.leg.br/moradia)',
    anos,
  })
  log(`Moradia: ${Object.keys(anos).join(', ')}${falhas.length ? ` (falhas: ${falhas.join('; ')})` : ''}.`)
  return { atualizado: !falhas.length, anos: Object.keys(anos).map(Number), ...(falhas.length ? { motivo: falhas.join('; ') } : {}) }
}
