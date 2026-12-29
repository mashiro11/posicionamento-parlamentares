import React from 'react'
import { formater } from '../../utils'
import { cotaMensal } from '../../auxData.js'
import { SUBSIDIO_ATUAL, HISTORICO_SUBSIDIO } from '../../salarioDeputado.js'
import { VERBA_GABINETE_ATUAL, HISTORICO_VERBA } from '../../verbaGabinete.js'
import { COTA_ULTIMO_REAJUSTE } from '../../cotaParlamentar.js'
import { PARTES_ORCAMENTO, CONFERIDO_EM, BENEFICIOS, A_PARTIR_DE_2027, EMENDAS, estimativaCota2027 } from '../../custoMandato.js'
import { DetalhesSalario } from '../SalarioDeputado'
import { DetalhesVerba } from '../VerbaGabinete'
import { SobreACota, DetalhesDaCota } from '../ResumoGeral'
import './custoMandato.css'

const dataBr = (iso) => String(iso).slice(0, 10).split('-').reverse().join('/')
const milhoes = (v) => `R$ ${(v / 1e6).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} milhões`
const pct = (f) => `+${((f - 1) * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}%`
const Ato281 = () => <a href={A_PARTIR_DE_2027.url} target="_blank" rel="noopener noreferrer">Ato da Mesa nº 281/2026 ↗</a>

const limitesCota = Object.entries(cotaMensal).sort((a, b) => a[1] - b[1])
const mediaCota = limitesCota.reduce((a, [, v]) => a + v, 0) / limitesCota.length

/** Parte do Orçamento da União: selo curto (resumo) ou explicação (detalhes). */
const ParteOrcamento = ({ parte, longa = false }) => {
  const p = PARTES_ORCAMENTO[parte]
  if (!longa) {
    return <span className={`orcamento-selo orcamento-${parte}`} title={p.explica}>{p.grupo} · {p.tipo}</span>
  }
  return (
    <div className={`orcamento-explica orcamento-${parte}`}>
      <strong>No Orçamento da União:</strong> {p.grupo} · {p.tipo} ({p.item}). {p.explica}
    </div>
  )
}

const DetalhesBeneficios = () => (
  <div className="custo-texto">
    <ul>
      <li>
        <strong>Auxílio-moradia: até {formater.format(BENEFICIOS.auxilioMoradia)} por mês</strong>, só para quem não ocupa um dos
        apartamentos funcionais da Câmara em Brasília. Pode ser pago em dinheiro ou por reembolso do aluguel; se o aluguel for maior,
        a diferença pode sair da cota parlamentar, até {formater.format(BENEFICIOS.complementoPelaCota)}.
      </li>
      <li><strong>Apartamento funcional</strong>: a alternativa ao auxílio-moradia, sem pagamento em dinheiro.</li>
      <li><strong>Assistência à saúde</strong>: ressarcimento de despesas médicas e hospitalares, sem valor mensal fixo.</li>
      <li><strong>Ajuda de custo</strong>: um subsídio ({formater.format(SUBSIDIO_ATUAL)}) no início e outro no fim do mandato.</li>
    </ul>
    <p className="muted">
      Os valores do resumo consideram só o auxílio-moradia, o único com valor mensal fixo. Fontes:{' '}
      <a href={BENEFICIOS.url} target="_blank" rel="noopener noreferrer">Câmara — verbas e recursos dos deputados ↗</a>;{' '}
      <a href={BENEFICIOS.urlGuia} target="_blank" rel="noopener noreferrer">guia sobre auxílio-moradia e apartamento funcional ↗</a>.
    </p>
  </div>
)

const DetalhesEmendas = () => {
  const p = EMENDAS.proximo
  return (
    <div className="custo-texto">
      <ul>
        <li>
          Em {EMENDAS.ano}, cada deputado pôde indicar <strong>{milhoes(EMENDAS.porDeputado)}</strong> em emendas individuais
          (cada senador, {milhoes(EMENDAS.porSenador)}); no total, cerca de R$ {(EMENDAS.totalCamara / 1e9).toLocaleString('pt-BR')} bilhões para os 513 deputados.
        </li>
        <li>
          A Constituição reserva às emendas individuais 2% da receita corrente líquida do ano anterior: 1,55% para os deputados e
          0,45% para os senadores. Metade precisa ir para a saúde.
        </li>
        <li>
          O deputado escolhe o destino (obra, serviço, repasse a estado, município ou entidade); quem executa é o ministério.
          Uma parte pode ser enviada direto ao caixa de estados e municípios (transferências especiais, as "emendas Pix").
        </li>
        <li>Para {p.ano}: {milhoes(p.porDeputado)} por deputado e {milhoes(p.porSenador)} por senador na {p.etapa}.</li>
      </ul>
      <p className="muted">
        Valores aprovados na <a href={EMENDAS.urlLei} target="_blank" rel="noopener noreferrer">{EMENDAS.lei} ↗</a> (fonte do valor por
        deputado: <a href={EMENDAS.fonteValor.url} target="_blank" rel="noopener noreferrer">{EMENDAS.fonteValor.rotulo} ↗</a>). A execução de
        cada emenda, por autor e por quem recebeu, está no{' '}
        <a href={EMENDAS.urlConsulta} target="_blank" rel="noopener noreferrer">Portal da Transparência ↗</a>.
      </p>
    </div>
  )
}

const Item = ({ titulo, parte, mensal, anual, desde, rotuloData = 'valor em vigor desde', nota, aberto, onAlternar, children }) => (
  <div className={`custo-item${aberto ? ' aberto' : ''}`}>
    <div className="custo-linha">
      <div className="custo-titulo">
        <strong>{titulo}</strong>
        <ParteOrcamento parte={parte} />
      </div>
      <div className="custo-valor"><span className="muted">por mês</span><strong>{mensal}</strong></div>
      <div className="custo-valor"><span className="muted">por ano</span><strong>{anual}</strong></div>
      <div className="custo-data"><span className="muted">{rotuloData}</span>{desde}</div>
      <button type="button" className={`botao-detalhes${aberto ? ' ativo' : ''}`} aria-expanded={aberto} onClick={onAlternar}>
        {aberto ? 'Ocultar' : 'Detalhes'}
      </button>
    </div>
    {nota && <div className="custo-nota">{nota}</div>}
    {aberto && (
      <div className="custo-detalhes">
        <ParteOrcamento parte={parte} longa />
        {children}
      </div>
    )}
  </div>
)

/**
 * Topo da página: o que cada deputado tem à disposição (salário, benefícios, cota parlamentar,
 * verba de gabinete e emendas individuais), com valor mensal e anual, a data do valor e a parte
 * do Orçamento da União a que pertence. "Detalhes" abre a explicação completa de cada item.
 */
const CustoMandato = ({ geradoEm }) => {
  const [aberto, setAberto] = React.useState(null)
  const alternar = (k) => () => setAberto((a) => (a === k ? null : k))
  const [menor, maior] = [limitesCota[0], limitesCota[limitesCota.length - 1]]
  const ultimoSubsidio = HISTORICO_SUBSIDIO[HISTORICO_SUBSIDIO.length - 1]
  const ultimaVerba = HISTORICO_VERBA[HISTORICO_VERBA.length - 1]

  return (
    <section className="painel custo-mandato" aria-label="O que cada deputado tem à disposição">
      <h2 className="custo-cab">O que cada deputado tem à disposição</h2>
      <p className="custo-intro muted">
        Valores de um deputado federal, por mês e por ano (12 meses), e a parte do Orçamento da União a que cada um pertence.
        Informações conferidas em {dataBr(CONFERIDO_EM)}.
      </p>

      <Item titulo="Salário (subsídio)" parte="pessoal" aberto={aberto === 'salario'} onAlternar={alternar('salario')}
        mensal={formater.format(SUBSIDIO_ATUAL)} anual={formater.format(SUBSIDIO_ATUAL * 12)} desde={dataBr(ultimoSubsidio.desde)}>
        <DetalhesSalario />
      </Item>

      <Item titulo="Benefícios" parte="beneficio" aberto={aberto === 'beneficios'} onAlternar={alternar('beneficios')}
        mensal={`até ${formater.format(BENEFICIOS.auxilioMoradia)}`} anual={`até ${formater.format(BENEFICIOS.auxilioMoradia * 12)}`}
        desde={dataBr(CONFERIDO_EM)} rotuloData="valor conferido em"
        nota={<>Auxílio-moradia, para quem não usa apartamento funcional; assistência à saúde e ajuda de custo à parte.
          <span className="reajuste-2027"><strong>A partir de {dataBr(A_PARTIR_DE_2027.desde)}:</strong> auxílio-moradia {A_PARTIR_DE_2027.auxilioMoradia};
          {' '}{A_PARTIR_DE_2027.complemento} (<Ato281 />).</span></>}>
        <DetalhesBeneficios />
      </Item>

      <Item titulo="Cota parlamentar (CEAP)" parte="funcionamento" aberto={aberto === 'cota'} onAlternar={alternar('cota')}
        mensal={formater.format(mediaCota)} anual={formater.format(mediaCota * 12)} desde={dataBr(COTA_ULTIMO_REAJUSTE.desde)}
        nota={<>Média dos estados; de {formater.format(menor[1])} ({menor[0]}) a {formater.format(maior[1])} ({maior[0]}) por mês. Reembolso de despesas comprovadas, não é salário.
          <span className="reajuste-2027"><strong>A partir de {dataBr(A_PARTIR_DE_2027.desde)}:</strong> média de cerca de{' '}
          <strong>{formater.format(estimativaCota2027(mediaCota))}</strong> ({pct(A_PARTIR_DE_2027.fatorCota)}); de {formater.format(estimativaCota2027(menor[1]))} a{' '}
          {formater.format(estimativaCota2027(maior[1]))} por mês, {A_PARTIR_DE_2027.cota.replace(/ \(.*\)$/, '')} (<Ato281 />). Estimativa com o IPCA até {A_PARTIR_DE_2027.ipcaAte};
          o valor final depende do IPCA de dezembro, que o IBGE divulga em janeiro.</span></>}>
        <SobreACota geradoEm={geradoEm} />
        <DetalhesDaCota />
      </Item>

      <Item titulo="Verba de gabinete" parte="pessoal" aberto={aberto === 'verba'} onAlternar={alternar('verba')}
        mensal={formater.format(VERBA_GABINETE_ATUAL)} anual={formater.format(VERBA_GABINETE_ATUAL * 12)} desde={dataBr(ultimaVerba.desde)}
        nota={<>Salários dos secretários parlamentares, pagos pela Câmara (o dinheiro não passa pelo deputado).
          <span className="reajuste-2027"><strong>A partir de {dataBr(A_PARTIR_DE_2027.desde)}:</strong>{' '}
          <strong>{formater.format(A_PARTIR_DE_2027.verbaGabinete)}</strong> por mês ({pct(A_PARTIR_DE_2027.verbaGabinete / VERBA_GABINETE_ATUAL)}),
          valor fixado no art. 5º do <Ato281 /> (60% do valor correspondente no Senado).</span></>}>
        <DetalhesVerba />
      </Item>

      <Item titulo="Emendas individuais ao Orçamento" parte="emenda" aberto={aberto === 'emendas'} onAlternar={alternar('emendas')}
        mensal={`≈ ${milhoes(EMENDAS.porDeputado / 12)}`} anual={milhoes(EMENDAS.porDeputado)}
        desde={dataBr(EMENDAS.desde)} rotuloData="lei orçamentária de"
        nota={`Valor anual da Lei Orçamentária de ${EMENDAS.ano} (o mensal é 1/12, só para comparar). Execução obrigatória; o dinheiro vai para quem o deputado indicar, não para ele.`}>
        <DetalhesEmendas />
      </Item>
    </section>
  )
}

export default CustoMandato
