import React from 'react'
import axios from 'axios'
import { BASE_DADOS } from './dadosEstaticos.js'
import { DADOS_PUBLICADOS } from './assessores.js'

/*
 * Moradia dos deputados em Brasília (dados/moradia.json, gerado por
 * scripts/dados-estaticos/moradia.mjs; formato em src/analises/moradia.js). Lido uma vez:
 * primeiro nos dados do próprio site; se não houver, nos dados publicados no GitHub Pages.
 * O portal da Câmara não permite a leitura direta pelo navegador, por isso não há modo ao vivo.
 */
const BASES = [BASE_DADOS, DADOS_PUBLICADOS].filter((b, i, l) => b && l.indexOf(b) === i)

let promessa = null
let dados = null // { geradoEm, legislatura, anos } | false (indisponível)
const ouvintes = new Set()

export const carregarMoradia = () => {
  if (!promessa) {
    promessa = (async () => {
      for (const base of BASES) {
        try {
          const r = await axios.get(`${base}/moradia.json`, { timeout: 60000, headers: { Accept: 'application/json' } })
          if (r.data && typeof r.data === 'object' && r.data.anos) return r.data
        } catch (e) { /* próxima base */ }
      }
      return false
    })().then((d) => { dados = d; ouvintes.forEach((f) => f(d)); return d })
  }
  return promessa
}

/** Dados de moradia: null enquanto carrega, false se indisponível. */
export const useDadosMoradia = () => {
  const [valor, setValor] = React.useState(dados)
  React.useEffect(() => {
    if (dados !== null) { setValor(dados); return undefined }
    ouvintes.add(setValor)
    carregarMoradia()
    return () => { ouvintes.delete(setValor) }
  }, [])
  return valor
}
