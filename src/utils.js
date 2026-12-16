const groupListByFieldSumField = (list, fieldName, sumField) => {
    return list.reduce((acc, d) => 
        {
            const found = acc.find(f => f[fieldName] === d[fieldName])
            if(found){
                found.list.push(d)
                if(sumField)
                    found.value += d[sumField]
            }
            else{
                acc.push({[fieldName]: d[fieldName], list: [d], value: (sumField? d[sumField] : 0)})
            }
            return acc 
        }, [])
}

const formater = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    // These options can be used to round to whole numbers.
    //trailingZeroDisplay: 'stripIfInteger'   // This is probably what most people
                                            // want. It will only stop printing
                                            // the fraction when the input
                                            // amount is a round number (int)
                                            // already. If that's not what you
                                            // need, have a look at the options
                                            // below.
    //minimumFractionDigits: 0, // This suffices for whole numbers, but will
                                // print 2500.10 as $2,500.1
    //maximumFractionDigits: 0, // Causes 2500.99 to be printed as $2,501
  });

export { groupListByFieldSumField, formater }

const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
const monthShort = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]

const formatDate = (iso, ano, mes) => {
    if (iso) {
        const d = new Date(iso)
        if (!isNaN(d)) return d.toLocaleDateString('pt-BR')
    }
    return mes && ano ? `${String(mes).padStart(2, '0')}/${ano}` : '-'
}

const formatCnpjCpf = (v) => {
    if (!v) return ''
    const s = String(v).replace(/\D/g, '')
    if (s.length === 14) return s.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
    if (s.length === 11) return s.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
    return v
}

// Critério de ordenação: 'nome', 'total' ou o nome de uma categoria (tipoDespesa)
const valorDoCriterio = (entry, criterio) =>
    criterio === 'total' ? entry.total : ((entry.byCategory && entry.byCategory[criterio]) || 0)

/**
 * Ordena deputados por nome ou por gasto. Deputados cujas despesas ainda não
 * foram totalmente baixadas ficam sempre no fim (em ordem alfabética).
 */
const ordenarDeputados = (lista, getEntry, criterio, direcao) => {
    const sinal = direcao === 'asc' ? 1 : -1
    const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')
    if (criterio === 'nome')
        return lista.slice().sort((a, b) => sinal * porNome(a, b))
    const prontos = []
    const pendentes = []
    lista.forEach((d) => {
        const entry = getEntry(d)
        if (temTotais(entry)) prontos.push({ d, v: valorDoCriterio(entry, criterio) })
        else pendentes.push(d)
    })
    prontos.sort((a, b) => sinal * (a.v - b.v) || porNome(a.d, b.d))
    return [...prontos.map((p) => p.d), ...pendentes.sort(porNome)]
}

export { monthNames, monthShort, formatDate, formatCnpjCpf, valorDoCriterio, ordenarDeputados }

/**
 * A entrada tem totais utilizáveis: já concluída, ou sendo atualizada/detalhada mas com os
 * totais anteriores preservados (manterResumo). Evita que valores conhecidos "sumam" da tela
 * enquanto a API da Câmara responde — ou quando ela falha.
 */
export const temTotais = (e) => !!e && (e.status === 'done' || (!!e.manterResumo && typeof e.total === 'number'))
