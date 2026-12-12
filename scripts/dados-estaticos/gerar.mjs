#!/usr/bin/env node
/*
 * Gera os arquivos JSON estáticos lidos pelo app (publicados no GitHub Pages em /dados).
 *
 *   node scripts/dados-estaticos/gerar.mjs --saida <pasta> [opções]
 *
 * Opções:
 *   --saida <pasta>           onde gravar (obrigatório). Ex.: public/dados para testar localmente.
 *   --anterior <pasta>        dados da execução anterior (para atualização incremental).
 *   --anterior-url <url>      ou o endereço dos dados já publicados (usado se a pasta não tiver dados).
 *   --modo atualizar          (padrão) consulta a API da Câmara;
 *          reaproveitar       só copia os dados anteriores (deploy rápido após um push de código).
 *   --limite-minutos <n>      tempo máximo consultando a API (padrão 300). Os deputados que
 *                             ficarem de fora mantêm os dados anteriores e são os primeiros
 *                             da próxima execução.
 *   --paralelo <n>            deputados processados ao mesmo tempo (padrão 2; 8 no modo reaproveitar).
 *   --deputados <id,id,...>   só estes deputados (testes).
 *   --max <n>                 só os n primeiros deputados (testes).
 *
 * O que é reaproveitado da execução anterior (o resto é consultado de novo):
 *   - gastos das legislaturas passadas (não mudam mais);
 *   - projetos já sancionados ou encerrados (a situação não muda mais).
 *
 * A lógica de download, a correção de sinal dos valores e o formato dos arquivos são os
 * mesmos do app: os módulos de src/ são carregados diretamente (ver carregarModulos).
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import axios from 'axios'

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const API = 'https://dadosabertos.camara.leg.br/api/v2'

// ---------------------------------------------------------------------------
// Módulos do app (ES modules em src/, sem dependências além do axios).
// O Node só trata como ES module arquivos .mjs (ou pastas com "type": "module"),
// então copiamos os arquivos para uma pasta temporária com extensão .mjs.
// ---------------------------------------------------------------------------
const MODULOS = {
  despesasLoader: 'src/services/despesasLoader.js',
  dadosEstaticos: 'src/services/dadosEstaticos.js',
  mongodb: 'src/exportacao/mongodb.js',
  projetos: 'src/projetos.js',
  legislaturas: 'src/legislaturas.js',
}

async function carregarModulos() {
  const pasta = path.join(RAIZ, 'scripts', 'dados-estaticos', '.modulos')
  fs.mkdirSync(pasta, { recursive: true })
  const nomes = new Set(Object.keys(MODULOS))
  for (const [nome, rel] of Object.entries(MODULOS)) {
    let codigo = fs.readFileSync(path.join(RAIZ, rel), 'utf8')
    // import ... from '../exportacao/mongodb.js'  ->  from './mongodb.mjs'
    codigo = codigo.replace(/from\s+(['"])(\.{1,2}\/(?:[^'"]*\/)?)?([^/'"]+)\.js\1/g, (m, q, dir, base) =>
      nomes.has(base) ? `from ${q}./${base}.mjs${q}` : m)
    fs.writeFileSync(path.join(pasta, `${nome}.mjs`), codigo)
  }
  const mods = {}
  for (const nome of Object.keys(MODULOS)) {
    mods[nome] = await import(pathToFileURL(path.join(pasta, `${nome}.mjs`)).href)
  }
  return mods
}

// ---------------------------------------------------------------------------
// Argumentos
// ---------------------------------------------------------------------------
function lerArgumentos(argv) {
  const a = { modo: 'atualizar', limiteMinutos: 300, paralelo: null }
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    const v = () => {
      const x = argv[++i]
      if (x === undefined) throw new Error(`Falta o valor de ${k}`)
      return x
    }
    if (k === '--saida') a.saida = path.resolve(v())
    else if (k === '--anterior') a.anterior = path.resolve(v())
    else if (k === '--anterior-url') a.anteriorUrl = v().replace(/\/+$/, '')
    else if (k === '--modo') a.modo = v()
    else if (k === '--limite-minutos') a.limiteMinutos = Number(v())
    else if (k === '--paralelo') a.paralelo = Number(v())
    else if (k === '--deputados') a.deputados = v().split(',').map((s) => Number(s.trim())).filter(Boolean)
    else if (k === '--max') a.max = Number(v())
    else if (k === '--help' || k === '-h') a.ajuda = true
    else throw new Error(`Opção desconhecida: ${k}`)
  }
  if (a.ajuda) return a
  if (!a.saida) throw new Error('Informe --saida <pasta>')
  if (!['atualizar', 'reaproveitar'].includes(a.modo)) throw new Error('--modo deve ser "atualizar" ou "reaproveitar"')
  if (a.anterior && path.resolve(a.anterior) === path.resolve(a.saida)) throw new Error('--anterior e --saida devem ser pastas diferentes')
  if (!(a.limiteMinutos > 0)) throw new Error('--limite-minutos inválido')
  if (!a.paralelo) a.paralelo = a.modo === 'reaproveitar' ? 8 : 2
  return a
}

// ---------------------------------------------------------------------------
// Dados da execução anterior (pasta local ou site publicado)
// ---------------------------------------------------------------------------
async function abrirAnterior({ anterior, anteriorUrl }, { FORMATO_ESTATICO, VERSAO_ESTATICO }) {
  const valido = (ind) => ind && ind.formato === FORMATO_ESTATICO && ind.versao === VERSAO_ESTATICO && Array.isArray(ind.deputados)

  if (anterior && fs.existsSync(path.join(anterior, 'indice.json'))) {
    try {
      const indice = JSON.parse(fs.readFileSync(path.join(anterior, 'indice.json'), 'utf8'))
      if (valido(indice)) {
        return {
          origem: anterior,
          indice,
          async bytes(rel) { return fs.promises.readFile(path.join(anterior, rel)) },
        }
      }
      console.warn(`Aviso: ${anterior}/indice.json está em outro formato; ignorado.`)
    } catch (e) {
      console.warn(`Aviso: não foi possível ler ${anterior}/indice.json (${e.message}).`)
    }
  }
  if (anteriorUrl) {
    const baixar = async (rel) => {
      const r = await axios.get(`${anteriorUrl}/${rel}`, { responseType: 'arraybuffer', timeout: 60000 })
      return Buffer.from(r.data)
    }
    try {
      const indice = JSON.parse((await baixar('indice.json')).toString('utf8'))
      if (valido(indice)) return { origem: anteriorUrl, indice, bytes: comRetentativas(baixar) }
      console.warn(`Aviso: ${anteriorUrl}/indice.json está em outro formato; ignorado.`)
    } catch (e) {
      const st = e.response && e.response.status
      console.warn(`Aviso: sem dados publicados em ${anteriorUrl} (${st || e.message}).`)
    }
  }
  return { origem: null, indice: null, async bytes() { throw new Error('sem dados anteriores') } }
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
const comRetentativas = (fn, tentativas = 4) => async (...args) => {
  let erro
  for (let i = 0; i < tentativas; i++) {
    try { return await fn(...args) } catch (e) {
      erro = e
      const st = e.response && e.response.status
      if (st && st >= 400 && st < 500 && st !== 429) break
      await dormir(1000 * 2 ** i)
    }
  }
  throw erro
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------
function criarSaida(pasta) {
  let bytes = 0
  let arquivos = 0
  const gravar = (rel, conteudo) => {
    const destino = path.join(pasta, rel)
    fs.mkdirSync(path.dirname(destino), { recursive: true })
    const buf = Buffer.isBuffer(conteudo) ? conteudo : Buffer.from(JSON.stringify(conteudo))
    fs.writeFileSync(destino, buf)
    bytes += buf.length
    arquivos += 1
  }
  return { gravar, get bytes() { return bytes }, get arquivos() { return arquivos } }
}

// Categorias: o índice guarda os nomes uma vez só e usa a posição em cada deputado
function criarCategorias() {
  const nomes = []
  const pos = new Map()
  const indiceDe = (nome) => {
    if (!pos.has(nome)) { pos.set(nome, nomes.length); nomes.push(nome) }
    return pos.get(nome)
  }
  const arred = (v) => Math.round(v * 100) / 100
  const pares = (porCategoria) => Object.entries(porCategoria || {})
    .map(([nome, v]) => [indiceDe(nome), arred(v)])
    .sort((a, b) => a[0] - b[0])
  return { nomes, pares }
}

// ---------------------------------------------------------------------------
// Principal
// ---------------------------------------------------------------------------
async function main() {
  const args = lerArgumentos(process.argv.slice(2))
  if (args.ajuda) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0])
    return
  }
  const inicio = Date.now()
  const agora = new Date().toISOString()
  const prazo = inicio + args.limiteMinutos * 60 * 1000

  const m = await carregarModulos()
  const DespesasLoader = m.despesasLoader.default
  const { keyOf, histKeyOf, projKeyOf } = m.despesasLoader
  const { montarDocumentoDespesas, montarDocumentoProjetos } = m.mongodb
  const { classificar, resumirProjetos } = m.projetos
  const { legislaturaAtual, PRIMEIRA_LEGISLATURA_COM_DESPESAS } = m.legislaturas
  const { FORMATO_ESTATICO, VERSAO_ESTATICO, categoriasDoIndice, deputadoDoIndice } = m.dadosEstaticos

  const anterior = await abrirAnterior(args, m.dadosEstaticos)
  const antPorId = new Map(((anterior.indice && anterior.indice.deputados) || []).map((d) => [d.id, d]))
  console.log(anterior.indice
    ? `Dados anteriores: ${anterior.origem} (${antPorId.size} deputados, gerados em ${anterior.indice.geradoEm})`
    : 'Sem dados anteriores: tudo será consultado na API.')

  // 1. Lista de deputados em exercício
  let deputados = null
  if (args.modo === 'atualizar') {
    try {
      const r = await comRetentativas(() => axios.get(`${API}/deputados`, {
        params: { ordem: 'ASC', ordenarPor: 'nome' }, headers: { Accept: 'application/json' }, timeout: 60000,
      }))()
      deputados = (r.data && r.data.dados) || []
    } catch (e) {
      console.warn(`Aviso: lista de deputados indisponível na API (${e.message}); usando a lista anterior.`)
    }
  }
  if (!deputados || !deputados.length) {
    deputados = anterior.indice ? anterior.indice.deputados.map(deputadoDoIndice) : []
  }
  if (args.deputados) deputados = deputados.filter((d) => args.deputados.includes(d.id))
  if (args.max) deputados = deputados.slice(0, args.max)

  if (!deputados.length) {
    if (args.modo === 'reaproveitar') {
      console.log('Nada a publicar: não há dados anteriores. O app usará a API da Câmara.')
      return
    }
    throw new Error('Nenhum deputado para processar (API indisponível e sem dados anteriores).')
  }

  fs.mkdirSync(args.saida, { recursive: true })
  const saida = criarSaida(args.saida)
  const categorias = criarCategorias()
  const registros = new Map() // id -> registro do índice
  const contagem = { gerados: 0, parciais: 0, reaproveitados: 0, semDados: 0 }
  const erros = []

  // Copia um arquivo da execução anterior; devolve true se deu certo
  const copiar = async (rel) => {
    try {
      saida.gravar(rel, await anterior.bytes(rel))
      return true
    } catch (e) {
      return false
    }
  }
  const lerAnterior = async (rel) => JSON.parse((await anterior.bytes(rel)).toString('utf8'))

  // Informações de uma legislatura do índice anterior, com as categorias renumeradas
  const infoAnterior = (ant, leg) => {
    const info = ant && ant.despesas && ant.despesas[leg]
    if (!info) return null
    return { t: info.t, c: categorias.pares(categoriasDoIndice(anterior.indice, info.c)), n: info.n, em: info.em || anterior.indice.geradoEm }
  }

  const registroBase = (dep, legislaturas) => ({
    id: dep.id,
    nome: dep.nome,
    siglaPartido: dep.siglaPartido,
    siglaUf: dep.siglaUf,
    idLegislatura: dep.idLegislatura,
    urlFoto: dep.urlFoto,
    email: dep.email || null,
    legislaturas: legislaturas && legislaturas.length ? legislaturas : null,
    despesas: {},
    projetos: null,
  })

  /** Mantém os dados anteriores do deputado (sem consultar a API). */
  async function reaproveitar(dep) {
    const ant = antPorId.get(dep.id)
    const reg = registroBase(dep, ant && ant.legislaturas)
    if (ant) {
      for (const leg of Object.keys(ant.despesas || {})) {
        if (await copiar(`despesas/${dep.id}/${leg}.json`)) reg.despesas[leg] = infoAnterior(ant, leg)
      }
      if (ant.projetos && await copiar(`projetos/${dep.id}.json`)) reg.projetos = ant.projetos
      reg.atualizadoEm = ant.atualizadoEm || anterior.indice.geradoEm
      contagem.reaproveitados += 1
    } else {
      contagem.semDados += 1
    }
    registros.set(dep.id, reg)
  }

  /** Consulta a API (só o que mudou) e grava os arquivos do deputado. */
  async function gerar(dep) {
    const id = dep.id
    const atual = dep.idLegislatura || legislaturaAtual()
    const ant = antPorId.get(id)
    const loader = new DespesasLoader(() => {})
    loader.legislaturaAtual.set(id, atual)
    loader.exportar.add(id) // todas as legislaturas com o detalhamento de cada despesa

    // Legislaturas passadas já publicadas: copiadas, sem consultar a API
    const semente = []
    const reaproveitadas = new Map()
    if (ant && ant.despesas) {
      for (const leg of Object.keys(ant.despesas).map(Number)) {
        if (leg >= atual) continue
        if (!(await copiar(`despesas/${id}/${leg}.json`))) continue
        const info = infoAnterior(ant, leg)
        reaproveitadas.set(leg, info)
        semente.push({
          key: keyOf(id, leg), id, idLegislatura: leg, status: 'done', detalhado: true, resumoOnly: false,
          despesas: [], nextPage: 1, lastPage: null, progress: 1, total: info.t,
          byCategory: categoriasDoIndice({ categorias: categorias.nomes }, info.c), error: null,
        })
      }
    }
    // Projetos com situação final: não precisam ser consultados de novo
    let projAnteriores = {}
    if (ant && ant.projetos) {
      try {
        const doc = await lerAnterior(`projetos/${id}.json`)
        ;(doc.itens || []).forEach((p) => { projAnteriores[p.id] = p })
      } catch (e) {
        projAnteriores = {}
      }
    }
    const finais = {}
    Object.values(projAnteriores).forEach((p) => {
      const c = classificar(p)
      if (!p.erro && (c === 'sancionado' || c === 'encerrado')) finais[p.id] = p
    })
    semente.push({ key: projKeyOf(id), id, status: 'pending', lista: null, itens: finais, progress: 0, error: null })
    loader.semear(semente)

    try {
      await loader.loadDeputado(id)
    } finally {
      loader.stop()
    }

    // Histórico de legislaturas
    const hist = loader.get(histKeyOf(id))
    const todas = hist && hist.todasLegislaturas ? hist.todasLegislaturas : (ant && ant.legislaturas) || null
    const reg = registroBase(dep, todas)
    const legs = hist && hist.legislaturas
      ? hist.legislaturas
      : Array.from(new Set([atual, ...((todas || []).filter((l) => l >= PRIMEIRA_LEGISLATURA_COM_DESPESAS))]))
    let completo = !!(hist && hist.legislaturas)
    const resumoLog = []

    for (const leg of legs) {
      const e = loader.get(keyOf(id, leg))
      if (reaproveitadas.has(leg)) {
        reg.despesas[leg] = reaproveitadas.get(leg)
      } else if (e && e.status === 'done' && e.detalhado) {
        const doc = montarDocumentoDespesas(e, agora)
        saida.gravar(`despesas/${id}/${leg}.json`, doc)
        reg.despesas[leg] = { t: doc.total, c: categorias.pares(doc.porCategoria), n: doc.nDespesas, em: agora }
        resumoLog.push(`${leg}ª: ${doc.nDespesas} despesas`)
      } else {
        completo = false
        erros.push(`${dep.nome} (${id}) — gastos da ${leg}ª: ${(e && e.error) || 'não baixados'}`)
        // mantém a versão anterior, se houver
        if (ant && ant.despesas && ant.despesas[leg] && await copiar(`despesas/${id}/${leg}.json`)) {
          reg.despesas[leg] = infoAnterior(ant, leg)
        }
      }
    }

    // Projetos
    const pe = loader.get(projKeyOf(id))
    if (pe && pe.status === 'done' && pe.lista) {
      const itens = {}
      pe.lista.forEach((p) => {
        let it = pe.itens[p.id]
        // falha ao consultar um projeto: fica a versão anterior dele
        if ((!it || it.erro) && projAnteriores[p.id]) it = projAnteriores[p.id]
        if (it) itens[p.id] = it
      })
      const doc = montarDocumentoProjetos(id, { itens }, agora)
      saida.gravar(`projetos/${id}.json`, doc)
      const rp = resumirProjetos({ status: 'done', itens, lista: pe.lista })
      reg.projetos = {
        protocolados: rp.principal.total,
        aprovadosESancionados: rp.principal.aprovadosESancionados,
        sancionados: rp.principal.sancionados.length,
        emTramitacao: rp.principal.tramitacao.length,
        coautoria: rp.coautoria.total,
        n: doc.itens.length,
        em: agora,
      }
      resumoLog.push(`${doc.itens.length} projetos`)
    } else {
      completo = false
      erros.push(`${dep.nome} (${id}) — projetos: ${(pe && pe.error) || 'não baixados'}`)
      if (ant && ant.projetos && await copiar(`projetos/${id}.json`)) reg.projetos = ant.projetos
    }

    reg.atualizadoEm = agora
    registros.set(id, reg)
    if (completo) contagem.gerados += 1
    else contagem.parciais += 1
    return resumoLog.join(', ')
  }

  // 2. Ordem: primeiro quem não tem dados publicados, depois os atualizados há mais tempo
  const fila = deputados.slice().sort((a, b) => {
    const ea = antPorId.get(a.id)
    const eb = antPorId.get(b.id)
    const ta = ea ? String(ea.atualizadoEm || '') : ''
    const tb = eb ? String(eb.atualizadoEm || '') : ''
    return ta.localeCompare(tb)
  })

  let feitos = 0
  let avisouPrazo = false
  const trabalhador = async () => {
    for (;;) {
      const dep = fila.shift()
      if (!dep) return
      const t0 = Date.now()
      let detalhe = ''
      let como = 'reaproveitado'
      if (args.modo === 'atualizar' && Date.now() < prazo) {
        try {
          detalhe = await gerar(dep)
          como = 'atualizado'
        } catch (e) {
          erros.push(`${dep.nome} (${dep.id}): ${e.message}`)
          await reaproveitar(dep)
          como = 'erro — dados anteriores mantidos'
        }
      } else {
        if (args.modo === 'atualizar' && !avisouPrazo) {
          avisouPrazo = true
          console.log(`Limite de ${args.limiteMinutos} min atingido: os deputados restantes mantêm os dados anteriores.`)
        }
        await reaproveitar(dep)
      }
      feitos += 1
      if (args.modo === 'atualizar' || feitos % 50 === 0 || feitos === deputados.length) {
        const s = ((Date.now() - t0) / 1000).toFixed(0)
        console.log(`[${feitos}/${deputados.length}] ${dep.nome} (${dep.id}): ${como}${detalhe ? ` — ${detalhe}` : ''} (${s}s)`)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, args.paralelo) }, trabalhador))

  // 3. Índice (na ordem da lista: alfabética) e metadados
  const indice = {
    formato: FORMATO_ESTATICO,
    versao: VERSAO_ESTATICO,
    geradoEm: agora,
    legislaturaAtual: legislaturaAtual(),
    fonte: 'API de Dados Abertos da Câmara dos Deputados (https://dadosabertos.camara.leg.br)',
    categorias: categorias.nomes,
    deputados: deputados.map((d) => registros.get(d.id)).filter(Boolean),
  }
  saida.gravar('indice.json', indice)
  const meta = {
    formato: FORMATO_ESTATICO,
    versao: VERSAO_ESTATICO,
    geradoEm: agora,
    modo: args.modo,
    duracaoMinutos: Math.round((Date.now() - inicio) / 600) / 100,
    deputados: indice.deputados.length,
    ...contagem,
    erros: erros.slice(0, 200),
    arquivos: saida.arquivos + 1,
    bytes: saida.bytes,
  }
  saida.gravar('meta.json', meta)

  const mb = (saida.bytes / 1024 / 1024).toFixed(1)
  console.log(`\nConcluído em ${meta.duracaoMinutos} min: ${meta.deputados} deputados ` +
    `(${contagem.gerados} atualizados, ${contagem.parciais} parciais, ${contagem.reaproveitados} mantidos, ${contagem.semDados} sem dados), ` +
    `${meta.arquivos} arquivos, ${mb} MB.`)
  if (erros.length) console.log(`${erros.length} problema(s) — ver ${path.join(args.saida, 'meta.json')}:\n  ${erros.slice(0, 20).join('\n  ')}`)
  if (saida.bytes > 900 * 1024 * 1024) console.warn('Aviso: perto do limite de 1 GB do GitHub Pages.')
}

main().catch((e) => {
  console.error(`Erro: ${e.message}`)
  process.exit(1)
})
