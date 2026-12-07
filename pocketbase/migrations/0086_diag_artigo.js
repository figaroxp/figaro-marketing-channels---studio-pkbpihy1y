// 0086_diag_artigo.js
//
// Conta de diagnóstico (removida na 0087) para provar a ponte de ARTIGO pela
// API — que é o caminho real de quem usa o Studio.
//
// ─────────────────────────────────────────────────────────────────────
// O QUE A TENTATIVA ANTERIOR ENSINOU (e por que este arquivo mudou)
// ─────────────────────────────────────────────────────────────────────
// Criei o artigo dentro de uma migração e o `sync_pending` não foi marcado.
// Não é bug do hook: **hook de REQUEST (`onRecordCreateRequest`) só roda em
// chamada de API**. `app.save()` interno passa por cima. Ou seja, a migração
// não é caminho válido para testar esse hook — testar por ali não prova nada
// sobre o comportamento real.
//
// Consequência prática que vale registrar: qualquer seed ou backfill feito por
// migração também não entra na fila sozinho. Se um dia precisarmos semear
// conteúdo que deva ir ao Core, o `sync_pending` tem de ser marcado à mão.
//
// Este arquivo só cria a conta. O teste em si é por HTTP, na sequência.

migrate(
  (app) => {
    const email = 'diag.artigo@figaro.invalid'
    const senha = 'DiagArtigo2026!'
    const users = app.findCollectionByNameOrId('users')

    let existentes = []
    try {
      existentes = app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0)
    } catch (e) {
      existentes = []
    }
    for (const u of existentes) app.delete(u)

    const r = new Record(users)
    r.set('email', email)
    r.set('password', senha)
    r.set('passwordConfirm', senha)
    r.set('role', 'membro')
    r.set('verified', true)
    r.set('name', 'diag artigo (apagar)')
    app.save(r)

    if (app.findRecordsByFilter('users', "email = '" + email + "'", '', 1, 0).length !== 1) {
      throw new Error('[0086] conta nao criada')
    }

    // Limpa o artigo que a tentativa anterior deixou (ela falhou DEPOIS de
    // criar o registro, então ele ficou órfão no banco).
    let orfaos = []
    try {
      orfaos = app.findRecordsByFilter(
        'assets',
        "proposed_slug = 'prova-ponte-apagar-0086'",
        '',
        10,
        0,
      )
    } catch (e) {
      orfaos = []
    }
    for (const a of orfaos) app.delete(a)
  },
  (app) => {},
)
