import React from 'react'
import Button from '@material-ui/core/Button'
import LinearProgress from '@material-ui/core/LinearProgress'
import DeputadoListItem from '../DeputadoListItem'
import { BarraGrupo } from '../Charts'
import { formater } from '../../utils'
import { cotaMensal } from '../../auxData'

const compact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })

const GroupDeputados = ({ group, getEntry, getResumo, criterio, onSelect, style, index, mostrarCota, maxTotal,
                          emFilaAtiva, fila, baixandoAgora, onCarregar, onPausar }) => {
  // Legislatura atual (gasto do grupo) x todas as legislaturas (carregamento completo)
  const prontosAtual = group.list.filter((d) => { const e = getEntry(d); return e && e.status === 'done' })
  const totalGrupo = prontosAtual.reduce((acc, d) => acc + getEntry(d).total, 0)
  // Soma, por categoria, dos gastos de cada deputado do grupo (legislatura atual)
  const somaCategorias = {}
  prontosAtual.forEach((d) => {
    Object.entries(getEntry(d).byCategory || {}).forEach(([cat, v]) => { somaCategorias[cat] = (somaCategorias[cat] || 0) + v })
  })
  const parcial = prontosAtual.length < group.list.length
  const prontos = group.list.filter((d) => getResumo(d).concluido)
  const faltam = group.list.length - prontos.length

  // Fila deste grupo: em andamento enquanto não estiver pausada e houver deputados a baixar
  const carregando = !!(fila && fila.started && !fila.paused && fila.pending > 0)
  const pausada = !!(fila && fila.started && fila.paused && faltam > 0)

  return (
    <div style={{ backgroundColor: index % 2 === 0 ? '#eeeeee' : '#dddddd', padding: '8px 0' }}>
      <div className="grupo-cab">
        <div className="grupo-titulo">
          {group.name ? `${group.name} - (${group.title})` : group.title} — {group.list.length} Deputados
        </div>
        {/* Textos à esquerda; à direita, a barra do grupo com a mesma altura das duas linhas */}
        <div className="grupo-resumo">
          <div className="grupo-linhas">
            {mostrarCota && cotaMensal[group.title] && (
              <div className="grupo-linha">Valor mensal da Cota parlamentar: {formater.format(cotaMensal[group.title])}</div>
            )}
            <div className="grupo-linha">
              Gasto total do grupo na legislatura atual: <strong>{formater.format(totalGrupo)}</strong>{parcial && ' *'}
            </div>
          </div>
          <BarraGrupo byCategory={somaCategorias} total={totalGrupo} maxTotal={maxTotal}
            formatValue={formater.format} compactValue={compact.format} />
        </div>
        {parcial && (
          <div className="grupo-aviso" role="note">
            ⚠ * Valores parciais: {prontosAtual.length} de {group.list.length} deputados com as despesas carregadas.
            {carregando
              ? ' O grupo está sendo carregado; os valores serão atualizados.'
              : ' Para ver o valor completo, clique em "Carregar todos".'}
          </div>
        )}
      </div>

      {/* Fila de carregamento só deste grupo */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, margin: '6px 0', fontSize: 13 }}>
        {carregando ? (
          <Button size="small" variant="outlined" color="primary" onClick={onPausar}>Pausar</Button>
        ) : faltam > 0 ? (
          <Button size="small" variant="contained" color="primary" onClick={onCarregar}>Carregar todos</Button>
        ) : null}
        <span>
          {faltam === 0
            ? 'Todos os deputados do grupo carregados (todas as legislaturas).'
            : carregando
              ? (baixandoAgora ? 'Carregando este grupo…' : 'Na fila (aguardando outra fila ou deputado aberto)…')
              : pausada ? 'Carregamento do grupo pausado.' : null}
        </span>
      </div>
      {(carregando || pausada) && (
        <div style={{ maxWidth: 400, margin: '0 auto 6px' }}>
          <LinearProgress variant="determinate" value={100 * prontos.length / group.list.length} />
        </div>
      )}

      <div style={style}>
        {group.list.map((deputado) => {
          const entry = getEntry(deputado)
          return (
            <DeputadoListItem
              key={deputado.id}
              deputado={deputado}
              entry={entry}
              resumo={getResumo(deputado)}
              criterio={criterio}
              onSelect={onSelect}
              filaPausada={!(entry && emFilaAtiva && emFilaAtiva.has(entry.key))}
            />
          )
        })}
      </div>
    </div>
  )
}

export default GroupDeputados
