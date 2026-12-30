import React from 'react'
import axios from 'axios'
import { BASE_DADOS } from './dadosEstaticos.js'
import { DADOS_PUBLICADOS } from './assessores.js'

/*
 * Emendas parlamentares (dados/emendas/indice.json e dados/emendas/<id>.json, gerados por
 * scripts/dados-estaticos/emendas.mjs a partir do Portal da Transparência; formato em
 * src/analises/emendas.js). Primeiro nos dados do próprio site; se não houver, nos publicados.
 */
const BASES = [BASE_DADOS, DADOS_PUBLICADOS].filter((b, i, l) => b && l.indexOf(b) === i)
const cache = new Map()

const ler = (rel) => {
  if (!cache.has(rel)) {
    cache.set(rel, (async () => {
      for (const base of BASES) {
        try {
          const r = await axios.get(`${base}/${rel}`, { timeout: 60000, headers: { Accept: 'application/json' } })
          if (r.data && typeof r.data === 'object') return r.data
        } catch (e) {
          if (e.response && e.response.status === 404 && rel !== 'emendas/indice.json') return false
        }
      }
      return false
    })())
  }
  return cache.get(rel)
}

/** { indice, dados }: null enquanto carrega; dados false = sem emendas; indice false = indisponível. */
export const useEmendas = (id) => {
  const [valor, setValor] = React.useState({ indice: null, dados: null })
  React.useEffect(() => {
    let ativo = true
    setValor({ indice: null, dados: null })
    Promise.all([ler('emendas/indice.json'), ler(`emendas/${id}.json`)])
      .then(([indice, dados]) => { if (ativo) setValor({ indice, dados }) })
    return () => { ativo = false }
  }, [id])
  return valor
}
