import React from 'react'
import Button from '@material-ui/core/Button'
import { formater } from '../../utils'
import { SUBSIDIO_ATUAL, SALARIO_ATUALIZADO_EM, HISTORICO_SUBSIDIO, estimarLiquido, FONTES_SALARIO } from '../../salarioDeputado.js'

const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const dataBr = (iso) => {
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

/**
 * Salário (subsídio) atual de um deputado federal, com detalhes: valor bruto, desconto
 * previdenciário, imposto de renda, valor líquido estimado e o histórico dos reajustes,
 * com a norma que definiu cada um e quem a assinou.
 */
const SalarioDeputado = () => {
  const [aberto, setAberto] = React.useState(false)
  const pssc = estimarLiquido(SUBSIDIO_ATUAL, 'pssc')
  const ultimo = HISTORICO_SUBSIDIO[HISTORICO_SUBSIDIO.length - 1]

  return (
    <section className="painel salario" aria-label="Salário de um deputado federal">
      <div className="salario-resumo">
        <div>
          <div className="salario-rotulo">
            Salário de um deputado federal (subsídio mensal)
            <span className="salario-atualizado">Última atualização destas informações: {dataBr(SALARIO_ATUALIZADO_EM)}</span>
          </div>
          <div className="salario-valores">
            <span><span className="muted">Bruto</span> <strong>{formater.format(SUBSIDIO_ATUAL)}</strong></span>
            <span><span className="muted">Líquido estimado</span> <strong>{formater.format(pssc.liquido)}</strong></span>
          </div>
          <div className="salario-nota">
            Em vigor desde {dataBr(ultimo.desde)} · {ultimo.norma.replace(/, de .*/, '')}
          </div>
        </div>
        <Button size="small" variant={aberto ? 'outlined' : 'contained'} color="primary" aria-expanded={aberto}
          onClick={() => setAberto((a) => !a)}>
          {aberto ? 'Ocultar detalhes' : 'Detalhes'}
        </Button>
      </div>

      {aberto && <DetalhesSalario />}
    </section>
  )
}

/** Detalhes do salário: do bruto ao líquido, histórico dos reajustes e fontes (também usado no painel do topo). */
export const DetalhesSalario = () => {
  const pssc = estimarLiquido(SUBSIDIO_ATUAL, 'pssc')
  const inss = estimarLiquido(SUBSIDIO_ATUAL, 'inss')
  const historico = HISTORICO_SUBSIDIO.slice().reverse()
  return (
    <div className="salario-detalhes">
      <h4>Do bruto ao líquido (estimativa de um mês)</h4>
      <table className="salario-tabela">
        <thead>
          <tr><th></th><th>Contribuindo ao PSSC</th><th>Contribuindo ao INSS</th></tr>
        </thead>
        <tbody>
          <tr><td>Subsídio bruto</td><td>{formater.format(pssc.bruto)}</td><td>{formater.format(inss.bruto)}</td></tr>
          <tr><td>(−) Previdência</td><td>{formater.format(pssc.previdencia)} <span className="muted">(11%)</span></td><td>{formater.format(inss.previdencia)} <span className="muted">(teto)</span></td></tr>
          <tr><td>(−) Imposto de renda</td><td>{formater.format(pssc.ir)}</td><td>{formater.format(inss.ir)}</td></tr>
          <tr className="salario-liquido"><td>= Líquido</td><td>{formater.format(pssc.liquido)}</td><td>{formater.format(inss.liquido)}</td></tr>
        </tbody>
      </table>
      <p className="salario-explica">
        Imposto de renda: base de cálculo (bruto menos previdência) × 27,5% − R$ 908,73, pela tabela progressiva
        mensal da Receita Federal. A redução criada pela Lei nº 15.270/2025 não alcança essa faixa de renda.
        {' '}A previdência depende da escolha do deputado: o Plano de Seguridade Social dos Congressistas (PSSC)
        desconta 11% do subsídio; quem não adere contribui ao INSS (até o teto) ou, se for servidor público, ao regime próprio.
        {' '}Estimativa sem dependentes nem outras deduções; faltas não justificadas às sessões deliberativas são descontadas.
        {' '}No início e no fim do mandato há ajuda de custo equivalente a um subsídio. A cota parlamentar e a verba de
        gabinete não fazem parte do salário.
      </p>

      <h4>Histórico do subsídio</h4>
      <div className="salario-historico-rolagem">
        <table className="salario-tabela salario-historico">
          <thead>
            <tr><th>Desde</th><th>Valor</th><th>Reajuste</th><th>Norma</th><th>Assinada por</th></tr>
          </thead>
          <tbody>
            {historico.map((h) => (
              <tr key={h.desde}>
                <td>{dataBr(h.desde)}</td>
                <td><strong>{formater.format(h.valor)}</strong></td>
                <td title={`de ${formater.format(h.anterior)}`}>+{pct.format(h.variacao)}</td>
                <td><a href={h.url} target="_blank" rel="noopener noreferrer">{h.norma} ↗</a></td>
                <td>{h.assinatura}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="salario-explica">
        O subsídio é fixado por decreto legislativo, aprovado pela Câmara e pelo Senado e promulgado pelo Presidente
        do Senado Federal, sem sanção do Presidente da República. O Decreto Legislativo nº 172/2022 escalonou o
        reajuste em quatro etapas. Antes de fevereiro de 2011, o subsídio era de {formater.format(HISTORICO_SUBSIDIO[0].anterior)}.
      </p>
      <div className="salario-fontes">
        <span className="muted">Fontes:</span>
        <ul>
          {FONTES_SALARIO.map((f) => (
            <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer">{f.rotulo} ↗</a></li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default SalarioDeputado
