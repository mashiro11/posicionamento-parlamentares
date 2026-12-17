const estados = [
  {
    nome: 'Acre',
    sigla: 'AC'
  },
  {
    nome: 'Alagoas',
    sigla: 'AL'
  },{
    nome: 'Amapá',
    sigla: 'AP'
  },{
    nome: 'Amazonas',
    sigla: 'AM'
  },{
    nome: 'Bahia',
    sigla: 'BA'
  },{
    nome: 'Ceará',
    sigla: 'CE'
  },{
    nome: 'Distrito Federal',
    sigla: 'DF'
  },{
    nome: 'Espírito Santo',
    sigla: 'ES'
  },{
    nome: 'Goiás',
    sigla: 'GO'
  },{
    nome: 'Maranhão',
    sigla: 'MA'
  },{
    nome: 'Mato Grosso',
    sigla: 'MT'
  },{
    nome: 'Mato Grosso do Sul',
    sigla: 'MS'
  },{
    nome: 'Minas Gerais',
    sigla: 'MG'
  },{
    nome: 'Pará',
    sigla: 'PA'
  },{
    nome: 'Paraíba',
    sigla: 'PB'
  },{
    nome: 'Paraná',
    sigla: 'PR'
  },{
    nome: 'Pernambuco',
    sigla: 'PE'
  },{
    nome: 'Piauí',
    sigla: 'PI'
  },{
    nome: 'Rio de Janeiro',
    sigla: 'RJ'
  },{
    nome: 'Rio Grande do Norte',
    sigla: 'RN'
  },{
    nome: 'Rio Grande do Sul',
    sigla: 'RS'
  },{
    nome: 'Rondônia',
    sigla: 'RO'
  },{
    nome: 'Roraima',
    sigla: 'RR'
  },{
    nome: 'Santa Catarina',
    sigla: 'SC'
  },{
    nome: 'São Paulo',
    sigla: 'SP'
  },{
    nome: 'Sergipe',
    sigla: 'SE'
  },{
    nome: 'Tocantins',
    sigla: 'TO'
  },
]

const tiposDespesas = [
  {
    "cod": "1",
    "sigla": "",
    "nome": "MANUTENÇÃO DE ESCRITÓRIO DE APOIO À ATIVIDADE PARLAMENTAR",
    "descricao": ""
  },
  {
    "cod": "2",
    "sigla": "",
    "nome": "LOCOMOÇÃO, ALIMENTAÇÃO E  HOSPEDAGEM",
    "descricao": ""
  },
  {
    "cod": "3",
    "sigla": "",
    "nome": "COMBUSTÍVEIS E LUBRIFICANTES.",
    "descricao": ""
  },
  {
    "cod": "4",
    "sigla": "",
    "nome": "CONSULTORIAS, PESQUISAS E TRABALHOS TÉCNICOS.",
    "descricao": ""
  },
  {
    "cod": "5",
    "sigla": "",
    "nome": "DIVULGAÇÃO DA ATIVIDADE PARLAMENTAR.",
    "descricao": ""
  },
  {
    "cod": "6",
    "sigla": "",
    "nome": "AQUISIÇÃO DE MATERIAL DE ESCRITÓRIO.",
    "descricao": ""
  },
  {
    "cod": "7",
    "sigla": "",
    "nome": "AQUISIÇÃO OU LOC. DE SOFTWARE; SERV. POSTAIS; ASS.",
    "descricao": ""
  },
  {
    "cod": "8",
    "sigla": "",
    "nome": "SERVIÇO DE SEGURANÇA PRESTADO POR EMPRESA ESPECIALIZADA.",
    "descricao": ""
  },
  {
    "cod": "9",
    "sigla": "",
    "nome": "PASSAGEM AÉREA - REEMBOLSO",
    "descricao": ""
  },
  {
    "cod": "10",
    "sigla": "",
    "nome": "TELEFONIA",
    "descricao": ""
  },
  {
    "cod": "11",
    "sigla": "",
    "nome": "SERVIÇOS POSTAIS",
    "descricao": ""
  },
  {
    "cod": "12",
    "sigla": "",
    "nome": "ASSINATURA DE PUBLICAÇÕES",
    "descricao": ""
  },
  {
    "cod": "13",
    "sigla": "",
    "nome": "FORNECIMENTO DE ALIMENTAÇÃO DO PARLAMENTAR",
    "descricao": ""
  },
  {
    "cod": "14",
    "sigla": "",
    "nome": "HOSPEDAGEM ,EXCETO DO PARLAMENTAR NO DISTRITO FEDERAL.",
    "descricao": ""
  },
  {
    "cod": "15",
    "sigla": "",
    "nome": "LOCAÇÃO DE VEÍCULOS AUTOMOTORES OU FRETAMENTO DE EMBARCAÇÕES ",
    "descricao": ""
  },
  {
    "cod": "119",
    "sigla": "",
    "nome": "LOCAÇÃO OU FRETAMENTO DE AERONAVES",
    "descricao": ""
  },
  {
    "cod": "120",
    "sigla": "",
    "nome": "LOCAÇÃO OU FRETAMENTO DE VEÍCULOS AUTOMOTORES",
    "descricao": ""
  },
  {
    "cod": "121",
    "sigla": "",
    "nome": "LOCAÇÃO OU FRETAMENTO DE EMBARCAÇÕES",
    "descricao": ""
  },
  {
    "cod": "122",
    "sigla": "",
    "nome": "SERVIÇO DE TÁXI, PEDÁGIO E ESTACIONAMENTO",
    "descricao": ""
  },
  {
    "cod": "123",
    "sigla": "",
    "nome": "PASSAGENS TERRESTRES, MARÍTIMAS OU FLUVIAIS",
    "descricao": ""
  },
  {
    "cod": "137",
    "sigla": "",
    "nome": "PARTICIPAÇÃO EM CURSO, PALESTRA OU EVENTO SIMILAR",
    "descricao": ""
  },
  {
    "cod": "145",
    "sigla": "",
    "nome": "AQUISIÇÃO DE TOKENS E CERTIFICADOS DIGITAIS",
    "descricao": ""
  },
  {
    "cod": "998",
    "sigla": "",
    "nome": "PASSAGEM AÉREA - SIGEPA",
    "descricao": ""
  },
  {
    "cod": "999",
    "sigla": "",
    "nome": "PASSAGEM AÉREA - RPA",
    "descricao": ""
  }
]
// Limites mensais da CEAP por estado, recompostos pelo Ato da Mesa nº 244, de 20/02/2026 (IPCA de fev/2023 a dez/2025)
const cotaMensal = {
  AC: 57359.87,
  DF: 41612.55,
  MT: 51439.83,
  RJ: 47267.41,
  SE: 52248.86,
  AL: 53164.36,
  ES: 49160.15,
  PA: 54624.17,
  RN: 55198.09,
  SP: 48727.46,
  AM: 56151.46,
  GO: 46979.73,
  PB: 54402.48,
  RO: 56267.90,
  TO: 51525.80,
  AP: 55929.26,
  MA: 54537.99,
  PE: 53997.81,
  RR: 58474.70,
  BA: 50965.29,
  MG: 47645.91,
  PI: 53195.84,
  RS: 53086.78,
  CE: 54879.34,
  MS: 52707.93,
  PR: 50807.19,
  SC: 51951.42
}

const colors = [
  "#FF5733",
  "#33C1FF",
  "#28A745",
  "#FFC107",
  "#6F42C1",
  "#E83E8C",
  "#20C997",
  "#FD7E14",
  "#343A40",
  "#007BFF",
  "#6610F2",
  "#17A2B8",
  "#DC3545",
  "#6C757D",
  "#F8F9FA",
  "#343A40",
  "#A52A2A",
  "#008080",
  "#FF1493",
  "#7FFF00",
  "#4B0082",
  "#00CED1",
  "#FFD700",
  "#B22222"
]

const verbaDeGabinete = {
  valorMaximo: 165806.07, // Ato da Mesa nº 243/2026
  valorMinimoPorSecretarioParlamentar: 1710.83, // Lei nº 15.349/2026
  valorMaximoPorSecretarioParlamentar: 12979.45,
}

export { estados, tiposDespesas, colors, cotaMensal, verbaDeGabinete }
