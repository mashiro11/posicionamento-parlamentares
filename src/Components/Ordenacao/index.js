import React from 'react'
import Button from '@material-ui/core/Button'
import ButtonGroup from '@material-ui/core/ButtonGroup'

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

/** Critério (nome, gasto total ou uma categoria) e direção da ordenação. */
export const ControlesOrdenacao = ({ id, criterio, direcao, onCriterio, onDirecao, categorias,
                                     rotulo = 'Ordenar deputados por:', compacto, extra }) => (
  <div className={`ordenacao${compacto ? ' compacto' : ''}`}>
    <label htmlFor={id}>{rotulo}</label>
    <select id={id} value={criterio} onChange={(e) => onCriterio(e.target.value)}>
      <option value="nome">Nome</option>
      <option value="total">Gasto total</option>
      <optgroup label="Gasto específico (categoria)">
        {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
      </optgroup>
    </select>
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
