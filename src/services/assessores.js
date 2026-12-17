import React from 'react'
import axios from 'axios'
import { BASE_DADOS } from './dadosEstaticos.js'

/*
 * Assessores (secretários parlamentares) de cada deputado, publicados pelo gerador de dados
 * estáticos em dados/assessores/ (o arquivo da Câmara não pode ser lido direto do navegador).
 * resumo.json (quantidade por deputado) é lido uma vez; o arquivo de cada deputado, quando
 * o detalhe é aberto.
 */
const lerJson = (url) => axios.get(url, { timeout: 60000, headers: { Accept: 'application/json' } }).then((r) => {
  if (!r.data || typeof r.data !== 'object') throw new Error(`Resposta não é JSON: ${url}`)
  return r.data
})

let promessaResumo = null
let resumo = null // { geradoEm, total, deputados } | false (indisponível)
const ouvintes = new Set()

export const carregarResumoAssessores = () => {
  if (!promessaResumo) {
    promessaResumo = lerJson(`${BASE_DADOS}/assessores/resumo.json`)
      .then((d) => { resumo = d && d.deputados ? d : false })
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
    const p = lerJson(`${BASE_DADOS}/assessores/${id}.json`).catch((e) => { porDeputado.delete(id); throw e })
    porDeputado.set(id, p)
  }
  return porDeputado.get(id)
}
