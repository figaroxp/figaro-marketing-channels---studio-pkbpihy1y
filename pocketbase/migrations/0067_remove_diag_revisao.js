// 0067_remove_diag_revisao.js
//
// Remove a conta de diagnóstico da 0066, criada para conferir o painel de
// revisão logado. Regra (06/12): remoção na MESMA entrega da criação.
//
// ─────────────────────────────────────────────────────────────────────
// O que o teste no navegador provou (a migração é o único canal de dado
// que chega até mim):
// ─────────────────────────────────────────────────────────────────────
// 1. A coluna "Realizado em" aparece na lista de Materiais.
// 2. Abrindo o BF26-PT-D4 (rascunho, com corpo): o painel mostra o texto
//    completo, o passo a passo do canal e os botões Aprovar / Não aprovar.
// 3. Abrindo o BF26-EN-D1 (corpo VAZIO): o painel NÃO mente — diz "Esta
//    publicação não tem texto cadastrado" e explica que é o banco, não a
//    tela. Como ele já está `aprovado`, não oferece "Aprovar" de novo, e
//    oferece "Marcar como realizado" + "Não aprovar".
// 4. O passo a passo pega o título do canal ("Figaro XP • Experiences for
//    you" para o EN), não o código.
//
// ─────────────────────────────────────────────────────────────────────
// O QUE FICA PARA A PRÓXIMA RODADA (medido, não suposto)
// ─────────────────────────────────────────────────────────────────────
// 6 das 9 publicações têm `body` VAZIO: BF26-EN-D1, BF26-IT-D1,
// BF26-PT-D1, MEDNESP-ED1, MEDNESP-VOO, MEDNESP-TRANSFER. O Daniel abriu o
// BF D1 EN e viu o modal sem corpo — não era falha de tela. Essas 6 não têm
// texto em lugar nenhum ainda; precisam ser escritas antes de aprovar.
//
// Nenhum `body` foi alterado por mim: não invento conteúdo para preencher
// campo vazio.

migrate(
  (app) => {
    const email = 'diag.revisao@figaro.invalid'
    let conta = null
    try {
      conta = app.findAuthRecordByEmail('users', email)
    } catch (e) {
      conta = null
    }
    if (conta) app.delete(conta)

    let restou = null
    try {
      restou = app.findAuthRecordByEmail('users', email)
    } catch (e) {
      restou = null
    }
    if (restou) {
      throw new Error('[0067] conta de diagnostico continua existindo')
    }
  },
  (app) => {},
)
