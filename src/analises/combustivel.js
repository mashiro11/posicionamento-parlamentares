// Gastos com combustível da cota parlamentar (CEAP) comparados com os preços da ANP.
//
// Limitação dos dados da Câmara: a API não informa os litros, o preço por litro nem o combustível
// de cada nota (só o valor). Por isso os litros são ESTIMADOS pelo preço médio da ANP e o preço por
// litro das notas não pode ser conferido — ponto a melhorar no futuro (por exemplo, lendo as notas).
import { precoAnp } from './anp.js'

export const CATEGORIA_COMBUSTIVEL = 'COMBUSTÍVEIS E LUBRIFICANTES.'

const normalizar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim()

export const ehCategoriaCombustivel = (tipoDespesa) => /^COMBUSTIVEIS E LUBRIFICANTES/.test(normalizar(tipoDespesa))

// combustível de aeronaves (raro na CEAP): identificado só pelo nome do fornecedor
const RE_AVIACAO = /AVIACAO|AERO ?CLUBE|TAXI AEREO|AEROPORTO|HANGAR|\bQAV\b|AERONAUTIC/

/** Nota de combustível para veículo terrestre (exclui fornecedores de aviação). */
export const ehCombustivel = (d) => ehCategoriaCombustivel(d.tipoDespesa) && !RE_AVIACAO.test(normalizar(d.nomeFornecedor))

/**
 * Limite de litros por mês para o alerta: 500 L correspondem a cerca de 5.000 km num carro que faz
 * 10 km/l (≈ 230 km por dia útil). A cota é do gabinete e pode abastecer mais de um veículo.
 */
export const LIMITE_LITROS_MES = 500

/**
 * Analisa as notas de combustível de um deputado. Os litros são estimados com o preço médio da
 * gasolina comum no mês, no estado do deputado ou no DF (o maior dos dois: estimativa mais baixa).
 * despesas: [{ ano, mes, valorLiquido, ... }]
 */
export const analisarCombustivel = (despesas, precos, uf, { limite = LIMITE_LITROS_MES } = {}) => {
  const notas = despesas.filter(ehCombustivel).map((d) => {
    const refUf = precoAnp(precos, uf, 'gasolina', d.ano, d.mes)
    const refDf = uf === 'DF' ? null : precoAnp(precos, 'DF', 'gasolina', d.ano, d.mes)
    const media = Math.max(refUf ? refUf.media : 0, refDf ? refDf.media : 0) || null
    return { ...d, precoReferencia: media, litros: media && d.valorLiquido > 0 ? d.valorLiquido / media : 0 }
  })
  const porMes = new Map()
  notas.forEach((n) => {
    const k = `${n.ano}-${String(n.mes).padStart(2, '0')}`
    const m = porMes.get(k) || { mes: k, ano: n.ano, m: n.mes, valor: 0, litros: 0, precoReferencia: n.precoReferencia, notas: [] }
    m.valor += n.valorLiquido
    m.litros += n.litros
    m.notas.push(n)
    porMes.set(k, m)
  })
  const meses = Array.from(porMes.values()).sort((a, b) => a.mes.localeCompare(b.mes))
  meses.forEach((m) => { m.alto = m.litros > limite })
  const litros = notas.reduce((a, n) => a + n.litros, 0)
  return {
    notas,
    meses,
    total: notas.reduce((a, n) => a + n.valorLiquido, 0),
    litros,
    mediaLitrosMes: meses.length ? litros / meses.length : 0,
    mesesAltos: meses.filter((m) => m.alto),
    limite,
  }
}

export const temDiscrepanciaCombustivel = (a) => !!a && a.mesesAltos.length > 0
