/*
 * Presença nas votações nominais do Plenário na legislatura atual (ver src/analises/presenca.js).
 *
 *   presenca.json   { geradoEm, legislatura, desde, ate, votacoes, deputados: { <id>: [votou, total] } }
 *
 * Baixa os arquivos anuais de votações e de votos (de fevereiro do primeiro ano da legislatura
 * até hoje) e o histórico de exercício de cada deputado na API. Se os arquivos falharem, fica o
 * presenca.json anterior; se o histórico de um deputado falhar, fica o valor anterior dele.
 */

/**
 * p: funções de src/analises/presenca.js; baixarTexto(url) e baixarJson(url) devolvem o conteúdo;
 * legislatura: { id, inicio, fim } (anos); anterior e saida são os do gerador.
 */
export async function gerarPresenca({ p, baixarTexto, baixarJson, api, deputados, legislatura, anterior, saida, agora, paralelo = 4, log = console.log }) {
  let ant = null
  try { ant = JSON.parse((await anterior.bytes('presenca.json')).toString('utf8')) } catch (e) { /* sem dados anteriores */ }
  if (ant && ant.legislatura !== legislatura.id) ant = null // legislatura nova: recomeça

  const manterAnterior = (motivo) => {
    if (ant) {
      saida.gravar('presenca.json', ant)
      log(`Presença: ${motivo}; mantidos os dados de ${ant.geradoEm}.`)
      return { atualizado: false, motivo: `${motivo} (mantido o arquivo anterior)` }
    }
    log(`Presença: ${motivo}; sem dados anteriores.`)
    return { atualizado: false, motivo }
  }

  const hoje = String(agora).slice(0, 10)
  const desde = `${legislatura.inicio}-02-01`
  const fimLeg = `${legislatura.fim}-01-31`
  const ate = hoje < fimLeg ? hoje : fimLeg
  const anoFinal = Number(ate.slice(0, 4))

  // 1. Votações do Plenário e votos de cada ano
  const plenario = new Map()
  const votos = new Map()
  const nominais = new Set()
  try {
    for (let ano = legislatura.inicio; ano <= anoFinal; ano++) {
      p.votacoesDoPlenario(await baixarTexto(p.urlVotacoes(ano)), { desde, ate }, plenario)
      p.votosNoPlenario(await baixarTexto(p.urlVotos(ano)), plenario, votos, nominais)
      log(`Presença: ${ano} lido (${nominais.size} votações nominais do Plenário até agora).`)
    }
  } catch (e) {
    return manterAnterior(`falha ao ler os arquivos de votações (${e.message})`)
  }
  if (!nominais.size) return manterAnterior('nenhuma votação nominal do Plenário nos arquivos')
  if (ant && ant.votacoes && nominais.size < ant.votacoes * 0.9) {
    return manterAnterior(`arquivos suspeitos (${nominais.size} votações; antes ${ant.votacoes})`)
  }

  // 2. Histórico de exercício de cada deputado (API) e a presença
  const resultado = {}
  let falhas = 0
  const fila = deputados.slice()
  await Promise.all(Array.from({ length: Math.max(1, paralelo) }, async () => {
    for (;;) {
      const dep = fila.shift()
      if (!dep) return
      let historico
      try {
        const r = await baixarJson(`${api}/deputados/${dep.id}/historico`)
        historico = (r && r.dados) || null
      } catch (e) { historico = null }
      if (!historico) {
        falhas += 1
        if (ant && ant.deputados && ant.deputados[dep.id]) resultado[dep.id] = ant.deputados[dep.id]
        continue
      }
      const emExercicio = p.exercicioPeloHistorico(historico, legislatura.id)
      const r = p.presencaDoDeputado({ plenario, nominais, votou: votos.get(dep.id), emExercicio })
      if (r[1] > 0) resultado[dep.id] = r
    }
  }))
  if (falhas > deputados.length / 2) return manterAnterior(`histórico indisponível para ${falhas} deputados`)

  const ultima = Array.from(nominais).reduce((m, v) => (plenario.get(v) > m ? plenario.get(v) : m), '')
  saida.gravar('presenca.json', {
    geradoEm: agora,
    legislatura: legislatura.id,
    desde,
    ate: ultima || ate,
    votacoes: nominais.size,
    fonte: 'Dados Abertos da Câmara dos Deputados: votacoes-<ano>.csv, votacoesVotos-<ano>.csv e /deputados/<id>/historico',
    deputados: resultado,
  })
  log(`Presença: ${nominais.size} votações nominais do Plenário; ${Object.keys(resultado).length} deputados` +
    (falhas ? ` (${falhas} sem histórico${ant ? ', mantido o valor anterior' : ''})` : '') + '.')
  return { atualizado: true, votacoes: nominais.size, deputados: Object.keys(resultado).length, semHistorico: falhas }
}
