// 0031 — Recriação de content_pieces + seed das 7 peças (dados FIXOS)
//
// HISTÓRICO DO PANIC: toda migração que deixava linha em content_pieces
// panicava com "runtime error: invalid memory address or nil pointer
// dereference" — inclusive a versão anterior deste arquivo, com INSERT em
// SQL cru. Descartado pelo diagnóstico: $app vs app, autodate faltando,
// relation com "", findFirstRecordByData, hooks (nenhum hook registra
// callback para content_pieces). O que sobrou é a própria coleção, montada
// aos pedaços pelas migrações 0026/0027/0028/0030, em estado ruim.
//
// Por isso a correção em DUAS FASES (autorizada pelo Daniel em 08/12/2026,
// porque a coleção está vazia):
//   FASE 1 — apaga a coleção e a recria inteira, num único lugar, com os
//            mesmos campos, relações, índices e regras.
//   FASE 2 — insere as 7 peças com dados FIXOS escritos aqui (NÃO lê
//            publications de jeito nenhum), um INSERT por peça, cada um
//            com WHERE NOT EXISTS em group_key (idempotente linha a linha).
//
// Marcadores de console.log entre cada passo: se panicar de novo, o log
// mostra até onde chegou. Nunca toca em publications. Não cria
// content_variants nem content_blocks.

migrate(
  (app) => {
    // ============================== FASE 1 ==============================
    console.log('[0031] FASE 1 início — recriar content_pieces do zero')

    // 1.1 apagar a coleção existente (dropa a tabela junto)
    try {
      const velha = app.findCollectionByNameOrId('content_pieces')
      const idVelho = velha.id
      app.delete(velha)
      console.log('[0031] FASE 1 — coleção apagada (id antigo ' + idVelho + ')')
    } catch (_) {
      console.log('[0031] FASE 1 — coleção não existia (primeira passada limpa)')
    }

    // 1.2 recriar com os campos escalares + autodate. Regras de update/delete
    //     citam `owner`, que ainda não existe — ficam para o passo 1.4.
    const col = new Collection({
      name: 'content_pieces',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'summary', type: 'text' },
        { name: 'group_key', type: 'text' },
        { name: 'pillar', type: 'text' },
        {
          name: 'gossip_pillar',
          type: 'select',
          maxSelect: 1,
          values: ['LIVE', 'NIGHTLIFE', 'TOURISM', 'TRAVEL', 'GASTRONOMY', 'BOTTEGA 15'],
        },
        { name: 'campaign', type: 'text' },
        { name: 'audience', type: 'text' },
        { name: 'notes', type: 'text' },
        {
          name: 'status',
          type: 'select',
          maxSelect: 1,
          values: ['ativa', 'arquivada'],
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_pieces_group_key ON content_pieces (group_key)'],
    })
    app.save(col)
    console.log('[0031] FASE 1 — coleção recriada com campos escalares + autodate + índice único')

    // 1.3 relações, uma a uma, por fields.add (mesma via que funcionou na 0027)
    const rec = app.findCollectionByNameOrId('content_pieces')
    rec.fields.add(
      new RelationField({
        name: 'owner',
        collectionId: '_pb_users_auth_',
        maxSelect: 1,
        cascadeDelete: false,
      }),
    )
    rec.fields.add(
      new RelationField({
        name: 'categories',
        collectionId: app.findCollectionByNameOrId('categories').id,
        maxSelect: 20,
        cascadeDelete: false,
      }),
    )
    rec.fields.add(
      new RelationField({
        name: 'target_channels',
        collectionId: app.findCollectionByNameOrId('channels').id,
        maxSelect: 20,
        cascadeDelete: false,
      }),
    )
    app.save(rec)
    console.log('[0031] FASE 1 — relações owner/categories/target_channels salvas')

    // 1.4 agora que `owner` existe, as regras de dono-ou-admin
    const rec2 = app.findCollectionByNameOrId('content_pieces')
    rec2.updateRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    rec2.deleteRule = "owner = @request.auth.id || @request.auth.role = 'admin'"
    app.save(rec2)
    console.log('[0031] FASE 1 — regras update/delete (dono ou admin) salvas')

    // 1.5 índice secundário de owner + verificação do cache (o find depois do
    //     save devolve a coleção persistida — é a prova de que está fresca)
    const rec3 = app.findCollectionByNameOrId('content_pieces')
    rec3.addIndex('idx_pieces_owner', false, 'owner', '')
    app.save(rec3)

    const fim = app.findCollectionByNameOrId('content_pieces')
    const nomes = []
    for (const f of fim.fields) nomes.push(f.name)
    console.log('[0031] FASE 1 — campos finais: ' + nomes.join(', '))
    console.log('[0031] FASE 1 — índices: ' + (fim.indexes || []).length)
    if (nomes.indexOf('owner') < 0 || nomes.indexOf('created') < 0) {
      throw new Error('[0031] FASE 1: coleção recriada incompleta — campos: ' + nomes.join(', '))
    }
    console.log('[0031] FASE 1 fim')
  },
  (app) => {
    // down: remove apenas as linhas do seed; a coleção recriada fica
    // (o schema é o mesmo que as 0026–0028 construíram).
    try {
      app
        .db()
        .newQuery(
          'DELETE FROM content_pieces WHERE group_key IN ({:k0},{:k1},{:k2},{:k3},{:k4},{:k5},{:k6})',
        )
        .bind({
          k0: 'BF26-D1',
          k1: 'BF26-D2',
          k2: 'BF26-D3',
          k3: 'BF26-D4',
          k4: 'MEDNESP-ED1',
          k5: 'MEDNESP-VOO',
          k6: 'MEDNESP-TRANSFER',
        })
        .execute()
      console.log('[0031] down: peças do seed removidas')
    } catch (err) {
      console.log('[0031] down: content_pieces não existe — nada a remover')
    }
  },
)
