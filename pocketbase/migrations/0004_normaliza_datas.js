migrate(
  (app) => {
    // ---------------------------------------------------------------
    // Normaliza as datas de registro para 12:00 UTC.
    // Motivo: datas gravadas à meia-noite UTC aparecem um dia antes
    // quando lidas em fuso com offset negativo (ex.: America/Sao_Paulo).
    // Meio-dia UTC é seguro para qualquer fuso entre -11 e +12.
    // ---------------------------------------------------------------
    function shift(colName, field) {
      const recs = app.findAllRecords(colName)
      for (let i = 0; i < recs.length; i++) {
        const v = recs[i].get(field)
        if (!v) continue
        const s = String(v)
        if (s.indexOf('T12:00:00') !== -1 || s.indexOf(' 12:00:00') !== -1) continue
        const day = s.slice(0, 10)
        recs[i].set(field, day + ' 12:00:00.000Z')
        app.save(recs[i])
      }
    }

    shift('decisoes', 'data')
    shift('materiais', 'data_prevista')
    shift('ofertas', 'reserva_ate')
    shift('ofertas', 'viagem_ate')
    shift('ofertas', 'usado_em')
  },
  (app) => {
    // sem reversão: a normalização é idempotente e não destrói informação
  },
)
