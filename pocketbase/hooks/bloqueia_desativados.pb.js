// Impede o login de contas desativadas pelo módulo Equipe.
onRecordAuthWithPassword((e) => {
  if (e.record && e.record.getBool('desativado')) {
    throw new BadRequestError('Acesso desativado. Fale com um administrador do Studio.')
  }
  e.next()
}, 'users')
