// Migração 0011 — CORRETIVA: restaura o valor original de materiais.pilar
// dos 8 registros, que foi perdido na conversão select→text da migração 0010.
// Fonte dos valores: seed 0003 (6 registros) e a própria observação do
// registro jkwbjvs2ukfr8rw ("Pilar C"). Idempotente: só preenche quando o
// valor está vazio e o registro existe.
migrate(
  (app) => {
    const valores = [
      // Seed 0003 (valores exatos documentados na migração de seed):
      { id: 'ruzjk87yrwxr7y0', pilar: 'D — Oportunidades selecionadas' },
      { id: 'zz91t62b5ssojws', pilar: 'D — Oportunidades selecionadas' },
      { id: '8n1wj4816lq56zy', pilar: 'D — Oportunidades selecionadas' },
      { id: 'r90dgoycmf05r5s', pilar: 'D — Oportunidades selecionadas' },
      { id: 'm5vbqj3u0jlzple', pilar: 'Logística' },
      { id: 'kr6gn38dq4t22i7', pilar: 'Serviço' },
      // Criados em 25/11: a observação do próprio registro declara "Pilar C".
      { id: 'jkwbjvs2ukfr8rw', pilar: 'C — Concierge explica' },
      // Criado em 25/11: oferta de trem (BF D2, objetivo Converter) — mesmo
      // pilar D das demais ofertas. CONFIRMAR com Daniel.
      { id: 'keimp4rnoufls3y', pilar: 'D — Oportunidades selecionadas' },
    ]

    for (const v of valores) {
      let r
      try {
        r = app.findRecordById('materiais', v.id)
      } catch (_) {
        continue // registro não existe nesta cópia do banco — nada a fazer
      }
      if (r.getString('pilar') === '') {
        r.set('pilar', v.pilar)
        app.save(r)
        console.log('materiais.pilar restaurado:', v.id, '→', v.pilar)
      }
    }
  },
  (app) => {
    // down: não desfaz a restauração de dados (os valores originais voltam
    // apenas a ficar vazios se rodado imediatamente após o up).
    const valores = [
      'ruzjk87yrwxr7y0',
      'zz91t62b5ssojws',
      '8n1wj4816lq56zy',
      'r90dgoycmf05r5s',
      'm5vbqj3u0jlzple',
      'kr6gn38dq4t22i7',
      'jkwbjvs2ukfr8rw',
      'keimp4rnoufls3y',
    ]
    for (const id of valores) {
      try {
        const r = app.findRecordById('materiais', id)
        if (r.getString('pilar') !== '') {
          r.set('pilar', '')
          app.save(r)
        }
      } catch (_) {}
    }
  },
)
