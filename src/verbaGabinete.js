/*
 * Verba de gabinete dos deputados federais: valor atual e histórico dos reajustes.
 *
 * A verba de gabinete é o limite mensal para pagar os salários dos secretários parlamentares
 * (de 5 a 25 por deputado), servidores comissionados de livre escolha do deputado. O dinheiro
 * não vai para o deputado: a própria Câmara paga a folha, dentro do limite de cada gabinete.
 *
 * O valor é fixado por Ato da Mesa da Câmara dos Deputados (decisão administrativa da Mesa
 * Diretora, sem votação em Plenário), assinado pelos membros da Mesa.
 *
 * Fontes: Câmara dos Deputados — guia "Verba de gabinete e secretário parlamentar" e
 * Atos da Mesa nº 2/2015, 117/2016, 268/2023 e 243/2026 (links abaixo).
 */

export const VERBA_GABINETE_ATUAL = 165806.07

// Data da última conferência destas informações. Atualize ao revisar os dados.
export const VERBA_ATUALIZADA_EM = '2026-12-17'

export const SECRETARIOS = { minimo: 5, maximo: 25, salarioMinimo: 1710.83, salarioMaximo: 12979.45 }

// Valor anterior ao Ato da Mesa nº 2/2015 (o ato aplicou 18,017% sobre ele)
const VALOR_ANTERIOR_A_2015 = 78000.0

const ATO_2_2015 = {
  norma: 'Ato da Mesa nº 2, de 25 de fevereiro de 2015',
  url: 'https://www2.camara.leg.br/legin/int/atomes/2015/atodamesa-2-25-fevereiro-2015-780185-normaatualizada-cd-mesa.html',
  assinatura: 'Mesa Diretora — Deputado Eduardo Cunha, Presidente da Câmara',
}
const ATO_117_2016 = {
  norma: 'Ato da Mesa nº 117, de 31 de agosto de 2016',
  url: 'https://www2.camara.leg.br/legin/int/atomes/2016/atodamesa-117-31-agosto-2016-783576-publicacaooriginal-151027-cd-mesa.html',
  assinatura: 'Mesa Diretora — Deputado Rodrigo Maia, Presidente da Câmara',
}
const ATO_268_2023 = {
  norma: 'Ato da Mesa nº 268, de 13 de janeiro de 2023',
  url: 'https://www2.camara.leg.br/legin/int/atomes/2023/atodamesa-268-13-janeiro-2023-793696-publicacaooriginal-166867-cd-mesa.html',
  assinatura: 'Mesa Diretora — Deputado Arthur Lira, Presidente da Câmara',
}
const ATO_243_2026 = {
  norma: 'Ato da Mesa nº 243, de 20 de fevereiro de 2026',
  // Ficha da norma original (Ato da Mesa nº 2/2015), que lista o Ato 243/2026 entre as atualizações de valor
  url: 'https://www2.camara.leg.br/legin/int/atomes/2015/atodamesa-2-25-fevereiro-2015-780185-norma-cd-mesa.html',
  assinatura: 'Mesa Diretora — Deputado Hugo Motta, Presidente da Câmara',
}

/**
 * Reajustes, do mais antigo para o mais recente. calculado: valor obtido aplicando o percentual
 * do ato ao valor anterior (o ato fixa só o percentual); os demais valores são os divulgados.
 */
export const HISTORICO_VERBA = [
  { desde: '2015-04-01', valor: 92053.2, ...ATO_2_2015 },
  { desde: '2016-09-12', valor: 97116.13, calculado: true, ...ATO_117_2016 },
  { desde: '2017-01-01', valor: 101971.94, calculado: true, ...ATO_117_2016 },
  { desde: '2018-01-01', valor: 106866.59, calculado: true, ...ATO_117_2016 },
  { desde: '2019-01-01', valor: 111675.58, ...ATO_117_2016 },
  { desde: '2023-02-01', valor: 118376.11, calculado: true, ...ATO_268_2023 },
  { desde: '2024-02-01', valor: 125478.68, calculado: true, ...ATO_268_2023 },
  { desde: '2025-02-01', valor: 133170.54, ...ATO_268_2023 },
  { desde: '2026-02-20', valor: 165806.07, ...ATO_243_2026 },
].map((h, i, lista) => {
  const anterior = i === 0 ? VALOR_ANTERIOR_A_2015 : lista[i - 1].valor
  return { ...h, anterior, variacao: h.valor / anterior - 1 }
})

export const FONTES_VERBA = [
  { rotulo: 'Câmara dos Deputados — verba de gabinete e secretário parlamentar', url: 'https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/verba-de-gabinete' },
  { rotulo: 'Câmara dos Deputados — verbas e gastos dos deputados (transparência)', url: 'https://www.camara.leg.br/transparencia/gastos-parlamentares' },
  { rotulo: 'Ato da Mesa nº 2/2015 e atualizações de valor', url: ATO_243_2026.url },
]
