import React from 'react'
import LinearProgress from '@material-ui/core/LinearProgress'
import Button from '@material-ui/core/Button'
import { resumirProjetos, linkDoProjeto, linkRelatadas } from '../../projetos.js'
import { formatDate } from '../../utils.js'
import '../Charts/charts.css'

const PAGINA = 30

const Etapa = ({ p }) => (
  <div className="proj-etapa">
    <strong>{p.situacao || 'Situação não informada'}</strong>
    {p.orgao && <> · {p.orgao}</>}
    {p.dataSituacao && <> · desde {formatDate(p.dataSituacao)}</>}
    {p.tramitacao && <div className="muted">Último andamento: {p.tramitacao}</div>}
  </div>
)

const ListaProjetos = ({ itens, mostrarEtapa = true }) => {
  const [limite, setLimite] = React.useState(PAGINA)
  if (!itens.length) return <p className="muted">Nenhum projeto.</p>
  return (
    <>
      <ul className="proj-lista">
        {itens.slice(0, limite).map((p) => (
          <li key={p.id}>
            <a href={linkDoProjeto(p.id)} target="_blank" rel="noopener noreferrer" className="proj-sigla">{p.sigla}</a>
            {p.nAutores > 1 && <span className="muted"> · {p.nAutores} autores</span>}
            <div className="proj-ementa">{p.ementa}</div>
            {mostrarEtapa && <Etapa p={p} />}
          </li>
        ))}
      </ul>
      {itens.length > limite && (
        <Button size="small" onClick={() => setLimite(limite + PAGINA)}>Mostrar mais ({itens.length - limite} restantes)</Button>
      )}
    </>
  )
}

// Grupo recolhível com contador no título
const Grupo = ({ titulo, quantidade, aberto = false, children, destaque }) => (
  <details className={`proj-grupo${destaque ? ' destaque' : ''}`} open={aberto}>
    <summary><span className="proj-grupo-titulo">{titulo}</span><span className="proj-contador">{quantidade}</span></summary>
    <div className="proj-grupo-corpo">{children}</div>
  </details>
)

const BlocoAutoria = ({ g, titulo, descricao, abrirTramitacao }) => (
  <div className="proj-bloco">
    <h4>{titulo}: <span className="proj-total">{g.total}</span></h4>
    {descricao && <p className="muted" style={{ marginTop: 0 }}>{descricao}</p>}
    <Grupo titulo="Aprovados e sancionados" quantidade={g.aprovadosESancionados} destaque>
      <p className="muted" style={{ marginTop: 0 }}>
        {g.sancionados.length} transformado(s) em norma jurídica (sancionados ou promulgados) ·{' '}
        {g.aprovados.length} aprovado(s) na Câmara, aguardando Senado, sanção ou promulgação.
      </p>
      <ListaProjetos itens={[...g.sancionados, ...g.aprovados]} />
    </Grupo>
    <Grupo titulo="Em tramitação" quantidade={g.tramitacao.length} aberto={abrirTramitacao}>
      <ListaProjetos itens={g.tramitacao} />
    </Grupo>
    <Grupo titulo="Encerrados sem aprovação (arquivados, retirados, vetados…)" quantidade={g.encerrados.length + g.semSituacao.length}>
      <ListaProjetos itens={[...g.encerrados, ...g.semSituacao]} />
    </Grupo>
  </div>
)

/** Painel de projetos do deputado (detalhamento). */
const Projetos = ({ deputado, entry, onCarregar }) => {
  const r = resumirProjetos(entry)

  if (!r || (r.status !== 'done' && r.totalLista === null)) {
    return (
      <div className="despesas">
        <p className="muted">Buscando os projetos do deputado na API da Câmara…</p>
        <LinearProgress />
      </div>
    )
  }

  return (
    <div className="despesas projetos">
      {r.status !== 'done' && (
        <div>
          <p className="muted">
            {r.status === 'error'
              ? <>Não foi possível baixar todos os projetos ({r.error}). <Button size="small" onClick={onCarregar}>Tentar novamente</Button></>
              : `Carregando a situação de cada projeto… ${Math.floor(100 * r.progress)}% de ${r.totalLista} — os números abaixo ainda são parciais.`}
          </p>
          {r.status !== 'error' && <LinearProgress variant="determinate" value={100 * r.progress} />}
        </div>
      )}

      <BlocoAutoria
        g={r.principal}
        titulo="Projetos protocolados"
        descricao="Projetos (PL, PLP, PEC, PDL e PRC) em que o deputado é o primeiro autor."
        abrirTramitacao
      />

      <details className="proj-grupo">
        <summary>
          <span className="proj-grupo-titulo">Coautoria (projetos de outros autores que o deputado também assina)</span>
          <span className="proj-contador">{r.coautoria.total}</span>
        </summary>
        <div className="proj-grupo-corpo">
          <BlocoAutoria g={r.coautoria} titulo="Projetos em coautoria" />
        </div>
      </details>

      <div className="proj-bloco">
        <h4>Projetos relatados</h4>
        <p className="muted" style={{ marginTop: 0 }}>
          A API pública de Dados Abertos da Câmara não oferece a lista de proposições relatadas por um deputado.
          A lista completa está disponível no portal da Câmara:{' '}
          <a href={linkRelatadas(deputado.id)} target="_blank" rel="noopener noreferrer">ver proposições relatadas por {deputado.nome}</a>.
        </p>
      </div>
    </div>
  )
}

export default Projetos
