import React from 'react'
import DeputadoListItem from '../Components/DeputadoListItem'
import DeputadoDetalhe from '../Components/DeputadoDetalhe'
import RepresentationBox from '../Components/RepresentationBox'
import MesaDiretora from '../Components/MesaDiretora'
import GroupDeputados from '../Components/GroupDeputados/GroupDeputados.js'
import SaveDataButton from '../Components/SaveDataButton';
import '../Components/Charts/charts.css'
import { LegendaFixa } from '../Components/Charts'

import Tabs from '@material-ui/core/Tabs'
import Tab from '@material-ui/core/Tab'
import Modal from '@material-ui/core/Modal'
import Paper from '@material-ui/core/Paper'
import Button from '@material-ui/core/Button'
import ButtonGroup from '@material-ui/core/ButtonGroup'
import LinearProgress from '@material-ui/core/LinearProgress'

import { estados, tiposDespesas, verbaDeGabinete } from '../auxData.js'
import { formater, ordenarDeputados } from '../utils.js'

const groupColors = ["#72cb26", "#345718", "#e68d8d", "#7d1e1e","#d6ab4d",
                "#694e10", "#c1c920", "#7d8226", "#638224", "#97bd4c",
                "#1d6910", "#24a390", "#17edd0", "#11c0db", "#5a8991",
                "#075ab8", "#63a2eb", "#08356b", "#545699", "#9495e0",
                "#472894", "#675c80", "#9241d1", "#410073", "#9f46b5",
                "#871875", "#857e84"]

const agrupar = (deputados, campo, nomeDoGrupo) =>
  deputados.reduce((acc, deputado) => {
    const found = acc.find(a => a.title === deputado[campo])
    if(found){
      found.list.push(deputado)
      return acc
    }
    return [...acc, {
      title: deputado[campo],
      name: nomeDoGrupo ? nomeDoGrupo(deputado[campo]) : undefined,
      list: [deputado],
      color: groupColors[acc.length % groupColors.length]
    }]
  }, [])

const nomeDoEstado = (sigla) => { const e = estados.find(e => e.sigla === sigla); return e ? e.nome : sigla }

const dataCurta = (iso) => {
  const d = iso ? new Date(iso) : null
  return d && !isNaN(d) ? d.toLocaleDateString('pt-BR') : '?'
}

const Home = ({deputados, fonteLista, dadosEstaticos, atualizarDaApi, mesaDiretora, getEntry, getResumo, getProjetos, exportacao, prioritize, loadingDeputado, loadingEntry,
               loaderStatus, carregarTodos, pausarCarregamento, carregarFila, pausarFila}) => {
  const [groupBy, setGroupBy] = React.useState(0)           // 0: Estado, 1: Partido, 2: Todos
  const [orderGroupsBy, setOrderGroupsBy] = React.useState(0) // 0: A-Z, 1: Quantidade, 2: Gasto do grupo
  const [criterio, setCriterio] = React.useState('nome')   // 'nome' | 'total' | categoria
  const [direcao, setDirecao] = React.useState('desc')     // 'asc' | 'desc'
  const [selecionado, setSelecionado] = React.useState(null)

  const onSelect = React.useCallback((deputado) => {
    setSelecionado(deputado)
    prioritize(deputado)
  }, [prioritize])

  const onDetailedClose = () => setSelecionado(null)

  // Sempre usa o objeto da lista principal (se existir) para ler o estado do download
  const deputadoDetalhado = selecionado
    ? (deputados.find(d => d.id === selecionado.id) || selecionado)
    : null

  const entryAtual = React.useCallback((d) => getEntry(d), [getEntry])

  const filaAtiva = (fila) => !!(fila && fila.started && !fila.paused && fila.pending > 0)
  const filaGeral = loaderStatus.queues.todos || {}
  const carregandoTodos = filaAtiva(filaGeral)
  const filaAtual = loaderStatus.currentQueue ? loaderStatus.queues[loaderStatus.currentQueue] : null
  // Deputados que estão numa fila em andamento (ou com prioridade): "Na fila" x "Na fila (pausado)"
  const emFilaAtiva = React.useMemo(() => new Set(loaderStatus.runningKeys), [loaderStatus.runningKeys])
  const nomeDaFila = (nome) => {
    if (!nome || nome === 'todos') return 'geral'
    const [tipo, valor] = nome.split(':')
    return tipo === 'estado' ? nomeDoEstado(valor) : valor
  }

  // "Pronto" = todas as legislaturas do deputado carregadas; a ordenação usa a legislatura atual
  const prontos = deputados.filter(d => getResumo(d).concluido).length
  const prontosAtual = deputados.filter(d => { const e = getEntry(d); return e && e.status === 'done' }).length
  const erros = deputados.filter(d => { const e = getEntry(d); return e && e.status === 'error' }).length

  // Categorias disponíveis para ordenação (as que aparecem nos dados já baixados)
  const categorias = React.useMemo(() => {
    const set = new Set()
    deputados.forEach(d => {
      const e = getEntry(d)
      if(e && e.byCategory) Object.keys(e.byCategory).forEach(c => set.add(c))
    })
    if(set.size === 0) tiposDespesas.forEach(t => set.add(t.nome))
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [deputados, getEntry])

  const ordenar = (lista) => ordenarDeputados(lista, entryAtual, criterio, direcao)

  const totalDoGrupo = (group) => group.list.reduce((acc, d) => {
    const e = getEntry(d)
    return acc + (e && e.status === 'done' ? e.total : 0)
  }, 0)

  const ordenarGrupos = (grupos) => grupos.slice().sort((a, b) => {
    switch(orderGroupsBy){
      case 1: return b.list.length - a.list.length
      case 2: return (direcao === 'asc' ? 1 : -1) * (totalDoGrupo(a) - totalDoGrupo(b))
      default: return (a.name || a.title).localeCompare(b.name || b.title, 'pt-BR')
    }
  })

  const style = { display: 'flex', flexWrap: 'wrap', justifyContent: 'space-around' }

  const mostrarGrupos = (grupos, mostrarCota, tipo) => {
    const ordenados = ordenarGrupos(grupos).map(g => ({ ...g, list: ordenar(g.list) }))
    // Escala comum das barras dos grupos: o maior gasto entre os grupos
    const maxTotal = Math.max(0, ...ordenados.map(totalDoGrupo))
    return (
      <div>
        <RepresentationBox configList={ordenados}/>
        <div className="fila-status" style={{ maxWidth: 980 }}>
          Barra de cada grupo: soma dos gastos dos deputados na legislatura atual, por categoria
          (o comprimento é proporcional ao grupo com maior gasto).
        </div>
        <LegendaFixa/>
        {ordenados.map((group, index) =>
          <GroupDeputados key={group.title} index={index} group={group} getEntry={entryAtual} getResumo={getResumo}
            criterio={criterio} onSelect={onSelect} style={style} mostrarCota={mostrarCota}
            maxTotal={maxTotal}
            emFilaAtiva={emFilaAtiva}
            fila={loaderStatus.queues[`${tipo}:${group.title}`]}
            baixandoAgora={loaderStatus.currentQueue === `${tipo}:${group.title}`}
            onCarregar={() => carregarFila(`${tipo}:${group.title}`, group.list)}
            onPausar={() => pausarFila(`${tipo}:${group.title}`)}/>
        )}
      </div>
    )
  }

  const conteudo = () => {
    switch(groupBy){
      case 0: return mostrarGrupos(agrupar(deputados, 'siglaUf', nomeDoEstado), true, 'estado')
      case 1: return mostrarGrupos(agrupar(deputados, 'siglaPartido'), false, 'partido')
      default:
        return (
          <div style={style}>
            {ordenar(deputados).map(deputado =>
              <DeputadoListItem key={deputado.id} deputado={deputado} entry={getEntry(deputado)} resumo={getResumo(deputado)}
                criterio={criterio} onSelect={onSelect}
                filaPausada={(() => { const e = getEntry(deputado); return !(e && emFilaAtiva.has(e.key)) })()}/>
            )}
          </div>
        )
    }
  }

  const getSaveData = () => ({
    deputados: deputados.map(d => {
      const e = getEntry(d)
      return { ...d, despesas: e ? e.despesas : undefined, despesasDownloaded: !!(e && e.status === 'done'), progress: e ? e.progress : 0 }
    })
  })

  return(
    <div>
      <h2>Entre em contato com os Deputados de seu Estado e cobre um posicionamento!</h2>
      <div>
        <a href={"https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/cota-parlamentar"}>
          Detalhes sobre a cota parlamentar
        </a>
        <div>Valor mensal da <a href={"https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/verba-de-gabinete"}>Verba de gabinete</a>: {formater.format(verbaDeGabinete.valorMaximo)}</div>
      </div>

      <MesaDiretora mesaDiretora={mesaDiretora}
        onDeputadoEnter={() => () => {}}
        onDeputadoExit={() => {}}
        onDeputadoClick={(deputado) => () => onSelect(deputado)}/>

      {/* Andamento da fila de download */}
      <div className="fila-status">
        {fonteLista === 'carregando' && 'Carregando lista de deputados…'}
        {fonteLista === 'arquivo' && <div>API indisponível: lista de deputados lida do arquivo salvo.</div>}
        {fonteLista === 'estatico-sem-api' && <div>API da Câmara indisponível: lista de deputados lida dos dados publicados.</div>}
        {dadosEstaticos && (
          <div className="muted" style={{ marginBottom: 6 }}>
            Totais pré-calculados em {dataCurta(dadosEstaticos.geradoEm)} (dados publicados junto com o site).
            {' '}Ao abrir um deputado, os detalhes são lidos desses arquivos; lá é possível buscar a versão mais recente na API da Câmara.
          </div>
        )}
        {deputados.length > 0 && (
          <>
            <div>
              Deputados com todas as legislaturas carregadas: {prontos} de {deputados.length}
              {' '}(legislatura atual: {prontosAtual} de {deputados.length})
              {erros > 0 && ` (${erros} com erro — abra o deputado para tentar novamente)`}
            </div>
            <LinearProgress variant="determinate" value={100 * prontos / deputados.length}/>
            <div style={{ margin: '8px 0' }}>
              {carregandoTodos ? (
                <Button variant="outlined" color="primary" onClick={pausarCarregamento}>Pausar carregamento</Button>
              ) : prontos < deputados.length ? (
                <Button variant="contained" color="primary" onClick={carregarTodos}>Carregar todos</Button>
              ) : null}
            </div>
            {loadingDeputado && loadingEntry && (
              <div>
                {loaderStatus.currentKind === 'bulk' && filaAtual && filaAtual.paused ? 'Pausando após a página atual: ' : 'Baixando agora: '}
                {loadingDeputado.nome} ({Math.floor(100 * (loadingEntry.progress || 0))}%)
                {' — '}{loaderStatus.currentKind === 'priority' ? 'deputado aberto na tela (prioridade)' : `fila ${nomeDaFila(loaderStatus.currentQueue)}`}
              </div>
            )}
            <div>
              {prontos === deputados.length
                ? 'Todas as despesas foram carregadas.'
                : !filaGeral.started
                  ? 'As despesas não são baixadas automaticamente. Use "Carregar todos" para baixar todos os deputados, ou o botão de cada estado/partido para baixar só aquele grupo.'
                  : carregandoTodos
                    ? 'Baixando um deputado por vez, em ordem alfabética.'
                    : 'Carregamento geral pausado. "Carregar todos" retoma de onde parou.'}
              {!dadosEstaticos && (
                <>
                  {' '}Para cada deputado são baixadas todas as legislaturas desde 2008 (começando pela atual), para o resumo do cartão.
                  {' '}Os downloads acontecem um de cada vez; se houver mais de uma fila ativa, a iniciada primeiro é atendida primeiro.
                  {' '}Ao abrir um deputado, as despesas dele são baixadas na hora, passando na frente de qualquer fila.
                </>
              )}
            </div>
          </>
        )}
      </div>

      <Tabs value={groupBy} onChange={(e, v) => setGroupBy(v)} centered>
        <Tab label='Estado'/>
        <Tab label='Partido'/>
        <Tab label='Todos'/>
      </Tabs>
      {groupBy !== 2 && (
        <Tabs value={orderGroupsBy} onChange={(e, v) => setOrderGroupsBy(v)} centered>
          <Tab label='Grupos A-Z'/>
          <Tab label='Quantidade de Deputados'/>
          <Tab label='Gasto do grupo'/>
        </Tabs>
      )}

      <div className="ordenacao">
        <label htmlFor="criterio">Ordenar deputados por:</label>
        <select id="criterio" value={criterio} onChange={e => setCriterio(e.target.value)}>
          <option value="nome">Nome</option>
          <option value="total">Gasto total</option>
          <optgroup label="Gasto específico (categoria)">
            {categorias.map(c => <option key={c} value={c}>{c}</option>)}
          </optgroup>
        </select>
        <ButtonGroup size="small">
          <Button variant={direcao === 'desc' ? 'contained' : 'outlined'} color="primary" onClick={() => setDirecao('desc')}>
            {criterio === 'nome' ? 'Z → A' : 'Maior → menor'}
          </Button>
          <Button variant={direcao === 'asc' ? 'contained' : 'outlined'} color="primary" onClick={() => setDirecao('asc')}>
            {criterio === 'nome' ? 'A → Z' : 'Menor → maior'}
          </Button>
        </ButtonGroup>
      </div>
      {criterio !== 'nome' && prontosAtual < deputados.length && (
        <div className="fila-status">A ordenação usa os gastos da legislatura atual. Deputados cuja legislatura atual ainda não foi baixada aparecem no fim de cada lista.</div>
      )}

      <div>
        <h3>Todos os deputados:</h3>
        {deputados.length > 0 && conteudo()}
        <SaveDataButton getData={getSaveData}/>
      </div>

      <Modal open={!!deputadoDetalhado} onClose={onDetailedClose}>
        <Paper style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: '90%',
                  maxWidth: 1100,
                  maxHeight: '90vh',
                  overflowY: 'auto',
                  padding: 16,
                  boxSizing: 'border-box'
                }}>
          <div style={{ textAlign: 'right' }}><Button onClick={onDetailedClose}>Fechar</Button></div>
          {deputadoDetalhado && <DeputadoDetalhe deputado={deputadoDetalhado} getEntry={getEntry} getProjetos={getProjetos} exportacao={exportacao} prioritize={prioritize} atualizarDaApi={atualizarDaApi}/>}
        </Paper>
      </Modal>
    </div>
  )
}

export default Home
