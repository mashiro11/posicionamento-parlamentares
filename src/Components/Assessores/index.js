import React from 'react'
import { formater } from '../../utils'
import { useResumoAssessores, carregarAssessores } from '../../services/assessores.js'
import { salarioDoCargo, FONTES_ASSESSORES, LEI_TABELA_SP } from '../../secretariosParlamentares.js'
import { VERBA_GABINETE_ATUAL } from '../../verbaGabinete.js'

const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const dataBr = (iso) => {
  if (!iso) return '—'
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return d ? `${d}/${m}/${a}` : iso
}

/** Quantidade de assessores para o cartão do deputado (null enquanto não há dados). */
export const useQuantidadeAssessores = (id) => {
  const resumo = useResumoAssessores()
  if (!resumo) return null
  return resumo.deputados[id] || 0
}

/**
 * Detalhe do deputado: assessores (secretários parlamentares) contratados hoje, com o
 * salário de cada um pela tabela de vencimentos. Fechado por padrão.
 */
const Assessores = ({ deputado }) => {
  const resumo = useResumoAssessores()
  const [doc, setDoc] = React.useState(null) // null carregando | false erro | { assessores }
  const quantidade = resumo ? (resumo.deputados[deputado.id] || 0) : null

  React.useEffect(() => {
    let cancelado = false
    setDoc(null)
    if (resumo === false) { setDoc(false); return undefined }
    if (!resumo) return undefined
    if (!resumo.deputados[deputado.id]) { setDoc({ assessores: [] }); return undefined }
    carregarAssessores(deputado.id)
      .then((d) => { if (!cancelado) setDoc(d && Array.isArray(d.assessores) ? d : false) })
      .catch(() => { if (!cancelado) setDoc(false) })
    return () => { cancelado = true }
  }, [deputado.id, resumo])

  const linhas = React.useMemo(() => {
    if (!doc || !doc.assessores) return []
    return doc.assessores
      .map((a) => ({ ...a, ...salarioDoCargo(a.cargo) }))
      .sort((a, b) => (b.salario || 0) - (a.salario || 0) || a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [doc])
  const soma = linhas.reduce((s, a) => s + (a.salario || 0), 0)
  const temU = linhas.some((a) => a.gratificacao === null && a.salario)

  if (resumo === false) {
    return (
      <div className="assessores">
        <strong>Assessores (secretários parlamentares):</strong>{' '}
        <span className="muted">informação indisponível no momento. Os dados de assessores são gerados pela Action do GitHub (ou localmente com <code>npm run assessores</code>) e não foram encontrados nem neste site nem no site publicado.</span>
      </div>
    )
  }

  return (
    <div className="assessores">
      <div>
        <strong>Assessores (secretários parlamentares):</strong>{' '}
        {quantidade === null ? <span className="muted">carregando…</span> : (
          <>
            <strong>{quantidade}</strong> contratado{quantidade === 1 ? '' : 's'} (máximo 25)
            {linhas.length > 0 && (
              <> · soma dos salários: <strong>{formater.format(soma)}</strong> por mês
                {' '}({pct.format(soma / VERBA_GABINETE_ATUAL)} da verba de gabinete)</>
            )}
          </>
        )}
      </div>
      {resumo && <div className="muted assessores-data">Situação em {dataBr(resumo.geradoEm)}, pelo arquivo diário de funcionários da Câmara.</div>}

      {quantidade > 0 && (
        <details className="assessores-detalhes">
          <summary>Ver assessores e salários</summary>
          {doc === null && <div className="muted">Carregando…</div>}
          {doc === false && <div className="muted">Não foi possível carregar a lista de assessores.</div>}
          {linhas.length > 0 && (
            <>
              <div className="salario-historico-rolagem">
                <table className="salario-tabela assessores-tabela">
                  <thead>
                    <tr><th>Nome</th><th>Nível</th><th>Gratificação</th><th>Salário bruto</th><th>No cargo desde</th></tr>
                  </thead>
                  <tbody>
                    {linhas.map((a, i) => (
                      <tr key={`${a.nome}-${i}`}>
                        <td>{a.nome}</td>
                        <td title={`Código no arquivo da Câmara: ${a.cargo}`}>{a.nivel ? `SP-${String(a.nivel).padStart(2, '0')}` : a.cargo}</td>
                        <td>{a.gratificacao === true ? 'Sim (+100%)' : a.gratificacao === false ? 'Não' : '—'}</td>
                        <td><strong>{a.salario ? formater.format(a.salario) : '—'}</strong></td>
                        <td>{dataBr(a.nomeacao)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="salario-liquido">
                      <td>Total ({linhas.length})</td><td></td><td></td><td>{formater.format(soma)}</td><td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="salario-explica">
                Salário bruto do nível: vencimento da <a href={LEI_TABELA_SP.url} target="_blank" rel="noopener noreferrer">{LEI_TABELA_SP.norma} ↗</a>,
                dobrado quando o deputado concede a Gratificação de Representação de Gabinete (100% do nível). Não inclui auxílios,
                adicionais, 13º e férias, nem descontos; o valor efetivamente pago a cada pessoa pode ser consultado na
                consulta nominal da Câmara. A soma dos salários deve caber na verba de gabinete ({formater.format(VERBA_GABINETE_ATUAL)}).
                {temU && ' "—" na gratificação: código "U" no arquivo da Câmara, sem descrição publicada; o salário mostrado é só o vencimento do nível.'}
              </p>
            </>
          )}
          <div className="salario-fontes">
            <span className="muted">Fontes:</span>
            <ul>
              {FONTES_ASSESSORES.map((f) => (
                <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{f.rotulo} ↗</a></li>
              ))}
            </ul>
          </div>
        </details>
      )}
    </div>
  )
}

export default Assessores
