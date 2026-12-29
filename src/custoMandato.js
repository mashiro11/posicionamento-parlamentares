/*
 * O que um deputado federal tem à disposição: salário, benefícios, cota parlamentar, verba de
 * gabinete e emendas individuais ao Orçamento, com a parte do Orçamento da União a que cada valor
 * pertence. Os valores de salário, cota e verba estão em salarioDeputado.js, auxData.js
 * (cotaMensal), cotaParlamentar.js e verbaGabinete.js; aqui ficam os demais e a classificação.
 *
 * A classificação segue a do Resultado do Tesouro Nacional, a mesma usada na visualização
 * "Orçamento da União" (despesas obrigatórias × discricionárias). As chaves em `ligacao` apontam
 * para os blocos daquela visualização, para ligar as duas no futuro.
 */

/** Partes do Orçamento da União usadas aqui. */
export const PARTES_ORCAMENTO = {
  pessoal: {
    grupo: 'Despesa obrigatória',
    tipo: 'Salário de pessoal',
    item: 'Pessoal e encargos',
    explica: 'Entra na folha de pagamento da União, em "Pessoal e encargos": salários de quem trabalha para os três Poderes, inclusive o subsídio de deputados e senadores e a remuneração dos secretários parlamentares. É obrigatória: só muda com uma nova lei, decreto legislativo ou ato da Mesa.',
    ligacao: { modo: 'orcamento', bloco: 'obrigatorias', item: 'Pessoal e encargos' },
  },
  beneficio: {
    grupo: 'Despesa obrigatória',
    tipo: 'Benefício',
    item: 'Benefícios e indenizações',
    explica: 'Valores pagos além do salário para cobrir despesas específicas (moradia, saúde). São verbas indenizatórias: não contam como salário. O Tesouro registra a assistência à saúde em "Benefícios a servidores"; o auxílio-moradia é pago como indenização no orçamento da própria Câmara.',
    ligacao: { modo: 'orcamento', bloco: 'obrigatorias', item: 'Benefícios a servidores' },
  },
  funcionamento: {
    grupo: 'Despesa obrigatória',
    tipo: 'Despesa de funcionamento operacional',
    item: 'Custeio do Legislativo',
    explica: 'Custeio para o funcionamento do mandato (passagens, escritório, combustível, divulgação). Está em "Legislativo, Judiciário, MPU e DPU — custeio e investimento", que o Tesouro conta entre as obrigatórias porque o Executivo não pode bloquear o orçamento dos outros Poderes.',
    ligacao: { modo: 'orcamento', bloco: 'obrigatorias', item: 'Legislativo, Judiciário, MPU e DPU' },
  },
  emenda: {
    grupo: 'Despesa discricionária de execução obrigatória',
    tipo: 'Emenda individual (RP 6)',
    item: 'Orçamento dos ministérios',
    explica: 'Não é dinheiro da Câmara nem do deputado: é uma parte do orçamento dos ministérios que o deputado indica para obras, serviços e repasses a estados, municípios e entidades. Pela classificação do Tesouro, fica entre as despesas discricionárias, mas a Constituição obriga o governo a executá-la (orçamento impositivo, identificador RP 6).',
    ligacao: { modo: 'orcamento', bloco: 'discricionarias', item: 'Emendas parlamentares' },
  },
}

// Data da última conferência destas informações. Atualize ao revisar os dados.
export const CONFERIDO_EM = '2026-12-29'

/** Benefícios (Câmara dos Deputados — verbas e recursos dos deputados). */
export const BENEFICIOS = {
  auxilioMoradia: 4253,
  complementoPelaCota: 4148.8, // aluguel acima do auxílio pode ser completado com a cota, até este valor
  imoveisFuncionais: 447,
  url: 'https://www.camara.leg.br/transparencia/gastos-parlamentares',
  urlGuia: 'https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/auxilio-moradia-e-apartamento-funcional',
}

/**
 * Mudanças já oficializadas pelo Ato da Mesa nº 281, de 14/12/2026 (Diário da Câmara, edição extra A,
 * 16/12/2026, p. 9), em vigor a partir de 1º/02/2027.
 * - Verba de gabinete: R$ 197.894,37 (art. 5º; 60% do valor correspondente no Senado).
 * - Cota parlamentar: limites e valores do anexo do Ato da Mesa nº 43/2009 corrigidos pelo IPCA acumulado
 *   desde a última correção até dezembro de 2026 (art. 4º). A última correção (Ato da Mesa nº 244/2026)
 *   foi até dezembro de 2025; a estimativa usa o IPCA oficial até novembro de 2026 (IBGE, tabela 1737,
 *   número-índice: dez/2025 = 7.403,29; nov/2026 = 7.734,33). O valor final depende do IPCA de dezembro.
 * - Auxílio-moradia: atualizado desde a última correção até dezembro de 2026, pelo critério do art. 3º do
 *   Ato da Mesa nº 104/1988 (art. 6º); o ato não traz o valor nem o índice (a imprensa cita o IGP-M).
 * - Moradia pela cota: o complemento do aluguel passa a seguir o limite do art. 60-D da Lei nº 8.112/1990, e a
 *   cota pode reembolsar também condomínio, IPTU e outros gastos de moradia no DF (art. 3º).
 */
export const A_PARTIR_DE_2027 = {
  desde: '2027-02-01',
  ato: 'Ato da Mesa nº 281, de 14 de dezembro de 2026',
  url: 'https://www2.camara.leg.br/legin/int/atomes/2026/atodamesa-281-14-dezembro-2026-800529-publicacaooriginal-182572-cd-mesa.html',
  verbaGabinete: 197894.37,
  ipcaAte: 'novembro de 2026',
  fatorCota: 7734.33 / 7403.29,
  cota: 'corrigida pelo IPCA de 2026 (Ato da Mesa nº 281/2026, art. 4º)',
  auxilioMoradia: 'atualizado desde a última correção até dezembro de 2026, pelo critério do Ato da Mesa nº 104/1988 (art. 6º do Ato da Mesa nº 281/2026); o ato não informa o novo valor',
  complemento: 'o complemento pela cota passa a seguir o limite do art. 60-D da Lei nº 8.112/1990 e pode cobrir também condomínio, IPTU e outros gastos de moradia no DF',
}
export const estimativaCota2027 = (valor) => Math.round(valor * A_PARTIR_DE_2027.fatorCota * 100) / 100

/** Emendas individuais ao Orçamento (impositivas). */
export const EMENDAS = {
  ano: 2026,
  porDeputado: 39.9e6,
  porSenador: 72.8e6,
  totalCamara: 20.5e9,
  lei: 'Lei nº 15.346/2026 (Lei Orçamentária Anual de 2026)',
  urlLei: 'https://www.congressonacional.leg.br/web/orcamento/acompanhe/orcamento-anual/-/loa/2026',
  desde: '2026-01-14', // sanção da LOA 2026
  fonteValor: { rotulo: 'Congresso em Foco — Congresso aprova Orçamento de 2026', url: 'https://www.congressoemfoco.com.br/noticia/115071/congresso-aprova-orcamento-de-2026-com-superavit-de-r-34-5-bilhoes' },
  proximo: { ano: 2027, porDeputado: 43.2e6, porSenador: 79.4e6, etapa: 'primeira versão do relatório do projeto de lei orçamentária, divulgada em 26/11/2026; o valor final depende da votação' },
  urlConsulta: 'https://portaldatransparencia.gov.br/emendas',
}
