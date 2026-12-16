import React from 'react'
import { ComposicaoGrupos } from '../Charts'

const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const deputadosTxt = (n) => `${n} ${n === 1 ? 'deputado' : 'deputados'}`

/**
 * Composição atual da Câmara por estado ou por partido (número de deputados).
 * Uma barra de largura inteira com um trecho por grupo e, abaixo, todos os grupos com
 * sigla, número de deputados e porcentagem — sem depender de passar o mouse.
 * Clicar num grupo leva até ele na lista (onSelect).
 */
const ComposicaoCamara = ({ grupos, tipo, onSelect }) => {
  const itens = React.useMemo(() => grupos
    .map((g) => ({ chave: g.title, sigla: g.title, rotulo: g.name ? `${g.title} — ${g.name}` : g.title, nome: g.name, cor: g.color, total: g.list.length }))
    .sort((a, b) => b.total - a.total || a.sigla.localeCompare(b.sigla, 'pt-BR')), [grupos])
  const total = itens.reduce((a, g) => a + g.total, 0)
  const ir = (g) => onSelect && onSelect(g.chave)
  return (
    <div className="composicao-camara-bloco">
      <div className="composicao-titulo">
        Composição atual da Câmara: <strong>{deputadosTxt(total)}</strong> por {tipo === 'partido' ? 'partido' : 'estado'}
        <span className="muted"> — clique em um {tipo === 'partido' ? 'partido' : 'estado'} para ir até ele</span>
      </div>
      <ComposicaoGrupos grupos={itens} total={total} onSelect={ir} formatValue={deputadosTxt} />
      <ul className="composicao-itens">
        {itens.map((g) => (
          <li key={g.chave}>
            <button type="button" onClick={() => ir(g)} title={`${g.rotulo}: ${deputadosTxt(g.total)} (${pct.format(g.total / total)})`}>
              <span className="swatch" style={{ background: g.cor }} />
              <span className="composicao-sigla">{g.sigla}</span>
              <span className="composicao-n">{g.total}</span>
              <span className="composicao-pct">{pct.format(g.total / total)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default ComposicaoCamara
