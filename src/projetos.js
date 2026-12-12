/*
 * Classificação dos projetos pela situação atual (codSituacao da API de Dados Abertos,
 * ver /referencias/proposicoes/codSituacao).
 */

// Transformado em lei/norma (sancionado ou promulgado)
const SANCIONADO = new Set([1140])

// Aprovado na Câmara e seguindo para a etapa seguinte fora dela (Senado, sanção, promulgação)
const APROVADO = new Set([
  900,  // Aguardando Autógrafos na Mesa
  926,  // Aguardando Apreciação pelo Senado Federal
  1070, // Aguardando Envio ao Executivo
  1150, // Aguardando Sanção
  1160, // Aguardando Remessa à Sanção
  1293, // Aguardando Envio ao Senado Federal
  1294, // Aguardando Promulgação
  1303, // Enviada ao Senado Federal
])

// Encerrados sem virar norma (arquivados, retirados, vetados, prejudicados...)
const ENCERRADO = new Set([
  914,  // Aguardando Originais para Envio ao Arquivo
  923,  // Arquivada
  930,  // Enviada ao Arquivo
  931,  // Aguardando Remessa ao Arquivo
  937,  // Vetado totalmente
  940,  // Aguardando Despacho de Arquivamento
  941,  // Recusado
  950,  // Retirado pelo(a) Autor(a)
  1120, // Devolvida ao(à) Autor(a)
  1222, // Prejudicialidade
  1230, // Transformado em nova proposição
  1250, // Inativa
  1260, // Desmembrada
  1285, // Tramitação Finalizada
  1292, // Perdeu a Eficácia
])

const classificar = (p) => {
  if (SANCIONADO.has(p.codSituacao)) return 'sancionado'
  if (APROVADO.has(p.codSituacao)) return 'aprovado'
  if (ENCERRADO.has(p.codSituacao)) return 'encerrado'
  if (!p.codSituacao) return 'sem-situacao'
  return 'tramitacao'
}

const linkDoProjeto = (id) => `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${id}`

// Página oficial do portal da Câmara com as proposições relatadas pelo deputado
const linkRelatadas = (idDeputado) =>
  `https://www.camara.leg.br/busca-portal?contextoBusca=BuscaProposicoes&pagina=1&order=data&abaEspecifica=true&q=relatores.ideCadastro:%20${idDeputado}`

const agrupar = (itens) => {
  const g = { total: itens.length, sancionados: [], aprovados: [], tramitacao: [], encerrados: [], semSituacao: [] }
  itens.forEach((p) => {
    const c = classificar(p)
    if (c === 'sancionado') g.sancionados.push(p)
    else if (c === 'aprovado') g.aprovados.push(p)
    else if (c === 'encerrado') g.encerrados.push(p)
    else if (c === 'sem-situacao') g.semSituacao.push(p)
    else g.tramitacao.push(p)
  })
  // mais recentes primeiro
  const porData = (a, b) => String(b.dataSituacao || '').localeCompare(String(a.dataSituacao || ''))
  Object.values(g).forEach((v) => Array.isArray(v) && v.sort(porData))
  g.aprovadosESancionados = g.sancionados.length + g.aprovados.length
  return g
}

/** Resumo dos projetos de um deputado: autor principal (protocolados) e coautoria. */
const resumirProjetos = (entry) => {
  if (!entry) return null
  const itens = Object.values(entry.itens || {})
  return {
    status: entry.status,
    progress: entry.progress || 0,
    totalLista: entry.lista ? entry.lista.length : null,
    error: entry.error,
    principal: agrupar(itens.filter((p) => p.autorPrincipal)),
    coautoria: agrupar(itens.filter((p) => !p.autorPrincipal)),
  }
}

export { classificar, resumirProjetos, linkDoProjeto, linkRelatadas }
