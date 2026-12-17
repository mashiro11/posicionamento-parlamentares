/*
 * Assessores (secretários parlamentares) de cada deputado, a partir do arquivo oficial
 * "Todos os funcionários da Câmara" dos Dados Abertos (atualizado diariamente):
 *   https://dadosabertos.camara.leg.br/arquivos/funcionarios/json/funcionarios.json
 *
 * Cada secretário parlamentar (codGrupo 6) traz a lotação com o endereço do deputado na API
 * (uriLotacao = .../api/v2/deputados/<id>) e o cargo com o nível e a gratificação, por
 * exemplo "SP11S" (nível 11, sem gratificação) ou "SP09C" (nível 9, com gratificação). O
 * salário é calculado no app pela tabela de vencimentos, para não depender deste arquivo.
 *
 * Grava:
 *   assessores/resumo.json      { geradoEm, fonte, total, deputados: { <id>: quantidade } }
 *   assessores/<id>.json        { id, geradoEm, assessores: [{ nome, cargo, nomeacao }] }
 *
 * Se o download falhar ou vier suspeito (bem menos secretários do que antes), os arquivos
 * anteriores são mantidos.
 */
export const URL_FUNCIONARIOS = 'https://dadosabertos.camara.leg.br/arquivos/funcionarios/json/funcionarios.json'
const GRUPO_SECRETARIO_PARLAMENTAR = 6
const MINIMO_EM_RELACAO_AO_ANTERIOR = 0.7

export function agruparPorDeputado(funcionarios) {
  const porDeputado = new Map()
  for (const f of funcionarios) {
    if (Number(f.codGrupo) !== GRUPO_SECRETARIO_PARLAMENTAR) continue
    const m = /\/deputados\/(\d+)/.exec(f.uriLotacao || '')
    if (!m) continue
    const id = Number(m[1])
    if (!porDeputado.has(id)) porDeputado.set(id, [])
    porDeputado.get(id).push({ nome: f.nome || '', cargo: f.cargo || '', nomeacao: f.dataNomeacao || f.dataInicioHistorico || '' })
  }
  for (const lista of porDeputado.values()) lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return porDeputado
}

/**
 * Baixa o arquivo e grava os de assessores. baixar(url) devolve o JSON; anterior e saida são
 * os do gerador. Devolve um resumo para o meta.json.
 */
export async function gerarAssessores({ baixar, anterior, saida, agora, log = console.log }) {
  let resumoAnterior = null
  try { resumoAnterior = JSON.parse((await anterior.bytes('assessores/resumo.json')).toString('utf8')) } catch (e) { /* sem dados anteriores */ }

  const manterAnteriores = async (motivo) => {
    if (!resumoAnterior) {
      log(`Assessores: ${motivo}; sem dados anteriores para manter.`)
      return { atualizado: false, motivo }
    }
    let copiados = 0
    saida.gravar('assessores/resumo.json', resumoAnterior)
    for (const id of Object.keys(resumoAnterior.deputados || {})) {
      try { saida.gravar(`assessores/${id}.json`, await anterior.bytes(`assessores/${id}.json`)); copiados += 1 } catch (e) { /* segue */ }
    }
    log(`Assessores: ${motivo}; mantidos os dados de ${resumoAnterior.geradoEm} (${copiados} deputados).`)
    return { atualizado: false, motivo, mantidosDe: resumoAnterior.geradoEm }
  }

  let doc
  try {
    doc = await baixar(URL_FUNCIONARIOS)
  } catch (e) {
    return manterAnteriores(`falha ao baixar o arquivo de funcionários (${e.message})`)
  }
  const funcionarios = (doc && Array.isArray(doc.dados)) ? doc.dados : Array.isArray(doc) ? doc : null
  if (!funcionarios) return manterAnteriores('arquivo de funcionários em formato inesperado')

  const porDeputado = agruparPorDeputado(funcionarios)
  const total = Array.from(porDeputado.values()).reduce((s, l) => s + l.length, 0)
  if (!total) return manterAnteriores('nenhum secretário parlamentar no arquivo')
  if (resumoAnterior && resumoAnterior.total && total < resumoAnterior.total * MINIMO_EM_RELACAO_AO_ANTERIOR) {
    return manterAnteriores(`arquivo suspeito (${total} secretários; antes ${resumoAnterior.total})`)
  }

  const deputados = {}
  for (const [id, assessores] of porDeputado) {
    deputados[id] = assessores.length
    saida.gravar(`assessores/${id}.json`, { id, geradoEm: agora, assessores })
  }
  saida.gravar('assessores/resumo.json', {
    geradoEm: agora,
    fonte: URL_FUNCIONARIOS,
    total,
    deputados,
  })
  log(`Assessores: ${total} secretários parlamentares de ${porDeputado.size} deputados.`)
  return { atualizado: true, total, deputados: porDeputado.size }
}

// Uso direto (para testar localmente, sem rodar o gerador inteiro):
//   node scripts/dados-estaticos/assessores.mjs --saida public/dados
//   (ou: npm run assessores)
const executadoDireto = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())
if (executadoDireto) {
  const fs = await import('fs')
  const path = await import('path')
  const i = process.argv.indexOf('--saida')
  const pasta = path.resolve(i > 0 ? process.argv[i + 1] : 'public/dados')
  const { default: axios } = await import('axios')
  const saida = {
    gravar(rel, conteudo) {
      const destino = path.join(pasta, rel)
      fs.mkdirSync(path.dirname(destino), { recursive: true })
      fs.writeFileSync(destino, Buffer.isBuffer(conteudo) ? conteudo : JSON.stringify(conteudo))
    },
  }
  const anterior = { bytes: async (rel) => fs.promises.readFile(path.join(pasta, rel)) }
  const baixar = async (url) => (await axios.get(url, { timeout: 180000, headers: { Accept: 'application/json' } })).data
  const r = await gerarAssessores({ baixar, anterior, saida, agora: new Date().toISOString() })
  console.log(`Gravado em ${path.join(pasta, 'assessores')}`, r)
  if (!r.atualizado && !r.mantidosDe) process.exitCode = 1
}
