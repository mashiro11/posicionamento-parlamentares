/*
 * Subsídio (salário) dos deputados federais: valor atual, histórico dos reajustes e uma
 * estimativa do valor líquido.
 *
 * Fontes:
 * - Decretos Legislativos nº 805/2010, 276/2014 e 172/2022 (texto completo nos links);
 * - Câmara dos Deputados — Transparência: "O salário atual de um deputado federal é R$ 46.366,19";
 * - Receita Federal — tabela progressiva mensal do IRPF (vigente desde maio de 2025; a Lei
 *   nº 15.270/2025 manteve a tabela e criou uma redução que só alcança rendas bem menores);
 * - Lei nº 9.506/1997 — Plano de Seguridade Social dos Congressistas (PSSC): 11% do subsídio;
 * - Portaria Interministerial MPS/MF nº 13/2026 — teto do INSS de R$ 8.475,55 (desconto máximo
 *   do empregado: R$ 988,09).
 *
 * Os decretos legislativos que fixam o subsídio não passam por sanção presidencial: são
 * aprovados pela Câmara e pelo Senado e promulgados pelo Presidente do Senado Federal
 * (que preside o Congresso Nacional).
 */

export const SUBSIDIO_ATUAL = 46366.19

// Data da última conferência destas informações (valor, histórico, tabela do IR e previdência).
// Atualize ao revisar os dados.
export const SALARIO_ATUALIZADO_EM = '2026-12-17'

// Valor vigente antes do primeiro reajuste listado (aprovado pelo Congresso em 2007)
const VALOR_ANTERIOR_A_2011 = 16512.09

const DL_805_2010 = {
  norma: 'Decreto Legislativo nº 805, de 20 de dezembro de 2010',
  url: 'https://www2.camara.leg.br/legin/fed/decleg/2010/decretolegislativo-805-20-dezembro-2010-609780-publicacaooriginal-131088-pl.html',
  assinatura: 'Senador José Sarney, Presidente do Senado Federal',
}
const DL_276_2014 = {
  norma: 'Decreto Legislativo nº 276, de 18 de dezembro de 2014',
  url: 'https://www2.camara.leg.br/legin/fed/decleg/2014/decretolegislativo-276-18-dezembro-2014-779806-publicacaooriginal-145682-pl.html',
  assinatura: 'Senador Renan Calheiros, Presidente do Senado Federal',
}
const DL_172_2022 = {
  norma: 'Decreto Legislativo nº 172, de 21 de dezembro de 2022',
  url: 'https://www2.camara.leg.br/legin/fed/decleg/2022/decretolegislativo-172-21-dezembro-2022-793529-publicacaooriginal-166604-pl.html',
  assinatura: 'Senador Rodrigo Pacheco, Presidente do Senado Federal e do Congresso Nacional',
}

/** Reajustes do subsídio, do mais antigo para o mais recente. */
export const HISTORICO_SUBSIDIO = [
  { desde: '2011-02-01', valor: 26723.13, ...DL_805_2010 },
  { desde: '2015-02-01', valor: 33763.0, ...DL_276_2014 },
  { desde: '2023-01-01', valor: 39293.32, ...DL_172_2022 },
  { desde: '2023-04-01', valor: 41650.92, ...DL_172_2022 },
  { desde: '2024-02-01', valor: 44008.52, ...DL_172_2022 },
  { desde: '2025-02-01', valor: 46366.19, ...DL_172_2022 },
].map((h, i, lista) => {
  const anterior = i === 0 ? VALOR_ANTERIOR_A_2011 : lista[i - 1].valor
  return { ...h, anterior, variacao: h.valor / anterior - 1 }
})

// Tabela progressiva mensal do IRPF (Receita Federal, desde maio de 2025)
export const TABELA_IR = [
  { ate: 2428.8, aliquota: 0, deduzir: 0 },
  { ate: 2826.65, aliquota: 0.075, deduzir: 182.16 },
  { ate: 3751.05, aliquota: 0.15, deduzir: 394.16 },
  { ate: 4664.68, aliquota: 0.225, deduzir: 675.49 },
  { ate: Infinity, aliquota: 0.275, deduzir: 908.73 },
]
export const ALIQUOTA_PSSC = 0.11
export const INSS_DESCONTO_MAXIMO = 988.09 // sobre o teto de R$ 8.475,55 (2026)

const centavos = (v) => Math.round(v * 100) / 100

export const impostoDeRenda = (base) => {
  const faixa = TABELA_IR.find((f) => base <= f.ate)
  return { faixa, valor: Math.max(0, centavos(base * faixa.aliquota - faixa.deduzir)) }
}

/**
 * Estimativa do contracheque de um mês com presença em todas as sessões deliberativas,
 * sem dependentes e sem outras deduções. regime: 'pssc' | 'inss'.
 */
export const estimarLiquido = (bruto = SUBSIDIO_ATUAL, regime = 'pssc') => {
  const previdencia = regime === 'inss' ? INSS_DESCONTO_MAXIMO : centavos(bruto * ALIQUOTA_PSSC)
  const base = centavos(bruto - previdencia)
  const ir = impostoDeRenda(base)
  return { bruto, previdencia, base, ir: ir.valor, faixa: ir.faixa, liquido: centavos(bruto - previdencia - ir.valor) }
}

export const FONTES_SALARIO = [
  { rotulo: 'Câmara dos Deputados — verbas e salário dos deputados', url: 'https://www.camara.leg.br/transparencia/gastos-parlamentares' },
  { rotulo: DL_172_2022.norma, url: DL_172_2022.url },
  { rotulo: 'Receita Federal — tabela progressiva mensal do IRPF', url: 'https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/estudos/notas-cetad/notas-tecnicas/2025/nota-cetad-coest-no-048-2025' },
  { rotulo: 'Câmara dos Deputados — regras de aposentadoria (PSSC, 11%)', url: 'https://www.camara.leg.br/assessoria-de-imprensa/507263-entenda-as-regras-de-aposentadoria-para-deputados/' },
]
