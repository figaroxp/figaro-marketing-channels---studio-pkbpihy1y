// 0104_diag_ofertas.js
// Conta temporária para ler as ofertas campo a campo (removida na 0105).
// Existe porque eu afirmei "16/16 vencidas" e o Daniel mostrou que 15/12 não
// pode estar vencido em 08/12. Preciso saber qual campo eu li errado.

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

    // ── relata os campos de data das ofertas DIRETO do banco ───────────
    const ofertas = app.findRecordsByFilter('offers', '', '-created', 50, 0)
    const hoje = new Date().toISOString().slice(0, 10)
    const linhas = []
    for (const o of ofertas) {
      linhas.push({
        id: o.id,
        partner: o.getString('partner'),
        book_by: o.getString('book_by'),
        travel_until: o.getString('travel_until'),
        used_at: o.getString('used_at'),
        status: o.getString('status'),
        created: o.getString('created'),
      })
    }
    const vencidasPorBookBy = linhas.filter(function (l) {
      const d = (l.book_by || '').slice(0, 10)
      return d !== '' && d < hoje
    }).length

    throw new Error(
      '[0104] HOJE=' +
        hoje +
        ' | ofertas=' +
        linhas.length +
        ' | book_by no passado=' +
        vencidasPorBookBy +
        ' | DADOS=' +
        JSON.stringify(linhas),
    )
  },
  (app) => {},
)
