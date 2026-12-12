import React from 'react'
import './styles.css'
import { formater } from '../../utils.js'
import { cotaMensal } from '../../auxData.js'

// Cartão simples do deputado (usado na Mesa Diretora). O detalhamento fica em DeputadoDetalhe.
const Deputado = ({ deputado }) => (
  <div style={{ cursor: 'pointer' }}>
    <div className='retrato'>
      <div>
        <img src={deputado.urlFoto} alt={deputado.nome} style={{ maxWidth: 70, borderRadius: 30 }} />
      </div>
      <div style={{ fontSize: 12 }}>{deputado.nome}</div>
      <div style={{ fontSize: 14 }}>{deputado.siglaPartido}</div>
      <div>{deputado.siglaUf}</div>
      <div className='info'>
        <div>{deputado.tel}</div>
        <div>{deputado.email}</div>
      </div>
    </div>
    {cotaMensal[deputado.siglaUf] && (
      <div style={{ fontSize: 12 }}>Cota mensal: {formater.format(cotaMensal[deputado.siglaUf])}</div>
    )}
  </div>
)

export default Deputado
