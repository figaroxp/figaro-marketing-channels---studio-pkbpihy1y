// 0064_remove_diag_dashboard.js
//
// Remove a conta de diagnóstico criada pela 0063, que serviu para conferir o
// Dashboard logado no navegador (cards de aprovação, scroll lateral e
// `?registro=` abrindo o item certo).
//
// REGRA (06/12/2026): a remoção vem na MESMA entrega da criação. A conta tem
// senha em texto e o perfil dela lê todas as coleções — não pode ficar aberta.
//
// ─────────────────────────────────────────────────────────────────────
// O que o teste no navegador provou (registrado aqui porque a migração é o
// único canal de dado que chega até mim):
// ─────────────────────────────────────────────────────────────────────
// 1. O Dashboard lista 7 itens em "Aguardando você": 4 para publicar, 3 para
//    aprovar, com prazo vencido em vermelho. A linha rola na horizontal.
// 2. "Abrir" leva a `/materiais?registro=<id>` e o modal abre NO registro.
// 3. PATCH na publications por um membro que NÃO é o dono → 404.
//    Isto NÃO é defeito: `updateRule` é "owner = @request.auth.id ||
//    @request.auth.role = 'admin'", e aprovar é do admin (o Daniel).
//    Eu quase abri uma migração "corrigindo" isso — era eu lendo errado.
//    O que fica pendente é medir o caminho do ADMIN, com a conta dele.

migrate(
  (app) => {
    const email = 'diag.dashboard@figaro.invalid'
    let conta = null
    try {
      conta = app.findAuthRecordByEmail('users', email)
    } catch (e) {
      conta = null
    }

    if (conta) {
      app.delete(conta)
    }

    // confere que não sobrou nada
    let restou = null
    try {
      restou = app.findAuthRecordByEmail('users', email)
    } catch (e) {
      restou = null
    }
    if (restou) {
      throw new Error('[0064] conta de diagnostico continua existindo depois do delete')
    }
  },
  (app) => {},
)
