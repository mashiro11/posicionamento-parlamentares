import React from 'react'
import './charts.css'
import { legislaturaAtual } from '../../legislaturas.js'

/*
 * Paleta categórica (8 cores, ordem fixa validada para daltonismo).
 * Cada cor pertence a UMA categoria, para todos os deputados e em todos os gráficos
 * (cartões e detalhamento): as 8 categorias com maior gasto na Câmara
 * (arquivos oficiais de 2009, 2016, 2024 e 2025). As demais ficam em cinza.
 */
const PALETA = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']
// Cores das demais categorias: todas saturadas (nenhuma em tom de cinza), escolhidas para ficar
// a pelo menos ~10 (ΔE OKLab ×100) de qualquer outra cor do conjunto
const PALETA_EXTRA = ['#841c58', '#39b5ff', '#b249ac', '#984b16', '#004f8b', '#a4932e', '#50ddd5', '#937af7',
  '#7fe06a', '#225c13', '#5f279e', '#dcaefe', '#dc81f0', '#814a8d', '#92ba66', '#b11f4b']
const COR_OUTRAS = '#a8a7a0' // mantida só por compatibilidade (não é mais usada nos gráficos)
const OUTRAS = '__outras__'

// Categorias da cota parlamentar (CEAP) e sua cor fixa, na ordem em que aparecem nas legendas.
// As 8 primeiras são as de maior gasto; depois as demais atuais e, por fim, nomes usados em anos antigos.
const CATEGORIAS = [
  ['DIVULGAÇÃO DA ATIVIDADE PARLAMENTAR.', PALETA[0]],                         // azul
  ['PASSAGEM AÉREA - SIGEPA', PALETA[1]],                                      // laranja
  ['LOCAÇÃO OU FRETAMENTO DE VEÍCULOS AUTOMOTORES', PALETA[2]],                // verde-água
  ['COMBUSTÍVEIS E LUBRIFICANTES.', PALETA[3]],                                // amarelo
  ['MANUTENÇÃO DE ESCRITÓRIO DE APOIO À ATIVIDADE PARLAMENTAR', PALETA[4]],    // rosa
  ['TELEFONIA', PALETA[5]],                                                    // verde
  ['CONSULTORIAS, PESQUISAS E TRABALHOS TÉCNICOS.', PALETA[6]],                // violeta
  ['PASSAGEM AÉREA - RPA', PALETA[7]],                                         // vermelho
  ['SERVIÇO DE TÁXI, PEDÁGIO E ESTACIONAMENTO', PALETA_EXTRA[0]],              // vinho
  ['FORNECIMENTO DE ALIMENTAÇÃO DO PARLAMENTAR', PALETA_EXTRA[1]],             // azul-céu
  ['HOSPEDAGEM ,EXCETO DO PARLAMENTAR NO DISTRITO FEDERAL.', PALETA_EXTRA[2]], // magenta
  ['PASSAGEM AÉREA - REEMBOLSO', PALETA_EXTRA[3]],                             // marrom
  ['LOCAÇÃO OU FRETAMENTO DE AERONAVES', PALETA_EXTRA[4]],                     // azul-marinho
  ['SERVIÇO DE SEGURANÇA PRESTADO POR EMPRESA ESPECIALIZADA.', PALETA_EXTRA[5]], // oliva
  ['PASSAGENS TERRESTRES, MARÍTIMAS OU FLUVIAIS', PALETA_EXTRA[6]],            // turquesa
  ['ASSINATURA DE PUBLICAÇÕES', PALETA_EXTRA[7]],                              // lavanda
  ['LOCAÇÃO OU FRETAMENTO DE EMBARCAÇÕES', PALETA_EXTRA[9]],                   // verde-escuro
  ['AQUISIÇÃO DE TOKENS E CERTIFICADOS DIGITAIS', PALETA_EXTRA[11]],           // lilás
  ['PARTICIPAÇÃO EM CURSO, PALESTRA OU EVENTO SIMILAR', PALETA_EXTRA[12]],     // orquídea
  // nomes de anos anteriores
  ['SERVIÇOS POSTAIS', PALETA_EXTRA[8]],                                       // verde-limão
  ['LOCAÇÃO DE VEÍCULOS AUTOMOTORES OU FRETAMENTO DE EMBARCAÇÕES', PALETA_EXTRA[10]], // roxo
  ['LOCOMOÇÃO, ALIMENTAÇÃO E HOSPEDAGEM', PALETA_EXTRA[13]],                   // ameixa
  ['AQUISIÇÃO OU LOC. DE SOFTWARE; SERV. POSTAIS; ASS.', PALETA_EXTRA[14]],    // verde-sálvia
  ['AQUISIÇÃO DE MATERIAL DE ESCRITÓRIO.', PALETA_EXTRA[15]],                  // carmim
]
const N_CATEGORIAS_ATUAIS = 19 // as anteriores a "SERVIÇOS POSTAIS" (as demais só aparecem em anos antigos)
const CATEGORIAS_COM_COR = CATEGORIAS.map(([c]) => c)
// Rótulos dentro das colunas: valor mínimo e altura mínima (px) para o texto caber
const VALOR_MINIMO_ROTULO = 3000
const ALTURA_MINIMA_ROTULO = 10
// Altura útil da pilha (px) = coluna (240) - padding (4) - bordas (2) - rótulo do total (18 + 4). Ver charts.css
const ALTURA_UTIL_COLUNA = 212
const GAP_SEGMENTOS = 2

// Escolhe texto escuro ou branco conforme o contraste com a cor do segmento
const luminancia = (hex) => {
  const c = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.substr(i, 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const corDoTexto = (fundo) => {
  if (!fundo || !fundo.startsWith('#')) return '#ffffff'
  const L = luminancia(fundo)
  const contrasteBranco = 1.05 / (L + 0.05)
  const contrasteEscuro = (L + 0.05) / (luminancia('#1f2328') + 0.05)
  return contrasteBranco >= contrasteEscuro ? '#ffffff' : '#1f2328'
}

// (espaços repetidos aparecem em nomes antigos, ex.: "LOCOMOÇÃO, ALIMENTAÇÃO E  HOSPEDAGEM")
const normalizar = (s) => (s || '').trim().replace(/\s+/g, ' ').toUpperCase()
const POSICAO_DA_CATEGORIA = new Map(CATEGORIAS.map(([c], i) => [normalizar(c), i]))
const COR_DA_CATEGORIA = new Map(CATEGORIAS.map(([c, cor]) => [normalizar(c), cor]))
const TODAS_AS_CORES = [...PALETA, ...PALETA_EXTRA]

// Categoria desconhecida (nome novo da Câmara): cor fixa derivada do nome, nunca cinza
const corPorNome = (cat) => {
  let h = 0
  for (const ch of normalizar(cat)) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TODAS_AS_CORES[h % TODAS_AS_CORES.length]
}

const posicaoDaCategoria = (cat) => {
  const p = POSICAO_DA_CATEGORIA.get(normalizar(cat))
  return p === undefined ? CATEGORIAS.length : p
}
const corDaCategoria = (cat) => COR_DA_CATEGORIA.get(normalizar(cat)) || corPorNome(cat)

/** Cores das categorias presentes nestas despesas (ou nestes totais por categoria). */
const coresPorCategoria = (despesasOuTotais) => {
  const presentes = Array.isArray(despesasOuTotais)
    ? Array.from(new Set(despesasOuTotais.map((d) => d.tipoDespesa)))
    : Object.keys(despesasOuTotais || {})
  const porPosicao = (a, b) => posicaoDaCategoria(a) - posicaoDaCategoria(b) || a.localeCompare(b, 'pt-BR')
  // Toda categoria tem cor própria; não há mais o grupo cinza "Outras categorias"
  return {
    cor: corDaCategoria,
    grupo: (cat) => cat,
    coloridas: presentes.slice().sort(porPosicao),
    outras: [],
  }
}

/** Agrupa totais por categoria ({cat: valor}) em segmentos coloridos, na ordem das cores. */
const segmentosDeTotais = (byCategory) => {
  const totais = byCategory || {}
  const cores = coresPorCategoria(totais)
  const segs = cores.coloridas.map((c) => ({ key: c, label: c, value: totais[c], color: corDaCategoria(c) }))
  if (cores.outras.length) {
    segs.push({ key: OUTRAS, label: 'Outras categorias', value: cores.outras.reduce((acc, c) => acc + totais[c], 0), color: COR_OUTRAS })
  }
  return segs
}

/** Soma uma lista de despesas por categoria, em segmentos coloridos (na ordem das cores). */
const segmentosPorCategoria = (lista, cores) => {
  const somas = new Map()
  lista.forEach((d) => {
    const g = cores.grupo(d.tipoDespesa)
    somas.set(g, (somas.get(g) || 0) + d.valorLiquido)
  })
  return [...cores.coloridas.filter((c) => somas.has(c)), ...(somas.has(OUTRAS) ? [OUTRAS] : [])]
    .map((g) => ({
      key: g,
      label: g === OUTRAS ? 'Outras categorias' : g,
      value: somas.get(g),
      color: g === OUTRAS ? COR_OUTRAS : cores.cor(g),
    }))
}

const LegendaCategorias = ({ cores }) => (
  <div className="legenda" aria-label="Legenda das categorias">
    {cores.coloridas.map((cat) => (
      <span key={cat} className="legenda-item">
        <span className="swatch" style={{ background: cores.cor(cat) }} />{cat}
      </span>
    ))}
    {cores.outras.length > 0 && (
      <span className="legenda-item" title={cores.outras.join('\n')}>
        <span className="swatch" style={{ background: COR_OUTRAS }} />Outras categorias ({cores.outras.length})
      </span>
    )}
  </div>
)

/**
 * Barras horizontais clicáveis (bom para nomes longos, como categorias de despesa).
 * items: [{ key, label, value, count, color? }]
 */
const HorizontalBarChart = ({ items, selectedKey, onSelect, formatValue = (v) => v, ariaLabel }) => {
  const max = Math.max(0, ...items.map((i) => i.value))
  return (
    <div className={`hbars${selectedKey ? ' has-selection' : ''}`} role="list" aria-label={ariaLabel}>
      {items.map((item) => {
        const pct = max > 0 ? Math.max(0, item.value) / max * 100 : 0
        const selected = item.key === selectedKey
        return (
          <button
            key={item.key}
            type="button"
            role="listitem"
            className={`hbar-row${selected ? ' selected' : ''}`}
            onClick={() => onSelect && onSelect(selected ? null : item.key)}
            title={`${item.label}: ${formatValue(item.value)}${item.count !== undefined ? ` (${item.count} gastos)` : ''}`}
            aria-pressed={selected}
          >
            <span className="hbar-label">
              {item.color && <span className="swatch" style={{ background: item.color }} />}
              {item.label}{item.count !== undefined && <small> ({item.count})</small>}
            </span>
            <span className="hbar-track">
              <span className="hbar-fill" style={{ width: `${pct}%`, display: 'block', background: item.color || undefined }} />
            </span>
            <span className="hbar-value">{formatValue(item.value)}</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Colunas verticais clicáveis (anos ou meses), empilhadas por categoria.
 * items: [{ key, label, value, title?, segments?: [{ key, label, value, color }] }]
 * O valor total de cada coluna é sempre exibido acima dela.
 */
const ColumnChart = ({ items, selectedKey, onSelect, formatValue = (v) => v, compactValue = formatValue, ariaLabel }) => {
  const positivo = (item) => (item.segments
    ? item.segments.reduce((acc, s) => acc + Math.max(0, s.value), 0)
    : Math.max(0, item.value))
  const max = Math.max(0, ...items.map(positivo))
  const temSelecao = selectedKey !== null && selectedKey !== undefined
  return (
    <div className="cols" aria-label={ariaLabel}>
      <div className="cols-plot">
        {items.map((item) => {
          const altura = max > 0 ? positivo(item) / max : 0
          const selected = temSelecao && item.key === selectedKey
          const segs = (item.segments || [{ key: 'total', label: '', value: item.value }]).filter((s) => s.value > 0)
          const somaSegs = segs.reduce((acc, s) => acc + s.value, 0)
          const alturaPilha = ALTURA_UTIL_COLUNA * altura - GAP_SEGMENTOS * Math.max(0, segs.length - 1)
          return (
            <div key={item.key} className="col-wrap">
              <button
                type="button"
                className={`col${selected ? ' selected' : ''}`}
                onClick={() => onSelect && onSelect(item.key)}
                title={[`${item.title || item.label}: ${formatValue(item.value)}`,
                  ...(item.segments || []).map((s) => `  ${s.label}: ${formatValue(s.value)}`)].join('\n')}
                aria-pressed={selected}
                disabled={!item.value}
              >
                <span className="col-value">{item.value ? compactValue(item.value) : ''}</span>
                <span className="col-stack" style={{ height: `calc((100% - 22px) * ${altura})` }}>
                  {segs.map((s) => {
                    const alturaSeg = somaSegs > 0 ? alturaPilha * s.value / somaSegs : 0
                    const mostrarValor = s.value > VALOR_MINIMO_ROTULO && alturaSeg >= ALTURA_MINIMA_ROTULO
                    const fundo = s.color || '#3b78d8'
                    return (
                      <span
                        key={s.key}
                        className="col-seg"
                        style={{ flexGrow: s.value, background: fundo, color: corDoTexto(fundo) }}
                        title={`${s.label}: ${formatValue(s.value)}`}
                      >
                        {mostrarValor && <span className="col-seg-valor">{compactValue(s.value)}</span>}
                      </span>
                    )
                  })}
                </span>
              </button>
              <span className={`col-label${selected ? ' selected' : ''}`}>{item.label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Mini gráfico dos cartões: uma coluna por legislatura, empilhada por categoria
 * (mesmas cores do gráfico detalhado). legs: [{ id, inicio, fim, status, total, byCategory, progress }]
 */
const MiniLegislaturas = ({ legs, formatValue = (v) => v }) => {
  const max = Math.max(0, ...legs.map((l) => (l.status === 'done' ? segmentosDeTotais(l.byCategory).reduce((a, s) => a + Math.max(0, s.value), 0) : 0)))
  return (
    <div className="mini-legs" aria-label="Gastos por legislatura">
      {legs.map((l) => {
        const pronta = l.status === 'done'
        const segs = pronta ? segmentosDeTotais(l.byCategory).filter((s) => s.value > 0) : []
        const soma = segs.reduce((a, s) => a + s.value, 0)
        const titulo = pronta
          ? [`${l.id}ª legislatura (${l.inicio}–${l.fim}): ${formatValue(l.total)}`,
             ...segs.map((s) => `  ${s.label}: ${formatValue(s.value)}`)].join('\n')
          : `${l.id}ª legislatura (${l.inicio}–${l.fim}): ${l.status === 'loading' ? `carregando… ${Math.floor(100 * (l.progress || 0))}%` : l.status === 'error' ? 'erro ao carregar' : 'não carregada'}`
        return (
          <div key={l.id} className="mini-leg" title={titulo}>
            <div className="mini-leg-plot">
              {pronta ? (
                <div className="mini-leg-stack" style={{ height: `${max > 0 ? 100 * soma / max : 0}%` }}>
                  {segs.map((s) => <span key={s.key} style={{ flexGrow: s.value, background: s.color }} />)}
                </div>
              ) : (
                <div className={`mini-leg-vazia${l.status === 'loading' ? ' carregando' : ''}`} />
              )}
            </div>
            <div className="mini-leg-label">{l.id}ª</div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Faixa lateral do cartão: uma linha por legislatura em que o deputado participou
 * (da mais recente para a mais antiga), com a barra de gastos empilhada por categoria
 * nas mesmas cores do gráfico detalhado. Cada barra ocupa toda a largura e mostra como o
 * gasto daquela legislatura se divide entre as categorias; o valor total vem logo abaixo.
 * Legislaturas sem gasto (ainda não iniciadas, sem dados ou não carregadas) aparecem só
 * como texto, sem barra vazia.
 * legs: [{ id, inicio, fim, status, total, byCategory, progress, semDados? }]
 */
const FaixaLegislaturas = ({ legs, atual, formatValue = (v) => v, compactValue = formatValue }) => {
  const vigente = legislaturaAtual()
  return (
    <div className="faixa-legs" aria-label="Gastos por legislatura em que participou">
      {legs.map((l) => {
        const pronta = l.status === 'done'
        const segs = pronta ? segmentosDeTotais(l.byCategory).filter((s) => s.value > 0) : []
        const soma = segs.reduce((a, s) => a + s.value, 0)
        // Legislatura eleita que ainda não começou (posse em 1º de fevereiro do ano de início)
        const futura = l.id > vigente
        const situacao = l.semDados ? 'sem dados da cota (antes de 2008)'
          : futura ? `começa em fevereiro de ${l.inicio}`
          : pronta ? formatValue(l.total)
            : l.status === 'loading' ? `carregando… ${Math.floor(100 * (l.progress || 0))}%`
              : l.status === 'error' ? 'erro ao carregar' : 'não carregada'
        const titulo = [`${l.id}ª legislatura (${l.inicio}–${l.fim}): ${situacao}`,
          ...segs.map((s) => `  ${s.label}: ${formatValue(s.value)}`)].join('\n')
        return (
          <div key={l.id} className={`faixa-leg${l.id === atual ? ' atual' : ''}`} title={titulo}>
            <div className="faixa-leg-cab">
              <span className="faixa-leg-nome">{l.id}ª</span>
              <span className="faixa-leg-anos">{l.inicio}–{String(l.fim).slice(2)}</span>
            </div>
            {l.semDados ? (
              <div className="faixa-leg-nota">sem dados (antes de 2008)</div>
            ) : futura ? (
              <div className="faixa-leg-nota">começa em fev/{l.inicio}</div>
            ) : pronta && soma > 0 ? (
              <>
                <div className="faixa-leg-barra">
                  {segs.map((s) => <span key={s.key} style={{ flexGrow: s.value, background: s.color }} />)}
                </div>
                <div className="faixa-leg-valor">{compactValue(l.total)}</div>
              </>
            ) : pronta ? (
              <div className="faixa-leg-nota">sem gastos registrados{l.total ? ` (${compactValue(l.total)})` : ''}</div>
            ) : (
              <div className="faixa-leg-nota">
                {l.status === 'loading' ? `carregando… ${Math.floor(100 * (l.progress || 0))}%` : l.status === 'error' ? 'erro ao carregar' : 'não carregada'}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// Largura do elemento (px), atualizada quando a janela muda de tamanho
const useLargura = () => {
  const ref = React.useRef(null)
  const [largura, setLargura] = React.useState(0)
  React.useEffect(() => {
    if (!ref.current) return undefined
    const medir = () => ref.current && setLargura(ref.current.getBoundingClientRect().width)
    medir()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', medir)
      return () => window.removeEventListener('resize', medir)
    }
    const ro = new ResizeObserver(medir)
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, largura]
}

/**
 * Barra do grupo (estado/partido): soma, por categoria, os gastos dos deputados do grupo,
 * nas mesmas cores dos cartões e do detalhamento. A barra ocupa toda a largura e mostra
 * como o gasto do grupo se divide entre as categorias (o total aparece ao lado, em texto).
 */
const BarraGrupo = ({ byCategory, formatValue = (v) => v, compactValue = formatValue }) => {
  const [ref, largura] = useLargura()
  const segs = segmentosDeTotais(byCategory).filter((s) => s.value > 0)
  const soma = segs.reduce((a, s) => a + s.value, 0)
  const larguraUtil = Math.max(0, largura - 2 * Math.max(0, segs.length - 1))
  return (
    <div className={`barra-grupo${soma > 0 ? '' : ' sem-dados'}`} ref={ref} aria-label="Gastos do grupo por categoria">
      {soma > 0 ? (
        <div className="barra-grupo-fill">
          {segs.map((s) => {
            const px = larguraUtil * s.value / soma
            const rotulo = compactValue(s.value)
            const cabe = px >= rotulo.length * 6 + 8
            return (
              <span key={s.key} style={{ flexGrow: s.value, background: s.color, color: corDoTexto(s.color) }}
                title={`${s.label}: ${formatValue(s.value)} (${Math.round(100 * s.value / soma)}% do grupo)`}>
                {cabe && rotulo}
              </span>
            )
          })}
        </div>
      ) : (
        <div className="barra-grupo-vazia">sem gastos carregados</div>
      )}
    </div>
  )
}

/**
 * Participação de um grupo no gasto total: barra de largura inteira dividida em duas partes,
 * o grupo (escuro) e o restante da Câmara (claro), com o percentual escrito.
 */
const COR_PARTICIPACAO = '#3d4a5c'
const COR_RESTANTE = '#d9d8d2'
const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })

const ParticipacaoNoTotal = ({ valor, total, rotuloResto = 'demais grupos', formatValue = (v) => v }) => {
  const [ref, largura] = useLargura()
  if (!(total > 0)) return <div className="participacao sem-dados">sem gastos carregados</div>
  const frac = Math.min(1, Math.max(0, valor) / total)
  const pct = percentual.format(frac)
  const pxGrupo = largura * frac
  const cabeGrupo = pxGrupo >= pct.length * 7 + 8
  const cabeResto = largura - pxGrupo >= rotuloResto.length * 6 + 50
  return (
    <div className="participacao" ref={ref} role="img"
      aria-label={`${pct} do gasto total (${formatValue(valor)} de ${formatValue(total)})`}
      title={`${formatValue(valor)} de ${formatValue(total)} (${pct})`}>
      {frac > 0 && (
        <span style={{ flexGrow: frac, background: COR_PARTICIPACAO, color: '#fff' }}>{cabeGrupo && pct}</span>
      )}
      {frac < 1 && (
        <span style={{ flexGrow: 1 - frac, background: COR_RESTANTE, color: '#3d3d3a' }}>
          {cabeResto && `${rotuloResto} ${percentual.format(1 - frac)}`}
        </span>
      )}
    </div>
  )
}

/**
 * Composição do gasto total por grupo: barra de largura inteira com um segmento por grupo
 * (do maior para o menor). Cada segmento é clicável e leva ao grupo na lista.
 * grupos: [{ chave, sigla, rotulo, total, cor }]
 */
const ComposicaoGrupos = ({ grupos, total, onSelect, formatValue = (v) => v }) => {
  const [ref, largura] = useLargura()
  const comGasto = grupos.filter((g) => g.total > 0)
  const util = Math.max(0, largura - 2 * Math.max(0, comGasto.length - 1))
  return (
    <div className="composicao-grupos" ref={ref} aria-label="Participação de cada grupo no gasto total">
      {comGasto.map((g) => {
        const frac = total > 0 ? g.total / total : 0
        const rotulo = `${g.sigla} ${percentual.format(frac)}`
        const px = util * frac
        return (
          <button type="button" key={g.chave} onClick={() => onSelect(g)}
            style={{ flexGrow: g.total, background: g.cor, color: corDoTexto(g.cor) }}
            title={`${g.rotulo}: ${formatValue(g.total)} (${percentual.format(frac)} do total) — clique para ver o grupo`}>
            {px >= rotulo.length * 6.5 + 6 ? rotulo : px >= g.sigla.length * 7 + 4 ? g.sigla : ''}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Ranking dos grupos (estados ou partidos): uma linha por grupo, com o número de deputados
 * do grupo (n, se informado), a barra empilhada por
 * categoria proporcional ao grupo de maior gasto, o valor e a participação no total.
 * Cada linha é um botão (onSelect) que leva ao grupo na lista.
 * grupos: [{ chave, rotulo, total, byCategory }]
 */
const RankingGrupos = ({ grupos, total, onSelect, formatValue = (v) => v, compactValue = formatValue }) => {
  const max = Math.max(0, ...grupos.map((g) => g.total))
  return (
    <ol className="ranking-grupos">
      {grupos.map((g) => {
        const segs = segmentosDeTotais(g.byCategory).filter((s) => s.value > 0)
        const frac = total > 0 ? g.total / total : 0
        return (
          <li key={g.chave}>
            <button type="button" className="ranking-linha" onClick={() => onSelect(g)}
              title={[`${g.rotulo}${g.n !== undefined ? ` (${g.n} ${g.n === 1 ? 'deputado' : 'deputados'})` : ''}: ${formatValue(g.total)} (${percentual.format(frac)} do total)`,
                ...segs.map((s) => `  ${s.label}: ${formatValue(s.value)}`), 'Clique para ver o grupo na lista'].join('\n')}>
              <span className="ranking-nome">{g.rotulo}</span>
              <span className="ranking-n">{g.n !== undefined && `${g.n} ${g.n === 1 ? 'deputado' : 'deputados'}`}</span>
              <span className="ranking-barra-area">
                <span className="ranking-barra" style={{ width: `${max > 0 ? Math.max(0.5, 100 * g.total / max) : 0}%` }}>
                  {segs.map((s) => <span key={s.key} style={{ flexGrow: s.value, background: s.color }} />)}
                </span>
              </span>
              <span className="ranking-valor">{compactValue(g.total)}</span>
              <span className="ranking-pct">{percentual.format(frac)}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Legenda das cores. Com `categorias`, mostra só essas (ex.: as presentes nos dados), na
 * ordem fixa; sem, mostra as categorias atuais da cota parlamentar.
 */
const LegendaFixa = ({ categorias }) => {
  const lista = categorias && categorias.length
    ? categorias.slice().sort((a, b) => posicaoDaCategoria(a) - posicaoDaCategoria(b) || a.localeCompare(b, 'pt-BR'))
    : CATEGORIAS_COM_COR.slice(0, N_CATEGORIAS_ATUAIS)
  return (
    <div className="legenda" style={{ justifyContent: 'center' }} aria-label="Legenda das categorias">
      {lista.map((cat) => (
        <span key={cat} className="legenda-item"><span className="swatch" style={{ background: corDaCategoria(cat) }} />{cat}</span>
      ))}
    </div>
  )
}

export { BarraGrupo, ParticipacaoNoTotal, RankingGrupos, ComposicaoGrupos, LegendaFixa, HorizontalBarChart, ColumnChart, LegendaCategorias, MiniLegislaturas, FaixaLegislaturas, coresPorCategoria, segmentosPorCategoria, segmentosDeTotais, corDaCategoria, PALETA, PALETA_EXTRA, COR_OUTRAS }
