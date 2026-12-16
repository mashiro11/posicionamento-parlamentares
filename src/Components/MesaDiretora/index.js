import Deputado from '../Deputado'

/*
 * Mesa Diretora: cartões compactos (cargo, foto, nome, partido e UF) numa faixa que quebra
 * linha no computador e rola na horizontal no celular. E-mail e cota mensal ficam no
 * detalhamento do deputado (clique no cartão).
 */
const MesaDiretora = ({ mesaDiretora, onDeputadoEnter, onDeputadoClick, onDeputadoExit }) => {
  const membros = mesaDiretora || []
  const presidente = membros.find((d) => d.codTitulo === 1)
  const vices = membros.filter((d) => d.codTitulo > 1 && d.codTitulo < 4)
  const outros = membros.filter((d) => d !== presidente && !vices.includes(d) && d.titulo !== 'Titular')
  const ordem = [presidente, ...vices, ...outros].filter(Boolean)
  return (
    <div className="mesa">
      <h2 className="secao-titulo">Comando da Câmara dos Deputados</h2>
      {ordem.length === 0 ? (
        <div className="nota">Carregando a Mesa Diretora…</div>
      ) : (
        <div className="mesa-lista">
          {ordem.map((deputado) => (
            <button type="button" key={`${deputado.id}-${deputado.codTitulo}`} className="mesa-item"
              onMouseEnter={onDeputadoEnter(deputado)}
              onMouseLeave={onDeputadoExit}
              onClick={onDeputadoClick(deputado)}
              title={`${deputado.titulo}: ${deputado.nome} — clique para ver os detalhes`}>
              <span className="mesa-cargo">{deputado.titulo}</span>
              <Deputado deputado={deputado} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default MesaDiretora
