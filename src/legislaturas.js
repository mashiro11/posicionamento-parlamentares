// Legislaturas da Câmara dos Deputados (cada uma dura 4 anos, começando em 1º de fevereiro)
const legislaturas = [
  { id: 49, inicio: 1991, fim: 1995 },
  { id: 50, inicio: 1995, fim: 1999 },
  { id: 51, inicio: 1999, fim: 2003 },
  { id: 52, inicio: 2003, fim: 2007 },
  { id: 53, inicio: 2007, fim: 2011 },
  { id: 54, inicio: 2011, fim: 2015 },
  { id: 55, inicio: 2015, fim: 2019 },
  { id: 56, inicio: 2019, fim: 2023 },
  { id: 57, inicio: 2023, fim: 2027 },
  { id: 58, inicio: 2027, fim: 2031 },
]

// Calcula a legislatura vigente a partir da data (57ª: fev/2023 a jan/2027)
const legislaturaAtual = (date = new Date()) => {
  const ano = date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear()
  return 57 + Math.floor((ano - 2023) / 4)
}

const getLegislatura = (id) =>
  legislaturas.find((l) => l.id === id) || { id, inicio: 2023 + (id - 57) * 4, fim: 2027 + (id - 57) * 4 }

// Os dados da cota parlamentar (CEAP) na API começam em 2008
const PRIMEIRA_LEGISLATURA_COM_DESPESAS = 53

export { legislaturas, legislaturaAtual, getLegislatura, PRIMEIRA_LEGISLATURA_COM_DESPESAS }
