import axios from 'axios'

const API = 'https://dadosabertos.camara.leg.br/api/v2'

const request = (where, handleData, handleError) => {
  return axios.get(`${API}/${where}`, { headers: { Accept: 'application/json' } })
  .then( response => {
    if(handleData) handleData(response.data.dados, response.data.links)
  })
  .catch( error => {
    console.log('error:', where, error)
    if(handleError) handleError(error)
  })
}

// Versão em Promise: resolve com { dados, links }
const getJson = (where, params) =>
  axios.get(`${API}/${where}`, { params, headers: { Accept: 'application/json' } }).then(r => r.data)

export { request, getJson, API }
