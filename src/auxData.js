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
const cotaMensal = {
  AC: 50426.26,
  DF: 36582.46,
  MT: 45221.83,
  RJ: 41553.77,
  SE: 45933.06,
  AL: 46737.90,
  ES: 43217.71,
  PA: 48021.25,
  RN: 48525.79,
  SP: 42837.33,
  AM: 49363.92,
  GO: 41300.86,
  PB: 47826.36,
  RO: 49466.29,
  TO: 45297.41,
  AP: 49168.58,
  MA: 47945.49,
  PE: 47470.60,
  RR: 51406.33,
  BA: 44804.65,
  MG: 41886.51,
  PI: 46765.57,
  RS: 46669.70,
  CE: 48245.57,
  MS: 46336.64,
  PR: 44665.66,
  SC: 45671.58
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
  valorMaximo: 133170.54,
  valorMinimoPorSecretarioParlamentar: 1584.10,
  valorMaximoPorSecretarioParlamentar: 9359.94,
}

export { estados, tiposDespesas, colors, cotaMensal, verbaDeGabinete }
