import React from 'react'
import { formater, monthNames } from '../../utils.js'
import { TabelaGastos } from './ListaGastos.js'
import { useAnp } from '../../analises/useAnp.js'
import { PAGINA_ANP } from '../../analises/anp.js'
import { LIMITE_LITROS_MES, analisarCombustivel, ehCategoriaCombustivel, temDiscrepanciaCombustivel } from '../../analises/combustivel.js'
import { CATEGORIA_LOCACAO, FATOR_DISCREPANCIA, compararComColegas, ehCategoriaLocacao, resumirLocacao } from '../../analises/locacao.js'
import './analises.css'

/*
 * Comparações dos gastos com veículos (abaixo da categoria escolhida, antes da lista de notas):
 *  - Combustível: litros estimados por mês com os preços da ANP; alerta acima de 500 L no mês.
 *  - Locação de veículos: gasto médio por mês comparado com o dos colegas; alerta acima de 2× a mediana.
 * Uma exclamação vermelha no botão indica discrepância.
 */

const litrosFmt = (v) => `${Math.round(v).toLocaleString('pt-BR')} L`
const mesAno = (ano, mes) => `${monthNames[mes - 1].slice(0, 3).toLowerCase()}/${ano}`
const vezes = (x) => `${x.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×`

const Exclamacao = ({ titulo }) => <span className="exclamacao" title={titulo} aria-label={titulo}>!</span>

/** Aviso sobre o que a API da Câmara não informa (e que poderá ser melhorado). */
const Limitacao = ({ children }) => (
  <div className="limitacao-dados" role="note">
    <strong>Limitação dos dados:</strong> {children} <em>Este é um ponto a ser melhorado pelo site no futuro.</em>
  </div>
)

const ordemData = (x, y) => String(x.dataDocumento || '').localeCompare(String(y.dataDocumento || ''))

const PainelCombustivel = ({ analise: a, erro, uf }) => {
  const [mesAberto, setMesAberto] = React.useState(null)
  const [anoAberto, setAnoAberto] = React.useState(null)
  if (erro) return <div className="warning-banner">Os preços da ANP não puderam ser carregados ({String(erro.message || erro)}).</div>
  if (!a) return <p className="muted">Carregando os preços da ANP…</p>
  const porAno = new Map()
  a.meses.forEach((m) => porAno.set(m.ano, (porAno.get(m.ano) || []).concat([m])))
  const anos = Array.from(porAno.keys()).sort((x, y) => y - x)
  const maxLitros = Math.max(a.limite * 1.25, ...a.meses.map((m) => m.litros))
  return (
    <div>
      <Limitacao>
        a API da Câmara não informa os litros, o preço por litro nem o tipo de combustível de cada nota — só o valor.
        Por isso os litros abaixo são <strong>estimados</strong> (valor ÷ preço médio da gasolina comum no mês, segundo o{' '}
        <a href={PAGINA_ANP} target="_blank" rel="noopener noreferrer">levantamento de preços da ANP</a>, no estado do deputado ({uf}) ou no DF, o maior dos dois)
        e o preço por litro das notas não pode ser conferido com a ANP.
      </Limitacao>
      <p><strong>{formater.format(a.total)}</strong> <span className="muted">· {a.notas.length} notas · ≈ {litrosFmt(a.litros)} · média de {litrosFmt(a.mediaLitrosMes)} por mês com notas</span></p>
      {a.mesesAltos.length > 0 ? (
        <div className="alerta-discrepancia" role="alert">
          <Exclamacao titulo="Discrepância" />
          <span><strong>{a.mesesAltos.length} {a.mesesAltos.length === 1 ? 'mês' : 'meses'} com mais de {a.limite} litros</strong> estimados
            (≈ {(a.limite * 10).toLocaleString('pt-BR')} km num carro que faz 10 km/l): {a.mesesAltos.slice(-6).reverse().map((m) => `${mesAno(m.ano, m.m)} (${litrosFmt(m.litros)})`).join(', ')}
            {a.mesesAltos.length > 6 ? ' e outros' : ''}.</span>
        </div>
      ) : <p className="muted">Nenhum mês acima de {LIMITE_LITROS_MES} litros estimados.</p>}
      <h4 style={{ marginBottom: 4 }}>Litros estimados por mês <span className="muted">(a linha vermelha marca {a.limite} L; clique num ano e num mês para ver as notas)</span></h4>
      {anos.map((ano) => {
        const meses = porAno.get(ano)
        const altos = meses.filter((m) => m.alto).length
        const aberto = anoAberto === ano
        return (
          <div key={ano} className={`combustivel-ano${altos ? ' discrepante' : ''}`}>
            <button type="button" className="combustivel-ano-cab" onClick={() => setAnoAberto(aberto ? null : ano)} aria-expanded={aberto}>
              <span aria-hidden="true">{aberto ? '▾' : '▸'}</span>
              <strong>{ano}</strong>
              <span>{formater.format(meses.reduce((x, m) => x + m.valor, 0))}</span>
              <span className="muted">{litrosFmt(meses.reduce((x, m) => x + m.litros, 0))} estimados</span>
              {altos > 0 && <span className="combustivel-ano-alerta"><Exclamacao titulo="Discrepância" />{altos} {altos === 1 ? 'mês' : 'meses'} acima de {a.limite} L</span>}
            </button>
            {aberto && meses.map((m) => {
              const mesAtivo = mesAberto === m.mes
              return (
                <React.Fragment key={m.mes}>
                  <button type="button" className={`combustivel-mes${m.alto ? ' alto' : ''}${mesAtivo ? ' ativo' : ''}`} aria-expanded={mesAtivo}
                    onClick={() => setMesAberto(mesAtivo ? null : m.mes)}
                    title={`${m.notas.length} notas; preço de referência ${formater.format(m.precoReferencia || 0)}/l. Clique para ver as notas do mês.`}>
                    <span>{m.alto && <Exclamacao titulo="Mais litros que o limite" />}{mesAno(m.ano, m.m)}</span>
                    <span className="combustivel-mes-trilho">
                      <span className="combustivel-mes-barra" style={{ width: `${(m.litros / maxLitros) * 100}%` }} />
                      <span className="combustivel-mes-limite" style={{ left: `${(a.limite / maxLitros) * 100}%` }} />
                    </span>
                    <span className="num">{litrosFmt(m.litros)}</span>
                    <span className="muted num">{formater.format(m.valor)} · {m.notas.length} {m.notas.length === 1 ? 'nota' : 'notas'}</span>
                  </button>
                  {mesAtivo && (
                    <div className="combustivel-mes-notas">
                      <div className="muted">
                        Notas de combustível de {mesAno(m.ano, m.m)}: {formater.format(m.valor)}, ≈ {litrosFmt(m.litros)} pelo preço médio
                        de {formater.format(m.precoReferencia || 0)}/l (as mesmas notas aparecem também na lista por fornecedor, abaixo).
                      </div>
                      <TabelaGastos itens={m.notas.slice().sort(ordemData)} />
                    </div>
                  )}
                </React.Fragment>
              )
            })}
          </div>
        )
      })}
      <p className="muted">A cota é do gabinete e pode abastecer mais de um veículo; e o preço de referência é o do estado ou do DF, não o do município do posto. O alerta indica onde vale olhar as notas, não uma irregularidade.</p>
    </div>
  )
}

const PainelLocacao = ({ comparacao: c, resumo: r, periodoLegislatura }) => {
  if (!c) return <p className="muted">Ainda não há dados dos outros deputados para comparar (eles aparecem conforme os gastos são carregados).</p>
  const maior = Math.max(c.mediaMensal, c.p90, c.mediana * FATOR_DISCREPANCIA, 1)
  const barra = (rotulo, valor, classe) => (
    <>
      <span className="muted">{rotulo}</span>
      <span className="locacao-trilho"><span className={`locacao-barra ${classe}`} style={{ width: `${(valor / maior) * 100}%` }} /></span>
      <strong className="num">{formater.format(valor)}</strong>
    </>
  )
  return (
    <div>
      <Limitacao>
        as notas de locação da API da Câmara não descrevem o veículo alugado (modelo, ano ou placa), então não é possível
        comparar o aluguel com o valor do veículo na Tabela FIPE. A comparação possível é com os outros deputados: o gasto
        médio por mês na legislatura {periodoLegislatura}, frente aos {c.n} deputados com dados carregados que também alugaram veículos.
      </Limitacao>
      {c.alerta ? (
        <div className="alerta-discrepancia" role="alert">
          <Exclamacao titulo="Discrepância" />
          <span>O gasto médio por mês com locação de veículos é <strong>{vezes(c.razao)} a mediana</strong> dos colegas (acima de {FATOR_DISCREPANCIA}×).</span>
        </div>
      ) : (
        <p className="muted">Gasto médio por mês {c.razao != null ? `de ${vezes(c.razao)} a mediana dos colegas` : ''} — dentro de {FATOR_DISCREPANCIA}× a mediana.</p>
      )}
      <div className="locacao-barras">
        {barra('Este deputado', c.mediaMensal, c.alerta ? 'alto' : 'deputado')}
        {barra('Mediana dos colegas', c.mediana, 'mediana')}
        {barra('90% dos colegas gastam até', c.p90, 'p90')}
      </div>
      <p className="muted">
        Posição: {c.posicao}º maior gasto entre {c.n + 1} deputados com locação (este e {c.n} colegas). Médias por mês = total da legislatura ÷ {c.meses} meses decorridos.
      </p>
      {r.total > 0 && (
        <>
          <p className="muted">
            Notas deste deputado: {r.notas.length}, em {r.mesesComNotas} {r.mesesComNotas === 1 ? 'mês' : 'meses'} (média de {formater.format(r.mediaPorMesComNotas)} por mês com notas).
            {' '}Locadoras: {r.fornecedores.slice(0, 3).map((f) => `${f.nome || 'não informado'} (${formater.format(f.total)})`).join('; ')}{r.fornecedores.length > 3 ? '…' : ''}.
          </p>
        </>
      )}
    </div>
  )
}

/** Botões e painéis; aparecem quando a categoria escolhida é combustível ou locação de veículos. */
const AnalisesVeiculos = ({ despesas, uf, idLegislatura, periodoLegislatura, totaisColegas, categoriaAtiva }) => {
  const [aberto, setAberto] = React.useState(null)
  const { precos, erro } = useAnp()
  const combustivel = React.useMemo(() => (precos ? analisarCombustivel(despesas, precos, uf) : null), [precos, despesas, uf])
  const resumo = React.useMemo(() => resumirLocacao(despesas), [despesas])
  const comparacao = React.useMemo(() => {
    const colegas = totaisColegas ? totaisColegas() : []
    if (!colegas.length || !(resumo.total > 0)) return null
    return compararComColegas(resumo.total, colegas, idLegislatura)
  }, [totaisColegas, resumo.total, idLegislatura])

  if (!(ehCategoriaCombustivel(categoriaAtiva) || ehCategoriaLocacao(categoriaAtiva))) return null
  const botoes = [
    ['combustivel', 'Combustível × ANP', 'litros estimados por mês com os preços da ANP', temDiscrepanciaCombustivel(combustivel), `Mês com mais de ${LIMITE_LITROS_MES} litros estimados`],
    ['locacao', 'Locação × colegas', `gasto com ${CATEGORIA_LOCACAO.toLowerCase()} comparado ao dos outros deputados`, !!(comparacao && comparacao.alerta), `Gasto acima de ${FATOR_DISCREPANCIA}× a mediana dos colegas`],
  ]
  return (
    <div className="analises-veiculos">
      <div className="analises-botoes">
        {botoes.map(([chave, rotulo, dica, alerta, porque]) => (
          <button key={chave} type="button" className={`analise-botao${aberto === chave ? ' ativo' : ''}`} aria-pressed={aberto === chave}
            title={alerta ? `${dica}. ${porque}.` : dica} onClick={() => setAberto(aberto === chave ? null : chave)}>
            {aberto === chave ? '▾' : '▸'} {rotulo}{alerta && <Exclamacao titulo={porque} />}
          </button>
        ))}
        <span className="muted">comparações dos gastos com veículos nesta legislatura</span>
      </div>
      {aberto && (
        <div className="analises-painel">
          {aberto === 'combustivel'
            ? <PainelCombustivel analise={combustivel} erro={erro} uf={uf} />
            : <PainelLocacao comparacao={comparacao} resumo={resumo} periodoLegislatura={periodoLegislatura} />}
        </div>
      )}
    </div>
  )
}

export default AnalisesVeiculos
