#!/usr/bin/env node
/*
 * Importa no MongoDB os arquivos gerados pelo botão "Baixar dados (MongoDB)" do app
 * (deputado-<id>-<nome>.mongodb.json).
 *
 * Uso:
 *   npm install
 *   MONGODB_URI="mongodb+srv://usuario:senha@cluster.xxxxx.mongodb.net" node importar.js <arquivos ou pastas>
 *   node importar.js --verificar <arquivos ou pastas>     (só confere os arquivos e calcula o tamanho; não conecta)
 *
 * Variáveis de ambiente:
 *   MONGODB_URI  string de conexão (obrigatória, exceto com --verificar)
 *   MONGODB_DB   nome do banco (padrão: posicionamento-parlamentares)
 *
 * Cada documento é gravado com upsert pelo _id: importar de novo o arquivo de um deputado
 * substitui os dados antigos dele, sem duplicar.
 */
const fs = require('fs')
const path = require('path')
const { MongoClient, BSON } = require('mongodb')

const FORMATO = 'posicionamento-parlamentares/mongodb'
const VERSOES_ACEITAS = [1]
const COLECOES = ['deputados', 'despesas', 'projetos']
const LIMITE_GRATUITO = 512 * 1024 * 1024 // Atlas Free: dados (BSON sem compressão) + índices
const LIMITE_DOCUMENTO = 16 * 1024 * 1024 // tamanho máximo de um documento no MongoDB

const INDICES = {
  deputados: [{ siglaUf: 1 }, { siglaPartido: 1 }],
  despesas: [{ idDeputado: 1, idLegislatura: 1 }],
  projetos: [{ idDeputado: 1 }],
}

const pct = (bytes) => `${(100 * bytes / LIMITE_GRATUITO).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
const mb = (bytes) => `${(bytes / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`

const listarArquivos = (entradas) => {
  const arquivos = []
  entradas.forEach((e) => {
    if (!fs.existsSync(e)) throw new Error(`Não encontrado: ${e}`)
    if (fs.statSync(e).isDirectory()) {
      fs.readdirSync(e).filter((n) => n.endsWith('.mongodb.json')).sort().forEach((n) => arquivos.push(path.join(e, n)))
    } else {
      arquivos.push(e)
    }
  })
  return arquivos
}

// Lê um arquivo exportado, converte o Extended JSON ({"$date": ...}) e confere o formato
const lerArquivo = (arquivo) => {
  const dados = BSON.EJSON.parse(fs.readFileSync(arquivo, 'utf8'), { relaxed: true })
  if (dados.formato !== FORMATO) throw new Error(`${arquivo}: não é um arquivo exportado pelo app (formato "${dados.formato}")`)
  if (!VERSOES_ACEITAS.includes(dados.versao)) throw new Error(`${arquivo}: versão ${dados.versao} não suportada por este script`)
  const colecoes = {}
  COLECOES.forEach((c) => {
    colecoes[c] = (dados.colecoes && dados.colecoes[c]) || []
    colecoes[c].forEach((doc) => {
      if (doc._id === undefined) throw new Error(`${arquivo}: documento sem _id na coleção ${c}`)
      const tam = BSON.calculateObjectSize(doc)
      if (tam > LIMITE_DOCUMENTO) throw new Error(`${arquivo}: documento ${doc._id} (${c}) tem ${mb(tam)}, acima do limite de 16 MB`)
    })
  })
  return colecoes
}

const verificar = (arquivos) => {
  const totais = Object.fromEntries(COLECOES.map((c) => [c, { documentos: 0, bytes: 0 }]))
  arquivos.forEach((arquivo) => {
    const colecoes = lerArquivo(arquivo)
    COLECOES.forEach((c) => colecoes[c].forEach((doc) => {
      totais[c].documentos += 1
      totais[c].bytes += BSON.calculateObjectSize(doc)
    }))
  })
  const total = COLECOES.reduce((acc, c) => acc + totais[c].bytes, 0)
  console.log(`${arquivos.length} arquivo(s) válido(s).`)
  COLECOES.forEach((c) => console.log(`  ${c.padEnd(10)} ${String(totais[c].documentos).padStart(6)} documentos  ${mb(totais[c].bytes)}`))
  console.log(`  Total (BSON, sem índices): ${mb(total)} = ${pct(total)} dos 512 MB da conta gratuita`)
  return totais
}

const importar = async (arquivos) => {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('Defina a variável MONGODB_URI com a string de conexão do MongoDB.')
  const nomeBanco = process.env.MONGODB_DB || 'posicionamento-parlamentares'
  const cliente = new MongoClient(uri)
  await cliente.connect()
  try {
    const db = cliente.db(nomeBanco)
    const contagem = Object.fromEntries(COLECOES.map((c) => [c, 0]))
    for (const arquivo of arquivos) {
      const colecoes = lerArquivo(arquivo)
      for (const c of COLECOES) {
        const docs = colecoes[c]
        if (!docs.length) continue
        await db.collection(c).bulkWrite(
          docs.map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })),
          { ordered: false }
        )
        contagem[c] += docs.length
      }
      console.log(`✓ ${path.basename(arquivo)}`)
    }
    for (const [c, indices] of Object.entries(INDICES)) {
      for (const chave of indices) await db.collection(c).createIndex(chave)
    }
    console.log(`\nImportados em "${nomeBanco}": ${COLECOES.map((c) => `${contagem[c]} ${c}`).join(', ')}.`)
    try {
      const s = await db.command({ dbStats: 1 })
      const usado = (s.dataSize || 0) + (s.indexSize || 0)
      console.log(`Espaço usado no banco: dados ${mb(s.dataSize || 0)} + índices ${mb(s.indexSize || 0)} = ${mb(usado)}`
        + ` (${pct(usado)} dos 512 MB da conta gratuita).`)
    } catch (e) {
      console.log('(Não foi possível consultar o espaço usado: ' + e.message + ')')
    }
  } finally {
    await cliente.close()
  }
}

const main = async () => {
  const args = process.argv.slice(2)
  const soVerificar = args.includes('--verificar')
  const caminhos = args.filter((a) => a !== '--verificar')
  if (!caminhos.length) {
    console.log('Uso: node importar.js [--verificar] <arquivo.mongodb.json | pasta> [...]')
    process.exit(1)
  }
  const arquivos = listarArquivos(caminhos)
  if (!arquivos.length) throw new Error('Nenhum arquivo .mongodb.json encontrado.')
  if (soVerificar) verificar(arquivos)
  else await importar(arquivos)
}

main().catch((e) => {
  console.error('Erro: ' + e.message)
  process.exit(1)
})
