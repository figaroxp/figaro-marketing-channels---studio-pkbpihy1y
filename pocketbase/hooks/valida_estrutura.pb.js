// SONDA TEMPORÁRIA — vai ser substituída. Só reporta o que chega.
onRecordCreateRequest((e) => {
  const bruto = e.record.get('body_blocks')
  throw new BadRequestError(
    'SONDA | typeof=' +
      typeof bruto +
      ' | isArray=' +
      Array.isArray(bruto) +
      ' | str=' +
      JSON.stringify(bruto).slice(0, 160),
  )
}, 'assets')
