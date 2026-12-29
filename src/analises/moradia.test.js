/**
 * @jest-environment node
 */
import { lerDadosCompletos, montarAno, moradiaDoDeputado, periodoDoAno, urlPesquisa, urlDetalhe, valorBR } from './moradia.js'

// Trecho no formato da página de resultados da pesquisa (https://www.camara.leg.br/moradia/detalhamento)
const pagina = `<table class="tabela-responsiva"><tbody><tr class="tabela-responsiva__linha"><td data-th="Nome">
  <a class="deputado-nome" href="57/2025/2025/01/12/220593">Abilio Brunini (PL-MT)</a></td></tr></tbody></table>
<script>
  // === DOWNLOAD ===
  window.dadosCompletos = [{"ideCadastro":220593,"nomeComPartidoEUF":"Abilio Brunini (PL-MT)","tipo":"DEPUTADO","diasDeOcupacaoImovelNoIntervalo":180,"diasDeOcupacaoIrregularImovelNoIntervalo":0,"auxilioMoradiaRecebidoNoIntervalo":"R$ 20.715,30","auxilioMoradiaRecebidoMedianteComplementoNoIntervalo":"R$ 4.854,15"},{"ideCadastro":204379,"nomeComPartidoEUF":"Acácio Favacho (MDB-AP)","tipo":"DEPUTADO","diasDeOcupacaoImovelNoIntervalo":365,"diasDeOcupacaoIrregularImovelNoIntervalo":0,"auxilioMoradiaRecebidoNoIntervalo":"R$ 0,00","auxilioMoradiaRecebidoMedianteComplementoNoIntervalo":"R$ 0,00"},{"ideCadastro":1,"nomeComPartidoEUF":"Sem Nada (X-DF)","tipo":"DEPUTADO","diasDeOcupacaoImovelNoIntervalo":0,"diasDeOcupacaoIrregularImovelNoIntervalo":0,"auxilioMoradiaRecebidoNoIntervalo":"R$ 0,00","auxilioMoradiaRecebidoMedianteComplementoNoIntervalo":"R$ 0,00"}];
  document.getElementById('link-download');
</script>`

test('lê a lista completa embutida na página e monta o ano', () => {
  const lista = lerDadosCompletos(pagina)
  expect(lista).toHaveLength(3)
  expect(lerDadosCompletos('<html>sem lista</html>')).toBeNull()
  expect(valorBR('R$ 20.715,30')).toBe(20715.3)
  expect(valorBR('R$ 0,00')).toBe(0)
  const ano = montarAno(lista)
  expect(ano[220593]).toEqual([180, 20715.3, 4854.15, 0])
  expect(ano[204379]).toEqual([365, 0, 0, 0])
  expect(ano[1]).toEqual([0, 0, 0, 0]) // em exercício, sem nenhum dos benefícios
})

test('períodos, endereços e anos de um deputado', () => {
  const leg = { id: 57, inicio: 2023, fim: 2027 }
  expect(periodoDoAno(leg, 2023)).toEqual({ mesInicial: 2, mesFinal: 12 })
  expect(periodoDoAno(leg, 2025)).toEqual({ mesInicial: 1, mesFinal: 12 })
  expect(periodoDoAno(leg, 2027)).toEqual({ mesInicial: 1, mesFinal: 1 })
  expect(urlPesquisa(57, 2023, periodoDoAno(leg, 2023))).toContain('dataInicial=02/2023&dataFinal=12/2023')
  expect(urlDetalhe(57, 2023, periodoDoAno(leg, 2023), 220593)).toBe('https://www.camara.leg.br/moradia/57/2023/2023/02/12/220593')
  const dados = { legislatura: 57, anos: {
    2025: { periodo: { mesInicial: 1, mesFinal: 12 }, deputados: { 220593: [21, 0, 0, 0] } },
    2023: { periodo: { mesInicial: 2, mesFinal: 12 }, deputados: { 220593: [180, 20715.3, 4854.15, 0], 9: [1, 0, 0, 0] } },
  } }
  expect(moradiaDoDeputado(dados, 220593).map((a) => [a.ano, a.dias, a.auxilio])).toEqual([[2025, 21, 0], [2023, 180, 20715.3]])
  expect(moradiaDoDeputado(dados, 9).map((a) => a.ano)).toEqual([2023]) // só os anos em que está na lista
  expect(moradiaDoDeputado(null, 1)).toEqual([])
})
