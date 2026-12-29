import React from 'react'
import Button from '@material-ui/core/Button'
import WarningIcon from '@material-ui/icons/Warning'
import OpenInNewIcon from '@material-ui/icons/OpenInNew'
import { formater, formatDate, formatCnpjCpf } from '../../utils.js'

const PAGE = 50
const PAGE_FORNECEDORES = 30

const sum = (list) => list.reduce((acc, d) => acc + d.valorLiquido, 0)
const dataValor = (d) => d.dataDocumento || `${d.ano}-${String(d.mes).padStart(2, '0')}-01`
const comparaTexto = (a, b) => String(a || '').localeCompare(String(b || ''), 'pt-BR', { numeric: true, sensitivity: 'base' })

// Critérios de ordenação dos gastos (dentro de um fornecedor)
const ORDENACOES_ITENS = {
  data: { rotulo: 'Data', cmp: (a, b) => comparaTexto(dataValor(a), dataValor(b)) },
  nota: { rotulo: 'Nota', cmp: (a, b) => comparaTexto(a.numDocumento, b.numDocumento) || comparaTexto(dataValor(a), dataValor(b)) },
  valor: { rotulo: 'Valor', cmp: (a, b) => a.valorLiquido - b.valorLiquido },
}

const LinhaGasto = ({ d, mostrarFornecedor }) => (
  <tr className={d.valorLiquido < 0 ? 'credito' : d.urlDocumento ? '' : 'sem-doc'}>
    <td>{formatDate(d.dataDocumento, d.ano, d.mes)}</td>
    {mostrarFornecedor && (
      <td>
        {d.nomeFornecedor || '—'}
        {d.cnpjCpfFornecedor
          ? <div className="muted">{formatCnpjCpf(d.cnpjCpfFornecedor)}</div>
          : <div className="muted">Sem CNPJ/CPF</div>}
      </td>
    )}
    <td>
      {d.tipoDocumento || '—'}
      {d.numDocumento && <div className="muted">nº {d.numDocumento}</div>}
    </td>
    <td className="num">
      {formater.format(d.valorLiquido)}
      {d.valorLiquido < 0 && <div className="credito-tag">crédito / estorno</div>}
      {d.valorGlosa > 0 && <div className="muted">glosa: {formater.format(d.valorGlosa)}</div>}
    </td>
    <td>
      {d.valorLiquido < 0 && !d.urlDocumento ? (
        <span className="muted" title="Crédito devolvido à cota (ex.: passagem cancelada ou reembolsada). Lançamentos de crédito não têm documento fiscal.">
          Crédito à cota — sem documento fiscal
        </span>
      ) : d.urlDocumento ? (
        <a href={d.urlDocumento} target="_blank" rel="noopener noreferrer">
          Ver documento <OpenInNewIcon style={{ fontSize: 12, verticalAlign: 'middle' }} />
        </a>
      ) : (
        <span className="doc-warning" title="O parlamentar não apresentou o documento fiscal deste gasto">
          <WarningIcon style={{ fontSize: 14 }} /> Documento não apresentado
        </span>
      )}
    </td>
  </tr>
)

/** Tabela de notas (também usada no painel de combustível, para as notas de um mês). */
export const TabelaGastos = ({ itens, mostrarFornecedor = true }) => {
  const [limite, setLimite] = React.useState(PAGE)
  return (
    <>
      <div style={{ overflowX: 'auto' }}>
        <table className="gastos-table">
          <thead>
            <tr>
              <th>Data</th>
              {mostrarFornecedor && <th>Fornecedor</th>}
              <th>Documento</th>
              <th style={{ textAlign: 'right' }}>Valor</th>
              <th>Original</th>
            </tr>
          </thead>
          <tbody>
            {itens.slice(0, limite).map((d, i) => <LinhaGasto key={`${d.codDocumento}-${i}`} d={d} mostrarFornecedor={mostrarFornecedor} />)}
          </tbody>
        </table>
      </div>
      {itens.length > limite && (
        <Button size="small" onClick={() => setLimite(limite + PAGE)}>Mostrar mais ({itens.length - limite} restantes)</Button>
      )}
    </>
  )
}

// Botões de ordenação: clicar no critério ativo inverte a direção
const BotoesOrdem = ({ opcoes, campo, direcao, onChange, rotulo }) => (
  <div className="ordem-botoes" role="group" aria-label={rotulo}>
    <span className="muted">{rotulo}</span>
    {Object.entries(opcoes).map(([k, o]) => {
      const ativo = k === campo
      return (
        <button key={k} type="button" className={`ordem-botao${ativo ? ' ativo' : ''}`} aria-pressed={ativo}
          onClick={() => onChange(k, ativo ? (direcao === 'asc' ? 'desc' : 'asc') : o.direcaoPadrao || 'desc')}
          title={ativo ? 'Clique para inverter a ordem' : `Ordenar por ${o.rotulo.toLowerCase()}`}>
          {o.rotulo}{ativo && (direcao === 'asc' ? ' ↑' : ' ↓')}
        </button>
      )
    })}
  </div>
)

// Um fornecedor: cabeçalho com o compilado; clique expande a lista item a item
const Fornecedor = ({ f, totalCategoria }) => {
  const [aberto, setAberto] = React.useState(false)
  const [ordem, setOrdem] = React.useState({ campo: 'data', direcao: 'desc' })
  const itens = React.useMemo(() => {
    const cmp = ORDENACOES_ITENS[ordem.campo].cmp
    const sinal = ordem.direcao === 'asc' ? 1 : -1
    return f.itens.slice().sort((a, b) => sinal * cmp(a, b))
  }, [f.itens, ordem])
  const semDoc = f.itens.filter((d) => !d.urlDocumento && d.valorLiquido >= 0).length
  return (
    <div className={`fornecedor${aberto ? ' aberto' : ''}`}>
      <button type="button" className="fornecedor-cab" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
        <span className="fornecedor-seta" aria-hidden="true">{aberto ? '▾' : '▸'}</span>
        <span className="fornecedor-id">
          <span className="fornecedor-nome">{f.nome || 'Fornecedor não informado'}</span>
          <span className="muted">
            {f.cnpjCpf ? formatCnpjCpf(f.cnpjCpf) : 'Sem CNPJ/CPF'}
            {' · '}{f.itens.length} {f.itens.length === 1 ? 'gasto' : 'gastos'}
            {semDoc > 0 && <span className="fornecedor-semdoc"> · {semDoc} sem documento</span>}
          </span>
        </span>
        <span className="fornecedor-total">
          {formater.format(f.total)}
          {totalCategoria > 0 && <span className="muted">{(100 * f.total / totalCategoria).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da categoria</span>}
        </span>
      </button>
      {aberto && (
        <div className="fornecedor-corpo">
          <BotoesOrdem rotulo="Ordenar gastos por:" opcoes={{
            data: { rotulo: 'Data', direcaoPadrao: 'desc' },
            nota: { rotulo: 'Nota', direcaoPadrao: 'asc' },
            valor: { rotulo: 'Valor', direcaoPadrao: 'desc' },
          }} campo={ordem.campo} direcao={ordem.direcao} onChange={(campo, direcao) => setOrdem({ campo, direcao })} />
          <TabelaGastos itens={itens} mostrarFornecedor={false} />
        </div>
      )}
    </div>
  )
}

const AgregadoPorFornecedor = ({ lista }) => {
  const [ordem, setOrdem] = React.useState({ campo: 'valor', direcao: 'desc' })
  const [limite, setLimite] = React.useState(PAGE_FORNECEDORES)

  const fornecedores = React.useMemo(() => {
    const mapa = new Map()
    lista.forEach((d) => {
      const doc = d.cnpjCpfFornecedor ? String(d.cnpjCpfFornecedor).replace(/\D/g, '') : ''
      const chave = doc || `nome:${(d.nomeFornecedor || '').trim().toUpperCase()}`
      const f = mapa.get(chave) || { chave, cnpjCpf: doc || null, nomes: new Map(), itens: [], total: 0 }
      f.itens.push(d)
      f.total += d.valorLiquido
      const nome = (d.nomeFornecedor || '').trim()
      if (nome) f.nomes.set(nome, (f.nomes.get(nome) || 0) + 1)
      mapa.set(chave, f)
    })
    // nome exibido: o que mais aparece nas notas daquele CNPJ/CPF
    return Array.from(mapa.values()).map((f) => ({
      ...f,
      nome: (Array.from(f.nomes.entries()).sort((a, b) => b[1] - a[1])[0] || [''])[0],
    }))
  }, [lista])

  const ordenados = React.useMemo(() => {
    const sinal = ordem.direcao === 'asc' ? 1 : -1
    const cmp = ordem.campo === 'nome'
      ? (a, b) => comparaTexto(a.nome, b.nome)
      : (a, b) => a.total - b.total || comparaTexto(a.nome, b.nome)
    return fornecedores.slice().sort((a, b) => sinal * cmp(a, b))
  }, [fornecedores, ordem])

  React.useEffect(() => setLimite(PAGE_FORNECEDORES), [lista, ordem])
  const totalCategoria = sum(lista)

  return (
    <div>
      <div className="toolbar">
        <span className="muted">{fornecedores.length} {fornecedores.length === 1 ? 'fornecedor' : 'fornecedores'}.</span>
        <BotoesOrdem rotulo="Ordenar fornecedores por:" opcoes={{
          nome: { rotulo: 'Nome (A–Z)', direcaoPadrao: 'asc' },
          valor: { rotulo: 'Valor total', direcaoPadrao: 'desc' },
        }} campo={ordem.campo} direcao={ordem.direcao} onChange={(campo, direcao) => setOrdem({ campo, direcao })} />
      </div>
      <div className="fornecedores">
        {ordenados.slice(0, limite).map((f) => <Fornecedor key={f.chave} f={f} totalCategoria={totalCategoria} />)}
      </div>
      {ordenados.length > limite && (
        <Button size="small" onClick={() => setLimite(limite + PAGE_FORNECEDORES)}>
          Mostrar mais fornecedores ({ordenados.length - limite} restantes)
        </Button>
      )}
    </div>
  )
}

/**
 * Lista de gastos de uma categoria, agregada por fornecedor (padrão) ou item a item.
 * A escolha fica com o componente pai (agregar/onAgregar), para valer ao trocar de categoria.
 */
const ListaGastos = ({ lista, agregar: agregarExterno, onAgregar }) => {
  const [agregarLocal, setAgregarLocal] = React.useState(true)
  const agregar = agregarExterno === undefined ? agregarLocal : agregarExterno
  const setAgregar = onAgregar || setAgregarLocal
  return (
    <div>
      <label className="agregar-opcao">
        <input type="checkbox" checked={agregar} onChange={(e) => setAgregar(e.target.checked)} />
        Agregar por fornecedor
      </label>
      {agregar ? <AgregadoPorFornecedor lista={lista} /> : <TabelaGastos key="itens" itens={lista} />}
    </div>
  )
}

export default ListaGastos
