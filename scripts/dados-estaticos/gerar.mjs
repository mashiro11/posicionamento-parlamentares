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
 *   --timeout-segundos <n>    tempo máximo de cada requisição à API (padrão 60).
 *   --deputados <id,id,...>   só estes deputados (testes).
 *   --max <n>                 só os n primeiros deputados (testes).
 *   --emendas-local <pasta>   lê as emendas dos zips já baixados do Portal da Transparência
 *                             (EmendasParlamentares.zip e AAAA_ApoiamentoEmendasParlamentares.zip).
 *   --emendas-max-dias <n>    idade máxima do agregado de emendas antes de baixar de novo (padrão 6).
 *   --documentos-minutos <n>  tempo máximo lendo documentos de emendas na API do Portal (padrão 20). Só com
 *                             a chave da API na variável de ambiente PORTAL_TRANSPARENCIA_CHAVE.
 *
 * Ordem de trabalho (modo atualizar):
 *   1. gastos de todos os deputados (até 60% do tempo): legislatura atual e legislaturas
 *      antigas ainda sem arquivo — assim os gastos de todos ficam em dia a cada execução;
 *   2. projetos, com o tempo restante, começando pelos atualizados há mais tempo.
 * Em todos os modos, os assessores (secretários parlamentares) de cada deputado são lidos do
 * arquivo diário de funcionários dos Dados Abertos (ver assessores.mjs); se falhar, ficam os anteriores.
 * Também em todos os modos, os preços de combustíveis da ANP (planilhas mensais por estado) são
 * baixados e gravados em anp.json (ver src/analises/anp.js); se falhar, fica o arquivo anterior.
 * Ainda em todos os modos, a presença nas votações nominais do Plenário na legislatura atual
 * (arquivos anuais de votações e votos + histórico de exercício de cada deputado na API) é
 * gravada em presenca.json (ver presenca.mjs); se falhar, fica o arquivo anterior. E a moradia em
 * Brasília (apartamento funcional, auxílio-moradia e complemento pela cota), por ano, vai para
 * moradia.json (ver moradia.mjs). As emendas parlamentares individuais e os apoios a emendas de
 * comissão e de relator (Portal da Transparência) vão para emendas/ (ver emendas.mjs): os arquivos
 * do Portal só são baixados de novo a cada --emendas-max-dias, e nunca no modo reaproveitar. A votação
 * de cada deputado nas eleições (TSE, por município) vai para eleicoes/ (ver eleicoes.mjs), a partir da
 * semente eleicoes-semente.json.gz; os nomes civis (usados para achar o candidato) ficam em eleicoes/nomes.json.
 * Se a API falhar para vários deputados seguidos (fora do ar), a etapa para de consultá-la
 * e os demais mantêm os dados anteriores. Nada já publicado é apagado por uma falha, e uma
 * resposta com bem menos despesas do que a versão anterior é descartada como suspeita.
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
import zlib from 'zlib'
import { gerarAssessores } from './assessores.mjs'
import { gerarPresenca } from './presenca.mjs'
import { gerarMoradia } from './moradia.mjs'
import { obterAgregado, gravarEmendas, gravarGz, clienteApiPortal, lerCacheDocumentos, buscarDocumentosEmendas, emendasComEmpresa } from './emendas.mjs'
import { lerSemente, gravarEleicoes } from './eleicoes.mjs'

const LIMITE_FALHAS_SEGUIDAS = 10 // deputados seguidos com falha na API: a etapa para de consultá-la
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
  xlsx: 'src/analises/xlsx.js',
  anp: 'src/analises/anp.js',
  presenca: 'src/analises/presenca.js',
  moradia: 'src/analises/moradia.js',
  emendas: 'src/analises/emendas.js',
  eleicoes: 'src/analises/eleicoes.js',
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
  const a = { modo: 'atualizar', limiteMinutos: 300, paralelo: null, timeoutSegundos: 60, emendasMaxDias: 6, documentosMinutos: 20 }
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
    else if (k === '--timeout-segundos') a.timeoutSegundos = Number(v())
    else if (k === '--deputados') a.deputados = v().split(',').map((s) => Number(s.trim())).filter(Boolean)
    else if (k === '--max') a.max = Number(v())
    else if (k === '--emendas-local') a.emendasLocal = path.resolve(v())
    else if (k === '--emendas-max-dias') a.emendasMaxDias = Number(v())
    else if (k === '--documentos-minutos') a.documentosMinutos = Number(v())
    else if (k === '--help' || k === '-h') a.ajuda = true
    else throw new Error(`Opção desconhecida: ${k}`)
  }
  if (a.ajuda) return a
  if (!a.saida) throw new Error('Informe --saida <pasta>')
  if (!['atualizar', 'reaproveitar'].includes(a.modo)) throw new Error('--modo deve ser "atualizar" ou "reaproveitar"')
  if (a.anterior && path.resolve(a.anterior) === path.resolve(a.saida)) throw new Error('--anterior e --saida devem ser pastas diferentes')
  if (!(a.limiteMinutos > 0)) throw new Error('--limite-minutos inválido')
  if (!(a.timeoutSegundos > 0)) throw new Error('--timeout-segundos inválido')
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
  const contagem = { gastosAtualizados: 0, gastosComFalha: 0, projetosAtualizados: 0, projetosComFalha: 0, reaproveitados: 0, semDados: 0 }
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

  const novoLoader = (id, atual) => {
    const loader = new DespesasLoader(() => {})
    loader.timeoutMs = args.timeoutSegundos * 1000
    loader.legislaturaAtual.set(id, atual)
    loader.exportar.add(id) // todas as legislaturas com o detalhamento de cada despesa
    return loader
  }

  /**
   * Etapa 1 — gastos: consulta a API (legislatura atual e legislaturas antigas ainda sem
   * arquivo) e grava os arquivos de despesas. Os projetos anteriores são mantidos por ora.
   * Devolve { ok, log } — ok = a legislatura atual foi atualizada.
   */
  async function gerarGastos(dep) {
    const id = dep.id
    const atual = dep.idLegislatura || legislaturaAtual()
    const ant = antPorId.get(id)
    const loader = novoLoader(id, atual)

    // Legislaturas passadas já publicadas: copiadas, sem consultar a API
    const semente = []
    const reaproveitadas = new Map()
    if (ant && ant.despesas) {
      for (const leg of Object.keys(ant.despesas).map(Number)) {
        if (leg >= atual) continue
        // arquivo sem nenhuma despesa: pode ter vindo de uma resposta vazia da API; consulta de novo
        if (!(ant.despesas[leg] && ant.despesas[leg].n > 0)) continue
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
    loader.semear(semente)

    try {
      await loader.loadDeputado(id, { projetos: false })
    } finally {
      loader.stop()
    }

    // Histórico de legislaturas
    const hist = loader.get(histKeyOf(id))
    const todas = hist && hist.todasLegislaturas ? hist.todasLegislaturas : (ant && ant.legislaturas) || null
    const reg = registroBase(dep, todas)
    const legs = Array.from(new Set([
      ...(hist && hist.legislaturas ? hist.legislaturas : [atual, ...((todas || []).filter((l) => l >= PRIMEIRA_LEGISLATURA_COM_DESPESAS))]),
      // nada que já estava publicado é descartado, mesmo se o histórico vier incompleto
      ...Object.keys((ant && ant.despesas) || {}).map(Number),
    ]))
    let atualOk = false
    const resumoLog = []

    for (const leg of legs) {
      const e = loader.get(keyOf(id, leg))
      const infoAnt = ant && ant.despesas && ant.despesas[leg]
      const manterAnterior = async (motivo) => {
        erros.push(`${dep.nome} (${id}) — gastos da ${leg}ª: ${motivo}`)
        // (um arquivo anterior vazio da legislatura atual não é mantido: sem ele, o app consulta a API)
        if (infoAnt && !(leg === atual && !(infoAnt.n > 0)) && await copiar(`despesas/${id}/${leg}.json`)) {
          reg.despesas[leg] = infoAnterior(ant, leg)
        }
      }
      if (reaproveitadas.has(leg)) {
        reg.despesas[leg] = reaproveitadas.get(leg)
      } else if (e && e.status === 'done' && e.detalhado) {
        const doc = montarDocumentoDespesas(e, agora)
        // Proteção: os gastos de uma legislatura só crescem. Se a API devolver bem menos
        // despesas do que já estava publicado (resposta vazia ou incompleta), fica a versão anterior.
        if (infoAnt && infoAnt.n > 0 && doc.nDespesas < infoAnt.n * 0.9) {
          await manterAnterior(`resposta suspeita da API (${doc.nDespesas} despesas; antes ${infoAnt.n}) — mantida a versão anterior`)
          continue
        }
        // Legislatura atual sem nenhuma despesa: a API às vezes responde vazio sob carga.
        // Não publica o arquivo vazio (o app consulta a API ao abrir o deputado).
        if (leg === atual && doc.nDespesas === 0) {
          await manterAnterior('a API devolveu 0 despesas para a legislatura atual — arquivo vazio não publicado')
          continue
        }
        saida.gravar(`despesas/${id}/${leg}.json`, doc)
        reg.despesas[leg] = { t: doc.total, c: categorias.pares(doc.porCategoria), n: doc.nDespesas, em: agora }
        if (leg === atual) atualOk = true
        resumoLog.push(`${leg}ª: ${doc.nDespesas} despesas`)
      } else {
        await manterAnterior((e && e.error) || 'não baixados')
      }
    }

    // Projetos: por enquanto, os anteriores (a etapa 2 atualiza)
    if (ant && ant.projetos && await copiar(`projetos/${id}.json`)) reg.projetos = ant.projetos
    reg.atualizadoEm = atualOk ? agora : (ant && ant.atualizadoEm) || null
    registros.set(id, reg)
    return { ok: atualOk, log: resumoLog.join(', ') }
  }

  /** Etapa 2 — projetos: consulta a API (só os ainda não finalizados) e grava o arquivo. */
  async function gerarProjetos(dep) {
    const id = dep.id
    const reg = registros.get(id)
    if (!reg) return { ok: false, log: 'sem registro' }
    const ant = antPorId.get(id)
    const loader = novoLoader(id, dep.idLegislatura || legislaturaAtual())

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
    loader.semear([{ key: projKeyOf(id), id, status: 'pending', lista: null, itens: finais, progress: 0, error: null }])
    try {
      await loader.loadProjetos(id)
    } finally {
      loader.stop()
    }

    const pe = loader.get(projKeyOf(id))
    if (!(pe && pe.status === 'done' && pe.lista)) {
      erros.push(`${dep.nome} (${id}) — projetos: ${(pe && pe.error) || 'não baixados'} — mantida a versão anterior`)
      return { ok: false, log: '' }
    }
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
    return { ok: true, log: `${doc.itens.length} projetos` }
  }

  /**
   * Executa uma etapa para uma fila de deputados, com N em paralelo, até o prazo.
   * Se a API falhar para muitos deputados seguidos (fora do ar), a etapa para de consultá-la.
   */
  async function executarEtapa(nome, fila, prazoEtapa, fazer, seNaoFizer) {
    let feitos = 0
    let falhasSeguidas = 0
    let parou = null
    const total = fila.length
    const trabalhador = async () => {
      for (;;) {
        const dep = fila.shift()
        if (!dep) return
        if (!parou && Date.now() >= prazoEtapa) parou = `limite de tempo da etapa atingido`
        if (!parou && falhasSeguidas >= LIMITE_FALHAS_SEGUIDAS) parou = `${falhasSeguidas} deputados seguidos com falha na API da Câmara`
        if (parou) {
          if (seNaoFizer) await seNaoFizer(dep)
          continue
        }
        const t0 = Date.now()
        let r
        try {
          r = await fazer(dep)
        } catch (e) {
          erros.push(`${dep.nome} (${dep.id}) — ${nome}: ${e.message}`)
          if (seNaoFizer && !registros.has(dep.id)) await seNaoFizer(dep)
          r = { ok: false, log: `erro: ${e.message}` }
        }
        falhasSeguidas = r.ok ? 0 : falhasSeguidas + 1
        feitos += 1
        const s = ((Date.now() - t0) / 1000).toFixed(0)
        console.log(`[${nome} ${feitos}/${total}] ${dep.nome} (${dep.id}): ${r.ok ? 'atualizado' : 'falhou — mantidos os dados anteriores'}${r.log ? ` — ${r.log}` : ''} (${s}s)`)
      }
    }
    await Promise.all(Array.from({ length: Math.max(1, args.paralelo) }, trabalhador))
    if (parou) console.log(`Etapa "${nome}" interrompida: ${parou}. Os demais deputados mantêm os dados anteriores.`)
    return { feitos, parou }
  }

  const emDe = (d, campo) => {
    const a = antPorId.get(d.id)
    if (!a) return ''
    if (campo === 'gastos') {
      const info = a.despesas && a.despesas[d.idLegislatura || legislaturaAtual()]
      return String((info && info.em) || '')
    }
    return String((a.projetos && a.projetos.em) || '')
  }
  // Ordem: primeiro quem não tem dados publicados, depois os atualizados há mais tempo
  const ordenarPor = (campo) => deputados.slice().sort((a, b) => emDe(a, campo).localeCompare(emDe(b, campo)))

  if (args.modo === 'reaproveitar') {
    const fila = deputados.slice()
    await Promise.all(Array.from({ length: Math.max(1, args.paralelo) }, async () => {
      for (;;) { const dep = fila.shift(); if (!dep) return; await reaproveitar(dep) }
    }))
    console.log(`${deputados.length} deputados: dados anteriores mantidos.`)
  } else {
    // Etapa 1: gastos de todos (prioridade), com até 60% do tempo; etapa 2: projetos, com o restante
    const prazoGastos = inicio + (prazo - inicio) * 0.6
    const r1 = await executarEtapa('gastos', ordenarPor('gastos'), prazoGastos, async (dep) => {
      const r = await gerarGastos(dep)
      if (r.ok) contagem.gastosAtualizados += 1
      else contagem.gastosComFalha += 1
      return r
    }, reaproveitar)
    void r1
    const r2 = await executarEtapa('projetos', ordenarPor('projetos').filter((d) => registros.has(d.id)), prazo, async (dep) => {
      const r = await gerarProjetos(dep)
      if (r.ok) contagem.projetosAtualizados += 1
      else contagem.projetosComFalha += 1
      return r
    }, null)
    void r2
  }

  // 3. Assessores de cada deputado (arquivo diário de funcionários; rápido, em todos os modos)
  const baixarJson = comRetentativas(async (url) => (await axios.get(url, { timeout: 180000, headers: { Accept: 'application/json' } })).data, 3)
  const assessores = await gerarAssessores({ baixar: baixarJson, anterior, saida, agora })
  if (!assessores.atualizado) erros.push(`assessores: ${assessores.motivo}`)

  // 3b. Preços de combustíveis da ANP (para a comparação de combustível): planilhas mensais por
  //     estado, baixadas a cada execução; se falhar, fica o arquivo anterior.
  const anp = { atualizado: false }
  try {
    const planilhas = []
    for (const arq of m.anp.ARQUIVOS_ANP) {
      const r = await comRetentativas(() => axios.get(m.anp.URL_ANP + arq, { responseType: 'arraybuffer', timeout: 180000 }), 3)()
      planilhas.push(...(await m.xlsx.lerXlsx(new Uint8Array(r.data), { inflar: (b) => zlib.inflateRawSync(b) })))
    }
    const precos = m.anp.montarPrecosAnp(planilhas)
    saida.gravar('anp.json', precos)
    Object.assign(anp, { atualizado: true, inicio: precos.inicio, fim: precos.fim })
    console.log(`Preços da ANP: ${precos.inicio} a ${precos.fim}`)
  } catch (e) {
    anp.motivo = e.message
    if (await copiar('anp.json')) anp.motivo += ' (mantido o arquivo anterior)'
    erros.push(`preços da ANP: ${anp.motivo}`)
  }

  // 3c. Presença nas votações nominais do Plenário (legislatura atual)
  const legAtual = legislaturaAtual()
  const infoLeg = m.legislaturas.getLegislatura(legAtual)
  const presenca = await gerarPresenca({
    p: m.presenca,
    baixarTexto: comRetentativas(async (url) => Buffer.from((await axios.get(url, { responseType: 'arraybuffer', timeout: 300000 })).data).toString('utf8'), 3),
    baixarJson: comRetentativas(async (url) => (await axios.get(url, { timeout: args.timeoutSegundos * 1000, headers: { Accept: 'application/json' } })).data, 3),
    api: API,
    deputados,
    legislatura: { id: legAtual, inicio: infoLeg.inicio, fim: infoLeg.fim },
    anterior, saida, agora,
    paralelo: Math.max(2, args.paralelo),
  })
  if (!presenca.atualizado) erros.push(`presença: ${presenca.motivo}`)

  // 3d. Moradia em Brasília (pesquisa de imóveis funcionais e auxílio-moradia do portal da Câmara)
  const moradia = await gerarMoradia({
    m: m.moradia,
    baixarTexto: comRetentativas(async (url) => Buffer.from((await axios.get(url, {
      responseType: 'arraybuffer', timeout: 120000, headers: { 'User-Agent': 'posicionamento-parlamentares (gerador de dados estaticos; github.com/mashiro11)' },
    })).data).toString('utf8'), 3),
    legislatura: { id: legAtual, inicio: infoLeg.inicio, fim: infoLeg.fim },
    anterior, saida, agora,
  })
  if (!moradia.atualizado) erros.push(`moradia: ${moradia.motivo}`)

  // 4. Índice (na ordem da lista: alfabética) e metadados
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

  // 5. Emendas parlamentares (Portal da Transparência): individuais e apoios a emendas de comissão/relator
  const emendas = { atualizado: false }
  try {
    let ant = null
    try { ant = await anterior.bytes('emendas/portal.json.gz') } catch (e) { /* sem agregado anterior */ }
    const r = await obterAgregado({
      e: m.emendas,
      baixar: comRetentativas(async (url) => Buffer.from((await axios.get(url, {
        responseType: 'arraybuffer', timeout: 900000, maxContentLength: Infinity, maxBodyLength: Infinity,
        headers: { 'User-Agent': 'posicionamento-parlamentares (gerador de dados estaticos; github.com/mashiro11)' },
      })).data), 3),
      anterior: ant,
      pastaLocal: args.emendasLocal,
      semente: path.join(RAIZ, 'scripts', 'dados-estaticos', 'emendas-semente.json.gz'),
      semDownload: args.modo === 'reaproveitar',
      maxDias: args.emendasMaxDias,
      agora,
    })
    erros.push(...r.problemas.map((x) => `emendas: ${x}`))
    if (r.agregado) {
      const pessoas = indice.deputados.map((d) => ({ id: d.id, nome: d.nome, uf: d.siglaUf, ...m.emendas.anosDaLegislatura(d.legislaturas || [d.idLegislatura]) }))
      // documentos das emendas pagas a empresas (destino e descrição da compra): API do Portal, com chave
      let docs = { versao: 1, emendas: {} }
      try { docs = lerCacheDocumentos(await anterior.bytes('emendas/documentos.json.gz')) } catch (e) { /* sem cache */ }
      const chave = process.env.PORTAL_TRANSPARENCIA_CHAVE
      if (chave && args.modo === 'atualizar') {
        const { porPessoa } = m.emendas.atribuir(r.agregado, pessoas)
        const codigos = emendasComEmpresa(r.agregado, [...porPessoa.values()].flatMap((x) => x.autores))
        const api = clienteApiPortal({
          chave,
          http: async (url, headers, timeout) => {
            const resp = await axios.get(url, { headers, timeout, validateStatus: () => true })
            return { status: resp.status, json: async () => resp.data }
          },
        })
        const rd = await buscarDocumentosEmendas({ api, cache: docs, codigos, prazo: Date.now() + args.documentosMinutos * 60000, agora })
        emendas.documentos = { buscadas: rd.buscadas, pendentes: rd.pendentes, noCache: Object.keys(docs.emendas).length }
        if (rd.erro) erros.push(`documentos das emendas: ${rd.erro}`)
      } else {
        emendas.documentos = { noCache: Object.keys(docs.emendas).length, motivo: chave ? 'modo reaproveitar' : 'sem chave da API (PORTAL_TRANSPARENCIA_CHAVE)' }
      }
      if (Object.keys(docs.emendas).length) saida.gravar('emendas/documentos.json.gz', gravarGz(docs))
      const res = gravarEmendas({
        e: m.emendas, agregado: r.agregado, pessoas, gravar: saida.gravar, agora, documentos: Object.keys(docs.emendas).length ? docs : null,
        fonte: 'Portal da Transparência (CGU) — emendas parlamentares e apoiamento de emendas (https://portaldatransparencia.gov.br/download-de-dados)',
      })
      Object.assign(emendas, { atualizado: true, origem: r.origem, dadosDe: r.agregado.geradoEm, ...res })
      console.log(`Emendas: ${r.origem}; dados de ${r.agregado.geradoEm}.`)
    } else {
      emendas.motivo = 'sem download, agregado anterior ou semente'
      erros.push(`emendas: ${emendas.motivo}`)
    }
  } catch (e) {
    emendas.motivo = e.message
    erros.push(`emendas: ${e.message}`)
  }

  // 6. Eleições (TSE): votação de cada deputado, por município, em cada legislatura desde 1994
  const eleicoes = { atualizado: false }
  try {
    const semente = lerSemente(path.join(RAIZ, 'scripts', 'dados-estaticos', 'eleicoes-semente.json.gz'))
    if (!semente) throw new Error('semente das eleições ausente')
    // nomes civis: da execução anterior, da semente e, no modo atualizar, da API para quem faltar
    let civis = { ...((semente.civis && semente.civis.camara) || {}) }
    try { Object.assign(civis, JSON.parse((await anterior.bytes('eleicoes/nomes.json')).toString('utf8'))) } catch (e) { /* sem anterior */ }
    if (args.modo === 'atualizar') {
      const faltam = indice.deputados.filter((d) => !civis[d.id])
      for (const d of faltam) {
        try {
          const r = await comRetentativas(() => axios.get(`${API}/deputados/${d.id}`, { timeout: args.timeoutSegundos * 1000, headers: { Accept: 'application/json' } }), 2)()
          if (r.data && r.data.dados && r.data.dados.nomeCivil) civis[d.id] = r.data.dados.nomeCivil
        } catch (e) { /* tenta na próxima execução */ }
      }
    }
    const ids = new Set(indice.deputados.map((d) => String(d.id)))
    civis = Object.fromEntries(Object.entries(civis).filter(([id]) => ids.has(String(id))))
    saida.gravar('eleicoes/nomes.json', civis)
    const pessoas = indice.deputados.map((d) => ({
      id: d.id, nome: d.nome, outrosNomes: civis[d.id] ? [civis[d.id]] : [], uf: d.siglaUf, legislaturas: d.legislaturas || [d.idLegislatura],
    }))
    Object.assign(eleicoes, { atualizado: true, ...gravarEleicoes({ e: m.eleicoes, semente, pessoas, casa: 'dep', gravar: saida.gravar, agora }) })
  } catch (e) {
    eleicoes.motivo = e.message
    erros.push(`eleições: ${e.message}`)
  }

  const meta = {
    formato: FORMATO_ESTATICO,
    versao: VERSAO_ESTATICO,
    geradoEm: agora,
    modo: args.modo,
    duracaoMinutos: Math.round((Date.now() - inicio) / 600) / 100,
    deputados: indice.deputados.length,
    ...contagem,
    assessores,
    anp,
    presenca,
    moradia,
    emendas,
    eleicoes,
    erros: erros.slice(0, 200),
    arquivos: saida.arquivos + 1,
    bytes: saida.bytes,
  }
  saida.gravar('meta.json', meta)

  const mb = (saida.bytes / 1024 / 1024).toFixed(1)
  console.log(`\nConcluído em ${meta.duracaoMinutos} min: ${meta.deputados} deputados ` +
    `(gastos: ${contagem.gastosAtualizados} atualizados, ${contagem.gastosComFalha} com falha; ` +
    `projetos: ${contagem.projetosAtualizados} atualizados, ${contagem.projetosComFalha} com falha; ` +
    `${contagem.reaproveitados} só mantidos, ${contagem.semDados} sem dados), ` +
    `${meta.arquivos} arquivos, ${mb} MB.`)
  if (erros.length) console.log(`${erros.length} problema(s) — ver ${path.join(args.saida, 'meta.json')}:\n  ${erros.slice(0, 20).join('\n  ')}`)
  if (saida.bytes > 900 * 1024 * 1024) console.warn('Aviso: perto do limite de 1 GB do GitHub Pages.')
}

main().catch((e) => {
  console.error(`Erro: ${e.message}`)
  process.exit(1)
})
