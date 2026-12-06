// diagnostico_listas.pb.js
//
// TEMPORÁRIO — diagnóstico da lista vazia em Peças (06/12/2026).
//
// Sintoma: GET /api/collections/content_pieces/records -> 200 com items: [].
// O PocketBase devolve lista vazia com 200 (e não 403) quando a listRule não
// casa, então "vazio" é indistinguível de "sem sessão" visto do navegador.
//
// Este hook grava no log do servidor (origem: hooks) se a requisição chegou
// COM ou SEM autenticação. É a única forma de separar as duas hipóteses.
// REMOVER quando o diagnóstico fechar.

onRecordsListRequest((e) => {
  const colecoes = ['content_pieces', 'channels', 'categories', 'publications', 'decisions']

  const nome = e.collection.name
  if (colecoes.indexOf(nome) === -1) {
    e.next()
    return
  }

  let quem = 'ANONIMO'
  try {
    if (e.auth && e.auth.id) {
      quem = 'AUTH ' + e.auth.id + ' role=' + e.auth.getString('role')
    }
  } catch (err) {
    quem = 'ANONIMO (erro ao ler auth: ' + err + ')'
  }

  let total = -1
  try {
    total = e.result ? e.result.totalItems : -1
  } catch (err) {
    total = -1
  }

  console.log('[diag-lista] ' + nome + ' | ' + quem + ' | totalItems=' + total)

  e.next()
}, 'content_pieces')

onRecordsListRequest((e) => {
  let quem = 'ANONIMO'
  try {
    if (e.auth && e.auth.id) quem = 'AUTH ' + e.auth.id
  } catch (err) {
    quem = 'ANONIMO'
  }
  let total = -1
  try {
    total = e.result ? e.result.totalItems : -1
  } catch (err) {
    total = -1
  }
  console.log('[diag-lista] ' + e.collection.name + ' | ' + quem + ' | totalItems=' + total)
  e.next()
}, 'channels')

onRecordsListRequest((e) => {
  let quem = 'ANONIMO'
  try {
    if (e.auth && e.auth.id) quem = 'AUTH ' + e.auth.id
  } catch (err) {
    quem = 'ANONIMO'
  }
  let total = -1
  try {
    total = e.result ? e.result.totalItems : -1
  } catch (err) {
    total = -1
  }
  console.log('[diag-lista] ' + e.collection.name + ' | ' + quem + ' | totalItems=' + total)
  e.next()
}, 'categories')
