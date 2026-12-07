// SONDA TEMPORÁRIA — substituída em seguida. Só reporta o que chega no upload.
onRecordCreateRequest((e) => {
  const info = e.requestInfo()
  throw new BadRequestError(
    'SONDA | file=' +
      JSON.stringify(e.record.get('file')) +
      ' | uploads=' +
      JSON.stringify(Object.keys(info.uploads || {})) +
      ' | body_keys=' +
      JSON.stringify(Object.keys(info.body || {})) +
      ' | query=' +
      JSON.stringify(info.query || {}),
  )
}, 'media')
