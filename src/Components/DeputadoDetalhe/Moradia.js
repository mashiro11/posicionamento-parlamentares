import React from 'react'
import { formater } from '../../utils'
import { useDadosMoradia } from '../../services/moradia.js'
import { moradiaDoDeputado, urlDetalhe, URL_MORADIA } from '../../analises/moradia.js'
import { BENEFICIOS, A_PARTIR_DE_2027 } from '../../custoMandato.js'

const dias = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`

/** Resumo de uma linha do ano mais recente. */
export const resumoMoradia = (a) => {
  if (!a) return null
  const partes = []
  if (a.dias > 0) partes.push(`apartamento funcional (${dias(a.dias)})`)
  if (a.auxilio > 0) partes.push(`auxílio-moradia (${formater.format(a.auxilio)})`)
  if (a.complemento > 0) partes.push(`complemento pela cota (${formater.format(a.complemento)})`)
  return partes.length ? partes.join(' + ') : 'não usou apartamento funcional nem auxílio-moradia'
}

/**
 * Detalhes do deputado: moradia em Brasília, ano a ano (apartamento funcional, auxílio-moradia
 * e complemento do aluguel pago com a cota parlamentar), com link para o detalhe na Câmara.
 */
const Moradia = ({ deputado }) => {
  const d = useDadosMoradia()
  if (!d) return null
  const anos = moradiaDoDeputado(d, deputado.id)
  if (!anos.length) return null
  const totalAux = anos.reduce((t, a) => t + a.auxilio, 0)
  const totalComp = anos.reduce((t, a) => t + a.complemento, 0)

  return (
    <details className="moradia">
      <summary>
        <strong>Moradia em Brasília ({anos[0].ano}):</strong> {resumoMoradia(anos[0])}
      </summary>
      <div className="moradia-corpo">
        <div className="moradia-rolagem">
          <table className="moradia-tabela">
            <thead><tr><th>Ano</th><th>Apartamento funcional</th><th>Auxílio-moradia</th><th>Complemento pela cota</th><th /></tr></thead>
            <tbody>
              {anos.map((a) => (
                <tr key={a.ano}>
                  <td>{a.ano}</td>
                  <td className={a.dias ? 'moradia-usou' : 'muted'}>{a.dias ? dias(a.dias) : '—'}</td>
                  <td className={a.auxilio ? 'moradia-usou' : 'muted'}>{a.auxilio ? formater.format(a.auxilio) : '—'}</td>
                  <td className={a.complemento ? 'moradia-usou' : 'muted'}>{a.complemento ? formater.format(a.complemento) : '—'}</td>
                  <td><a href={urlDetalhe(d.legislatura, a.ano, a.periodo, deputado.id)} target="_blank" rel="noopener noreferrer">detalhe ↗</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(totalAux > 0 || totalComp > 0) && (
          <p className="muted">
            Na {d.legislatura}ª legislatura: {formater.format(totalAux)} de auxílio-moradia
            {totalComp > 0 && <> e {formater.format(totalComp)} de complemento do aluguel pago com a cota parlamentar</>}.
          </p>
        )}
        <p className="muted">
          Quem não ocupa apartamento funcional pode receber auxílio-moradia de até {formater.format(BENEFICIOS.auxilioMoradia)} por mês
          (fixo, com imposto de renda, ou por reembolso do aluguel); se o aluguel passar disso, a diferença pode sair da cota
          parlamentar, até {formater.format(BENEFICIOS.complementoPelaCota)}. A partir de 01/02/2027 (<a href={A_PARTIR_DE_2027.url} target="_blank" rel="noopener noreferrer">Ato
          da Mesa nº 281/2026 ↗</a>), o auxílio-moradia é atualizado pela inflação desde a última correção, e o complemento pela cota passa
          a seguir o limite da Lei nº 8.112/1990 e pode cobrir também condomínio e IPTU. Fonte: <a href={URL_MORADIA} target="_blank" rel="noopener noreferrer">pesquisa
          de imóveis funcionais e auxílio-moradia da Câmara ↗</a>{d.geradoEm && <>, consultada em {new Date(d.geradoEm).toLocaleDateString('pt-BR')}</>}.
        </p>
      </div>
    </details>
  )
}

export default Moradia
