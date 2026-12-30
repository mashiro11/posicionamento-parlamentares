import { LeitorCsv, normalizarNome, grupoFavorecido, anosDaLegislatura, anosDoExercicio, atribuir, resumirPessoa, medianasDaCasa, agregarPortal } from './emendas.js'

const ler = (texto, pedacos) => {
  const linhas = []
  const l = new LeitorCsv((c) => linhas.push(c))
  let i = 0
  for (const n of pedacos) { l.push(texto.slice(i, i + n)); i += n }
  l.push(texto.slice(i))
  l.end()
  return linhas
}

test('lê CSV com ";", aspas dobradas e quebras de linha, em qualquer divisão de pedaços', () => {
  const t = '\uFEFF"a";"b"\r\n"x ""y""";"1\r\n2"\r\n"z";""\r\n'
  const esperado = [['x "y"', '1\n2'], ['z', '']]
  for (let k = 1; k < t.length; k++) expect(ler(t, [k, 1, 2])).toEqual(esperado)
})

test('normaliza nomes e classifica favorecidos', () => {
  expect(normalizarNome('Dr. Flávio (EX-PARLAMENTAR X)')).toBe('DR FLAVIO')
  expect(normalizarNome('?TILA LIRA')).toBe('?TILA LIRA')
  expect(grupoFavorecido('Município', 'MUNICIPIO DE X')).toBe('m')
  expect(grupoFavorecido('Fundo Público da Administração Direta Estadual ou do Distrito Federal', 'FES')).toBe('e')
  expect(grupoFavorecido('Associação Privada', 'APAE')).toBe('p')
  expect(grupoFavorecido('Sociedade Empresária Limitada', 'X LTDA')).toBe('c')
  expect(grupoFavorecido('Sociedade de Economia Mista', 'BANCO DO BRASIL SA')).toBe('b')
})

test('anos de mandato: legislatura e períodos de exercício', () => {
  const l = anosDaLegislatura([57])
  expect([...l.emenda]).toEqual([2024, 2025, 2026, 2027])
  expect([...l.apoio]).toEqual([2023, 2024, 2025, 2026])
  const e = anosDoExercicio([['2016-05-17', '2019-01-31']])
  expect([...e.emenda]).toEqual([2017, 2018, 2019, 2020])
})

test('separa homônimos pelo mandato e pelo estado; sucessor fica com a parte "ex-parlamentar"', async () => {
  const cab = '"Código da Emenda";"Ano da Emenda";"Tipo de Emenda";"Código do Autor da Emenda";"Nome do Autor da Emenda";"Nome Função";"Valor Empenhado";"Valor Pago";"Valor Restos A Pagar Pagos"\n'
  const linha = (ano, cod, nome, v) => `"${ano}${cod}0001";"${ano}";"Emenda Individual - Transferências com Finalidade Definida";"${cod}";"${nome}";"Saúde";"${v}";"${v}";"0,00"\n`
  const fcab = '"Código da Emenda";"Código do Autor da Emenda";"Nome do Autor da Emenda";"Tipo de Emenda";"Código do Favorecido";"Favorecido";"Natureza Jurídica";"UF Favorecido";"Município Favorecido";"Valor Recebido"\n'
  const fav = (ano, cod, nome, uf, v) => `"${ano}${cod}0001";"${cod}";"${nome}";"Emenda Individual - Transferências com Finalidade Definida";"1";"MUNICIPIO";"Município";"${uf}";"CIDADE";"${v}"\n`
  const emendas = cab + linha(2016, '3672', 'PEDRO CHAVES', '10,00') + linha(2018, '3843', 'PEDRO CHAVES', '20,00') +
    linha(2025, '4351', 'DELEGADO RAMAGEM', '5,00') + linha(2025, '4351', 'DR. FLAVIO (EX-PARLAMENTAR DELEGADO RAMAGEM)', '7,00')
  const favorecidos = fcab + fav(2016, '3672', 'PEDRO CHAVES', 'GO', '10,00') + fav(2018, '3843', 'PEDRO CHAVES', 'MS', '20,00')
  const ag = await agregarPortal({ emendas: [emendas], favorecidos: [favorecidos] })
  const pessoas = [
    { id: 'ms', nome: 'Pedro Chaves', uf: 'MS', ...anosDoExercicio([['2016-05-17', '2019-01-31']]) },
    { id: 'go', nome: 'Pedro Chaves', uf: 'GO', ...anosDoExercicio([['2025-07-01', '2025-10-29']]) },
    { id: 'fl', nome: 'Dr Flávio', uf: 'RJ', ...anosDaLegislatura([57]) },
  ]
  const r = atribuir(ag, pessoas)
  expect(r.porPessoa.get('ms').autores).toEqual(['3843'])
  expect(r.porPessoa.get('go')).toBeUndefined()
  expect(r.porPessoa.get('fl').autores).toEqual(['4351~DR FLAVIO'])
  const res = resumirPessoa(ag, r.porPessoa.get('fl'))
  expect(res.anos['2025'].e).toBe(7)
  expect(medianasDaCasa([{ uf: 'RJ', resumo: res }])['2025'].e).toBe(7)
})
