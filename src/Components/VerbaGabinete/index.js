import React from 'react'
import Button from '@material-ui/core/Button'
import { formater } from '../../utils'
import { VERBA_GABINETE_ATUAL, VERBA_ATUALIZADA_EM, SECRETARIOS, HISTORICO_VERBA, FONTES_VERBA } from '../../verbaGabinete.js'

const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const dataBr = (iso) => {
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

/**
 * Verba de gabinete: limite mensal de cada deputado para pagar os secretários parlamentares.
 * "Detalhes" explica para que serve o valor e mostra o histórico, com o ato que definiu cada
 * reajuste e quem o assinou.
 */
const VerbaGabinete = () => {
  const [aberto, setAberto] = React.useState(false)
  const ultimo = HISTORICO_VERBA[HISTORICO_VERBA.length - 1]
  const historico = HISTORICO_VERBA.slice().reverse()
  const algumCalculado = HISTORICO_VERBA.some((h) => h.calculado)

  return (
    <section className="painel salario" aria-label="Verba de gabinete de um deputado federal">
      <div className="salario-resumo">
        <div>
          <div className="salario-rotulo">
            Verba de gabinete de um deputado federal (limite mensal para pagar a equipe)
            <span className="salario-atualizado">Última atualização destas informações: {dataBr(VERBA_ATUALIZADA_EM)}</span>
          </div>
          <div className="salario-valores">
            <span><span className="muted">Por mês</span> <strong>{formater.format(VERBA_GABINETE_ATUAL)}</strong></span>
            <span><span className="muted">Por ano</span> <strong>{formater.format(VERBA_GABINETE_ATUAL * 12)}</strong></span>
          </div>
          <div className="salario-nota">Em vigor desde {dataBr(ultimo.desde)} · {ultimo.norma.replace(/, de .*/, '')}</div>
        </div>
        <Button size="small" variant={aberto ? 'outlined' : 'contained'} color="primary" aria-expanded={aberto}
          onClick={() => setAberto((a) => !a)}>
          {aberto ? 'Ocultar detalhes' : 'Detalhes'}
        </Button>
      </div>

      {aberto && (
        <div className="salario-detalhes">
          <h4>Para que serve</h4>
          <ul className="verba-lista">
            <li>
              Paga os salários dos <strong>secretários parlamentares</strong>, a equipe que cada deputado escolhe livremente,
              sem concurso, para trabalhar no gabinete em Brasília ou no escritório no estado.
            </li>
            <li>
              Cada deputado pode ter de {SECRETARIOS.minimo} a {SECRETARIOS.maximo} secretários. O salário de cada um vai de
              {' '}{formater.format(SECRETARIOS.salarioMinimo)} a {formater.format(SECRETARIOS.salarioMaximo)} (Lei nº 15.349/2026),
              e pode receber uma gratificação de representação de até 100% desse valor, desde que o total do gabinete caiba na verba.
            </li>
            <li>
              O dinheiro não é entregue ao deputado nem faz parte do salário dele: a Câmara paga a folha diretamente, até o limite.
              O que não é usado não vira dinheiro para o deputado.
            </li>
            <li>
              13º salário, férias e auxílio-alimentação dos secretários não saem da verba de gabinete: são pagos com outros recursos da Câmara.
            </li>
            <li>
              É diferente da cota parlamentar (CEAP), que reembolsa despesas do mandato como passagens, aluguel de escritório e combustível.
            </li>
          </ul>

          <h4>Histórico da verba de gabinete</h4>
          <div className="salario-historico-rolagem">
            <table className="salario-tabela salario-historico">
              <thead>
                <tr><th>Desde</th><th>Valor mensal</th><th>Reajuste</th><th>Norma</th><th>Assinada por</th></tr>
              </thead>
              <tbody>
                {historico.map((h) => (
                  <tr key={h.desde}>
                    <td>{dataBr(h.desde)}</td>
                    <td><strong>{formater.format(h.valor)}</strong>{h.calculado && ' *'}</td>
                    <td title={`de ${formater.format(h.anterior)}`}>+{pct.format(h.variacao)}</td>
                    <td><a href={h.url} target="_blank" rel="noopener noreferrer">{h.norma} ↗</a></td>
                    <td>{h.assinatura}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="salario-explica">
            A verba de gabinete é fixada por Ato da Mesa: uma decisão administrativa da Mesa Diretora da Câmara, assinada por
            seus membros, sem votação em Plenário nem sanção presidencial. Os reajustes acompanham, em geral, as leis que
            aumentam a remuneração dos servidores da Câmara, entre eles os secretários parlamentares.
            {algumCalculado && ' * Valor calculado aplicando ao valor anterior o percentual definido no ato (o ato fixa só o percentual).'}
            {' '}Antes de abril de 2015, a verba era de {formater.format(HISTORICO_VERBA[0].anterior)}.
          </p>
          <div className="salario-fontes">
            <span className="muted">Fontes:</span>
            <ul>
              {FONTES_VERBA.map((f) => (
                <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{f.rotulo} ↗</a></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}

export default VerbaGabinete
