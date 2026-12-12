import React from 'react'
import './charts.css'

/*
 * Paleta categórica (8 cores, ordem fixa validada para daltonismo).
 * Cada cor pertence a UMA categoria, para todos os deputados e em todos os gráficos
 * (cartões e detalhamento): as 8 categorias com maior gasto na Câmara
 * (arquivos oficiais de 2009, 2016, 2024 e 2025). As demais ficam em cinza.
 */
const PALETA = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']
const COR_OUTRAS = '#a8a7a0'
const OUTRAS = '__outras__'

const CATEGORIAS_COM_COR = [
  'DIVULGAÇÃO DA ATIVIDADE PARLAMENTAR.',                       // azul
  'PASSAGEM AÉREA - SIGEPA',                                    // laranja
  'LOCAÇÃO OU FRETAMENTO DE VEÍCULOS AUTOMOTORES',              // verde-água
  'COMBUSTÍVEIS E LUBRIFICANTES.',                              // amarelo
  'MANUTENÇÃO DE ESCRITÓRIO DE APOIO À ATIVIDADE PARLAMENTAR',  // rosa
  'TELEFONIA',                                                  // verde
  'CONSULTORIAS, PESQUISAS E TRABALHOS TÉCNICOS.',              // violeta
  'PASSAGEM AÉREA - RPA',                                       // vermelho
]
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

const normalizar = (s) => (s || '').trim().toUpperCase()
const POSICAO_DA_CATEGORIA = new Map(CATEGORIAS_COM_COR.map((c, i) => [normalizar(c), i]))

const posicaoDaCategoria = (cat) => {
  const p = POSICAO_DA_CATEGORIA.get(normalizar(cat))
  return p === undefined ? PALETA.length : p
}
const corDaCategoria = (cat) => {
  const p = posicaoDaCategoria(cat)
  return p < PALETA.length ? PALETA[p] : COR_OUTRAS
}

/** Cores das categorias presentes nestas despesas (ou nestes totais por categoria). */
const coresPorCategoria = (despesasOuTotais) => {
  const presentes = Array.isArray(despesasOuTotais)
    ? Array.from(new Set(despesasOuTotais.map((d) => d.tipoDespesa)))
    : Object.keys(despesasOuTotais || {})
  const porPosicao = (a, b) => posicaoDaCategoria(a) - posicaoDaCategoria(b)
  return {
    cor: corDaCategoria,
    grupo: (cat) => (posicaoDaCategoria(cat) < PALETA.length ? cat : OUTRAS),
    coloridas: presentes.filter((c) => posicaoDaCategoria(c) < PALETA.length).sort(porPosicao),
    outras: presentes.filter((c) => posicaoDaCategoria(c) >= PALETA.length).sort(),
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
 * nas mesmas cores do gráfico detalhado. As barras são proporcionais à maior legislatura.
 * legs: [{ id, inicio, fim, status, total, byCategory, progress, semDados? }]
 */
const FaixaLegislaturas = ({ legs, atual, formatValue = (v) => v, compactValue = formatValue }) => {
  const max = Math.max(0, ...legs.map((l) => (l.status === 'done' ? Math.max(0, l.total) : 0)))
  return (
    <div className="faixa-legs" aria-label="Gastos por legislatura em que participou">
      {legs.map((l) => {
        const pronta = l.status === 'done'
        const segs = pronta ? segmentosDeTotais(l.byCategory).filter((s) => s.value > 0) : []
        const soma = segs.reduce((a, s) => a + s.value, 0)
        const situacao = l.semDados ? 'sem dados da cota (antes de 2008)'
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
              <div className="faixa-leg-nota">sem dados</div>
            ) : pronta ? (
              <>
                <div className="faixa-leg-barra" style={{ width: `${max > 0 ? Math.max(2, 100 * soma / max) : 0}%` }}>
                  {segs.map((s) => <span key={s.key} style={{ flexGrow: s.value, background: s.color }} />)}
                </div>
                <div className="faixa-leg-valor">{compactValue(l.total)}</div>
              </>
            ) : (
              <>
                <div className={`faixa-leg-vazia${l.status === 'loading' ? ' carregando' : ''}`} />
                <div className="faixa-leg-nota">{l.status === 'loading' ? `${Math.floor(100 * (l.progress || 0))}%` : l.status === 'error' ? 'erro' : '—'}</div>
              </>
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
 * nas mesmas cores dos cartões e do detalhamento. O comprimento é proporcional ao
 * maior grupo (maxTotal), para permitir comparar os grupos.
 */
const BarraGrupo = ({ byCategory, total, maxTotal, formatValue = (v) => v, compactValue = formatValue }) => {
  const [ref, largura] = useLargura()
  const segs = segmentosDeTotais(byCategory).filter((s) => s.value > 0)
  const soma = segs.reduce((a, s) => a + s.value, 0)
  const pct = maxTotal > 0 ? Math.max(0, total) / maxTotal : 0
  const larguraBarra = largura * pct
  return (
    <div className="barra-grupo" ref={ref} aria-label="Gastos do grupo por categoria">
      {soma > 0 ? (
        <div className="barra-grupo-fill" style={{ width: `${100 * pct}%` }}>
          {segs.map((s) => {
            const px = soma > 0 ? larguraBarra * s.value / soma : 0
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

const LegendaFixa = () => (
  <div className="legenda" style={{ justifyContent: 'center' }} aria-label="Legenda das categorias">
    {CATEGORIAS_COM_COR.map((cat) => (
      <span key={cat} className="legenda-item"><span className="swatch" style={{ background: corDaCategoria(cat) }} />{cat}</span>
    ))}
    <span className="legenda-item"><span className="swatch" style={{ background: COR_OUTRAS }} />Outras categorias</span>
  </div>
)

export { BarraGrupo, LegendaFixa, HorizontalBarChart, ColumnChart, LegendaCategorias, MiniLegislaturas, FaixaLegislaturas, coresPorCategoria, segmentosPorCategoria, segmentosDeTotais, corDaCategoria, PALETA, COR_OUTRAS }
