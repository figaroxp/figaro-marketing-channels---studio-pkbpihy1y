// 0084_enfileira_publicacoes.js
//
// Ponto 2 do plano aprovado pelo Daniel (07/12/2026): "reenviar D2, D4 e D3
// uma vez, para o Supabase ter as três de verdade".
//
// MEDIDO ANTES (sonda da conta de diagnóstico):
//   BF26-PT-D2  publicado  sync_pending=false  synced_at vazio   ← nunca foi
//   BF26-PT-D3  rascunho   sync_pending=false  synced_at 05/12   ← saiu da fila ao reprovar
//   BF26-PT-D4  rascunho   sync_pending=false  synced_at vazio   ← nunca foi
//
// O D3 já foi enviado uma vez (05/12). Reenviar é SEGURO: o Worker usa
// `idempotency_key` como chave única e responde `deduplicated: true` em vez de
// duplicar. Por isso ele também entra — o que interessa agora é a peça estar
// na fila, e a idempotência é do destino.
//
// O D3 está em `rascunho` por decisão do Daniel (é vencida e precisa ser
// atualizada). Enfileirar não muda o status: só garante que, quando ele
// reaprovar, o envio aconteça.

migrate(
  (app) => {
    const problemas = []
    const enfileiradas = []

    let pubs = []
    try {
      pubs = app.findRecordsByFilter('publications', '', 'tracking_code', 50, 0)
    } catch (e) {
      throw new Error('[0084] nao consegui ler publications: ' + e)
    }

    for (const p of pubs) {
      const codigo = p.getString('tracking_code')

      // toda publicação existente é peça real: as 6 cascas vazias saíram na
      // 0068. Se alguma estiver sem texto, ela não deve ir ao Core — e é isso
      // que eu quero saber.
      if (!p.getString('body')) {
        problemas.push(codigo + ' está SEM TEXTO — não enfileirei')
        continue
      }

      if (!p.getString('idempotency_key')) {
        p.set('idempotency_key', 'pb-' + p.id)
      }
      p.set('sync_pending', true)
      app.save(p)
      enfileiradas.push(codigo)
    }

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO
    // ───────────────────────────────────────────────────────────────
    let naFila = []
    try {
      naFila = app.findRecordsByFilter('publications', 'sync_pending = true', '', 50, 0)
    } catch (e) {
      problemas.push('nao consegui reler a fila: ' + e)
    }

    if (naFila.length !== 3) {
      problemas.push('fila tem ' + naFila.length + ' publicacoes, esperava 3')
    }

    for (const p of naFila) {
      if (!p.getString('idempotency_key')) {
        problemas.push(p.getString('tracking_code') + ' na fila SEM idempotency_key')
      }
    }

    // o status NÃO pode ter mudado — enfileirar não aprova nem publica
    for (const p of pubs) {
      const antesEsperado = p.getString('tracking_code') === 'BF26-PT-D2' ? 'publicado' : 'rascunho'
      let atual = null
      try {
        atual = app.findRecordById('publications', p.id).getString('status')
      } catch (e) {
        problemas.push('nao reli ' + p.getString('tracking_code'))
        continue
      }
      if (atual !== antesEsperado) {
        problemas.push(
          p.getString('tracking_code') + ' mudou de status para ' + atual + ' (não devia)',
        )
      }
    }

    if (problemas.length) {
      throw new Error(
        '[0084] enfileiradas=' + enfileiradas.join(',') + ' | ' + problemas.join(' | '),
      )
    }
  },
  (app) => {},
)
