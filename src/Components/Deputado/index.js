import React from 'react'
import './styles.css'

// Cartão compacto do deputado (Mesa Diretora): foto, nome, partido e UF.
// E-mail, telefone e cota mensal ficam no detalhamento (DeputadoDetalhe).
const Deputado = ({ deputado }) => (
  <span className="retrato">
    <img src={deputado.urlFoto} alt="" loading="lazy" />
    <span className="retrato-nome">{deputado.nome}</span>
    <span className="retrato-partido">{deputado.siglaPartido} · {deputado.siglaUf}</span>
  </span>
)

export default Deputado
