// 0065_aprovacao_revisao.js
//
// O CICLO DE APROVAÇÃO PEDIDO PELO DANIEL (06/12/2026).
//
// Hoje o fluxo tem um botão só: "Aprovar". Falta o outro lado — o NÃO
// aprovado, com motivo — e falta separar "aprovei" de "saiu de fato". O
// pedido, nas palavras dele:
//
//   "O que falta é o modal/botão de 'não aprovado' ... No 'não aprovado', eu
//    posso justificar porque não aprovei e volta para a fila de produção para
//    corrigir para quem fez (inclusive o bot) e posso colocar as notas."
//
//   "Para quando aprovo, o sistema deve me apresentar o conteúdo para copiar
//    para que eu possa publicar ou agendar."
//
//   "...duas etapas: aprovado, que libera conteúdo pronto para copiar e
//    colar, com passo a passo completo de como fazer no canal ... e depois
//    que esse processo é feito, seria legal ter uma coluna de realizado."
//
//   "Assim saberemos se temos que diminuir ou aumentar ritmo."
//
// O QUE ENTRA
//
// 1) `approved_by` vira RELAÇÃO com `users` em vez de texto livre —
//    "o aprovado existe (mas como texto livre, o que não é usual e pode
//    poluir o database)". Medido antes: estava VAZIO nas 9 publicações, então
//    não há dado a perder na conversão.
//
// 2) `reviewed_by` + `reviewed_at` — quem decidiu por último, aprovando ou
//    não. Separado de `approved_by` porque um "não aprovado" também tem
//    responsável, e `approved_by` não pode guardar quem rejeitou.
//
// 3) `realized_at` + `realized_by` + `realized_note` — a coluna "realizado"
//    pedida. Não é o mesmo que `published_at`: `published_at` é quando o
//    status virou `publicado` no sistema; `realized_at` é quando a pessoa
//    CONFIRMA que colou e agendou no canal. É essa diferença que dá o
//    controle de fluxo real (o que foi planejado x o que saiu).
//
// 4) `review_note` — a justificativa do não aprovado, e também observação do
//    aprovado. Fica no registro, não no `body`, para não poluir o texto que
//    vai ser copiado.
//
// 5) `revision` (número) — quantas vezes a peça voltou para produção. Serve
//    para o bot saber que é uma correção e não uma peça nova, e para o Daniel
//    ver o que volta sempre.
//
// 6) `scheduled_time` — o pedido "não só com dia, mas com hora sugerida".
//    `scheduled_for` já é um `date` que guarda hora, mas o formulário só
//    mostrava o dia (`datetime-local` não era usado). Aqui entra um campo de
//    texto `HH:MM` explícito, para a hora sugerida ficar visível como hora e
//    não depender do fuso do campo de data.
//
// O QUE *NÃO* ENTRA
//
// - Status novo no select `status`. Os 4 valores atuais
//   (rascunho/aprovado/publicado/descartado) mudam de significado na tela,
//   mas não no banco: "não aprovado" volta para `rascunho`, com o motivo em
//   `review_note` e o contador em `revision`. Criar um 5º status quebraria o
//   hook de sync (`aprovado` → Core) e a lógica que já existe. Regra
//   anti-Frankenstein: aposentar rota antiga, não duplicar caminho.
//
// - Passo a passo de publicação por canal: isso é conteúdo, entra como dado
//   via tela depois (campo `publish_steps` em `channels`), não como estrutura.

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('publications')
    const problemas = []

    // ───────────────────────────────────────────────────────────────
    // 1) approved_by: texto livre → relação com users
    //
    // Medido antes de mexer (sonda 06/12): `approved_by` vazio nas 9
    // publicações. Não há valor a migrar; a troca é segura.
    // ───────────────────────────────────────────────────────────────
    const campoAtual = col.fields.getByName('approved_by')
    if (campoAtual && campoAtual.type() !== 'relation') {
      // guarda de segurança: se APARECEU valor de texto, para e avisa em vez
      // de apagar silenciosamente o nome de quem aprovou.
      let comValor = []
      try {
        comValor = app.findRecordsByFilter('publications', "approved_by != ''", '', 50, 0)
      } catch (e) {
        comValor = []
      }
      if (comValor.length) {
        const lista = []
        for (const r of comValor) {
          lista.push(r.getString('tracking_code') + '=' + r.getString('approved_by'))
        }
        throw new Error(
          '[0065] approved_by tem texto em ' +
            comValor.length +
            ' registro(s): ' +
            lista.join(', ') +
            ' — nao troco por relacao sem o Daniel decidir o que fazer com esses nomes.',
        )
      }
      col.fields.removeByName('approved_by')
      col.fields.add(
        new RelationField({
          name: 'approved_by',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          minSelect: 0,
          cascadeDelete: false,
        }),
      )
    }

    // ───────────────────────────────────────────────────────────────
    // 2) quem decidiu + quando (serve ao aprovado E ao reprovado)
    // ───────────────────────────────────────────────────────────────
    if (!col.fields.getByName('reviewed_by')) {
      col.fields.add(
        new RelationField({
          name: 'reviewed_by',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          minSelect: 0,
          cascadeDelete: false,
        }),
      )
    }
    if (!col.fields.getByName('reviewed_at')) {
      col.fields.add(new DateField({ name: 'reviewed_at' }))
    }

    // ───────────────────────────────────────────────────────────────
    // 3) a justificativa / observação da decisão
    // ───────────────────────────────────────────────────────────────
    if (!col.fields.getByName('review_note')) {
      col.fields.add(new TextField({ name: 'review_note', max: 0 }))
    }

    // ───────────────────────────────────────────────────────────────
    // 4) quantas vezes voltou para produção
    // ───────────────────────────────────────────────────────────────
    if (!col.fields.getByName('revision')) {
      col.fields.add(new NumberField({ name: 'revision', onlyInt: true }))
    }

    // ───────────────────────────────────────────────────────────────
    // 5) hora sugerida de publicação (HH:MM), junto do dia
    // ───────────────────────────────────────────────────────────────
    if (!col.fields.getByName('scheduled_time')) {
      col.fields.add(new TextField({ name: 'scheduled_time', max: 5 }))
    }

    // ───────────────────────────────────────────────────────────────
    // 6) REALIZADO — a confirmação de que saiu no canal
    // ───────────────────────────────────────────────────────────────
    if (!col.fields.getByName('realized_at')) {
      col.fields.add(new DateField({ name: 'realized_at' }))
    }
    if (!col.fields.getByName('realized_by')) {
      col.fields.add(
        new RelationField({
          name: 'realized_by',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          minSelect: 0,
          cascadeDelete: false,
        }),
      )
    }
    if (!col.fields.getByName('realized_note')) {
      col.fields.add(new TextField({ name: 'realized_note', max: 0 }))
    }

    app.save(col)

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO — o que não pegou, grita
    // ───────────────────────────────────────────────────────────────
    const depois = app.findCollectionByNameOrId('publications')

    const precisa = [
      'approved_by',
      'reviewed_by',
      'reviewed_at',
      'review_note',
      'revision',
      'scheduled_time',
      'realized_at',
      'realized_by',
      'realized_note',
    ]
    for (const nome of precisa) {
      if (!depois.fields.getByName(nome)) problemas.push('publications.' + nome + ' ausente')
    }

    const ab = depois.fields.getByName('approved_by')
    if (ab && ab.type() !== 'relation') {
      problemas.push('approved_by continua ' + ab.type() + ' (esperado relation)')
    }

    // read-back: as 9 publicações continuam legíveis e o status segue o mesmo
    let pubs = 0
    try {
      pubs = app.findRecordsByFilter('publications', '', '', 200, 0).length
    } catch (e) {
      throw new Error('[0065] publications ilegivel depois da mudanca: ' + e)
    }
    if (pubs < 9) {
      problemas.push('publications encolheram: ' + pubs + ' (esperado >= 9)')
    }

    const status = depois.fields.getByName('status')
    const valoresStatus = status.values || []
    if (valoresStatus.length !== 4) {
      problemas.push('status mudou de forma inesperada: ' + JSON.stringify(valoresStatus))
    }

    if (problemas.length) {
      throw new Error('[0065] ' + problemas.join(' | '))
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('publications')
    const remover = [
      'reviewed_by',
      'reviewed_at',
      'review_note',
      'revision',
      'scheduled_time',
      'realized_at',
      'realized_by',
      'realized_note',
    ]
    for (const nome of remover) {
      if (col.fields.getByName(nome)) col.fields.removeByName(nome)
    }
    app.save(col)
  },
)
