/*
 * Salário dos secretários parlamentares (assessores dos deputados).
 *
 * Tabela de vencimentos: Lei nº 15.349, de 17/02/2026, Anexo Único, Tabela IV (vigente desde
 * a publicação, em 18/02/2026). O deputado pode somar ao vencimento a Gratificação de
 * Representação de Gabinete, de 100% do nível, desde que o total do gabinete caiba na verba
 * de gabinete (Ato da Mesa nº 72/1997 e guia da Câmara).
 *
 * No arquivo de funcionários da Câmara, o cargo vem como "SP" + nível + letra:
 *   C = com a gratificação (salário = 2 × vencimento); S = sem a gratificação;
 *   U = código sem descrição publicada (tratado como só o vencimento).
 * Com essa leitura, a soma dos salários de quase todos os gabinetes fica no limite da verba.
 *
 * Os valores são o salário bruto do nível: não incluem auxílios, adicionais, 13º e férias,
 * nem os descontos de previdência e imposto de renda.
 */
export const LEI_TABELA_SP = {
  norma: 'Lei nº 15.349, de 17 de fevereiro de 2026 (Tabela IV)',
  url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15349.htm',
}

export const VENCIMENTO_SP = [
  1710.83, 1906.12, 2101.45, 2296.72, 2492.06, 2687.34, 2882.65, 3077.95, 3273.26, 3468.54,
  3663.85, 4054.45, 4445.03, 4835.65, 5226.24, 5616.84, 6202.74, 6788.64, 7374.54, 7960.44,
  8546.34, 9327.56, 10108.74, 11544.1, 12979.45,
]

/** Interpreta o cargo ("SP11S") e calcula o salário bruto do nível. */
export const salarioDoCargo = (cargo) => {
  const m = /^SP\s*-?\s*(\d{1,2})\s*([A-Z]?)$/i.exec(String(cargo || '').trim())
  if (!m) return { nivel: null, gratificacao: null, vencimento: null, salario: null }
  const nivel = Number(m[1])
  const vencimento = VENCIMENTO_SP[nivel - 1]
  if (vencimento === undefined) return { nivel, gratificacao: null, vencimento: null, salario: null }
  const letra = m[2].toUpperCase()
  const gratificacao = letra === 'C' ? true : letra === 'S' ? false : null
  return { nivel, letra, gratificacao, vencimento, salario: gratificacao ? 2 * vencimento : vencimento }
}

export const FONTES_ASSESSORES = [
  { rotulo: 'Dados Abertos da Câmara — arquivo "Todos os funcionários da Câmara" (diário)', url: 'https://dadosabertos.camara.leg.br/swagger/api.html?tab=staticfile#funcionarios' },
  { rotulo: LEI_TABELA_SP.norma + ' — vencimentos dos secretários parlamentares', url: LEI_TABELA_SP.url },
  { rotulo: 'Câmara dos Deputados — verba de gabinete e secretário parlamentar', url: 'https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/verba-de-gabinete' },
  { rotulo: 'Câmara dos Deputados — consulta nominal de remuneração (valores pagos a cada pessoa)', url: 'https://www.camara.leg.br/transparencia/recursos-humanos/funcionarios?search=' },
]
