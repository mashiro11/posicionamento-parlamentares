/**
 * @jest-environment node
 */
import { lerCsv, votacoesDoPlenario, votosNoPlenario, exercicioPeloHistorico, presencaDoDeputado, fracaoPresenca } from './presenca.js'

// Trechos no formato dos arquivos da Câmara (cabeçalhos reais, colunas reduzidas onde possível)
const VOTACOES = [
  '"id";"uri";"data";"dataHoraRegistro";"idOrgao";"uriOrgao";"siglaOrgao";"idEvento";"descricao"',
  '"1-1";"u";"2025-02-04";"2025-02-04T17:09:33";"180";"u";"PLEN";"1";"Aprovado; com \u201cemenda\u201d e ""aspas"""',
  '"1-2";"u";"2025-03-12";"2025-03-12T10:00:00";"180";"u";"PLEN";"2";"descrição com',
  'quebra de linha"',
  '"1-3";"u";"2025-05-20";"2025-05-20T10:00:00";"180";"u";"PLEN";"3";"simbólica (ninguém votou)"',
  '"9-9";"u";"2025-03-12";"2025-03-12T10:00:00";"2003";"u";"CCJC";"4";"comissão: não conta"',
  '"0-1";"u";"2023-01-31";"2023-01-31T10:00:00";"180";"u";"PLEN";"5";"antes da legislatura"',
].join('\r\n') + '\r\n'

const VOTOS = [
  '"idVotacao";"uriVotacao";"dataHoraVoto";"voto";"deputado_id";"deputado_uri";"deputado_nome"',
  '"1-1";"u";"2025-02-04T17:00:00";"Sim";"10";"u";"Sempre Presente"',
  '"1-2";"u";"2025-03-12T10:01:00";"Obstrução";"10";"u";"Sempre Presente"',
  '"1-1";"u";"2025-02-04T17:00:00";"Artigo 17";"20";"u";"Presidente da Sessão"',
  '"1-1";"u";"2025-02-04T17:00:00";"";"30";"u";"Voto Em Branco"',
  '"1-2";"u";"2025-03-12T10:02:00";"Não";"40";"u";"Licenciado Depois"',
  '"9-9";"u";"2025-03-12T10:00:00";"Sim";"20";"u";"Presidente da Sessão"',
].join('\n')

const hist = (...linhas) => linhas.map(([dataHora, situacao, idLegislatura = 57]) => ({ dataHora, situacao, idLegislatura }))

test('lerCsv: aspas dobradas, ";" e quebra de linha dentro de campos, CRLF e BOM', () => {
  const linhas = []
  const cab = lerCsv('\ufeff' + VOTACOES, (c) => linhas.push(c))
  expect(cab[0]).toBe('id')
  expect(linhas).toHaveLength(5)
  expect(linhas[0][8]).toBe('Aprovado; com \u201cemenda\u201d e "aspas"')
  expect(linhas[1][8]).toBe('descrição com\nquebra de linha')
})

test('presença nas votações nominais do Plenário, com o período em exercício pelo histórico', () => {
  const plenario = votacoesDoPlenario(VOTACOES, { desde: '2023-02-01', ate: '2026-12-31' })
  expect(Array.from(plenario.keys()).sort()).toEqual(['1-1', '1-2', '1-3']) // sem comissão e sem antes da legislatura
  const { votos, nominais } = votosNoPlenario(VOTOS, plenario)
  expect(Array.from(nominais).sort()).toEqual(['1-1', '1-2']) // 1-3 foi simbólica
  expect(votos.get(20)).toEqual(new Set(['1-1'])) // o voto na comissão não entra

  const sempre = exercicioPeloHistorico(hist(['2023-02-01T10:00', null], ['2023-02-01T11:00', 'Exercício']), 57)
  const p = (id, emExercicio) => presencaDoDeputado({ plenario, nominais, votou: votos.get(id), emExercicio })
  expect(p(10, sempre)).toEqual([2, 2])
  expect(p(20, sempre)).toEqual([1, 2]) // "Artigo 17": presidiu a sessão (conta como presença)
  expect(p(30, sempre)).toEqual([1, 2]) // voto em branco registrado conta
  expect(p(99, sempre)).toEqual([0, 2]) // nunca votou

  // licença entre as duas votações: só a de fevereiro conta; votou na de março mesmo assim
  // (mudança no mesmo dia, por exemplo) — a que votou também entra no total
  const licenca = exercicioPeloHistorico(hist(['2023-02-01T11:00', 'Exercício'], ['2025-02-10T09:00', 'Licença']), 57)
  expect(p(40, licenca)).toEqual([1, 2])
  expect(p(99, licenca)).toEqual([0, 1])

  // suplente que assumiu depois das duas votações: sem votações na conta
  const suplente = exercicioPeloHistorico(hist(['2025-04-01T10:00', 'Exercício']), 57)
  expect(p(99, suplente)).toEqual([0, 0])
  expect(fracaoPresenca([0, 0])).toBeNull()
  expect(fracaoPresenca([3, 4])).toBe(0.75)
})

test('histórico: entradas de outras legislaturas são ignoradas e vale a última mudança do dia', () => {
  const ex = exercicioPeloHistorico([
    { dataHora: '2019-02-01T10:00', situacao: 'Exercício', idLegislatura: 56 },
    { dataHora: '2023-02-01T10:00', situacao: 'Exercício', idLegislatura: 57 },
    { dataHora: '2024-06-10T18:00', situacao: 'Licença', idLegislatura: 57 },
    { dataHora: '2024-06-10T09:00', situacao: 'Exercício', idLegislatura: 57 },
  ], 57)
  expect(ex('2022-05-05')).toBe(false)
  expect(ex('2023-02-01')).toBe(true)
  expect(ex('2024-06-09')).toBe(true)
  expect(ex('2024-06-11')).toBe(false)
})
