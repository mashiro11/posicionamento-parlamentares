import React from 'react'
import DeputadoListItem from '../Components/DeputadoListItem'
import DeputadoDetalhe from '../Components/DeputadoDetalhe'
import RepresentationBox from '../Components/RepresentationBox'
import MesaDiretora from '../Components/MesaDiretora'
import GroupDeputados from '../Components/GroupDeputados/GroupDeputados.js'
import SaveDataButton from '../Components/SaveDataButton';
import '../Components/Charts/charts.css'
import { LegendaFixa } from '../Components/Charts'
import { BuscaPorNome, ControlesOrdenacao, filtrarPorNome } from '../Components/Ordenacao'
import ResumoGeral, { somarGastos } from '../Components/ResumoGeral'

import Tabs from '@material-ui/core/Tabs'
import Tab from '@material-ui/core/Tab'
import Modal from '@material-ui/core/Modal'
import Paper from '@material-ui/core/Paper'
import Button from '@material-ui/core/Button'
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
  const [busca, setBusca] = React.useState('')             // pesquisa por nome (todas as visões)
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
  // Cada grupo ordena com o próprio critério (ou o geral, enquanto não for alterado no grupo)
  const ordenarLista = React.useCallback((lista, c, d) => ordenarDeputados(lista, entryAtual, c, d), [entryAtual])
  const encontrados = React.useMemo(() => filtrarPorNome(deputados, busca), [deputados, busca])
  const pesquisando = busca.trim() !== ''

  // Agrupamentos (também usados no resumo geral do topo)
  const gruposPorEstado = React.useMemo(() => agrupar(deputados, 'siglaUf', nomeDoEstado), [deputados])
  const gruposPorPartido = React.useMemo(() => agrupar(deputados, 'siglaPartido'), [deputados])
  const totalGeral = React.useMemo(() => somarGastos(deputados, entryAtual).total, [deputados, entryAtual])

  // Clique num grupo do resumo geral: muda o agrupamento e rola até o grupo na lista
  const [alvo, setAlvo] = React.useState(null)
  const irParaGrupo = React.useCallback((tipo, title) => {
    setGroupBy(tipo === 'estado' ? 0 : 1)
    const grupo = (tipo === 'estado' ? gruposPorEstado : gruposPorPartido).find(g => g.title === title)
    // a pesquisa geral não pode esconder o grupo de destino
    if (grupo && busca.trim() && filtrarPorNome(grupo.list, busca).length === 0) setBusca('')
    setAlvo({ id: `grupo-${tipo}-${title}`, n: Date.now() })
  }, [gruposPorEstado, gruposPorPartido, busca])
  React.useEffect(() => {
    if (!alvo) return
    const el = document.getElementById(alvo.id)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    el.classList.remove('grupo-destacado')
    void el.offsetWidth // reinicia a animação de destaque
    el.classList.add('grupo-destacado')
  }, [alvo])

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
    const ordenados = ordenarGrupos(grupos)
    // Com pesquisa geral, só os grupos que têm algum deputado encontrado
    const visiveis = pesquisando ? ordenados.filter(g => filtrarPorNome(g.list, busca).length > 0) : ordenados
    return (
      <div>
        <RepresentationBox configList={ordenados}/>
        <div className="fila-status" style={{ maxWidth: 980 }}>
          Barra de cada grupo: como a soma dos gastos dos deputados na legislatura atual se divide entre
          as categorias. O valor total do grupo aparece ao lado da barra.
        </div>
        <LegendaFixa/>
        {pesquisando && visiveis.length === 0 && <div className="grupo-nenhum">Nenhum deputado encontrado.</div>}
        {visiveis.map((group, index) =>
          <GroupDeputados key={group.title} index={index} group={group} idGrupo={`${tipo}-${group.title}`}
            getEntry={entryAtual} getResumo={getResumo}
            onSelect={onSelect} style={style} mostrarCota={mostrarCota}
            ordenarLista={ordenarLista} criterioGeral={criterio} direcaoGeral={direcao}
            categorias={categorias} buscaGeral={busca} totalGeral={totalGeral} tipo={tipo}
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
      case 0: return mostrarGrupos(gruposPorEstado, true, 'estado')
      case 1: return mostrarGrupos(gruposPorPartido, false, 'partido')
      default:
        return (
          <div style={style}>
            {pesquisando && encontrados.length === 0 && <div className="grupo-nenhum">Nenhum deputado encontrado.</div>}
            {ordenar(encontrados).map(deputado =>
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

      {deputados.length > 0 && (
        <ResumoGeral deputados={deputados} getEntry={entryAtual}
          gruposPorEstado={gruposPorEstado} gruposPorPartido={gruposPorPartido} onIrParaGrupo={irParaGrupo} />
      )}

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

      <BuscaPorNome id="busca-geral" valor={busca} onChange={setBusca}
        encontrados={pesquisando ? encontrados.length : undefined} total={deputados.length} />
      <ControlesOrdenacao id="criterio" criterio={criterio} direcao={direcao} categorias={categorias}
        onCriterio={setCriterio} onDirecao={setDirecao} />
      {groupBy !== 2 && (
        <div className="fila-status">Cada estado ou partido também tem a própria pesquisa e ordenação, logo abaixo da barra do grupo.</div>
      )}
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
