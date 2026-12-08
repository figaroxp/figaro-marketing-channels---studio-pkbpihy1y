// 0116_confere_catalogos.js
// Leitura pura: confere que os dois catálogos entraram com as linhas certas.
// `throw` é correto aqui (não grava nada).

migrate(
  (app) => {
    const out = {}
    try {
      const f = app.findRecordsByFilter('post_formats', '', 'sort_order', 200, 0)
      out.formatos_total = f.length
      const porPlataforma = {}
      for (const r of f) {
        const p = r.getString('platform')
        porPlataforma[p] = (porPlataforma[p] || 0) + 1
      }
      out.por_plataforma = porPlataforma
      out.formatos = f.map((r) => r.getString('format_key'))
    } catch (e) {
      out.formatos_erro = String(e)
    }

    try {
      const l = app.findRecordsByFilter('link_targets', '', 'link_key', 200, 0)
      out.links_total = l.length
      out.links = l.map((r) => r.getString('link_key') + ' -> ' + r.getString('url'))
    } catch (e) {
      out.links_erro = String(e)
    }

    throw new Error('[0116] ' + JSON.stringify(out, null, 1))
  },
  (app) => {},
)
