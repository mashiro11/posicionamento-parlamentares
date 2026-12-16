import React from 'react'
import Button from '@material-ui/core/Button'
import ButtonGroup from '@material-ui/core/ButtonGroup'
import { corDaCategoria } from '../Charts'

// Comparação sem acentos e sem diferenciar maiúsculas ("joao" encontra "João")
export const normalizarTexto = (s) =>
  (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Deputados cujo nome contém todas as palavras pesquisadas (em qualquer ordem). */
export const filtrarPorNome = (lista, termo) => {
  const palavras = normalizarTexto(termo).split(/\s+/).filter(Boolean)
  if (!palavras.length) return lista
  return lista.filter((d) => {
    const nome = normalizarTexto(d.nome)
    return palavras.every((p) => nome.includes(p))
  })
}

/** Campo de pesquisa por nome. */
export const BuscaPorNome = ({ id, valor, onChange, rotulo = 'Pesquisar deputado:', placeholder = 'Nome do deputado',
                               encontrados, total, compacto }) => (
  <div className={`busca${compacto ? ' compacto' : ''}`}>
    <label htmlFor={id}>{rotulo}</label>
    <input id={id} type="search" value={valor} placeholder={placeholder} autoComplete="off"
      onChange={(e) => onChange(e.target.value)} />
    {valor && (
      <>
        <button type="button" className="busca-limpar" onClick={() => onChange('')} aria-label="Limpar pesquisa">×</button>
        {encontrados !== undefined && (
          <span className="busca-contagem" role="status">
            {encontrados === 0 ? 'nenhum encontrado' : `${encontrados} de ${total}`}
          </span>
        )}
      </>
    )}
  </div>
)

/**
 * Lista suspensa do critério de ordenação. Um <select> nativo não mostra cores, então esta
 * é uma lista própria (botão + listbox, navegável pelo teclado) com o quadrado colorido de
 * cada tipo de gasto, igual ao da legenda.
 */
const SeletorCriterio = ({ id, rotuloId, valor, onChange, categorias }) => {
  const opcoes = React.useMemo(() => [
    { valor: 'nome', texto: 'Nome' },
    { valor: 'total', texto: 'Gasto total' },
    ...categorias.map((c) => ({ valor: c, texto: c, cor: corDaCategoria(c), categoria: true })),
  ], [categorias])
  const indiceAtual = Math.max(0, opcoes.findIndex((o) => o.valor === valor))
  const [aberto, setAberto] = React.useState(false)
  const [ativo, setAtivo] = React.useState(indiceAtual)
  const raiz = React.useRef(null)
  const lista = React.useRef(null)
  const atual = opcoes[indiceAtual]

  // fecha ao clicar fora
  React.useEffect(() => {
    if (!aberto) return undefined
    const fora = (e) => { if (raiz.current && !raiz.current.contains(e.target)) setAberto(false) }
    document.addEventListener('mousedown', fora)
    document.addEventListener('touchstart', fora)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('touchstart', fora) }
  }, [aberto])
  // mantém a opção ativa visível
  React.useEffect(() => {
    if (!aberto || !lista.current) return
    const el = lista.current.querySelector(`[data-indice="${ativo}"]`)
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
  }, [aberto, ativo])

  const abrir = () => { setAtivo(indiceAtual); setAberto(true) }
  const escolher = (i) => { onChange(opcoes[i].valor); setAberto(false) }
  const teclado = (e) => {
    if (!aberto && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); abrir(); return }
    if (!aberto) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo((a) => Math.min(opcoes.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setAtivo(0) }
    else if (e.key === 'End') { e.preventDefault(); setAtivo(opcoes.length - 1) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolher(ativo) }
    else if (e.key === 'Escape' || e.key === 'Tab') setAberto(false)
  }

  return (
    <div className="seletor" ref={raiz}>
      <button type="button" id={id} className="seletor-botao" aria-haspopup="listbox" aria-expanded={aberto}
        aria-labelledby={`${rotuloId} ${id}`} aria-controls={`${id}-lista`}
        aria-activedescendant={aberto ? `${id}-op-${ativo}` : undefined}
        onClick={() => (aberto ? setAberto(false) : abrir())} onKeyDown={teclado}>
        {atual.categoria && <span className="swatch" style={{ background: atual.cor }} />}
        <span className="seletor-texto">{atual.texto}</span>
        <span className="seletor-seta" aria-hidden="true">▾</span>
      </button>
      {aberto && (
        <ul className="seletor-lista" role="listbox" id={`${id}-lista`} ref={lista} aria-labelledby={rotuloId} tabIndex={-1}>
          {opcoes.map((o, i) => (
            <React.Fragment key={o.valor}>
              {i === 2 && opcoes.length > 2 && <li className="seletor-grupo" role="presentation">Gasto específico (categoria)</li>}
              <li id={`${id}-op-${i}`} data-indice={i} role="option" aria-selected={i === indiceAtual}
                className={`seletor-opcao${i === ativo ? ' ativa' : ''}${i === indiceAtual ? ' escolhida' : ''}${o.categoria ? ' categoria' : ''}`}
                onMouseEnter={() => setAtivo(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(i)}>
                {o.categoria && <span className="swatch" style={{ background: o.cor }} />}
                <span>{o.texto}</span>
              </li>
            </React.Fragment>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Critério (nome, gasto total ou uma categoria) e direção da ordenação. */
export const ControlesOrdenacao = ({ id, criterio, direcao, onCriterio, onDirecao, categorias,
                                     rotulo = 'Ordenar deputados por:', compacto, extra }) => (
  <div className={`ordenacao${compacto ? ' compacto' : ''}`}>
    <span className="ordenacao-rotulo" id={`${id}-rotulo`}>{rotulo}</span>
    <SeletorCriterio id={id} rotuloId={`${id}-rotulo`} valor={criterio} onChange={onCriterio} categorias={categorias} />
    <ButtonGroup size="small">
      <Button variant={direcao === 'desc' ? 'contained' : 'outlined'} color="primary" onClick={() => onDirecao('desc')}>
        {criterio === 'nome' ? 'Z → A' : 'Maior → menor'}
      </Button>
      <Button variant={direcao === 'asc' ? 'contained' : 'outlined'} color="primary" onClick={() => onDirecao('asc')}>
        {criterio === 'nome' ? 'A → Z' : 'Menor → maior'}
      </Button>
    </ButtonGroup>
    {extra}
  </div>
)
