import React from 'react'
import Tabs from '@material-ui/core/Tabs'
import Tab from '@material-ui/core/Tab'
import Chip from '@material-ui/core/Chip'
import Button from '@material-ui/core/Button'
import LinearProgress from '@material-ui/core/LinearProgress'
import ListaGastos from './ListaGastos.js'
import AnalisesVeiculos from './AnalisesVeiculos.js'
import { HorizontalBarChart, ColumnChart, LegendaCategorias, coresPorCategoria, segmentosPorCategoria } from '../Charts'
import { cotaMensal } from '../../auxData.js'
import { formater, monthNames, monthShort } from '../../utils.js'

const compact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })
const PERIODOS = ['total', 'ano', 'mes']

const sum = (list) => list.reduce((acc, d) => acc + d.valorLiquido, 0)
const dataValor = (d) => d.dataDocumento || `${d.ano}-${String(d.mes).padStart(2, '0')}-01`

const NotaValoresNegativos = ({ quantidade, total }) => (
  <div className="info-banner" role="note">
    <strong>Por que há valores negativos?</strong> {quantidade === 1 ? 'O lançamento negativo' : `Os ${quantidade} lançamentos negativos`}
    {total !== undefined && <> (somando {formater.format(total)})</>} <strong>não são pagamentos ao deputado</strong>:
    são créditos que voltam ao saldo da cota parlamentar e são descontados do total gasto. Em geral, são bilhetes de
    compensação de passagens aéreas compradas pela Câmara (SIGEPA) e depois canceladas ou não utilizadas — a companhia
    aérea devolve o valor à cota, não ao parlamentar. O bilhete original costuma aparecer na lista como um gasto positivo
    com o mesmo número de documento. Por serem lançamentos internos de crédito, não têm documento fiscal anexado.
  </div>
)

const NotaSinalCorrigido = ({ quantidade }) => (
  <div className="muted" style={{ margin: '6px 0' }} role="note">
    Correção aplicada: a API da Câmara devolveu {quantidade} {quantidade === 1 ? 'gasto reembolsado' : 'gastos reembolsados'} com
    o sinal invertido (valor líquido negativo para um documento de valor positivo). O app mostra esses valores como
    positivos, como nos arquivos oficiais da Câmara.
  </div>
)

const Despesas = ({ entry, uf, onRetry, periodoLegislatura, idLegislatura, totaisColegas, periodoIdx: periodoExterno, onPeriodo }) => {
  // A visualização (todo o período / por ano / por mês) pode vir do componente pai, para
  // continuar a mesma ao trocar de legislatura
  const [periodoLocal, setPeriodoLocal] = React.useState(0)
  const periodoIdx = periodoExterno === undefined ? periodoLocal : periodoExterno
  const setPeriodoIdx = onPeriodo || setPeriodoLocal
  const [ano, setAno] = React.useState(null)
  const [mes, setMes] = React.useState(null)
  const [categoria, setCategoria] = React.useState(null) // escolhida pelo usuário (null = a de maior gasto)
  const [agregarPorFornecedor, setAgregarPorFornecedor] = React.useState(true) // padrão: agrupado por fornecedor
  const periodo = PERIODOS[periodoIdx]

  const despesas = React.useMemo(() => (entry ? entry.despesas : []), [entry])

  const anos = React.useMemo(
    () => Array.from(new Set(despesas.map((d) => d.ano))).sort((a, b) => a - b),
    [despesas]
  )

  // Ano padrão: o mais recente com dados
  React.useEffect(() => {
    if (anos.length && !anos.includes(ano)) setAno(anos[anos.length - 1])
  }, [anos, ano])

  // Cor de cada categoria: fixa para o deputado/legislatura (não muda ao trocar o período)
  const cores = React.useMemo(() => coresPorCategoria(despesas), [despesas])

  const despesasDoAno = React.useMemo(() => despesas.filter((d) => d.ano === ano), [despesas, ano])

  const porMes = React.useMemo(() => {
    const listas = Array.from({ length: 12 }, () => [])
    despesasDoAno.forEach((d) => { if (d.mes >= 1 && d.mes <= 12) listas[d.mes - 1].push(d) })
    return listas.map((lista, i) => ({
      key: i + 1,
      label: monthShort[i],
      title: `${monthNames[i]}/${ano}`,
      value: sum(lista),
      segments: segmentosPorCategoria(lista, cores),
    }))
  }, [despesasDoAno, ano, cores])

  // Mês padrão: o mais recente do ano com dados
  React.useEffect(() => {
    const comDados = porMes.filter((m) => m.value !== 0)
    if (comDados.length && !comDados.find((m) => m.key === mes)) setMes(comDados[comDados.length - 1].key)
  }, [porMes, mes])

  const porAno = React.useMemo(
    () => anos.map((a) => {
      const lista = despesas.filter((d) => d.ano === a)
      return { key: a, label: String(a), value: sum(lista), segments: segmentosPorCategoria(lista, cores) }
    }),
    [anos, despesas, cores]
  )

  const filtradas = React.useMemo(() => {
    if (periodo === 'ano') return despesasDoAno
    if (periodo === 'mes') return despesasDoAno.filter((d) => d.mes === mes)
    return despesas
  }, [periodo, despesas, despesasDoAno, mes])

  const categorias = React.useMemo(() => {
    const map = new Map()
    filtradas.forEach((d) => {
      const c = map.get(d.tipoDespesa) || { key: d.tipoDespesa, label: d.tipoDespesa, value: 0, count: 0, color: cores.cor(d.tipoDespesa) }
      c.value += d.valorLiquido
      c.count += 1
      map.set(d.tipoDespesa, c)
    })
    return Array.from(map.values()).sort((a, b) => b.value - a.value)
  }, [filtradas, cores])

  // Sempre há uma categoria listada: a escolhida (se existir no período) ou a do topo do gráfico
  const categoriaAtiva = categoria && categorias.some((c) => c.key === categoria)
    ? categoria
    : (categorias[0] ? categorias[0].key : null)

  const lista = React.useMemo(
    () => (categoriaAtiva ? filtradas.filter((d) => d.tipoDespesa === categoriaAtiva) : [])
      .slice()
      .sort((a, b) => (dataValor(b) > dataValor(a) ? 1 : dataValor(b) < dataValor(a) ? -1 : 0)),
    [filtradas, categoriaAtiva]
  )


  // Só os totais são conhecidos (dados publicados): enquanto o detalhamento é baixado, ou se a
  // API falhou, mostra os totais em vez de zerar a tela
  const soTotaisFalha = entry && entry.falhaAtualizacao && entry.status === 'done' && !entry.detalhado
  const soTotaisCarregando = entry && entry.manterResumo && entry.status !== 'done' && !(entry.despesas || []).length
  if (soTotaisFalha || soTotaisCarregando) {
    const cats = Object.entries(entry.byCategory || {}).sort((a, b) => b[1] - a[1])
    return (
      <div className="despesas">
        {soTotaisFalha ? (
          <div className="warning-banner">
            Não foi possível baixar os gastos detalhados desta legislatura agora (API da Câmara: {entry.falhaAtualizacao}).
            {' '}Abaixo, os totais já publicados.{' '}
            {onRetry && <Button size="small" onClick={onRetry}>Tentar novamente</Button>}
          </div>
        ) : (
          <div>
            <p className="muted">Baixando os gastos detalhados… Enquanto isso, os totais já conhecidos desta legislatura:</p>
            <LinearProgress variant={entry.progress ? 'determinate' : 'indeterminate'} value={100 * (entry.progress || 0)} />
          </div>
        )}
        <div className="kpis">
          <div className="kpi"><div className="label">Total da legislatura</div><div className="value">{formater.format(entry.total || 0)}</div></div>
        </div>
        <table className="gastos-table">
          <tbody>
            {cats.map(([c, v]) => (
              <tr key={c}><td>{c}</td><td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formater.format(v)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  // Sem dados ainda, ou legislatura baixada só com os totais (o detalhamento está sendo baixado)
  if (!entry || entry.resumoOnly || entry.detalhado === false || (entry.status === 'pending' && despesas.length === 0)) {
    return (
      <div className="despesas">
        <p className="muted">Despesas na fila de download (este deputado tem prioridade)…</p>
        <LinearProgress />
      </div>
    )
  }

  const total = sum(filtradas)
  const semDocumento = filtradas.filter((d) => !d.urlDocumento && d.valorLiquido >= 0).length
  const creditos = filtradas.filter((d) => d.valorLiquido < 0)
  const carregando = entry.status === 'loading' || (entry.status === 'pending' && despesas.length > 0)

  const tituloPeriodo = periodo === 'total'
    ? `Legislatura ${periodoLegislatura}`
    : periodo === 'ano' ? `Ano de ${ano}` : `${mes ? monthNames[mes - 1] : ''} de ${ano}`

  return (
    <div className="despesas">
      {carregando && (
        <div>
          <p className="muted">
            Carregando despesas… {Math.floor(100 * (entry.progress || 0))}% — os valores abaixo ainda são parciais.
          </p>
          <LinearProgress variant="determinate" value={100 * (entry.progress || 0)} />
        </div>
      )}
      {entry.status === 'error' && (
        <div className="warning-banner">
          Não foi possível baixar todas as despesas ({entry.error}).{' '}
          <Button size="small" onClick={onRetry}>Tentar novamente</Button>
        </div>
      )}

      {entry.status === 'done' && despesas.length === 0 ? (
        <p className="muted">Nenhuma despesa da cota parlamentar registrada nesta legislatura.</p>
      ) : (
        <>
          <Tabs value={periodoIdx} onChange={(e, v) => setPeriodoIdx(v)} indicatorColor="primary">
            <Tab label="Todo o período" />
            <Tab label="Por ano" />
            <Tab label="Por mês" />
          </Tabs>

          {periodo === 'ano' && anos.length > 0 && (
            <>
              <h4>Total por ano <span className="muted">(clique em um ano para detalhar)</span></h4>
              <div className="total-grafico">
                Total da legislatura {periodoLegislatura}: <strong>{formater.format(sum(despesas))}</strong>
              </div>
              <LegendaCategorias cores={cores} />
              <ColumnChart items={porAno} selectedKey={ano} onSelect={setAno}
                formatValue={formater.format} compactValue={compact.format} ariaLabel="Gastos por ano" />
            </>
          )}

          {periodo === 'mes' && anos.length > 0 && (
            <>
              <div className="toolbar">
                <span className="muted">Ano:</span>
                <div className="chips">
                  {anos.map((a) => (
                    <Chip key={a} label={a} size="small" clickable
                      color={a === ano ? 'primary' : 'default'}
                      variant={a === ano ? 'default' : 'outlined'}
                      onClick={() => setAno(a)} />
                  ))}
                </div>
              </div>
              <h4>Total por mês em {ano} <span className="muted">(clique em um mês para detalhar)</span></h4>
              <div className="total-grafico">
                Total de {ano}: <strong>{formater.format(sum(despesasDoAno))}</strong>
              </div>
              <LegendaCategorias cores={cores} />
              <ColumnChart items={porMes} selectedKey={mes} onSelect={setMes}
                formatValue={formater.format} compactValue={compact.format} ariaLabel={`Gastos por mês em ${ano}`} />
            </>
          )}

          <div className="kpis">
            <div className="kpi">
              <div className="label">Total — {tituloPeriodo}</div>
              <div className="value">{formater.format(total)}</div>
            </div>
            <div className="kpi">
              <div className="label">Gastos registrados</div>
              <div className="value">{filtradas.length}</div>
            </div>
            {periodo === 'mes' && cotaMensal[uf] && (
              <div className="kpi">
                <div className="label">Cota mensal ({uf}): {formater.format(cotaMensal[uf])}</div>
                <div className="value">{Math.round(100 * total / cotaMensal[uf])}% utilizado</div>
              </div>
            )}
            {semDocumento > 0 && (
              <div className="kpi">
                <div className="label">Sem documento apresentado</div>
                <div className="value" style={{ color: 'var(--warn-ink)' }}>{semDocumento}</div>
              </div>
            )}
            {creditos.length > 0 && (
              <div className="kpi">
                <div className="label">Créditos devolvidos à cota (valores negativos)</div>
                <div className="value">{formater.format(sum(creditos))}</div>
              </div>
            )}
          </div>
          {/* nota geral dos créditos, se a categoria listada não tiver a sua própria nota */}
          {creditos.length > 0 && !lista.some((d) => d.valorLiquido < 0) && (
            <NotaValoresNegativos quantidade={creditos.length} total={sum(creditos)} />
          )}
          {filtradas.some((d) => d.sinalCorrigido) && (
            <NotaSinalCorrigido quantidade={filtradas.filter((d) => d.sinalCorrigido).length} />
          )}

          <h4>Gastos por categoria <span className="muted">(clique em uma categoria para ver os gastos dela)</span></h4>
          {categorias.length === 0
            ? <p className="muted">Nenhum gasto neste período.</p>
            : <HorizontalBarChart items={categorias} selectedKey={categoriaAtiva} onSelect={(k) => { if (k) setCategoria(k) }}
                formatValue={formater.format} ariaLabel="Gastos por categoria" />}

          {categoriaAtiva && (
            <div>
              <h4>{categoriaAtiva} — {tituloPeriodo}</h4>
              {lista.length === 0 ? (
                <p className="muted">Nenhum gasto desta categoria no período selecionado.</p>
              ) : (
                <>
                  <p className="muted">
                    {lista.length} gastos, total de {formater.format(sum(lista))}.
                    {lista.some((d) => !d.urlDocumento && d.valorLiquido >= 0) && ` ${lista.filter((d) => !d.urlDocumento && d.valorLiquido >= 0).length} sem documento apresentado.`}
                  </p>
                  {lista.some((d) => d.valorLiquido < 0) && (
                    <NotaValoresNegativos
                      quantidade={lista.filter((d) => d.valorLiquido < 0).length}
                      total={sum(lista.filter((d) => d.valorLiquido < 0))} />
                  )}
                  {/* Combustível × ANP e locação × colegas (só nessas categorias; usam a legislatura toda) */}
                  <AnalisesVeiculos despesas={despesas} uf={uf} idLegislatura={idLegislatura} periodoLegislatura={periodoLegislatura}
                    totaisColegas={totaisColegas} categoriaAtiva={categoriaAtiva} />
                  {/* Item a item ou agregado por fornecedor (com ordenações) */}
                  <ListaGastos key={`${categoriaAtiva}-${periodo}-${ano}-${mes}`} lista={lista}
                    agregar={agregarPorFornecedor} onAgregar={setAgregarPorFornecedor} />
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default Despesas
