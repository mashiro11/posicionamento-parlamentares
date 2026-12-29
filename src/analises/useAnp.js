import React from 'react'
import axios from 'axios'
import { BASE_DADOS } from '../services/dadosEstaticos.js'

// Preços da ANP publicados pelo gerador de dados (dados/anp.json). Sem os dados estáticos (modo só
// API, em desenvolvimento), usa o arquivo publicado no site.
const PUBLICADO = 'https://mashiro11.github.io/posicionamento-parlamentares/dados/anp.json'
let promessa = null

const ler = (url) => axios.get(url, { timeout: 60000 }).then((r) => {
  if (!r.data || typeof r.data !== 'object' || !r.data.ufs) throw new Error(`resposta inválida: ${url}`)
  return r.data
})

export const carregarAnp = () => {
  if (!promessa) {
    promessa = ler(`${BASE_DADOS}/anp.json`).catch(() => ler(PUBLICADO))
    promessa.catch(() => { promessa = null })
  }
  return promessa
}

/** { precos, erro } */
export const useAnp = () => {
  const [estado, setEstado] = React.useState({ precos: null, erro: null })
  React.useEffect(() => {
    let vivo = true
    carregarAnp().then((precos) => vivo && setEstado({ precos, erro: null }), (erro) => vivo && setEstado({ precos: null, erro }))
    return () => { vivo = false }
  }, [])
  return estado
}
