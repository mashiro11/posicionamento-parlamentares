// Locação de veículos da cota parlamentar (CEAP) comparada com a dos outros deputados.
//
// Limitação dos dados da Câmara: as notas de locação não descrevem o veículo (modelo, ano, placa),
// então não dá para comparar com o valor do veículo na Tabela FIPE, como no projeto do Senado. A
// comparação possível é com os colegas: o gasto médio por mês na legislatura, frente à mediana dos
// deputados que também alugaram veículos — ponto a melhorar no futuro (por exemplo, lendo as notas).
import { getLegislatura } from '../legislaturas.js'

export const CATEGORIA_LOCACAO = 'LOCAÇÃO OU FRETAMENTO DE VEÍCULOS AUTOMOTORES'

const normalizar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim()
export const ehCategoriaLocacao = (tipoDespesa) => normalizar(tipoDespesa) === normalizar(CATEGORIA_LOCACAO)

/** Quantas vezes a mediana dos colegas configura discrepância. */
export const FATOR_DISCREPANCIA = 2

/** Meses já decorridos da legislatura (fevereiro do 1º ano a janeiro do último), até `hoje`. */
export const mesesDaLegislatura = (idLegislatura, hoje = new Date()) => {
  const { inicio } = getLegislatura(idLegislatura)
  const decorridos = (hoje.getFullYear() - inicio) * 12 + (hoje.getMonth() + 1) - 2 + 1 // inclui o mês atual
  return Math.max(1, Math.min(48, decorridos))
}

const mediana = (v) => {
  const s = v.slice().sort((a, b) => a - b)
  if (!s.length) return 0
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const percentil = (v, p) => {
  const s = v.slice().sort((a, b) => a - b)
  if (!s.length) return 0
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))]
}

/**
 * Compara o gasto do deputado com o dos colegas na mesma legislatura (só quem teve gasto na
 * categoria). totalDeputado e totaisColegas: totais da categoria na legislatura.
 */
export const compararComColegas = (totalDeputado, totaisColegas, idLegislatura, hoje = new Date()) => {
  const meses = mesesDaLegislatura(idLegislatura, hoje)
  const colegas = totaisColegas.filter((t) => t > 0).map((t) => t / meses)
  const media = totalDeputado / meses
  const med = mediana(colegas)
  const acima = colegas.filter((c) => c > media).length
  return {
    meses,
    mediaMensal: media,
    mediana: med,
    p90: percentil(colegas, 0.9),
    maior: colegas.length ? Math.max.apply(null, colegas) : 0,
    n: colegas.length,
    posicao: acima + 1, // 1 = maior gasto
    razao: med > 0 ? media / med : null,
    alerta: med > 0 && media > FATOR_DISCREPANCIA * med,
  }
}

/** Gasto de locação do próprio deputado por mês e por fornecedor (para o detalhamento). */
export const resumirLocacao = (despesas) => {
  const notas = despesas.filter((d) => ehCategoriaLocacao(d.tipoDespesa))
  const porMes = new Map()
  const porFornecedor = new Map()
  notas.forEach((d) => {
    const k = `${d.ano}-${String(d.mes).padStart(2, '0')}`
    porMes.set(k, (porMes.get(k) || 0) + d.valorLiquido)
    const f = String(d.cnpjCpfFornecedor || d.nomeFornecedor || '')
    const atual = porFornecedor.get(f) || { nome: d.nomeFornecedor, doc: d.cnpjCpfFornecedor, total: 0, n: 0 }
    atual.total += d.valorLiquido
    atual.n += 1
    porFornecedor.set(f, atual)
  })
  const meses = Array.from(porMes.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  const total = notas.reduce((a, d) => a + d.valorLiquido, 0)
  return {
    notas,
    total,
    meses,
    mesesComNotas: meses.length,
    mediaPorMesComNotas: meses.length ? total / meses.length : 0,
    fornecedores: Array.from(porFornecedor.values()).sort((a, b) => b.total - a.total),
  }
}
