import React from 'react'
import Button from '@material-ui/core/Button'
import ButtonGroup from '@material-ui/core/ButtonGroup'
import { BarraGrupo, ComposicaoGrupos, RankingGrupos, LegendaFixa } from '../Charts'
import { formater, temTotais } from '../../utils'
import { cotaMensal } from '../../auxData.js'
import { COTA_ATUALIZADA_EM, COTA_ULTIMO_REAJUSTE, COTA_COBRE, COTA_NAO_COBRE, FONTES_COTA } from '../../cotaParlamentar.js'

const dataBr = (iso) => {
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}
const limitesCota = Object.entries(cotaMensal).sort((a, b) => a[1] - b[1])

// Resumo sobre a cota parlamentar: o que é, para que serve, limites e links oficiais
export const SobreACota = ({ geradoEm }) => {
  const [menor, maior] = [limitesCota[0], limitesCota[limitesCota.length - 1]]
  return (
    <div className="cota-sobre">
      <p>
        <strong>O que é a cota parlamentar (CEAP):</strong> um valor mensal que reembolsa despesas ligadas ao exercício do mandato,
        criado pelo Ato da Mesa nº 43/2009. Não é salário: o deputado paga a despesa, apresenta a nota fiscal em até 90 dias e é
        reembolsado. Serve para {COTA_COBRE.slice(0, 4).join(', ')}, entre outros. O limite varia por estado, conforme o preço da
        passagem aérea entre Brasília e a capital: de {formater.format(menor[1])} ({menor[0]}) a {formater.format(maior[1])} ({maior[0]}) por mês.
      </p>
      <div className="cota-links">
        <span className="muted">Fontes oficiais:</span>
        {FONTES_COTA.map((f) => (
          <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer">{f.rotulo} ↗</a>
        ))}
      </div>
      <div className="cota-datas muted">
        Informações sobre a cota atualizadas em {dataBr(COTA_ATUALIZADA_EM)}
        {geradoEm && <> · gastos pré-calculados em {geradoEm}</>}
      </div>
    </div>
  )
}

// Detalhes da cota: o que cobre, o que não cobre e o limite mensal de cada estado
export const DetalhesDaCota = () => (
  <div className="cota-detalhes">
    <div className="cota-colunas">
      <div>
        <div className="resumo-legenda-titulo">O que a cota pode pagar</div>
        <ul>{COTA_COBRE.map((c) => <li key={c}>{c}</li>)}</ul>
      </div>
      <div>
        <div className="resumo-legenda-titulo">O que a cota não pode pagar (exemplos)</div>
        <ul>{COTA_NAO_COBRE.map((c) => <li key={c}>{c}</li>)}</ul>
      </div>
    </div>
    <div className="resumo-legenda-titulo">
      Limite mensal por estado — <a href={COTA_ULTIMO_REAJUSTE.url} target="_blank" rel="noopener noreferrer">{COTA_ULTIMO_REAJUSTE.norma} ↗</a>,
      {' '}que {COTA_ULTIMO_REAJUSTE.descricao}
    </div>
    <div className="cota-limites">
      {limitesCota.map(([uf, v]) => (
        <span key={uf} className="cota-limite"><strong>{uf}</strong> {formater.format(v)}</span>
      ))}
    </div>
  </div>
)

const compact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })

// Soma os gastos da legislatura atual (entradas já carregadas) de uma lista de deputados
export const somarGastos = (lista, getEntry) => {
  const byCategory = {}
  let total = 0
  let carregados = 0
  lista.forEach((d) => {
    const e = getEntry(d)
    if (!temTotais(e)) return
    carregados += 1
    total += e.total
    Object.entries(e.byCategory || {}).forEach(([c, v]) => { byCategory[c] = (byCategory[c] || 0) + v })
  })
  return { total, byCategory, carregados }
}

/**
 * Topo da lista: gasto total dos deputados com a cota parlamentar (CEAP) na legislatura atual,
 * dividido por tipo de despesa. Não é o gasto total da Câmara (salários, pessoal etc. ficam de fora).
 * "Detalhes" abre a participação de cada estado ou partido no total; clicar em um grupo
 * leva até ele na lista (onIrParaGrupo).
 */
const ResumoGeral = ({ deputados, getEntry, gruposPorEstado, gruposPorPartido, onIrParaGrupo, geradoEm }) => {
  const [aberto, setAberto] = React.useState(false)
  const [tipo, setTipo] = React.useState('estado')

  const geral = React.useMemo(() => somarGastos(deputados, getEntry), [deputados, getEntry])
  const grupos = React.useMemo(() => {
    if (!aberto) return []
    const lista = tipo === 'estado' ? gruposPorEstado : gruposPorPartido
    return lista
      .map((g) => {
        const soma = somarGastos(g.list, getEntry)
        return {
          chave: g.title,
          sigla: g.title,
          rotulo: g.name ? `${g.title} — ${g.name}` : g.title,
          cor: g.color,
          n: g.list.length, // deputados no grupo
          total: soma.total,
          byCategory: soma.byCategory,
          parcial: soma.carregados < g.list.length,
        }
      })
      .sort((a, b) => b.total - a.total || a.rotulo.localeCompare(b.rotulo, 'pt-BR'))
  }, [aberto, tipo, gruposPorEstado, gruposPorPartido, getEntry])

  const parcial = geral.carregados < deputados.length
  const ir = (g) => onIrParaGrupo(tipo, g.chave)

  return (
    <section className="resumo-geral" aria-label="Gasto total com a cota parlamentar">
      <h3>Gasto total dos deputados com a cota parlamentar (CEAP) na legislatura atual: {formater.format(geral.total)}{parcial && ' *'}</h3>
      <p className="cota-datas muted">
        Reembolsos da cota parlamentar (o que é, limites e regras: painel "O que cada deputado tem à disposição", no topo)
        {geradoEm && <> · gastos pré-calculados em {geradoEm}</>}
      </p>
      <div className="grupo-resumo">
        <BarraGrupo byCategory={geral.byCategory} formatValue={formater.format} compactValue={compact.format} />
      </div>
      {parcial && (
        <div className="grupo-aviso" role="note" style={{ display: 'flex', justifyContent: 'center' }}>
          ⚠ * Valores parciais: {geral.carregados} de {deputados.length} deputados com as despesas da legislatura atual carregadas.
        </div>
      )}
      <div className="resumo-geral-acoes">
        <Button size="small" variant={aberto ? 'outlined' : 'contained'} color="primary"
          aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
          {aberto ? 'Ocultar detalhes' : 'Detalhes'}
        </Button>
      </div>

      {aberto && (
        <div className="resumo-detalhes">
          <div className="resumo-legenda">
            <div className="resumo-legenda-titulo">Tipos de gasto (cores usadas em todos os gráficos)</div>
            <LegendaFixa categorias={Object.keys(geral.byCategory)} />
          </div>
          <div className="resumo-detalhes-cab">
            <span>Gasto total por</span>
            <ButtonGroup size="small">
              <Button variant={tipo === 'estado' ? 'contained' : 'outlined'} color="primary" onClick={() => setTipo('estado')}>Estado</Button>
              <Button variant={tipo === 'partido' ? 'contained' : 'outlined'} color="primary" onClick={() => setTipo('partido')}>Partido</Button>
            </ButtonGroup>
            <span>— clique em um {tipo === 'estado' ? 'estado' : 'partido'} para ir até ele na lista.</span>
          </div>
          {geral.total > 0 ? (
            <>
              <ComposicaoGrupos grupos={grupos} total={geral.total} onSelect={ir} formatValue={formater.format} />
              <RankingGrupos grupos={grupos} total={geral.total} onSelect={ir}
                formatValue={formater.format} compactValue={compact.format} />
            </>
          ) : (
            <div className="grupo-nenhum">Ainda não há gastos carregados.</div>
          )}
        </div>
      )}
    </section>
  )
}

export default ResumoGeral
