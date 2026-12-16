import axios from 'axios'

/*
 * Fila sequencial de download das despesas (cota parlamentar) dos deputados.
 *
 * - Baixa UM deputado por vez, página a página (100 itens por página).
 * - Cada deputado das filas em lote é uma tarefa que busca o histórico dele e baixa
 *   TODAS as legislaturas em que participou (desde 2008, quando começam os dados
 *   da cota), começando pela atual. Das legislaturas antigas, guarda só os totais
 *   por categoria (para economizar memória); o detalhamento é baixado quando a
 *   legislatura é aberta na tela do deputado.
 * - Filas:
 *   * prioridade: deputados abertos na tela (prioritize). São baixados sempre,
 *     na frente de qualquer outra fila, mesmo com todas pausadas.
 *   * em lote (startQueue/pauseQueue): a geral ("todos") e uma por grupo
 *     ("estado:SP", "partido:PT"...). Cada uma pode ser iniciada e pausada
 *     separadamente; pausar interrompe no fim da página atual e iniciar de novo
 *     retoma de onde parou. Com várias filas ativas, a iniciada primeiro é
 *     atendida primeiro. Um deputado que está em mais de uma fila é baixado uma vez só.
 * - Quando um deputado é aberto, o download em andamento é interrompido no fim
 *   da página atual e retomado depois, sem perder o que já foi baixado.
 * - As mudanças são enviadas em lote (onChange) para evitar re-renderizações
 *   excessivas na interface.
 * - Fonte estática (opcional, usarFonteEstatica): arquivos JSON pré-gerados e
 *   publicados junto com o app (GitHub Pages). Quando existem, são lidos no lugar
 *   das centenas de páginas da API; se faltarem ou falharem, a API é usada.
 *   O índice (semear) já traz os totais de todos os deputados.
 */

const API = 'https://dadosabertos.camara.leg.br/api/v2'
const ITENS_POR_PAGINA = 100
const MAX_TENTATIVAS = 4
const FLUSH_MS = 400
const PRIMEIRA_LEGISLATURA_COM_DESPESAS = 53

// Cópia do que já se sabe de uma legislatura, para restaurar se a atualização falhar
const copiaParaRestaurar = (e) => (e && e.status === 'done' ? {
  total: e.total,
  byCategory: e.byCategory,
  despesas: e.despesas || [],
  detalhado: !!e.detalhado && !e.resumoOnly,
  fonte: e.fonte || null,
  atualizadoEm: e.atualizadoEm || null,
  nDespesas: e.nDespesas,
} : (e && e.anterior) || null)

export const keyOf = (id, idLegislatura) => `${id}-${idLegislatura}`

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const lastPageFromLinks = (links = []) => {
  const last = links.find((l) => l.rel === 'last')
  if (!last) return null
  try {
    const pagina = parseInt(new URL(last.href).searchParams.get('pagina'), 10)
    return Number.isFinite(pagina) ? pagina : null
  } catch (e) {
    return null
  }
}

// Reaproveita strings repetidas (tipo de despesa, fornecedor...) para economizar memória
const internPool = new Map()
const intern = (s) => {
  if (s === null || s === undefined) return s
  const found = internPool.get(s)
  if (found !== undefined) return found
  internPool.set(s, s)
  return s
}

/*
 * Correção de sinal: a API v2 da Câmara passou a devolver o valorLiquido das
 * despesas reembolsadas (divulgação, combustível, telefonia...) com sinal
 * NEGATIVO, embora o valorDocumento seja positivo. Os arquivos anuais oficiais
 * trazem esses mesmos lançamentos com valor positivo.
 * Créditos verdadeiros (ex.: bilhete aéreo de compensação) têm valorDocumento
 * e valorLiquido negativos, e por isso são mantidos como estão.
 */
const corrigirValor = (d) => {
  const liquido = Number(d.valorLiquido) || 0
  const documento = Number(d.valorDocumento) || 0
  if (liquido < 0 && documento > 0) return { valor: -liquido, corrigido: true }
  return { valor: liquido, corrigido: false }
}

// Mantém apenas os campos usados pela aplicação
const slim = (d) => {
  const { valor, corrigido } = corrigirValor(d)
  return {
  ano: d.ano,
  mes: d.mes,
  tipoDespesa: intern(d.tipoDespesa),
  codDocumento: d.codDocumento,
  tipoDocumento: intern(d.tipoDocumento),
  dataDocumento: d.dataDocumento,
  numDocumento: d.numDocumento,
  valorDocumento: d.valorDocumento,
  valorLiquido: valor,
  sinalCorrigido: corrigido,
  valorGlosa: d.valorGlosa,
  urlDocumento: d.urlDocumento || null,
  nomeFornecedor: intern(d.nomeFornecedor),
  cnpjCpfFornecedor: intern(d.cnpjCpfFornecedor),
  }
}

const somar = (total, byCategory, despesas) => {
  const cat = { ...byCategory }
  let t = total
  despesas.forEach((d) => {
    t += d.valorLiquido
    cat[d.tipoDespesa] = (cat[d.tipoDespesa] || 0) + d.valorLiquido
  })
  return { total: t, byCategory: cat }
}

export const FILA_GERAL = 'todos'
export const histKeyOf = (id) => `hist-${id}`
export const projKeyOf = (id) => `proj-${id}`

// Tipos de proposição considerados "projetos"
export const TIPOS_PROJETO = ['PL', 'PLP', 'PEC', 'PDL', 'PRC']
const PROJETOS_EM_PARALELO = 3 // cada projeto usa 2 consultas (detalhes + autores)

const textoCurto = (t, n) => (t && t.length > n ? t.slice(0, n - 1) + '…' : t || '')

// Dados de um projeto guardados pelo app (situação atual = etapa de tramitação)
const resumoDoProjeto = (p, detalhe, autores, idDeputado) => {
  const st = (detalhe && detalhe.statusProposicao) || {}
  const eu = (autores || []).find((a) => (a.uri || '').endsWith('/' + idDeputado))
  return {
    id: p.id,
    sigla: `${p.siglaTipo} ${p.numero}/${p.ano}`,
    siglaTipo: p.siglaTipo,
    ementa: textoCurto((detalhe && detalhe.ementa) || p.ementa, 320),
    dataApresentacao: detalhe && detalhe.dataApresentacao,
    codSituacao: st.codSituacao || null,
    situacao: st.descricaoSituacao || null,
    orgao: st.siglaOrgao || null,
    tramitacao: st.descricaoTramitacao || null,
    despacho: textoCurto(st.despacho, 220),
    dataSituacao: st.dataHora || null,
    autorPrincipal: !!(eu && eu.ordemAssinatura === 1),
    nAutores: (autores || []).length,
  }
}

const novaEntrada = (key, id, idLegislatura, detalhado) => ({
  key, id, idLegislatura,
  status: 'pending',    // pending | loading | done | error
  detalhado,            // true: guarda cada despesa; false: só os totais
  resumoOnly: false,    // true: baixada sem detalhamento (só totais)
  despesas: [],
  nextPage: 1,
  lastPage: null,
  progress: 0,
  total: 0,
  byCategory: {},
  acumTotal: 0,         // acumuladores durante o download
  acumCategorias: {},
  manterResumo: false,  // recarregando detalhes de uma legislatura que já tinha os totais
  error: null,
})

export default class DespesasLoader {
  constructor(onChange) {
    this.onChange = onChange
    this.timeoutMs = 30000 // tempo máximo por requisição à API (o gerador de dados estáticos usa mais)
    // Fila de prioridade: tarefas { tipo: 'leg', key } ou { tipo: 'dep', id }
    this.priorityQueue = []
    // Filas em lote: nome -> { ids: [deputadoId], paused, started }
    this.queues = new Map()
    this.queueOrder = []
    this.entries = new Map()
    this.legislaturaAtual = new Map() // deputadoId -> legislatura atual
    this.exportar = new Set()         // deputados pedidos para download: todas as legislaturas com detalhes
    this.pending = {}
    this.flushTimer = null
    this.running = false
    this.stopped = false
    this.currentKey = null    // entrada (deputado/legislatura) sendo baixada agora
    this.currentKind = null   // 'priority' | 'bulk'
    this.currentQueue = null
    this.currentTask = null
    this.preemptRequested = false
    this.fonteEstatica = null   // { despesas(id, leg), projetos(id) } -> Promise<entrada | null>
    this.semEstatico = new Set() // chaves que devem vir da API (usuário pediu dados mais recentes)
  }

  get(key) {
    return this.entries.get(key)
  }

  // ---------- estado ----------

  update(key, patch) {
    const next = { ...this.entries.get(key), ...patch }
    this.entries.set(key, next)
    this.pending[key] = next
    this.scheduleFlush()
    return next
  }

  scheduleFlush() {
    if (this.flushTimer || this.stopped) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      const changes = this.pending
      this.pending = {}
      if (!this.stopped) this.onChange(changes, this.status())
    }, FLUSH_MS)
  }

  flushNow() {
    if (this.stopped) return
    clearTimeout(this.flushTimer)
    this.flushTimer = null
    const changes = this.pending
    this.pending = {}
    this.onChange(changes, this.status())
  }

  ensureEntry(id, idLegislatura, detalhado) {
    const key = keyOf(id, idLegislatura)
    if (!this.entries.has(key)) {
      const entry = novaEntrada(key, id, idLegislatura, detalhado)
      this.entries.set(key, entry)
      this.pending[key] = entry
      this.scheduleFlush()
    }
    return key
  }

  /** Deputado concluído = histórico conhecido e todas as legislaturas baixadas. */
  deputadoConcluido(id) {
    const hist = this.entries.get(histKeyOf(id))
    // histórico indisponível (erro): considera só a legislatura atual
    const legislaturas = hist && hist.legislaturas
      ? hist.legislaturas
      : (hist && hist.status === 'error' ? [this.legislaturaAtual.get(id)] : null)
    if (!legislaturas) return false
    const proj = this.entries.get(projKeyOf(id))
    if (!proj || proj.status !== 'done') return false
    return legislaturas.every((leg) => {
      const e = this.entries.get(keyOf(id, leg))
      return e && e.status === 'done'
    })
  }

  status() {
    const queues = {}
    const runningKeys = new Set()
    this.queues.forEach((q, name) => {
      const pendentes = q.ids.filter((id) => !this.deputadoConcluido(id))
      const emAndamento = this.currentQueue === name ? 1 : 0
      queues[name] = { paused: q.paused, started: q.started, pending: pendentes.length + emAndamento }
      if (!q.paused) pendentes.forEach((id) => runningKeys.add(keyOf(id, this.legislaturaAtual.get(id))))
    })
    if (this.currentKey) runningKeys.add(this.currentKey)
    this.priorityQueue.forEach((t) => runningKeys.add(t.tipo === 'leg' ? t.key : keyOf(t.id, this.legislaturaAtual.get(t.id))))
    return {
      currentKey: this.currentKey,
      currentKind: this.currentKind,
      currentQueue: this.currentQueue,
      queues,
      runningKeys: Array.from(runningKeys),
    }
  }

  // ---------- filas ----------

  /** "Carregar todos" (geral ou de um grupo): inicia/retoma a fila `name` com estes deputados. */
  startQueue(name, tasks) {
    let q = this.queues.get(name)
    if (!q) {
      q = { ids: [], paused: true, started: false }
      this.queues.set(name, q)
    }
    const naFila = new Set(q.ids)
    tasks.forEach(({ id, idLegislatura }) => {
      this.legislaturaAtual.set(id, idLegislatura)
      this.ensureEntry(id, idLegislatura, true)
      // tarefas com erro voltam a ser tentadas
      this.entries.forEach((e) => { if (e.id === id && e.status === 'error') this.update(e.key, { status: 'pending', error: null }) })
      if (naFila.has(id) || this.deputadoConcluido(id)) return
      q.ids.push(id)
      naFila.add(id)
    })
    q.started = true
    q.paused = false
    if (!this.queueOrder.includes(name)) this.queueOrder.push(name)
    this.run()
    this.flushNow()
  }

  /** "Pausar": interrompe a fila `name` no fim da página atual. As outras continuam. */
  pauseQueue(name) {
    const q = this.queues.get(name)
    if (!q) return
    q.paused = true
    if (this.currentTask && this.currentKind === 'bulk' && this.currentQueue === name) this.preemptRequested = true
    this.flushNow()
  }

  startAll(tasks) { this.startQueue(FILA_GERAL, tasks) }
  pause() { this.pauseQueue(FILA_GERAL) }

  /**
   * Deputado aberto na tela: baixa a legislatura pedida (com detalhamento) na frente
   * de qualquer fila e, em seguida, as demais legislaturas dele (para o resumo).
   */
  prioritize(id, idLegislatura) {
    if (!this.legislaturaAtual.has(id)) this.legislaturaAtual.set(id, idLegislatura)
    const key = this.ensureEntry(id, idLegislatura, true)
    let entry = this.entries.get(key)
    const baixandoAgora = this.currentKey === key

    // Legislatura baixada só com os totais (ou incompleta sem detalhes): será baixada de novo com detalhes
    const precisaDetalhe = !entry.detalhado
    if (precisaDetalhe && !baixandoAgora) entry = this.prepararDetalhado(key)
    const novas = []
    if ((entry.status !== 'done' || precisaDetalhe) && !(baixandoAgora && !precisaDetalhe)) novas.push({ tipo: 'leg', key })
    if (!this.deputadoConcluido(id)) novas.push({ tipo: 'dep', id })
    if (entry.status === 'error') this.update(key, { status: 'pending', error: null })
    if (!novas.length) return

    const ids = new Set(novas.map((t) => (t.tipo === 'leg' ? 'leg:' + t.key : 'dep:' + t.id)))
    this.priorityQueue = this.priorityQueue.filter((t) => !ids.has(t.tipo === 'leg' ? 'leg:' + t.key : 'dep:' + t.id))
    this.priorityQueue.unshift(...novas)
    // interrompe o download em andamento, a menos que já seja deste deputado (e com o detalhamento necessário)
    const mesmoDeputado = this.currentTask && this.currentTask.tipo === 'dep' && this.currentTask.id === id && this.currentKind === 'priority'
    if (this.currentTask && (!mesmoDeputado || (baixandoAgora && precisaDetalhe))) {
      this.preemptRequested = true
    }
    this.scheduleFlush()
    this.run()
  }

  /**
   * Download dos dados do deputado: garante histórico, projetos e TODAS as legislaturas
   * com o detalhamento de cada despesa (as antigas normalmente ficam só com os totais).
   * Passa na frente de qualquer fila, como um deputado aberto na tela.
   */
  prepararExportacao(id, idLegislatura) {
    if (!this.legislaturaAtual.has(id)) this.legislaturaAtual.set(id, idLegislatura)
    this.exportar.add(id)
    // tarefas com erro voltam a ser tentadas
    this.entries.forEach((e) => { if (e.id === id && e.status === 'error') this.update(e.key, { status: 'pending', error: null }) })
    this.priorityQueue = this.priorityQueue.filter((t) => !(t.tipo === 'dep' && t.id === id))
    this.priorityQueue.unshift({ tipo: 'dep', id })
    const mesmoDeputado = this.currentTask && this.currentTask.tipo === 'dep' && this.currentTask.id === id
    if (this.currentTask && !mesmoDeputado) this.preemptRequested = true
    this.flushNow()
    this.run()
  }

  /** Prepara uma legislatura para ser baixada de novo, agora com o detalhamento de cada despesa. */
  prepararDetalhado(key) {
    const entry = this.entries.get(key)
    return this.update(key, {
      ...novaEntrada(key, entry.id, entry.idLegislatura, true),
      // se os totais já estavam completos, continuam visíveis durante a recarga
      total: entry.status === 'done' ? entry.total : 0,
      byCategory: entry.status === 'done' ? entry.byCategory : {},
      manterResumo: entry.status === 'done',
      anterior: copiaParaRestaurar(entry),
      falhaAtualizacao: null,
    })
  }

  /**
   * Se a atualização falhar (API fora do ar, tempo esgotado), volta aos dados que já eram
   * conhecidos (ex.: os totais publicados), em vez de apagá-los. Devolve true se restaurou.
   */
  restaurarAnterior(key, erro) {
    const e = this.entries.get(key)
    const ant = e && e.anterior
    if (!ant) return false
    this.update(key, {
      ...ant,
      status: 'done',
      progress: 1,
      resumoOnly: !ant.detalhado,
      manterResumo: false,
      error: null,
      falhaAtualizacao: erro,
      anterior: null,
    })
    return true
  }

  // ---------- fonte estática (arquivos publicados no GitHub Pages) ----------

  usarFonteEstatica(fonte) {
    this.fonteEstatica = fonte
  }

  /**
   * Entradas prontas vindas do índice estático (histórico e totais de cada legislatura).
   * Não sobrescreve o que já foi baixado ou está sendo baixado.
   */
  semear(entradas, legislaturaAtualPorDeputado) {
    if (legislaturaAtualPorDeputado) {
      legislaturaAtualPorDeputado.forEach((leg, id) => { if (!this.legislaturaAtual.has(id)) this.legislaturaAtual.set(id, leg) })
    }
    entradas.forEach((e) => {
      if (this.entries.has(e.key)) return
      this.entries.set(e.key, e)
      this.pending[e.key] = e
    })
    this.flushNow()
  }

  /**
   * "Buscar dados mais recentes": baixa de novo da API a legislatura indicada e os
   * projetos do deputado, ignorando os arquivos estáticos.
   */
  recarregarDaApi(id, idLegislatura) {
    const key = keyOf(id, idLegislatura)
    const pk = projKeyOf(id)
    if (!this.legislaturaAtual.has(id)) this.legislaturaAtual.set(id, idLegislatura)
    this.semEstatico.add(key)
    this.semEstatico.add(pk)
    if (this.currentKey === key || this.currentKey === pk) this.preemptRequested = true
    const e = this.entries.get(key)
    const tinhaTotais = !!(e && e.status === 'done')
    this.update(key, {
      ...novaEntrada(key, id, idLegislatura, true),
      total: tinhaTotais ? e.total : 0,
      byCategory: tinhaTotais ? e.byCategory : {},
      manterResumo: tinhaTotais,
      fonte: null,
      atualizadoEm: null,
      anterior: copiaParaRestaurar(e),
      falhaAtualizacao: null,
    })
    const p = this.entries.get(pk)
    const projAnterior = p && p.status === 'done'
      ? { lista: p.lista, itens: p.itens, fonte: p.fonte || null, atualizadoEm: p.atualizadoEm || null }
      : (p && p.anterior) || null
    this.update(pk, { key: pk, id, status: 'pending', lista: null, itens: {}, progress: 0, error: null, fonte: null, atualizadoEm: null,
                      anterior: projAnterior, falhaAtualizacao: null })
    this.prioritize(id, idLegislatura)
  }

  /** Tenta ler a legislatura dos arquivos estáticos. Devolve 'ok' ou null (usar a API). */
  async carregarEstatico(key) {
    const entry = this.entries.get(key)
    if (!this.fonteEstatica || this.semEstatico.has(key) || entry.nextPage !== 1) return null
    let doc = null
    try {
      doc = await this.fonteEstatica.despesas(entry.id, entry.idLegislatura)
    } catch (e) {
      doc = null
    }
    if (!doc || this.stopped) return null
    const atual = this.entries.get(key)
    this.update(key, {
      status: 'done',
      progress: 1,
      // sem pedido de detalhamento, guarda só os totais (economiza memória)
      detalhado: atual.detalhado,
      resumoOnly: !atual.detalhado,
      despesas: atual.detalhado ? doc.despesas : [],
      total: doc.total,
      byCategory: doc.byCategory,
      manterResumo: false,
      error: null,
      fonte: 'estatico',
      atualizadoEm: doc.atualizadoEm || null,
      anterior: null,
      falhaAtualizacao: null,
    })
    return 'ok'
  }

  retry(id, idLegislatura) {
    this.prioritize(id, idLegislatura)
  }

  nextTask() {
    if (this.priorityQueue.length) return { ...this.priorityQueue.shift(), kind: 'priority', queue: null }
    for (const name of this.queueOrder) {
      const q = this.queues.get(name)
      if (!q || q.paused) continue
      while (q.ids.length) {
        const id = q.ids.shift()
        if (this.deputadoConcluido(id)) continue // já baixado por outra fila ou aberto na tela
        return { tipo: 'dep', id, kind: 'bulk', queue: name }
      }
    }
    return null
  }

  requeue(task) {
    const { kind, queue, ...t } = task
    if (kind === 'priority') this.priorityQueue.splice(this.priorityQueue.length ? 1 : 0, 0, t)
    else if (this.queues.has(queue)) this.queues.get(queue).ids.unshift(t.id)
  }

  async run() {
    if (this.running || this.stopped) return
    this.running = true
    try {
      let task
      while (!this.stopped && (task = this.nextTask())) {
        this.currentTask = task
        this.currentKind = task.kind
        this.currentQueue = task.queue
        this.preemptRequested = false
        let resultado
        if (task.tipo === 'leg') {
          const e = this.entries.get(task.key)
          if (!e.detalhado) this.prepararDetalhado(task.key)
          resultado = this.entries.get(task.key).status === 'done' ? 'ok' : await this.load(task.key)
        } else {
          resultado = await this.loadDeputado(task.id)
        }
        if (resultado === 'interrompido') this.requeue(task)
        this.currentTask = null
        this.currentKey = null
        this.currentKind = null
        this.currentQueue = null
        this.scheduleFlush()
      }
    } finally {
      this.running = false
      this.currentTask = null
      this.currentKey = null
      this.currentKind = null
      this.currentQueue = null
      this.scheduleFlush()
    }
  }

  // ---------- download ----------

  /** Legislaturas do deputado (desde 2008), da atual para a mais antiga. */
  async legislaturasDoDeputado(id) {
    const hk = histKeyOf(id)
    const hist = this.entries.get(hk)
    if (hist && hist.legislaturas) return hist.legislaturas
    const atual = this.legislaturaAtual.get(id)
    let ids = [atual]
    try {
      const r = await this.getWithRetry(`${API}/deputados/${id}/historico`, {})
      ids = Array.from(new Set([atual, ...(r.dados || []).map((h) => h.idLegislatura)]))
    } catch (e) {
      // sem histórico: fica só com a legislatura atual (e tenta de novo numa próxima vez)
      this.update(hk, { key: hk, id, legislaturas: null, status: 'error' })
      return [atual]
    }
    const todasLegislaturas = ids.filter(Boolean).sort((a, b) => b - a)
    const legislaturas = todasLegislaturas.filter((l) => l >= PRIMEIRA_LEGISLATURA_COM_DESPESAS)
    // todasLegislaturas: todas em que participou (inclusive antes de 2008, sem dados de cota)
    this.update(hk, { key: hk, id, legislaturas, todasLegislaturas, status: 'done' })
    return legislaturas
  }

  async loadDeputado(id, opcoes = {}) {
    const legislaturas = await this.legislaturasDoDeputado(id)
    if (this.stopped) return 'interrompido'
    if (this.preemptRequested) { this.preemptRequested = false; return 'interrompido' }
    const atual = this.legislaturaAtual.get(id)
    // Ordem: gastos da legislatura atual -> projetos -> gastos das legislaturas antigas
    // (opcoes.projetos === false: só os gastos — o gerador de dados estáticos baixa os projetos depois)
    const etapas = [atual, ...(opcoes.projetos === false ? [] : ['projetos']), ...legislaturas.filter((l) => l !== atual)]
    for (const etapa of etapas) {
      let r
      if (etapa === 'projetos') {
        r = await this.loadProjetos(id)
      } else {
        if (!legislaturas.includes(etapa)) continue
        // a atual guarda o detalhamento; as antigas, só os totais (exceto se o deputado foi pedido para download)
        const detalhado = etapa === atual || this.exportar.has(id)
        const key = this.ensureEntry(id, etapa, detalhado)
        if (detalhado && !this.entries.get(key).detalhado) this.prepararDetalhado(key)
        if (this.entries.get(key).status === 'done') continue
        r = await this.load(key)
      }
      if (r === 'interrompido') return 'interrompido'
    }
    return 'ok'
  }

  /**
   * Projetos de que o deputado é autor (principal ou coautor): lista + situação atual de
   * cada um (/proposicoes/{id}) + autores (/proposicoes/{id}/autores). Pode ser interrompido
   * entre lotes e retomado sem repetir o que já foi baixado.
   */
  async loadProjetos(id) {
    const pk = projKeyOf(id)
    let e = this.entries.get(pk)
    if (e && e.status === 'done') return 'ok'
    if (!e) e = this.update(pk, { key: pk, id, status: 'pending', lista: null, itens: {}, progress: 0, error: null })
    e = this.update(pk, { status: 'loading', error: null })
    this.currentKey = pk
    // arquivos estáticos (se existirem e o usuário não tiver pedido dados mais recentes)
    if (this.fonteEstatica && !this.semEstatico.has(pk) && !e.lista) {
      let doc = null
      try { doc = await this.fonteEstatica.projetos(id) } catch (err) { doc = null }
      if (this.stopped) return 'interrompido'
      if (doc) {
        this.update(pk, { status: 'done', progress: 1, lista: doc.lista, itens: doc.itens, error: null,
                          fonte: 'estatico', atualizadoEm: doc.atualizadoEm || null })
        return 'ok'
      }
    }
    try {
      // 1. lista (paginada)
      if (!e.lista) {
        const lista = []
        for (let pagina = 1; pagina < 100; pagina++) {
          const r = await this.getWithRetry(`${API}/proposicoes`, {
            idDeputadoAutor: id, siglaTipo: TIPOS_PROJETO.join(','), itens: ITENS_POR_PAGINA, pagina, ordem: 'DESC', ordenarPor: 'id',
          })
          const dados = r.dados || []
          dados.forEach((p) => lista.push({ id: p.id, siglaTipo: p.siglaTipo, numero: p.numero, ano: p.ano, ementa: p.ementa }))
          const temProxima = (r.links || []).some((l) => l.rel === 'next')
          if (!temProxima || dados.length < ITENS_POR_PAGINA) break
          if (this.stopped) return 'interrompido'
        }
        e = this.update(pk, { lista })
      }
      // 2. situação e autores de cada projeto, em lotes
      while (!this.stopped) {
        if (this.preemptRequested) {
          this.preemptRequested = false
          this.update(pk, { status: 'pending' })
          return 'interrompido'
        }
        const faltam = e.lista.filter((p) => !e.itens[p.id])
        if (!faltam.length) break
        const lote = faltam.slice(0, PROJETOS_EM_PARALELO)
        const resultados = await Promise.all(lote.map(async (p) => {
          try {
            const [det, aut] = await Promise.all([
              this.getWithRetry(`${API}/proposicoes/${p.id}`, {}),
              this.getWithRetry(`${API}/proposicoes/${p.id}/autores`, {}),
            ])
            return resumoDoProjeto(p, det.dados, aut.dados, id)
          } catch (err) {
            // não trava a fila por causa de um projeto: guarda o que se sabe
            return { ...resumoDoProjeto(p, null, null, id), erro: true }
          }
        }))
        const itens = { ...e.itens }
        resultados.forEach((r) => { itens[r.id] = r })
        const feitos = Object.keys(itens).length
        e = this.update(pk, { itens, progress: e.lista.length ? feitos / e.lista.length : 1 })
      }
      if (this.stopped) return 'interrompido'
      this.update(pk, { status: 'done', progress: 1, fonte: 'api', atualizadoEm: new Date().toISOString(), anterior: null, falhaAtualizacao: null })
      return 'ok'
    } catch (error) {
      const msg = (error && error.message) || String(error)
      const ant = this.entries.get(pk).anterior
      if (ant) {
        // a atualização falhou: continuam os projetos que já eram conhecidos
        this.update(pk, { ...ant, status: 'done', progress: 1, error: null, falhaAtualizacao: msg, anterior: null })
        return 'erro'
      }
      this.update(pk, { status: 'error', error: msg })
      return 'erro'
    }
  }

  async load(key) {
    let entry = this.update(key, { status: 'loading', error: null })
    this.currentKey = key
    if (await this.carregarEstatico(key)) return 'ok'
    entry = this.entries.get(key)
    while (!this.stopped) {
      // Outro deputado foi aberto, ou a fila foi pausada: para aqui (sem perder o que já veio)
      if (this.preemptRequested) {
        this.preemptRequested = false
        this.update(key, { status: 'pending' })
        return 'interrompido'
      }

      let data
      try {
        data = await this.fetchPage(entry)
      } catch (error) {
        const msg = (error && error.message) || String(error)
        if (this.restaurarAnterior(key, msg)) return 'erro'
        this.update(key, { status: 'error', error: msg })
        return 'erro'
      }
      if (this.stopped) return 'interrompido'

      const despesas = (data.dados || []).map(slim)
      const lastPage = lastPageFromLinks(data.links) || entry.lastPage
      const hasNext = lastPage !== null ? entry.nextPage < lastPage : despesas.length === ITENS_POR_PAGINA
      const done = !hasNext

      const acum = somar(entry.acumTotal, entry.acumCategorias, despesas)
      const patch = {
        acumTotal: acum.total,
        acumCategorias: acum.byCategory,
        lastPage,
        nextPage: entry.nextPage + 1,
        progress: done ? 1 : (lastPage ? entry.nextPage / lastPage : entry.progress),
        status: done ? 'done' : 'loading',
      }
      if (entry.detalhado) patch.despesas = entry.despesas.concat(despesas)
      // Totais visíveis: durante a recarga de detalhes, mantém os totais que já existiam
      if (!entry.manterResumo || done) {
        patch.total = acum.total
        patch.byCategory = acum.byCategory
      }
      if (done) {
        patch.resumoOnly = !entry.detalhado
        patch.manterResumo = false
        patch.anterior = null
        patch.falhaAtualizacao = null
        patch.fonte = 'api'
        patch.atualizadoEm = new Date().toISOString()
      }
      entry = this.update(key, patch)
      if (done) return 'ok'
    }
    return 'interrompido'
  }

  async getWithRetry(url, params) {
    let lastError
    for (let tentativa = 0; tentativa < MAX_TENTATIVAS; tentativa++) {
      try {
        const response = await axios.get(url, { params, headers: { Accept: 'application/json' }, timeout: this.timeoutMs })
        return response.data
      } catch (error) {
        lastError = error
        const status = error.response && error.response.status
        // Erros 4xx (exceto 429 - muitas requisições) não adiantam repetir
        if (status && status >= 400 && status < 500 && status !== 429) break
        await sleep(1000 * 2 ** tentativa)
      }
    }
    throw lastError
  }

  fetchPage(entry) {
    return this.getWithRetry(`${API}/deputados/${entry.id}/despesas`, {
      idLegislatura: entry.idLegislatura,
      pagina: entry.nextPage,
      itens: ITENS_POR_PAGINA,
      ordem: 'ASC',
      ordenarPor: 'ano',
    })
  }

  stop() {
    this.stopped = true
    clearTimeout(this.flushTimer)
  }
}
