import React from 'react'
import Assessores from '../Assessores'
import Tabs from '@material-ui/core/Tabs'
import Tab from '@material-ui/core/Tab'
import DeputadosContex from '../../Contexts/DeputadosData'
import { CATEGORIA_LOCACAO } from '../../analises/locacao.js'
import Despesas from '../Despesas'
import Projetos from '../Projetos'
import ExportarMongo from '../ExportarMongo'
import { getJson } from '../../request.js'
import { formater } from '../../utils.js'
import { cotaMensal } from '../../auxData.js'
import { legislaturaAtual, getLegislatura, PRIMEIRA_LEGISLATURA_COM_DESPESAS } from '../../legislaturas.js'
import { cargoDaMesa, SOBRE_A_MESA } from '../../mesaDiretora.js'
import Moradia from './Moradia.js'
import Emendas from './Emendas.js'
import Eleicao from './Eleicao.js'
import '../Charts/charts.css'

const Legislaturas = ({ atual, participou, selecionada, onSelect }) => {
  const ids = participou && participou.length ? participou : [atual]
  const inicio = Math.min(PRIMEIRA_LEGISLATURA_COM_DESPESAS, ...ids)
  const lista = []
  for (let id = inicio; id <= atual; id++) lista.push(getLegislatura(id))
  return (
    <div className="legislaturas">
      {lista.map((l) => {
        const fez = ids.includes(l.id)
        const temDados = l.id >= PRIMEIRA_LEGISLATURA_COM_DESPESAS
        const clicavel = fez && temDados
        const classes = ['leg', fez ? 'participou' : '', l.id === selecionada ? 'selected' : '', fez && !temDados ? 'sem-dados' : '']
        return (
          <button
            key={l.id}
            type="button"
            className={classes.join(' ')}
            disabled={!clicavel}
            onClick={() => clicavel && onSelect(l.id)}
            title={
              !fez ? 'Não participou desta legislatura'
                : !temDados ? 'Participou, mas a API só tem despesas a partir de 2008'
                  : 'Participou — clique para ver as despesas desta legislatura'
            }
          >
            <strong>{l.id}ª</strong>
            {l.inicio}–{l.fim}
          </button>
        )
      })}
    </div>
  )
}

// Origem dos dados exibidos: arquivos publicados (com data) ou API, e botão para buscar a versão atual
const OrigemDosDados = ({ entry, onAtualizar }) => {
  if (!entry || entry.status !== 'done' || !entry.fonte) return null
  const data = entry.atualizadoEm ? new Date(entry.atualizadoEm) : null
  const quando = data && !isNaN(data) ? data.toLocaleDateString('pt-BR') : null
  if (entry.falhaAtualizacao) {
    return (
      <div className="warning-banner" style={{ fontSize: 12, margin: '6px 0' }}>
        Não foi possível buscar dados mais recentes na API da Câmara ({entry.falhaAtualizacao}).
        {' '}Mostrando os dados {entry.fonte === 'api' ? 'consultados' : 'publicados'}{quando ? ` em ${quando}` : ''}.
        {onAtualizar && (
          <>
            {' '}
            <button type="button" onClick={onAtualizar}
              style={{ background: 'none', border: 'none', padding: 0, color: '#1565c0', cursor: 'pointer', textDecoration: 'underline', font: 'inherit' }}>
              Tentar novamente
            </button>
          </>
        )}
      </div>
    )
  }
  if (entry.fonte === 'api') {
    return <div className="muted" style={{ fontSize: 12, margin: '6px 0' }}>Dados consultados agora na API da Câmara{quando ? ` (${quando})` : ''}.</div>
  }
  return (
    <div className="muted" style={{ fontSize: 12, margin: '6px 0' }}>
      Dados publicados{quando ? ` em ${quando}` : ''}.{' '}
      {onAtualizar && (
        <button type="button" className="link-button" onClick={onAtualizar}
          style={{ background: 'none', border: 'none', padding: 0, color: '#1565c0', cursor: 'pointer', textDecoration: 'underline', font: 'inherit' }}>
          Buscar dados mais recentes na API da Câmara
        </button>
      )}
    </div>
  )
}

const dataBr = (iso) => {
  const d = iso ? new Date(iso) : null
  return d && !isNaN(d) ? d.toLocaleDateString('pt-BR') : null
}

// Cargo na Mesa Diretora, com o resumo das atribuições e os links para as normas
const CargoNaMesa = ({ membro }) => {
  const cargo = cargoDaMesa(membro.titulo)
  if (!cargo) return null
  const inicio = dataBr(membro.dataInicio)
  const fim = dataBr(membro.dataFim)
  return (
    <section className="cargo-mesa" aria-label="Cargo na Mesa Diretora">
      <div className="cargo-mesa-cab">
        <span className="cargo-mesa-selo">Mesa Diretora</span>
        <strong>{membro.titulo}</strong>
        {inicio && <span className="muted"> · desde {inicio}{fim ? ` até ${fim}` : ''}</span>}
      </div>
      <details>
        <summary>Ver atribuições</summary>
        <ul className="cargo-mesa-lista">
          {cargo.atribuicoes.map((a) => <li key={a}>{a}</li>)}
        </ul>
        <p className="cargo-mesa-texto">{SOBRE_A_MESA.texto}</p>
        <div className="cargo-mesa-fontes">
          <span className="muted">Texto completo:</span>
          <ul>
            {[...cargo.fontes, ...SOBRE_A_MESA.fontes.filter((f) => !cargo.fontes.includes(f))].map((f) => (
              <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{f.rotulo} ↗</a></li>
            ))}
          </ul>
          <span className="muted">Resumo elaborado a partir dessas normas; em caso de dúvida, vale o texto oficial.</span>
        </div>
      </details>
    </section>
  )
}

const DeputadoDetalhe = ({ deputado, getEntry, getProjetos, getHistorico, exportacao, prioritize, atualizarDaApi, membroMesa }) => {
  const [aba, setAba] = React.useState(0) // 0: gastos, 1: projetos, 2: emendas, 3: eleição
  const atual = deputado.idLegislatura || legislaturaAtual()
  const [legislatura, setLegislatura] = React.useState(atual)
  // Visualização dos gastos (0: todo o período, 1: por ano, 2: por mês), mantida ao trocar de legislatura
  const [periodoIdx, setPeriodoIdx] = React.useState(0)
  // Histórico consultado agora na API (null = aguardando; false = a consulta falhou)
  const [historicoApi, setHistoricoApi] = React.useState(null)
  const [detalhes, setDetalhes] = React.useState(null)

  // Coloca o deputado (na legislatura escolhida) na frente da fila de download
  React.useEffect(() => {
    prioritize(deputado, legislatura)
  }, [deputado, legislatura, prioritize])

  React.useEffect(() => {
    let cancelado = false
    setLegislatura(atual)
    setHistoricoApi(null)
    getJson(`deputados/${deputado.id}`)
      .then((r) => !cancelado && setDetalhes(r.dados))
      .catch(() => {})
    getJson(`deputados/${deputado.id}/historico`)
      .then((r) => {
        if (cancelado) return
        const ids = Array.from(new Set((r.dados || []).map((h) => h.idLegislatura)))
        setHistoricoApi(ids.length ? ids : false)
      })
      .catch(() => !cancelado && setHistoricoApi(false))
    return () => { cancelado = true }
  }, [deputado.id, atual])

  // Legislaturas em que participou: o mesmo histórico do cartão (dados publicados ou carregador),
  // completado pela consulta à API. Se a API falhar, o histórico do cartão continua valendo —
  // antes, uma falha aqui deixava só a legislatura atual disponível.
  const historicoCartao = getHistorico ? getHistorico(deputado) : null
  const participou = React.useMemo(() => {
    if (historicoApi === null && !historicoCartao) return null
    const ids = new Set([...(historicoApi || []), ...(historicoCartao || [])])
    if (!ids.size) ids.add(atual)
    return Array.from(ids).sort((a, b) => a - b)
  }, [historicoApi, historicoCartao, atual])

  const entry = getEntry(deputado, legislatura)
  // Totais de locação de veículos dos outros deputados na legislatura (para a comparação com os colegas)
  const deputados = React.useContext(DeputadosContex)
  const totaisColegas = React.useCallback(() => (deputados || [])
    .filter((d) => d.id !== deputado.id)
    .map((d) => {
      const e = getEntry(d, legislatura)
      return e && e.byCategory ? Number(e.byCategory[CATEGORIA_LOCACAO]) || 0 : 0
    })
    .filter((t) => t > 0), [deputados, deputado.id, getEntry, legislatura])
  const leg = getLegislatura(legislatura)
  const gabinete = detalhes && detalhes.ultimoStatus && detalhes.ultimoStatus.gabinete

  return (
    <div style={{ textAlign: 'left' }}>
      {/* Resumo do deputado: fica fixo no topo ao rolar os detalhes */}
      <div className="deputado-resumo-fixo">
        <img src={deputado.urlFoto} alt={deputado.nome} />
        <div>
          <h2>{deputado.nome}</h2>
          {detalhes && detalhes.nomeCivil && <div className="muted">{detalhes.nomeCivil}</div>}
          <div className="deputado-resumo-partido">{deputado.siglaPartido} — {deputado.siglaUf}</div>
        </div>
      </div>
      <div className="deputado-contatos">
        <div>
          {deputado.email && <div><a href={`mailto:${deputado.email}`}>{deputado.email}</a></div>}
          {(deputado.tel || (gabinete && gabinete.telefone)) && <div>Tel.: {deputado.tel || `(61) ${gabinete.telefone}`}</div>}
          {cotaMensal[deputado.siglaUf] && (
            <div className="muted">Cota parlamentar mensal ({deputado.siglaUf}): {formater.format(cotaMensal[deputado.siglaUf])}</div>
          )}
          <Moradia key={deputado.id} deputado={deputado} />
          {exportacao && <ExportarMongo deputado={deputado} exportacao={exportacao} />}
        </div>
      </div>

      {membroMesa && <CargoNaMesa membro={membroMesa} />}

      <Assessores deputado={deputado} />

      <Tabs value={aba} onChange={(e, v) => setAba(v)} indicatorColor="primary" variant="scrollable" scrollButtons="auto" style={{ marginTop: 12, borderBottom: '1px solid #e5e7eb' }}>
        <Tab label="Gastos" />
        <Tab label="Projetos" />
        <Tab label="Emendas" />
        <Tab label="Eleição" />
      </Tabs>

      {aba === 0 ? (
        <>
          <h4 style={{ marginBottom: 0 }}>Legislaturas {participou === null && <span className="muted">(carregando histórico…)</span>}</h4>
          <div className="muted">Em destaque, as legislaturas em que participou. Clique para ver as despesas de cada uma.</div>
          <Legislaturas atual={atual} participou={participou} selecionada={legislatura} onSelect={setLegislatura} />

          <OrigemDosDados entry={entry}
            onAtualizar={atualizarDaApi && legislatura === atual ? () => atualizarDaApi(deputado, legislatura) : null} />
          <Despesas
            key={`${deputado.id}-${legislatura}`}
            entry={entry}
            uf={deputado.siglaUf}
            periodoLegislatura={`${leg.id}ª (${leg.inicio}–${leg.fim})`}
            idLegislatura={legislatura}
            totaisColegas={totaisColegas}
            onRetry={() => prioritize(deputado, legislatura)}
            periodoIdx={periodoIdx}
            onPeriodo={setPeriodoIdx}
          />
        </>
      ) : aba === 2 ? (
        <Emendas parlamentar={deputado} uf={deputado.siglaUf} />
      ) : aba === 3 ? (
        <Eleicao parlamentar={deputado} />
      ) : (
        <>
          <OrigemDosDados entry={getProjetos ? getProjetos(deputado) : null}
            onAtualizar={atualizarDaApi ? () => atualizarDaApi(deputado, atual) : null} />
          <Projetos deputado={deputado} entry={getProjetos ? getProjetos(deputado) : null}
            onCarregar={() => prioritize(deputado, atual)} />
        </>
      )}
    </div>
  )
}

export default DeputadoDetalhe
