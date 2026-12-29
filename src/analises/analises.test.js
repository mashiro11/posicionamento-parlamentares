/**
 * @jest-environment node
 */
import zlib from 'zlib'
import { lerXlsx, dataDoExcel } from './xlsx.js'
import { montarPrecosAnp, precoAnp } from './anp.js'
import { analisarCombustivel, ehCombustivel, temDiscrepanciaCombustivel, LIMITE_LITROS_MES } from './combustivel.js'
import { compararComColegas, mesesDaLegislatura, resumirLocacao, ehCategoriaLocacao } from './locacao.js'
import { planilhaAnp, zipSemCompressao } from './__testes__/xlsxMinimo.js'
import precosAlDf from './__testes__/anp-al-df.json'

const nov2026 = 46327 // 01/11/2026 no Excel

test('lê a planilha mensal por estado da ANP e monta os preços', async () => {
  expect(dataDoExcel(nov2026)).toBe('2026-11-01')
  const planilhas = await lerXlsx(planilhaAnp([
    [nov2026, 'GASOLINA COMUM', 'NORDESTE', 'ALAGOAS', 300, 'R$/l', 6.54, 0.2, 6.1, 7.67],
    [nov2026, 'OLEO DIESEL S10', 'NORDESTE', 'ALAGOAS', 200, 'R$/l', 7.32, 0.2, 6.9, 8.09],
    [nov2026 - 30, 'GASOLINA COMUM', 'CENTRO OESTE', 'DISTRITO FEDERAL', 100, 'R$/l', 6.5, 0.1, 6.2, 6.89],
  ]))
  const p = montarPrecosAnp(planilhas, '2026-09')
  expect(p.fim).toBe('2026-11')
  expect(p.ufs.AL.gasolina).toEqual([null, null, [6.54, 7.67]])
  expect(precoAnp(p, 'DF', 'gasolina', 2026, 12)).toEqual({ media: 6.5, maximo: 6.89, mes: '2026-10' })
})

test('lê XLSX comprimido no Node com a descompressão do zlib (gerador de dados)', async () => {
  // um ZIP com o mesmo conteúdo, mas comprimido (deflate)
  const zip = zipSemCompressao({ 'xl/workbook.xml': '<workbook><sheets><sheet name="X" sheetId="1" r:id="rId1"/></sheets></workbook>' })
  expect(zip.length).toBeGreaterThan(0)
  const inflar = jest.fn((b) => zlib.inflateRawSync(b))
  const xml = '<worksheet><sheetData><row r="1"><c r="A1"><v>42</v></c></row></sheetData></worksheet>'
  const comprimido = zlib.deflateRawSync(Buffer.from(xml))
  // monta à mão um ZIP com uma entrada comprimida (método 8)
  const enc = new TextEncoder()
  const u16 = (n) => [n & 255, (n >> 8) & 255]
  const u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]
  const entradas = [
    ['xl/workbook.xml', enc.encode('<workbook><sheets><sheet name="X" sheetId="1" r:id="rId1"/></sheets></workbook>'), 0],
    ['xl/_rels/workbook.xml.rels', enc.encode('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'), 0],
    ['xl/worksheets/sheet1.xml', new Uint8Array(comprimido), 8],
  ]
  const partes = []; const central = []; let pos = 0
  for (const [nome, dados, metodo] of entradas) {
    const n = enc.encode(nome)
    const local = [...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(metodo), ...u16(0), ...u16(0), ...u32(0), ...u32(dados.length), ...u32(0), ...u16(n.length), ...u16(0)]
    central.push([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(metodo), ...u16(0), ...u16(0), ...u32(0), ...u32(dados.length), ...u32(0), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(pos), ...n])
    partes.push(...local, ...n, ...dados)
    pos += local.length + n.length + dados.length
  }
  const cd = central.flat()
  const arquivo = new Uint8Array([...partes, ...cd, ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(central.length), ...u16(central.length), ...u32(cd.length), ...u32(pos), ...u16(0)])
  const [planilha] = await lerXlsx(arquivo, { inflar })
  expect(inflar).toHaveBeenCalledTimes(1)
  expect(planilha.linhas[0][0]).toBe(42)
})

const nota = (ano, mes, valorLiquido, extra = {}) => ({ ano, mes, valorLiquido, tipoDespesa: 'COMBUSTÍVEIS E LUBRIFICANTES.', nomeFornecedor: 'AUTO POSTO X', ...extra })

test('combustível: litros estimados pela ANP e meses acima do limite', () => {
  expect(ehCombustivel(nota(2026, 1, 100))).toBe(true)
  expect(ehCombustivel(nota(2026, 1, 100, { nomeFornecedor: 'AEROCLUBE DE GOIAS' }))).toBe(false)
  expect(ehCombustivel(nota(2026, 1, 100, { tipoDespesa: 'TELEFONIA' }))).toBe(false)
  const a = analisarCombustivel([
    nota(2026, 11, 3000), // 3000 / máx(6,54 AL; 6,53 DF) ≈ 459 L
    nota(2026, 10, 2000), nota(2026, 10, 1500), // 3500 / 6,66 ≈ 526 L -> alto
    { ...nota(2026, 10, 999), tipoDespesa: 'TELEFONIA' },
  ], precosAlDf, 'AL')
  expect(a.notas).toHaveLength(3)
  expect(a.meses.find((m) => m.mes === '2026-11').litros).toBeCloseTo(3000 / 6.54, 2)
  expect(a.mesesAltos.map((m) => m.mes)).toEqual(['2026-10'])
  expect(temDiscrepanciaCombustivel(a)).toBe(true)
  expect(temDiscrepanciaCombustivel(analisarCombustivel([nota(2026, 11, 3000)], precosAlDf, 'AL'))).toBe(false)
  expect(LIMITE_LITROS_MES).toBe(500)
})

test('locação: comparação com os colegas da legislatura', () => {
  expect(mesesDaLegislatura(57, new Date(2026, 11, 29))).toBe(47)
  expect(mesesDaLegislatura(56, new Date(2026, 11, 29))).toBe(48)
  expect(ehCategoriaLocacao('LOCAÇÃO OU FRETAMENTO DE VEÍCULOS AUTOMOTORES')).toBe(true)
  const hoje = new Date(2026, 11, 29)
  const colegas = [47000, 94000, 141000, 188000, 235000] // 1, 2, 3, 4 e 5 mil por mês
  const normal = compararComColegas(235000, colegas, 57, hoje)
  expect(normal.mediana).toBeCloseTo(3000, 6)
  expect(normal.alerta).toBe(false)
  expect(normal.posicao).toBe(1)
  const alto = compararComColegas(470000, colegas, 57, hoje) // 10 mil por mês = 3,3× a mediana
  expect(alto.alerta).toBe(true)
  expect(alto.razao).toBeCloseTo(10000 / 3000, 6)
  const r = resumirLocacao([
    { ano: 2026, mes: 1, valorLiquido: 9000, tipoDespesa: 'LOCAÇÃO OU FRETAMENTO DE VEÍCULOS AUTOMOTORES', nomeFornecedor: 'LOCADORA A', cnpjCpfFornecedor: '1' },
    { ano: 2026, mes: 2, valorLiquido: 9000, tipoDespesa: 'LOCAÇÃO OU FRETAMENTO DE VEÍCULOS AUTOMOTORES', nomeFornecedor: 'LOCADORA A', cnpjCpfFornecedor: '1' },
    { ano: 2026, mes: 2, valorLiquido: 50, tipoDespesa: 'TELEFONIA' },
  ])
  expect(r.total).toBe(18000)
  expect(r.mesesComNotas).toBe(2)
  expect(r.fornecedores[0]).toMatchObject({ nome: 'LOCADORA A', total: 18000, n: 2 })
})
