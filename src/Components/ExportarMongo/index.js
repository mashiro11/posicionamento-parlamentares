import React from 'react'
import Button from '@material-ui/core/Button'
import LinearProgress from '@material-ui/core/LinearProgress'
import { nomeDoArquivo } from '../../exportacao/mongodb.js'

const tamanho = (bytes) => (bytes >= 1048576
  ? `${(bytes / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
  : `${Math.max(1, Math.round(bytes / 1024))} KB`)

const baixarArquivo = (conteudo, nome) => {
  const blob = new Blob([conteudo], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return blob.size
}

/**
 * Download dos dados do deputado no formato das coleções do MongoDB
 * (deputados, despesas e projetos). Antes de gerar o arquivo, baixa o que faltar:
 * histórico, projetos e todas as legislaturas com o detalhamento de cada gasto.
 */
const ExportarMongo = ({ deputado, exportacao }) => {
  const [aguardando, setAguardando] = React.useState(false)
  const [ultimo, setUltimo] = React.useState(null) // { nome, bytes }
  const estado = exportacao.estado(deputado)

  const pedir = () => {
    setUltimo(null)
    setAguardando(true)
    exportacao.preparar(deputado)
  }

  // Quando tudo estiver baixado, gera e baixa o arquivo (uma vez por pedido)
  React.useEffect(() => {
    if (!aguardando || !estado.pronto) return
    const nome = nomeDoArquivo(deputado)
    const bytes = baixarArquivo(JSON.stringify(exportacao.gerar(deputado)), nome)
    setUltimo({ nome, bytes })
    setAguardando(false)
  }, [aguardando, estado.pronto, deputado, exportacao])

  return (
    <div className="exportar">
      <Button size="small" variant="outlined" color="primary" onClick={pedir} disabled={aguardando}>
        {aguardando ? 'Preparando download…' : 'Baixar dados (MongoDB)'}
      </Button>
      {aguardando && (
        <div className="exportar-status">
          <div className="muted">
            {!estado.historicoConhecido
              ? 'Buscando as legislaturas do deputado…'
              : `Legislaturas com detalhes: ${estado.legislaturasProntas} de ${estado.legislaturas} · Projetos: ${estado.projetosProntos ? 'prontos' : 'carregando…'}`}
          </div>
          <LinearProgress variant="determinate" value={100 * estado.progresso} />
          {estado.erros.length > 0 && (
            <div className="warning-banner">
              Erro ao baixar a(s) legislatura(s) {estado.erros.map((l) => `${l}ª`).join(', ')}.{' '}
              <Button size="small" onClick={pedir}>Tentar novamente</Button>
            </div>
          )}
        </div>
      )}
      {ultimo && (
        <div className="muted exportar-status">
          Arquivo <code>{ultimo.nome}</code> ({tamanho(ultimo.bytes)}) baixado.
          {estado.projetosComErro && ' Os projetos não puderam ser baixados e ficaram de fora.'}
          {' '}Para importar no MongoDB, veja <code>scripts/mongodb/README.md</code>.
        </div>
      )}
    </div>
  )
}

export default ExportarMongo
