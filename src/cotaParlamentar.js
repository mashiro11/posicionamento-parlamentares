/*
 * Informações sobre a Cota para o Exercício da Atividade Parlamentar (CEAP) e links para as
 * fontes oficiais. Os limites mensais por estado estão em auxData.js (cotaMensal).
 */

// Data da última conferência destas informações. Atualize ao revisar os dados.
export const COTA_ATUALIZADA_EM = '2026-12-17'

export const COTA_ULTIMO_REAJUSTE = {
  norma: 'Ato da Mesa nº 244, de 20 de fevereiro de 2026',
  desde: '2026-02-20',
  url: 'https://www2.camara.leg.br/legin/int/atomes/2026/atodamesa-244-20-fevereiro-2026-798720-publicacaooriginal-178157-cd-mesa.html',
  descricao: 'recompôs os limites pelo IPCA acumulado de fevereiro de 2023 a dezembro de 2025 (+13,75%)',
}

export const COTA_COBRE = [
  'passagens aéreas, terrestres e fluviais',
  'aluguel e manutenção de escritório no estado (água, luz, internet)',
  'telefonia',
  'combustível, táxi, pedágio, estacionamento e locação de veículos, aeronaves e embarcações',
  'alimentação e hospedagem do deputado (hospedagem fora do DF)',
  'divulgação do mandato, consultorias e trabalhos técnicos',
  'assinatura de publicações, segurança, serviços postais, cursos e eventos',
]

export const COTA_NAO_COBRE = [
  'compras de empresas ligadas ao deputado ou a seus funcionários',
  'despesas sem nota fiscal',
  'bens permanentes (móveis, equipamentos)',
  'gastos de campanha eleitoral',
]

export const FONTES_COTA = [
  { rotulo: 'Câmara dos Deputados — guia da cota parlamentar', url: 'https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/cota-parlamentar' },
  { rotulo: 'Ato da Mesa nº 43/2009 — institui a CEAP (texto atualizado)', url: 'https://www2.camara.leg.br/legin/int/atomes/2009/atodamesa-43-21-maio-2009-588364-normaatualizada-cd-mesa.html' },
  { rotulo: COTA_ULTIMO_REAJUSTE.norma + ' — limites atuais', url: COTA_ULTIMO_REAJUSTE.url },
  { rotulo: 'Câmara dos Deputados — verbas e gastos dos deputados (transparência)', url: 'https://www.camara.leg.br/transparencia/gastos-parlamentares' },
  { rotulo: 'Dados Abertos da Câmara — fonte dos gastos mostrados aqui', url: 'https://dadosabertos.camara.leg.br/' },
]
