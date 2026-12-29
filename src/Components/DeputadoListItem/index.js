import React from 'react'
import '../Charts/charts.css'
import Button from '@material-ui/core/Button'
import { FaixaLegislaturas } from '../Charts'
import { formater, temTotais } from '../../utils.js'
import { linkRelatadas } from '../../projetos.js'
import { useQuantidadeAssessores } from '../Assessores'
import { usePresenca } from '../../services/presenca.js'

const pctPresenca = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 })
const dataBr = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/')

const compact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })

const statusText = (entry, filaPausada) => {
  if (!entry) return 'Despesas não carregadas'
  if (entry.status === 'pending') {
    if (entry.despesas.length || entry.progress) return `Pausado (${Math.floor(100 * entry.progress)}%)`
    return filaPausada ? 'Na fila (pausado)' : 'Na fila de download'
  }
  if (entry.status === 'error') return 'Erro ao baixar despesas'
  return `Baixando despesas… ${Math.floor(100 * (entry.progress || 0))}%`
}

/**
 * Cartão do deputado, em duas colunas:
 * - à esquerda: foto, nome, partido/UF e o gasto da legislatura atual (usado na ordenação);
 * - à direita: faixa com as legislaturas em que participou e a barra de gastos de cada uma,
 *   nas mesmas cores do gráfico detalhado.
 */
const Cartao = ({ deputado, entry, resumo, criterio, onSelect, filaPausada }) => {
  const done = temTotais(entry)
  const categoriaSelecionada = criterio && criterio !== 'nome' && criterio !== 'total'
  const assessores = useQuantidadeAssessores(deputado.id)
  const presenca = usePresenca(deputado.id)
  const participou = resumo && resumo.participou && resumo.participou.length ? resumo.participou : (resumo ? resumo.legs : [])

  return (
    <Button onClick={() => onSelect && onSelect(deputado)} className="cartao-botao"
      style={{ padding: 0, alignItems: 'stretch', textTransform: 'none', width: '100%', height: '100%', minWidth: 0 }}>
      <div className="cartao">
        <div className="cartao-info">
          <img src={deputado.urlFoto} alt="" loading="lazy" />
          <div className="cartao-nome">{deputado.nome}</div>
          <div className="cartao-partido">{deputado.siglaPartido} - {deputado.siglaUf}</div>

          {/* O gasto de cada legislatura (inclusive a atual) e o progresso do download ficam
              na faixa lateral; aqui só o que não aparece lá. */}
          {done ? (
            categoriaSelecionada && (
              <div className="cartao-sub" title={`${criterio} (legislatura atual)`}>
                Categoria: <strong>{formater.format(entry.byCategory[criterio] || 0)}</strong>
              </div>
            )
          ) : (
            entry && entry.status === 'loading' ? null : <div className="cartao-sub">{statusText(entry, filaPausada)}</div>
          )}


          {/* Projetos: só as quantidades (o detalhamento fica na tela do deputado) */}
          <div className="cartao-projetos">
            {resumo && resumo.projetos && resumo.projetos.status === 'done' ? (
              <div title={`${resumo.projetos.sancionados} transformado(s) em norma jurídica; ${resumo.projetos.emTramitacao} em tramitação`}>
                <div>Projetos protocolados: <strong>{resumo.projetos.protocolados}</strong></div>
                <div title="Aprovados e sancionados">Aprov./sancionados: <strong>{resumo.projetos.aprovadosESancionados}</strong></div>
              </div>
            ) : resumo && resumo.projetos && resumo.projetos.status !== 'error' ? (
              <div>Projetos: carregando… {Math.floor(100 * (resumo.projetos.progress || 0))}%</div>
            ) : (
              <div>Projetos: {resumo && resumo.projetos ? 'erro ao carregar' : 'não carregados'}</div>
            )}
            {assessores !== null && (
              <div title="Secretários parlamentares contratados hoje (máximo 25), pelo arquivo diário de funcionários da Câmara">
                Assessores: <strong>{assessores}</strong>
              </div>
            )}
            {presenca && (
              <div title={`Registrou voto em ${presenca.votou} de ${presenca.total} votações nominais do Plenário realizadas enquanto estava em exercício na ${presenca.legislatura}ª legislatura (${dataBr(presenca.desde)} a ${dataBr(presenca.ate)})`}>
                Presença: <strong>{pctPresenca.format(presenca.fracao)}</strong>
              </div>
            )}
            <div>
              Relatados:{' '}
              {/* o cartão inteiro é um botão: um <a> aqui dentro seria HTML inválido */}
              <span role="link" tabIndex={-1} className="cartao-link"
                onClick={(e) => { e.stopPropagation(); window.open(linkRelatadas(deputado.id), '_blank', 'noopener,noreferrer') }}
                title="Abre a lista no portal da Câmara (a API pública não fornece relatorias)">
                ver no portal ↗
              </span>
            </div>
          </div>
        </div>

        <div className="cartao-faixa">
          {/* Quantidade no topo; a lista rola dentro do cartão quando passa da altura máxima */}
          <div className="cartao-faixa-titulo">
            {resumo && !resumo.historicoConhecido
              ? 'Legislaturas…'
              : participou.length === 1 ? 'Participou de 1 legislatura' : `Participou de ${participou.length} legislaturas`}
          </div>
          <div className="cartao-faixa-rolagem">
            <FaixaLegislaturas legs={participou} atual={deputado.idLegislatura}
              formatValue={formater.format} compactValue={compact.format} />
          </div>
        </div>
      </div>
    </Button>
  )
}

// Assinatura do resumo: o cartão só re-renderiza quando os dados DESTE deputado mudam
const assinatura = (resumo) => (resumo
  ? (resumo.participou || resumo.legs).map((l) => `${l.id}:${l.status}:${Math.round(l.total)}:${Math.floor(10 * (l.progress || 0))}`).join('|')
    + (resumo.concluido ? '!' : '') + (resumo.historicoConhecido ? 'h' : '')
    + (resumo.projetos ? `|p:${resumo.projetos.status}:${resumo.projetos.protocolados}:${resumo.projetos.aprovadosESancionados}:${Math.floor(10 * resumo.projetos.progress)}` : '')
  : '')

const iguais = (a, b) =>
  a.deputado === b.deputado && a.entry === b.entry && a.criterio === b.criterio &&
  a.onSelect === b.onSelect && a.filaPausada === b.filaPausada &&
  assinatura(a.resumo) === assinatura(b.resumo)

export default React.memo(Cartao, iguais)
