import React from 'react'
import axios from 'axios'
import { BASE_DADOS } from './dadosEstaticos.js'
import { DADOS_PUBLICADOS } from './assessores.js'

/*
 * Votação nas eleições (dados/eleicoes/<id>.json, gerado por scripts/dados-estaticos/eleicoes.mjs) e
 * mapas municipais por estado (public/mapas/<UF>.json, parte do próprio site).
 */
const BASES = [BASE_DADOS, DADOS_PUBLICADOS].filter((b, i, l) => b && l.indexOf(b) === i)
const URL_MAPAS = `${process.env.PUBLIC_URL || ''}/mapas`
const cache = new Map()

const lerJson = (chave, urls) => {
  if (!cache.has(chave)) {
    cache.set(chave, (async () => {
      for (const u of urls) {
        try {
          const r = await axios.get(u, { timeout: 60000, headers: { Accept: 'application/json' } })
          if (r.data && typeof r.data === 'object') return r.data
        } catch (e) { /* próxima */ }
      }
      return false
    })())
  }
  return cache.get(chave)
}

export const carregarEleicoes = (id) => lerJson(`e${id}`, BASES.map((b) => `${b}/eleicoes/${id}.json`))
export const carregarMapa = (uf) => lerJson(`m${uf}`, [`${URL_MAPAS}/${uf}.json`])

/** Hook genérico: null enquanto carrega, false se indisponível. */
export const useCarga = (fn, chave) => {
  const [v, setV] = React.useState(null)
  React.useEffect(() => {
    let ativo = true
    setV(null)
    fn().then((d) => { if (ativo) setV(d) })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return v
}
