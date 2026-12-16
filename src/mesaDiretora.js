/*
 * Atribuições dos cargos da Mesa Diretora da Câmara dos Deputados (resumo).
 *
 * Fontes (texto completo nos links de cada cargo):
 * - Constituição Federal (arts. 50, 57, 80, 89, 91 e 103);
 * - Regimento Interno da Câmara dos Deputados — Resolução nº 17/1989 (arts. 14 a 19);
 * - Ato da Mesa nº 95/2013, que fixa a competência de cada membro da Mesa;
 * - páginas institucionais da Câmara (Presidência e Guia para Jornalistas).
 * Os textos abaixo são resumos; o que vale é o texto das normas.
 */

const CF = 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm'
const FONTES = {
  regimento: {
    rotulo: 'Regimento Interno da Câmara (Resolução nº 17/1989), arts. 14 a 19',
    url: 'https://www2.camara.leg.br/legin/fed/rescad/1989/resolucaodacamaradosdeputados-17-21-setembro-1989-320110-normaatualizada-pl.html',
  },
  ato95: {
    rotulo: 'Ato da Mesa nº 95/2013 — competência dos membros da Mesa',
    url: 'https://www2.camara.leg.br/legin/int/atomes/2013/atodamesa-95-11-abril-2013-776128-normaatualizada-cd-mesa.html',
  },
  presidencia: {
    rotulo: 'Câmara dos Deputados — Atribuições da Presidência',
    url: 'https://www2.camara.leg.br/a-camara/presidencia/atribuicoes',
  },
  guiaMesa: {
    rotulo: 'Câmara dos Deputados — Guia para Jornalistas: Mesa Diretora',
    url: 'https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/mesa-diretora',
  },
  cf57: { rotulo: 'Constituição Federal, art. 57, § 4º (eleição e mandato da Mesa)', url: `${CF}#art57` },
  cf50: { rotulo: 'Constituição Federal, art. 50, § 2º (pedidos de informação)', url: `${CF}#art50` },
  cf80: { rotulo: 'Constituição Federal, art. 80 (substituição do Presidente da República)', url: `${CF}#art80` },
  cf89: { rotulo: 'Constituição Federal, art. 89 (Conselho da República)', url: `${CF}#art89` },
  cf91: { rotulo: 'Constituição Federal, art. 91 (Conselho de Defesa Nacional)', url: `${CF}#art91` },
  cf103: { rotulo: 'Constituição Federal, art. 103 (ação direta de inconstitucionalidade)', url: `${CF}#art103` },
}

/** O que vale para toda a Mesa (mostrado junto com o cargo). */
export const SOBRE_A_MESA = {
  texto: 'A Mesa Diretora dirige os trabalhos legislativos e os serviços administrativos da Câmara. ' +
    'É formada pelo Presidente, dois Vice-Presidentes e quatro Secretários, além de quatro suplentes de Secretário, ' +
    'eleitos pelos deputados para mandato de dois anos, vedada a recondução para o mesmo cargo na eleição imediatamente seguinte. ' +
    'A Mesa da Câmara também pode propor ação direta de inconstitucionalidade ao Supremo Tribunal Federal.',
  fontes: [FONTES.regimento, FONTES.guiaMesa, FONTES.cf57, FONTES.cf103],
}

const CARGOS = {
  presidente: {
    nome: 'Presidente da Câmara dos Deputados',
    atribuicoes: [
      'Representa a Câmara quando ela se pronuncia coletivamente e supervisiona seus trabalhos e sua ordem.',
      'Preside as sessões do Plenário e as reuniões da Mesa; organiza a pauta de votações e a Ordem do Dia, ouvido o Colégio de Líderes.',
      'Distribui os projetos às comissões e designa os membros das comissões indicados pelos líderes partidários.',
      'No Plenário, só vota em votação secreta ou para desempatar.',
      'É o segundo na linha de substituição do Presidente da República, depois do Vice-Presidente.',
      'Integra o Conselho da República e o Conselho de Defesa Nacional.',
    ],
    fontes: [FONTES.presidencia, FONTES.regimento, FONTES.cf80, FONTES.cf89, FONTES.cf91],
  },
  vice1: {
    nome: '1º Vice-Presidente',
    atribuicoes: [
      'Substitui o Presidente em suas faltas e impedimentos, inclusive na presidência das sessões.',
      'Examina os requerimentos de informação dirigidos a autoridades (como Ministros de Estado) e dá parecer antes da decisão da Mesa.',
      'Dá parecer sobre outras matérias que lhe forem distribuídas.',
    ],
    fontes: [FONTES.ato95, FONTES.regimento, FONTES.cf50],
  },
  vice2: {
    nome: '2º Vice-Presidente',
    atribuicoes: [
      'Substitui o Presidente na falta do 1º Vice-Presidente.',
      'Examina os pedidos de reembolso de despesas médico-hospitalares dos deputados e dá parecer antes da decisão da Mesa.',
      'Coordena a interação da Câmara com as assembleias legislativas, a Câmara Legislativa do DF e as câmaras municipais, com o 4º Suplente como adjunto.',
      'Dá parecer sobre outras matérias que lhe forem distribuídas.',
    ],
    fontes: [FONTES.ato95, FONTES.regimento],
  },
  sec1: {
    nome: '1º Secretário',
    atribuicoes: [
      'Superintende os serviços administrativos da Câmara.',
      'Dá posse ao Diretor-Geral e ao Secretário-Geral da Mesa e decide, em primeira instância, recursos contra atos do Diretor-Geral.',
    ],
    fontes: [FONTES.ato95, FONTES.guiaMesa, FONTES.regimento],
  },
  sec2: {
    nome: '2º Secretário',
    atribuicoes: [
      'Exerce as funções de Secretário da Ordem do Congresso Nacional.',
      'Representa a Câmara nas relações com as embaixadas e supervisiona o apoio à emissão de passaportes dos parlamentares.',
      'Supervisiona o programa de estágio universitário.',
      'Gerencia a medalha "Mérito Legislativo" e o prêmio "Dr. Pinotti – Hospital Amigo da Mulher".',
      'Supervisiona as campanhas institucionais da Câmara nas redes sociais.',
    ],
    fontes: [FONTES.ato95, FONTES.guiaMesa],
  },
  sec3: {
    nome: '3º Secretário',
    atribuicoes: [
      'Examina os pedidos de licença e de justificação de faltas dos deputados antes da decisão da Mesa.',
      'Autoriza, antes da viagem, o uso da cota parlamentar para o reembolso de passagens aéreas.',
    ],
    fontes: [FONTES.ato95, FONTES.regimento],
  },
  sec4: {
    nome: '4º Secretário',
    atribuicoes: [
      'Supervisiona o sistema habitacional da Câmara e distribui os imóveis funcionais aos deputados.',
      'Propõe à Mesa a compra, venda, construção e locação de imóveis.',
      'Encaminha à Diretoria-Geral os pedidos de auxílio-moradia dos deputados que não ocupam imóvel funcional.',
    ],
    fontes: [FONTES.ato95],
  },
  suplente: {
    nome: 'Suplente de Secretário',
    atribuicoes: [
      'Substitui os Secretários em suas faltas e impedimentos.',
      'Na ausência do Presidente, as sessões são presididas, sucessivamente, pelos Vice-Presidentes, Secretários e Suplentes.',
      'O 4º Suplente atua como adjunto do 2º Vice-Presidente na interação com os legislativos estaduais e municipais.',
    ],
    fontes: [FONTES.regimento, FONTES.guiaMesa, FONTES.ato95],
  },
}

const normalizar = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Identifica o cargo pelo título informado pela API (ex.: "1º Vice-Presidente", "3º Secretário"). */
export const cargoDaMesa = (titulo) => {
  const t = normalizar(titulo)
  if (!t || t === 'titular') return null
  const m = t.match(/(\d)/)
  const n = m ? Number(m[1]) : 1
  if (t.includes('suplente')) return { chave: 'suplente', ...CARGOS.suplente }
  if (t.includes('vice')) return CARGOS[`vice${n}`] ? { chave: `vice${n}`, ...CARGOS[`vice${n}`] } : null
  if (t.includes('presidente')) return { chave: 'presidente', ...CARGOS.presidente }
  if (t.includes('secretari')) return CARGOS[`sec${n}`] ? { chave: `sec${n}`, ...CARGOS[`sec${n}`] } : null
  return null
}

/** Membro da Mesa correspondente ao deputado (ou null). */
export const membroDaMesa = (mesaDiretora, deputado) => {
  if (!mesaDiretora || !deputado) return null
  return mesaDiretora.find((m) => m.id === deputado.id && cargoDaMesa(m.titulo)) || null
}
