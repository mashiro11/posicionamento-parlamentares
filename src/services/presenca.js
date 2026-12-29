import React from 'react'
import axios from 'axios'
import { BASE_DADOS } from './dadosEstaticos.js'
import { DADOS_PUBLICADOS } from './assessores.js'

/*
 * Presença nas votações nominais do Plenário (dados/presenca.json, gerado por
 * scripts/dados-estaticos/presenca.mjs; o cálculo está em src/analises/presenca.js).
 * Lido uma vez: primeiro nos dados do próprio site; se não houver (npm start ou docker sem
 * public/dados), nos dados publicados no GitHub Pages.
 */
const BASES = [BASE_DADOS, DADOS_PUBLICADOS].filter((b, i, l) => b && l.indexOf(b) === i)

const lerJson = (url) => axios.get(url, { timeout: 60000, headers: { Accept: 'application/json' } }).then((r) => {
  if (!r.data || typeof r.data !== 'object' || !r.data.deputados) throw new Error(`Resposta inválida: ${url}`)
  return r.data
})

let promessa = null
let dados = null // { geradoEm, legislatura, desde, ate, votacoes, deputados } | false (indisponível)
const ouvintes = new Set()

export const carregarPresenca = () => {
  if (!promessa) {
    promessa = (async () => {
      for (const base of BASES) {
        try { return await lerJson(`${base}/presenca.json`) } catch (e) { /* próxima base */ }
      }
      return false
    })().then((d) => { dados = d; ouvintes.forEach((f) => f(d)); return d })
  }
  return promessa
}

/** Dados de presença: null enquanto carrega, false se indisponível. */
export const useDadosPresenca = () => {
  const [valor, setValor] = React.useState(dados)
  React.useEffect(() => {
    if (dados !== null) { setValor(dados); return undefined }
    ouvintes.add(setValor)
    carregarPresenca()
    return () => { ouvintes.delete(setValor) }
  }, [])
  return valor
}

/** Presença do deputado: { votou, total, fracao, legislatura, desde, ate } ou null. */
export const usePresenca = (id) => {
  const d = useDadosPresenca()
  const p = d && d.deputados[id]
  if (!p || !(p[1] > 0)) return null
  return { votou: p[0], total: p[1], fracao: p[0] / p[1], legislatura: d.legislatura, desde: d.desde, ate: d.ate }
}
