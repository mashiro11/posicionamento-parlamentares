import React from 'react'
import './App.css';
import Home from './Home'
import { request } from './request.js'
import posicionamento from './posicionamento.json'
import DeputadosContex from './Contexts/DeputadosData/index.js';
import DespesasLoader, { keyOf, histKeyOf, projKeyOf, FILA_GERAL } from './services/despesasLoader.js'
import { resumirProjetos } from './projetos.js'
import { montarArquivoExportacao } from './exportacao/mongodb.js'
import { legislaturaAtual, getLegislatura, PRIMEIRA_LEGISLATURA_COM_DESPESAS } from './legislaturas.js'
import { criarFonteEstatica, entradasDoIndice, deputadoDoIndice } from './services/dadosEstaticos.js'
import { temTotais } from './utils.js'

const addPosicao = (deputado) => {
  const pos = posicionamento.find( pos => pos.nomeParlamentar === deputado.nome)
  if(pos){
    return { ...deputado, posicao: pos.posicao, tel: pos.Telefone, evidencia: pos.evidencia }
  }
  return deputado
}

const App = () => {
  const [deputados, setDeputados] = React.useState([])
  const [fonteLista, setFonteLista] = React.useState('carregando') // carregando | api | arquivo
  const [despesasStore, setDespesasStore] = React.useState({})
  const [loaderStatus, setLoaderStatus] = React.useState({ currentKey: null, currentKind: null, currentQueue: null, queues: {}, runningKeys: [] })
  const [mesaDiretora, setMesaDiretora] = React.useState(null)
  const [partidos, setPartidos] = React.useState([])
  // Índice dos dados estáticos (GitHub Pages): id -> deputado com totais e contadores
  const [indice, setIndice] = React.useState(null)
  const [dadosEstaticos, setDadosEstaticos] = React.useState(null) // { geradoEm } quando o índice foi lido

  // Fila única de download das despesas (vive durante toda a aplicação)
  const loaderRef = React.useRef(null)
  const fonteRef = React.useRef(null)
  if(!loaderRef.current){
    fonteRef.current = criarFonteEstatica()
    loaderRef.current = new DespesasLoader((changes, status) => {
      setDespesasStore(prev => ({ ...prev, ...changes }))
      setLoaderStatus(status)
    })
    // Arquivos pré-gerados publicados com o app; sem eles, tudo vem da API
    loaderRef.current.usarFonteEstatica(fonteRef.current)
  }
  const loader = loaderRef.current
  const fonte = fonteRef.current

  React.useEffect(() => () => loader.stop(), [loader])

  // 0. Índice estático: totais de todos os deputados de uma vez (sem "Carregar todos")
  React.useEffect(() => {
    let cancelado = false
    fonte.indice().then(ind => {
      if(cancelado || !ind) return
      const { entradas, legislaturaAtual: legs } = entradasDoIndice(ind, {
        keyOf, histKeyOf, primeiraLegislatura: PRIMEIRA_LEGISLATURA_COM_DESPESAS,
      })
      loader.semear(entradas, legs)
      setIndice(new Map(ind.deputados.map(d => [d.id, d])))
      setDadosEstaticos({ geradoEm: ind.geradoEm })
      // a lista do índice aparece na hora; a da API (mais atual) a substitui quando chegar
      setDeputados(prev => prev.length ? prev : ind.deputados.map(d => addPosicao(deputadoDoIndice(d))))
      setFonteLista(f => f === 'carregando' ? 'estatico' : f)
    })
    return () => { cancelado = true }
  }, [fonte, loader])

  // 1. Lista de deputados em exercício (com fallback para o índice estático e para o arquivo salvo)
  React.useEffect(() => {
    let cancelado = false
    request('deputados?ordem=ASC&ordenarPor=nome',
      (data) => {
        if(cancelado) return
        setDeputados(data.map(addPosicao))
        setFonteLista('api')
      },
      () => {
        fonte.indice().then(ind => {
          if(cancelado) return
          if(ind){
            setDeputados(ind.deputados.map(d => addPosicao(deputadoDoIndice(d))))
            setFonteLista('estatico-sem-api')
            return
          }
          // Sem API e sem dados estáticos: usa a lista salva em dados.json (carregada sob demanda)
          import('./dados.json').then(mod => {
            if(cancelado) return
            const lista = (mod.default || mod).deputados
              .map(({ despesas, progress, despesasDownloaded, ...d }) => addPosicao(d))
            setDeputados(lista)
            setFonteLista('arquivo')
          })
        })
      })
    return () => { cancelado = true }
  }, [fonte])

  // 2. "Carregar todos" / "Pausar carregamento": o download geral só começa quando o usuário pede.
  //    Deputados abertos na tela são baixados sempre (ver prioritize).
  //    Cada grupo (estado/partido) tem a sua própria fila, que pode ser iniciada e pausada separadamente.
  const carregarFila = React.useCallback((nome, lista) => {
    loader.startQueue(nome, lista.map(d => ({ id: d.id, idLegislatura: d.idLegislatura || legislaturaAtual() })))
  }, [loader])
  const pausarFila = React.useCallback((nome) => loader.pauseQueue(nome), [loader])

  const carregarTodos = React.useCallback(() => carregarFila(FILA_GERAL, deputados), [carregarFila, deputados])
  const pausarCarregamento = React.useCallback(() => pausarFila(FILA_GERAL), [pausarFila])

  // 3. Mesa diretora e partidos
  React.useEffect(() => {
    request('orgaos/4/membros', (data) => setMesaDiretora(data))
    request('partidos?itens=100&ordem=ASC&ordenarPor=sigla', (data) => setPartidos(data))
  }, [])

  const getEntry = React.useCallback(
    (deputado, idLegislatura) =>
      despesasStore[keyOf(deputado.id, idLegislatura || deputado.idLegislatura || legislaturaAtual())],
    [despesasStore]
  )

  // Resumo de todas as legislaturas do deputado (para o cartão): uma entrada por legislatura
  const getResumo = React.useCallback((deputado) => {
    const atual = deputado.idLegislatura || legislaturaAtual()
    const hist = despesasStore[histKeyOf(deputado.id)]
    const ids = hist && hist.legislaturas ? hist.legislaturas : [atual]
    const legs = ids
      .filter(l => l >= PRIMEIRA_LEGISLATURA_COM_DESPESAS)
      .sort((a, b) => a - b)
      .map(l => {
        const e = despesasStore[keyOf(deputado.id, l)]
        const { inicio, fim } = getLegislatura(l)
        // com os totais preservados durante uma atualização, a legislatura continua "pronta" no cartão
        return { id: l, inicio, fim, status: !e ? 'none' : temTotais(e) ? 'done' : e.status, progress: e ? e.progress : 0,
                 total: e ? e.total : 0, byCategory: e ? e.byCategory : {}, atualizando: !!e && e.status !== 'done' && temTotais(e) }
      })
    const historicoConhecido = !!(hist && (hist.legislaturas || hist.status === 'error'))
    // Todas as legislaturas em que participou (da mais recente para a mais antiga).
    // As anteriores a 2008 não têm dados da cota parlamentar.
    const participou = (hist && hist.todasLegislaturas ? hist.todasLegislaturas : ids.slice().sort((a, b) => b - a))
      .map(l => {
        if (l < PRIMEIRA_LEGISLATURA_COM_DESPESAS) {
          const { inicio, fim } = getLegislatura(l)
          return { id: l, inicio, fim, semDados: true, status: 'none', total: 0, byCategory: {} }
        }
        return legs.find(x => x.id === l)
      })
      .filter(Boolean)
    // Projetos (autoria): só os contadores, para o cartão
    const rp = resumirProjetos(despesasStore[projKeyOf(deputado.id)])
    const doIndice = indice && indice.get(deputado.id)
    const projetos = rp && rp.status === 'done' ? {
      status: rp.status,
      progress: rp.progress,
      protocolados: rp.principal.total,
      aprovadosESancionados: rp.principal.aprovadosESancionados,
      sancionados: rp.principal.sancionados.length,
      emTramitacao: rp.principal.tramitacao.length,
    } : doIndice && doIndice.projetos ? {
      // contadores pré-calculados (o detalhe é lido quando o deputado é aberto)
      status: 'done',
      progress: 1,
      protocolados: doIndice.projetos.protocolados,
      aprovadosESancionados: doIndice.projetos.aprovadosESancionados,
      sancionados: doIndice.projetos.sancionados,
      emTramitacao: doIndice.projetos.emTramitacao,
    } : rp && {
      status: rp.status,
      progress: rp.progress,
      protocolados: rp.principal.total,
      aprovadosESancionados: rp.principal.aprovadosESancionados,
      sancionados: rp.principal.sancionados.length,
      emTramitacao: rp.principal.tramitacao.length,
    }
    return {
      legs,
      participou,
      projetos,
      historicoConhecido,
      concluido: historicoConhecido && legs.every(l => l.status === 'done'),
      total: legs.reduce((acc, l) => acc + (l.status === 'done' ? l.total : 0), 0),
    }
  }, [despesasStore, indice])

  const getProjetos = React.useCallback(
    (deputado) => despesasStore[projKeyOf(deputado.id)],
    [despesasStore]
  )

  // Legislaturas em que o deputado participou, segundo o carregador (índice estático ou API).
  // É a mesma informação usada no cartão; null enquanto não for conhecida.
  const getHistorico = React.useCallback((deputado) => {
    const h = despesasStore[histKeyOf(deputado.id)]
    return h && h.status === 'done' && h.todasLegislaturas && h.todasLegislaturas.length ? h.todasLegislaturas : null
  }, [despesasStore])

  // ---------- Download dos dados de um deputado (formato MongoDB) ----------
  const prepararExportacao = React.useCallback(
    (deputado) => loader.prepararExportacao(deputado.id, deputado.idLegislatura || legislaturaAtual()),
    [loader]
  )

  // O que falta para o arquivo do deputado ficar completo
  const estadoExportacao = React.useCallback((deputado) => {
    const atual = deputado.idLegislatura || legislaturaAtual()
    const hist = despesasStore[histKeyOf(deputado.id)]
    const historicoConhecido = !!(hist && (hist.legislaturas || hist.status === 'error'))
    const legs = hist && hist.legislaturas ? hist.legislaturas : [atual]
    const entradas = legs.map(l => despesasStore[keyOf(deputado.id, l)])
    const prontas = entradas.filter(e => e && e.status === 'done' && e.detalhado && !e.resumoOnly).length
    const proj = despesasStore[projKeyOf(deputado.id)]
    const projetosProntos = !!(proj && (proj.status === 'done' || proj.status === 'error'))
    const erros = entradas.filter(e => e && e.status === 'error').map(e => e.idLegislatura)
    return {
      historicoConhecido,
      legislaturas: legs.length,
      legislaturasProntas: prontas,
      projetosProntos,
      projetosComErro: !!(proj && proj.status === 'error'),
      erros,
      pronto: historicoConhecido && prontas === legs.length && projetosProntos,
      progresso: ((historicoConhecido ? 1 : 0) + prontas + (projetosProntos ? 1 : 0)) / (legs.length + 2),
    }
  }, [despesasStore])

  const gerarExportacao = React.useCallback((deputado) => {
    const atual = deputado.idLegislatura || legislaturaAtual()
    const hist = despesasStore[histKeyOf(deputado.id)]
    const legs = hist && hist.legislaturas ? hist.legislaturas : [atual]
    const proj = despesasStore[projKeyOf(deputado.id)]
    return montarArquivoExportacao({
      deputado,
      todasLegislaturas: hist && hist.todasLegislaturas ? hist.todasLegislaturas : legs,
      entradas: legs.map(l => despesasStore[keyOf(deputado.id, l)]).filter(Boolean),
      projEntry: proj && proj.status === 'done' ? proj : null,
      resumoProjetos: proj && proj.status === 'done' ? resumirProjetos(proj) : null,
    })
  }, [despesasStore])

  // "Buscar dados mais recentes na API": ignora os arquivos estáticos para esta legislatura e os projetos
  const atualizarDaApi = React.useCallback(
    (deputado, idLegislatura) =>
      loader.recarregarDaApi(deputado.id, idLegislatura || deputado.idLegislatura || legislaturaAtual()),
    [loader]
  )

  const prioritize = React.useCallback(
    (deputado, idLegislatura) =>
      loader.prioritize(deputado.id, idLegislatura || deputado.idLegislatura || legislaturaAtual()),
    [loader]
  )

  const loadingDeputado = loaderStatus.currentKey && despesasStore[loaderStatus.currentKey]
    ? deputados.find(d => d.id === despesasStore[loaderStatus.currentKey].id)
    : null

  return (
    <div className="App">
      <DeputadosContex.Provider value={deputados}>
        <Home
          deputados={deputados}
          fonteLista={fonteLista}
          dadosEstaticos={dadosEstaticos}
          atualizarDaApi={atualizarDaApi}
          partidos={partidos}
          mesaDiretora={mesaDiretora}
          getEntry={getEntry}
          getResumo={getResumo}
          getProjetos={getProjetos}
          getHistorico={getHistorico}
          exportacao={{ preparar: prepararExportacao, estado: estadoExportacao, gerar: gerarExportacao }}
          prioritize={prioritize}
          loadingDeputado={loadingDeputado}
          loadingEntry={loaderStatus.currentKey ? despesasStore[loaderStatus.currentKey] : null}
          loaderStatus={loaderStatus}
          carregarTodos={carregarTodos}
          pausarCarregamento={pausarCarregamento}
          carregarFila={carregarFila}
          pausarFila={pausarFila}
        />
      </DeputadosContex.Provider>
    </div>
  );
}

export default App;
