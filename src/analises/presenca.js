/*
 * Presença dos deputados nas votações nominais do Plenário (o mesmo índice do senadoEmDados).
 *
 * Fontes (arquivos anuais dos Dados Abertos da Câmara):
 *   votacoes-<ano>.csv       todas as votações do ano; ficam as do Plenário (siglaOrgao "PLEN");
 *   votacoesVotos-<ano>.csv  um registro por deputado que votou numa votação nominal
 *                            (Sim, Não, Abstenção, Obstrução, "Artigo 17" — o presidente da
 *                            sessão — ou voto em branco: todos contam como presença registrada);
 *   /deputados/<id>/historico (API)  entradas e saídas de exercício (licenças, afastamentos,
 *                            posse de suplentes).
 *
 * Como a Câmara só publica quem votou, as ausências são deduzidas: o total de cada deputado são
 * as votações nominais do Plenário realizadas em dias em que ele estava em exercício (pelo
 * histórico), somadas às que ele votou fora desses dias (mudanças no mesmo dia).
 * Presença = votações em que registrou voto ÷ esse total.
 */

export const URL_ARQUIVOS = 'https://dadosabertos.camara.leg.br/arquivos'
export const urlVotacoes = (ano) => `${URL_ARQUIVOS}/votacoes/csv/votacoes-${ano}.csv`
export const urlVotos = (ano) => `${URL_ARQUIVOS}/votacoesVotos/csv/votacoesVotos-${ano}.csv`

/**
 * Lê um CSV separado por ";" com campos entre aspas (aspas dobradas dentro do campo e quebras
 * de linha dentro de campos entre aspas). Chama aoLer(campos) para cada linha de dados, com o
 * cabeçalho já lido em `cabecalho` (devolvido no fim). Não monta a planilha inteira na memória.
 */
export const lerCsv = (texto, aoLer) => {
  let cabecalho = null
  let campos = []
  let campo = ''
  let aspas = false
  const n = texto.length
  let i = texto.charCodeAt(0) === 0xfeff ? 1 : 0
  const fimDaLinha = () => {
    campos.push(campo)
    campo = ''
    if (!cabecalho) cabecalho = campos
    else if (campos.length > 1 || campos[0] !== '') aoLer(campos, cabecalho)
    campos = []
  }
  for (; i < n; i++) {
    const c = texto[i]
    if (aspas) {
      if (c === '"') {
        if (texto[i + 1] === '"') { campo += '"'; i++ } else aspas = false
      } else if (c !== '\r' || texto[i + 1] !== '\n') campo += c // CRLF dentro do campo vira \n
    } else if (c === '"') aspas = true
    else if (c === ';') { campos.push(campo); campo = '' }
    else if (c === '\n') fimDaLinha()
    else if (c !== '\r') campo += c
  }
  if (campo !== '' || campos.length) fimDaLinha()
  return cabecalho
}

const coluna = (cabecalho, nome) => {
  const i = cabecalho.indexOf(nome)
  if (i < 0) throw new Error(`coluna "${nome}" não encontrada (arquivo em formato inesperado)`)
  return i
}

/**
 * Votações do Plenário num arquivo votacoes-<ano>.csv, dentro do período [desde, ate]
 * (datas AAAA-MM-DD). Acrescenta em `destino` (Map id -> data) e o devolve.
 */
export const votacoesDoPlenario = (texto, { desde = '0000-00-00', ate = '9999-99-99' } = {}, destino = new Map()) => {
  let iId, iOrgao, iData
  lerCsv(texto, (c, cab) => {
    if (iId === undefined) { iId = coluna(cab, 'id'); iOrgao = coluna(cab, 'siglaOrgao'); iData = coluna(cab, 'data') }
    const data = (c[iData] || '').slice(0, 10)
    if (c[iOrgao] === 'PLEN' && data >= desde && data <= ate) destino.set(c[iId], data)
  })
  return destino
}

/**
 * Votos de um arquivo votacoesVotos-<ano>.csv nas votações de `plenario` (Map id -> data).
 * Acrescenta em `destino` (Map idDeputado -> Set de idVotacao) e o devolve; também marca em
 * `nominais` (Set) as votações do Plenário que tiveram votos registrados (as nominais).
 */
export const votosNoPlenario = (texto, plenario, destino = new Map(), nominais = new Set()) => {
  let iVot, iDep
  lerCsv(texto, (c, cab) => {
    if (iVot === undefined) { iVot = coluna(cab, 'idVotacao'); iDep = coluna(cab, 'deputado_id') }
    const v = c[iVot]
    if (!plenario.has(v)) return
    nominais.add(v)
    const dep = Number(c[iDep])
    if (!dep) return
    if (!destino.has(dep)) destino.set(dep, new Set())
    destino.get(dep).add(v)
  })
  return { votos: destino, nominais }
}

/**
 * Função (data AAAA-MM-DD) -> se o deputado estava em exercício nesse dia, pelo histórico da
 * API (entradas da legislatura, em ordem; cada situação vale da sua data até a próxima).
 * Num dia com mudança de situação, vale a última do dia.
 */
export const exercicioPeloHistorico = (historico, idLegislatura) => {
  const mudancas = (historico || [])
    .filter((e) => e && e.dataHora && e.situacao && (!idLegislatura || e.idLegislatura === idLegislatura))
    .map((e) => [String(e.dataHora), e.situacao])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) // por data e hora
  return (data) => {
    let situacao = null
    for (const [d, s] of mudancas) {
      if (d.slice(0, 10) <= data) situacao = s
      else break
    }
    return situacao === 'Exercício'
  }
}

/**
 * Presença de um deputado: [votações em que registrou voto, votações que contam para ele].
 * plenario: Map idVotacao -> data; nominais: Set das votações nominais; votou: Set de idVotacao.
 */
export const presencaDoDeputado = ({ plenario, nominais, votou, emExercicio }) => {
  let feitas = 0
  let total = 0
  for (const v of nominais) {
    const registrou = !!(votou && votou.has(v))
    if (registrou || emExercicio(plenario.get(v))) {
      total += 1
      if (registrou) feitas += 1
    }
  }
  return [feitas, total]
}

/** Fração de presença de uma entrada [votou, total] (null sem votações). */
export const fracaoPresenca = (p) => (Array.isArray(p) && p[1] > 0 ? p[0] / p[1] : null)
