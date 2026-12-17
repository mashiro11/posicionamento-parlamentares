import React from 'react'
import axios from 'axios'
import { BASE_DADOS } from './dadosEstaticos.js'

/*
 * Assessores (secretários parlamentares) de cada deputado, publicados pelo gerador de dados
 * estáticos em dados/assessores/ (o arquivo da Câmara não pode ser lido direto do navegador).
 * resumo.json (quantidade por deputado) é lido uma vez; o arquivo de cada deputado, quando
 * o detalhe é aberto.
 *
 * Onde procurar: primeiro nos dados do próprio site (BASE_DADOS); se não houver (execução
 * local com npm start ou docker, sem a pasta public/dados), nos dados publicados no GitHub
 * Pages (o GitHub Pages permite a leitura a partir de outros endereços).
 */
export const DADOS_PUBLICADOS = (process.env.REACT_APP_DADOS_PUBLICADOS_URL ||
  'https://mashiro11.github.io/posicionamento-parlamentares/dados').replace(/\/+$/, '')
const BASES = [BASE_DADOS, DADOS_PUBLICADOS].filter((b, i, l) => b && l.indexOf(b) === i)
let baseQueFunciona = null // a primeira base em que o resumo foi encontrado

const lerJson = (url) => axios.get(url, { timeout: 60000, headers: { Accept: 'application/json' } }).then((r) => {
  if (!r.data || typeof r.data !== 'object') throw new Error(`Resposta não é JSON: ${url}`)
  return r.data
})

// Tenta cada base até uma responder com JSON (o servidor de desenvolvimento responde
// index.html para arquivos que não existem)
const lerDaPrimeiraBase = async (rel) => {
  let erro
  for (const base of BASES) {
    try {
      const d = await lerJson(`${base}/${rel}`)
      return { base, d }
    } catch (e) { erro = e }
  }
  throw erro || new Error('sem fonte de dados')
}

let promessaResumo = null
let resumo = null // { geradoEm, total, deputados } | false (indisponível)
const ouvintes = new Set()

export const carregarResumoAssessores = () => {
  if (!promessaResumo) {
    promessaResumo = lerDaPrimeiraBase('assessores/resumo.json')
      .then(({ base, d }) => { baseQueFunciona = base; resumo = d && d.deputados ? d : false })
      .catch(() => { resumo = false })
      .then(() => { ouvintes.forEach((f) => f(resumo)); return resumo })
  }
  return promessaResumo
}

/** Resumo dos assessores: null enquanto carrega, false se indisponível. */
export const useResumoAssessores = () => {
  const [valor, setValor] = React.useState(resumo)
  React.useEffect(() => {
    if (resumo !== null) { setValor(resumo); return undefined }
    ouvintes.add(setValor)
    carregarResumoAssessores()
    return () => { ouvintes.delete(setValor) }
  }, [])
  return valor
}

const porDeputado = new Map()
export const carregarAssessores = (id) => {
  if (!porDeputado.has(id)) {
    const rel = `assessores/${id}.json`
    const p = (baseQueFunciona ? lerJson(`${baseQueFunciona}/${rel}`) : lerDaPrimeiraBase(rel).then((r) => r.d))
      .catch((e) => { porDeputado.delete(id); throw e })
    porDeputado.set(id, p)
  }
  return porDeputado.get(id)
}
