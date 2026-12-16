import axios from 'axios'
import { expandirDespesas } from '../exportacao/mongodb.js'

/*
 * Dados estáticos: arquivos JSON gerados por scripts/dados-estaticos/gerar.mjs e
 * publicados junto com o app no GitHub Pages (pasta "dados/").
 *
 *   dados/meta.json                    data da geração e contagens
 *   dados/indice.json                  todos os deputados com os totais por legislatura e
 *                                      categoria e os contadores de projetos
 *   dados/despesas/<id>/<leg>.json     gastos do deputado na legislatura (formato compacto,
 *                                      o mesmo da exportação para o MongoDB)
 *   dados/projetos/<id>.json           projetos do deputado
 *
 * Endereço: REACT_APP_DADOS_URL (ex.: o site publicado, para usar os dados em
 * desenvolvimento) ou, por padrão, "<PUBLIC_URL>/dados".
 * Se os arquivos não existirem, o app usa a API da Câmara como antes.
 */

export const FORMATO_ESTATICO = 'posicionamento-parlamentares/estatico'
export const VERSAO_ESTATICO = 1

// (PUBLIC_URL pode ser "/" — no Docker — e "//dados" seria lido como outro domínio)
export const BASE_DADOS = (process.env.REACT_APP_DADOS_URL || `${(process.env.PUBLIC_URL || '').replace(/\/+$/, '')}/dados`).replace(/\/+$/, '')

const lerJson = (url) =>
  axios.get(url, { timeout: 60000, headers: { Accept: 'application/json' } }).then((r) => {
    // o servidor de desenvolvimento devolve o index.html para caminhos inexistentes
    if (!r.data || typeof r.data !== 'object') throw new Error(`Resposta não é JSON: ${url}`)
    return r.data
  })

/** Converte a lista compacta [[índice da categoria, valor], ...] de volta para { categoria: valor }. */
export const categoriasDoIndice = (indice, pares) => {
  const out = {}
  ;(pares || []).forEach(([i, v]) => { out[indice.categorias[i]] = v })
  return out
}

// Legislatura atual do deputado publicada com 0 despesas (não é confiável: ver acima)
const vazioSuspeito = (d, leg) => {
  const info = d.despesas && d.despesas[leg]
  return !!info && Number(leg) === Number(d.idLegislatura) && !(info.n > 0)
}

export const criarFonteEstatica = (base = BASE_DADOS) => {
  let promessa = null
  let porId = new Map()

  const indice = () => {
    if (!promessa) {
      promessa = lerJson(`${base}/indice.json`)
        .then((ind) => {
          if (!ind || ind.formato !== FORMATO_ESTATICO || ind.versao !== VERSAO_ESTATICO || !Array.isArray(ind.deputados)) return null
          porId = new Map(ind.deputados.map((d) => [d.id, d]))
          return ind
        })
        .catch(() => null)
    }
    return promessa
  }

  return {
    base,
    indice,

    /** Entrada da legislatura no formato do app (com cada despesa), ou null se não houver arquivo. */
    async despesas(id, idLegislatura) {
      const ind = await indice()
      const d = ind && porId.get(id)
      const info = d && d.despesas && d.despesas[idLegislatura]
      if (!info) return null
      // legislatura atual publicada sem despesas: provavelmente uma resposta vazia da API na
      // geração dos dados — consulta a API ao vivo
      if (vazioSuspeito(d, idLegislatura)) return null
      const doc = await lerJson(`${base}/despesas/${id}/${idLegislatura}.json`)
      return { ...expandirDespesas(doc), atualizadoEm: info.em || ind.geradoEm }
    },

    /** Projetos do deputado no formato do app, ou null se não houver arquivo. */
    async projetos(id) {
      const ind = await indice()
      const d = ind && porId.get(id)
      if (!d || !d.projetos) return null
      const doc = await lerJson(`${base}/projetos/${id}.json`)
      const itens = {}
      ;(doc.itens || []).forEach((p) => { itens[p.id] = p })
      return {
        lista: (doc.itens || []).map((p) => ({ id: p.id, siglaTipo: p.siglaTipo })),
        itens,
        atualizadoEm: d.projetos.em || ind.geradoEm,
      }
    },
  }
}

/** Deputado do índice no formato da lista da API (/deputados). */
export const deputadoDoIndice = (d) => ({
  id: d.id,
  uri: `https://dadosabertos.camara.leg.br/api/v2/deputados/${d.id}`,
  nome: d.nome,
  siglaPartido: d.siglaPartido,
  siglaUf: d.siglaUf,
  idLegislatura: d.idLegislatura,
  urlFoto: d.urlFoto,
  email: d.email || null,
})

/**
 * Entradas do carregador a partir do índice: histórico de legislaturas e os totais de
 * cada legislatura (sem o detalhamento, que é lido do arquivo quando o deputado é aberto).
 */
export const entradasDoIndice = (ind, { keyOf, histKeyOf, primeiraLegislatura }) => {
  const entradas = []
  const legislaturaAtual = new Map()
  ind.deputados.forEach((d) => {
    legislaturaAtual.set(d.id, d.idLegislatura)
    // histórico desconhecido na geração: o app consulta a API quando precisar
    if (!Array.isArray(d.legislaturas) || !d.legislaturas.length) return
    const todas = (d.legislaturas || [d.idLegislatura]).slice().sort((a, b) => b - a)
    const comDados = todas.filter((l) => l >= primeiraLegislatura)
    const despesas = d.despesas || {}
    entradas.push({ key: histKeyOf(d.id), id: d.id, legislaturas: comDados, todasLegislaturas: todas, status: 'done', fonte: 'estatico' })
    comDados.forEach((leg) => {
      const info = despesas[leg]
      if (!info) return // sem arquivo: será baixada da API quando necessário
      if (vazioSuspeito(d, leg)) return // idem: arquivo vazio da legislatura atual
      entradas.push({
        key: keyOf(d.id, leg), id: d.id, idLegislatura: leg,
        status: 'done', detalhado: false, resumoOnly: true, despesas: [],
        nextPage: 1, lastPage: null, progress: 1,
        total: info.t, byCategory: categoriasDoIndice(ind, info.c),
        acumTotal: 0, acumCategorias: {}, manterResumo: false, error: null,
        nDespesas: info.n, fonte: 'estatico', atualizadoEm: info.em || ind.geradoEm,
      })
    })
  })
  return { entradas, legislaturaAtual }
}
