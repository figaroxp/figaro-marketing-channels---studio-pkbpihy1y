// 0104_diag_ofertas.js
//
// Lê as ofertas campo a campo e calcula a validade pelos campos CERTOS.
// Conta temporária, removida na 0105.
//
// CORREÇÃO DO MEU ERRO: eu afirmei "16/16 vencidas" comparando `valid_until`
// com a data de hoje. Só que **`valid_until` está vazio em todas as 16** — e no
// SQLite a string vazia compara ANTES de qualquer data, então `'' < hoje` é
// verdadeiro. Resultado: tudo parecia vencido.
//
// O prazo real de uma oferta são DOIS campos, com significados diferentes:
//   `book_by`      — até quando se pode RESERVAR
//   `travel_until` — até quando se pode VIAJAR (depois de reservar)
// Uma oferta com book_by vencido e travel_until no futuro não é lixo: é a
// oferta que não se vende mais, mas cuja viagem ainda acontece.

migrate(
  (app) => {
    const email = 'diag.ofertas@figaro.invalid'
    const senha = 'DiagOfertas2026!'
    const users = app.findCollectionByNameOrId('users')

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      contas = []
    }
    for (const u of contas) app.delete(u)

    const conta = new Record(users)
    conta.set('email', email)
    conta.set('password', senha)
    conta.set('passwordConfirm', senha)
    conta.set('role', 'membro')
    conta.set('verified', true)
    conta.set('name', 'diag ofertas (apagar)')
    app.save(conta)

    const ofertas = app.findRecordsByFilter('offers', '', '-created', 50, 0)
    const hoje = new Date().toISOString().slice(0, 10)

    const abertas = [] // ainda dá para reservar
    const semPrazo = [] // book_by vazio: prazo desconhecido, NÃO vencido
    const reservaFechadaViagemAberta = [] // não vende mais, mas a viagem existe
    const encerradas = [] // nem reserva nem viagem

    for (const o of ofertas) {
      const book = (o.getString('book_by') || '').slice(0, 10)
      const travel = (o.getString('travel_until') || '').slice(0, 10)
      const nome = o.getString('partner')

      if (book === '') {
        semPrazo.push({ p: nome, status: o.getString('status') })
      } else if (book >= hoje) {
        abertas.push({ p: nome, book_by: book, travel_until: travel })
      } else if (travel !== '' && travel >= hoje) {
        reservaFechadaViagemAberta.push({ p: nome, book_by: book, travel_until: travel })
      } else {
        encerradas.push({ p: nome, book_by: book, travel_until: travel })
      }
    }

    // campos que a tela precisa mostrar e que estão vazios
    let semTitle = 0
    let semExperience = 0
    for (const o of ofertas) {
      if ((o.getString('title') || '').trim() === '') semTitle++
      if (!o.get('experience')) semExperience++
    }

    throw new Error(
      '[0104] HOJE=' +
        hoje +
        ' | total=' +
        ofertas.length +
        ' | AINDA_RESERVAM=' +
        abertas.length +
        JSON.stringify(abertas) +
        ' | SEM_PRAZO=' +
        semPrazo.length +
        JSON.stringify(semPrazo) +
        ' | RESERVA_FECHADA_VIAGEM_ABERTA=' +
        reservaFechadaViagemAberta.length +
        JSON.stringify(reservaFechadaViagemAberta) +
        ' | ENCERRADAS=' +
        encerradas.length +
        ' | sem_title=' +
        semTitle +
        ' | sem_experience=' +
        semExperience,
    )
  },
  (app) => {},
)
