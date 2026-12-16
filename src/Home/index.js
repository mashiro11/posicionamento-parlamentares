import React from 'react'
import DeputadoListItem from '../Components/DeputadoListItem'
import DeputadoDetalhe from '../Components/DeputadoDetalhe'
import ComposicaoCamara from '../Components/ComposicaoCamara'
import MesaDiretora from '../Components/MesaDiretora'
import GroupDeputados from '../Components/GroupDeputados/GroupDeputados.js'
import SaveDataButton from '../Components/SaveDataButton';
import '../Components/Charts/charts.css'
import '../layout.css'
import { BuscaPorNome, ControlesOrdenacao, filtrarPorNome } from '../Components/Ordenacao'
import ResumoGeral, { somarGastos } from '../Components/ResumoGeral'
import { membroDaMesa } from '../mesaDiretora.js'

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

// Botões de escolha única (agrupamento, ordem dos grupos): quebram linha em telas estreitas
const Segmentado = ({ rotulo, opcoes, valor, onChange }) => (
  <div className="segmentado" role="group" aria-label={rotulo}>
    {opcoes.map((o, i) => (
      <button type="button" key={o} className={i === valor ? 'ativo' : ''} aria-pressed={i === valor} onClick={() => onChange(i)}>{o}</button>
    ))}
  </div>
)

const dataCurta = (iso) => {
  const d = iso ? new Date(iso) : null
  return d && !isNaN(d) ? d.toLocaleDateString('pt-BR') : '?'
}

const Home = ({deputados, fonteLista, dadosEstaticos, atualizarDaApi, mesaDiretora, getEntry, getResumo, getProjetos, getHistorico, exportacao, prioritize, loadingDeputado, loadingEntry,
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

  // Grade de cartões: quantas colunas couberem (1 no celular)
  const style = {}

  const mostrarGrupos = (grupos, mostrarCota, tipo) => {
    const ordenados = ordenarGrupos(grupos)
    // Com pesquisa geral, só os grupos que têm algum deputado encontrado
    const visiveis = pesquisando ? ordenados.filter(g => filtrarPorNome(g.list, busca).length > 0) : ordenados
    return (
      <div>
        <div className="nota lista-nota">
          Barra de cada grupo: como a soma dos gastos dos deputados na legislatura atual se divide entre
          as categorias (o valor total aparece ao lado; a legenda das cores está em "Detalhes", no gasto total da Câmara).
          Abaixo dela, a participação do grupo no gasto total.
        </div>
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
          <div className="cartoes-grade">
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
    <div className="pagina">
      <header className="pagina-cab">
        <h1>Entre em contato com os Deputados de seu Estado e cobre um posicionamento!</h1>
        <div className="pagina-links">
          <a href={"https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/cota-parlamentar"}>
            Detalhes sobre a cota parlamentar
          </a>
          <span>
            Valor mensal da <a href={"https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/verba-de-gabinete"}>Verba de gabinete</a>:
            {' '}<strong>{formater.format(verbaDeGabinete.valorMaximo)}</strong>
          </span>
        </div>
      </header>

      <section className="painel">
        <MesaDiretora mesaDiretora={mesaDiretora}
          onDeputadoEnter={() => () => {}}
          onDeputadoExit={() => {}}
          onDeputadoClick={(deputado) => () => onSelect(deputado)}/>
      </section>

      {/* Andamento da fila de download */}
      <section className="painel status-carga" aria-live="polite">
        {fonteLista === 'carregando' && <div>Carregando lista de deputados…</div>}
        {fonteLista === 'arquivo' && <div className="aviso-linha">API indisponível: lista de deputados lida do arquivo salvo.</div>}
        {fonteLista === 'estatico-sem-api' && <div className="aviso-linha">API da Câmara indisponível: lista de deputados lida dos dados publicados.</div>}
        {deputados.length > 0 && (
          <>
            <div className="status-linha">
              <div className="status-texto">
                <strong>{prontos} de {deputados.length}</strong> deputados com todas as legislaturas carregadas
                {' '}(legislatura atual: {prontosAtual})
                {erros > 0 && ` · ${erros} com erro — abra o deputado para tentar novamente`}
              </div>
              {carregandoTodos ? (
                <Button size="small" variant="outlined" color="primary" onClick={pausarCarregamento}>Pausar carregamento</Button>
              ) : prontos < deputados.length ? (
                <Button size="small" variant="contained" color="primary" onClick={carregarTodos}>Carregar todos</Button>
              ) : null}
            </div>
            {prontos < deputados.length && <LinearProgress variant="determinate" value={100 * prontos / deputados.length}/>}
            {loadingDeputado && loadingEntry && (
              <div className="status-detalhe">
                {loaderStatus.currentKind === 'bulk' && filaAtual && filaAtual.paused ? 'Pausando após a página atual: ' : 'Baixando agora: '}
                {loadingDeputado.nome} ({Math.floor(100 * (loadingEntry.progress || 0))}%)
                {' — '}{loaderStatus.currentKind === 'priority' ? 'deputado aberto na tela (prioridade)' : `fila ${nomeDaFila(loaderStatus.currentQueue)}`}
              </div>
            )}
            <div className="status-detalhe">
              {prontos === deputados.length
                ? 'Todas as despesas foram carregadas.'
                : !filaGeral.started
                  ? 'As despesas não são baixadas automaticamente. Use "Carregar todos" para baixar todos os deputados, ou o botão de cada estado/partido para baixar só aquele grupo.'
                  : carregandoTodos
                    ? 'Baixando um deputado por vez, em ordem alfabética.'
                    : 'Carregamento geral pausado. "Carregar todos" retoma de onde parou.'}
              {dadosEstaticos ? (
                <>
                  {' '}Totais pré-calculados em {dataCurta(dadosEstaticos.geradoEm)} (dados publicados junto com o site).
                  {' '}Ao abrir um deputado, os detalhes são lidos desses arquivos; lá é possível buscar a versão mais recente na API da Câmara.
                </>
              ) : (
                <>
                  {' '}Para cada deputado são baixadas todas as legislaturas desde 2008 (começando pela atual), para o resumo do cartão.
                  {' '}Os downloads acontecem um de cada vez; se houver mais de uma fila ativa, a iniciada primeiro é atendida primeiro.
                  {' '}Ao abrir um deputado, as despesas dele são baixadas na hora, passando na frente de qualquer fila.
                </>
              )}
            </div>
          </>
        )}
      </section>

      {/* Composição da Câmara: por partido quando a lista está agrupada por partido; senão, por estado */}
      {deputados.length > 0 && (
        <section className="lista-intro" aria-label="Composição atual da Câmara">
          <ComposicaoCamara grupos={groupBy === 1 ? gruposPorPartido : gruposPorEstado}
            tipo={groupBy === 1 ? 'partido' : 'estado'}
            onSelect={(title) => irParaGrupo(groupBy === 1 ? 'partido' : 'estado', title)} />
        </section>
      )}

      {deputados.length > 0 && (
        <ResumoGeral deputados={deputados} getEntry={entryAtual}
          gruposPorEstado={gruposPorEstado} gruposPorPartido={gruposPorPartido} onIrParaGrupo={irParaGrupo} />
      )}

      {/* Controles da lista: agrupamento, ordem dos grupos, pesquisa e ordenação */}
      <section className="painel controles" aria-label="Opções da lista de deputados">
        <div className="controles-linha">
          <span className="controles-rotulo">Agrupar por</span>
          <Segmentado rotulo="Agrupar deputados por" opcoes={['Estado', 'Partido', 'Todos']} valor={groupBy} onChange={setGroupBy}/>
          {groupBy !== 2 && (
            <>
              <span className="controles-rotulo">Ordem dos grupos</span>
              <Segmentado rotulo="Ordem dos grupos" opcoes={['A-Z', 'Quantidade de deputados', 'Gasto do grupo']}
                valor={orderGroupsBy} onChange={setOrderGroupsBy}/>
            </>
          )}
        </div>
        <div className="controles-linha">
          <BuscaPorNome id="busca-geral" valor={busca} onChange={setBusca}
            encontrados={pesquisando ? encontrados.length : undefined} total={deputados.length} />
          <ControlesOrdenacao id="criterio" criterio={criterio} direcao={direcao} categorias={categorias}
            onCriterio={setCriterio} onDirecao={setDirecao} />
        </div>
        {(groupBy !== 2 || (criterio !== 'nome' && prontosAtual < deputados.length)) && (
          <div className="nota">
            {groupBy !== 2 && 'Cada estado ou partido também tem a própria pesquisa e ordenação, logo abaixo da barra do grupo. '}
            {criterio !== 'nome' && prontosAtual < deputados.length &&
              'A ordenação usa os gastos da legislatura atual; deputados cuja legislatura atual ainda não foi baixada aparecem no fim de cada lista.'}
          </div>
        )}
      </section>

      <section aria-label="Deputados">
        {deputados.length > 0 && conteudo()}
        <div className="rodape-acoes"><SaveDataButton getData={getSaveData}/></div>
      </section>

      <Modal open={!!deputadoDetalhado} onClose={onDetailedClose}>
        <Paper className="modal-detalhe">
          <div className="modal-fechar"><Button size="small" variant="outlined" onClick={onDetailedClose}>Fechar</Button></div>
          {deputadoDetalhado && <DeputadoDetalhe deputado={deputadoDetalhado} getEntry={getEntry} getProjetos={getProjetos} getHistorico={getHistorico} exportacao={exportacao} prioritize={prioritize} atualizarDaApi={atualizarDaApi}
            membroMesa={membroDaMesa(mesaDiretora, deputadoDetalhado)}/>}
        </Paper>
      </Modal>
    </div>
  )
}

export default Home
