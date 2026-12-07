// valida_midia.pb.js — nenhuma mídia entra sem direitos declarados
//
// FONTE: o modal "Direitos da imagem" do CORE, enviado pelo Daniel em 07/12.
// Função igual → regra igual. O que está aqui é a transcrição do modal, não
// uma política inventada por mim.
//
// O MODAL DO CORE, opção por opção:
//   Própria (Figaro)      "Não exige crédito externo."                 → figaro_commercial
//   Licenciada / comprada "Guarde a licença."                          → licensed
//   Cortesia / press kit  "Cedida pela marca oficial em divulgação."   → press_kit
//   Cortesia do autor     "Autor/artista autorizou por escrito."       → courtesy
//   CC BY                 "Uso comercial com crédito ao autor + link." → CC_BY
//   CC BY-SA              "Crédito + link. Derivados mesma licença."   → CC_BY_SA
//   Domínio público (CC0) "Sem restrições. Crédito recomendado."       → CC0
//
// DAÍ AS REGRAS:
//   1. FOTO é UPLOAD, nunca URL ("para fotos sempre upload sem URL").
//   2. VÍDEO aceita upload OU `video_url`.
//   3. `license_type` obrigatório, só os 7 do Core. CC-BY-NC e CC-BY-ND não
//      entram: a Figaro comercializa experiências (Lei 9.610/98).
//   4. CC_BY / CC_BY_SA exigem `photographer` E `license_ref` (o link que o
//      modal promete). CC0 NÃO exige: crédito é recomendado, não condição.
//      — CORREÇÃO 07/12: eu tinha posto CC0 na mesma lista dos CC BY e
//        barrava domínio público sem fotógrafo. O modal diz o contrário.
//   5. `rights_guaranteed` marcado.
//   6. `ai_generated` exige `ai_tool`.
//
// ARMADILHA MEDIDA: no hook de REQUEST o campo de arquivo NÃO vem como string.
// Vem como OBJETO `{reader, name, originalName, size}` quando há upload, e como
// string vazia `""` quando não há. No UPDATE sem troca, vem o NOME gravado.
//
// Nota (JSVM): lógica inline em cada callback — o deploy recusa função de
// nível superior dentro de callback.

onRecordCreateRequest((e) => {
  const r = e.record
  const kind = r.getString('kind')
  const arquivo = r.get('file')
  const temArquivo = !!arquivo && typeof arquivo === 'object'
  const videoUrl = r.getString('video_url')

  if (kind === 'photo') {
    if (!temArquivo) {
      throw new BadRequestError('Foto precisa de upload do arquivo. Foto por URL não é aceita.')
    }
    if (videoUrl !== '') {
      throw new BadRequestError('`video_url` só vale para vídeo. Foto é sempre upload.')
    }
  } else if (kind === 'video') {
    if (!temArquivo && videoUrl === '') {
      throw new BadRequestError('Vídeo precisa de upload ou de `video_url`.')
    }
  } else {
    throw new BadRequestError('`kind` precisa ser "photo" ou "video".')
  }

  const licenca = r.getString('license_type')
  const LICENCAS = [
    'figaro_commercial',
    'licensed',
    'press_kit',
    'courtesy',
    'CC_BY',
    'CC_BY_SA',
    'CC0',
  ]
  if (licenca === '') {
    throw new BadRequestError(
      'Escolha a origem da imagem antes de enviar. Licenças não comerciais ' +
        '(CC-BY-NC) e sem derivados (CC-BY-ND) não são aceitas: a Figaro ' +
        'comercializa experiências.',
    )
  }
  if (LICENCAS.indexOf(licenca) < 0) {
    throw new BadRequestError('Licença "' + licenca + '" não é aceita. Use: ' + LICENCAS.join(', '))
  }

  // CC BY e CC BY-SA: o modal promete "crédito ao autor + link da licença".
  // Sem fotógrafo ou sem o link, o crédito sai incompleto no site.
  if (licenca === 'CC_BY' || licenca === 'CC_BY_SA') {
    if (r.getString('photographer').trim() === '') {
      throw new BadRequestError(
        'Licença ' +
          licenca +
          ' exige `photographer`: o crédito é "Foto de {autor} — ' +
          licenca.replace('_', ' ') +
          '". Sem o autor, o crédito sai errado.',
      )
    }
    if (r.getString('license_ref').trim() === '') {
      throw new BadRequestError(
        'Licença ' +
          licenca +
          ' exige `license_ref` (o link da licença), como o modal do Core pede.',
      )
    }
  }
  // CC0: "Sem restrições. Crédito recomendado." — recomendado NÃO é exigido.

  if (!r.getBool('rights_guaranteed')) {
    throw new BadRequestError(
      'Marque a confirmação: "Confirmo que possuo autorização escrita ou licença ' +
        'para uso comercial desta mídia pela Figaro XP". Sem isso o Core bloqueia.',
    )
  }

  if (r.getBool('ai_generated') && r.getString('ai_tool').trim() === '') {
    throw new BadRequestError('Mídia gerada ou editada por IA precisa de `ai_tool`.')
  }

  e.next()
}, 'media')

onRecordUpdateRequest((e) => {
  const r = e.record
  const kind = r.getString('kind')
  const arquivo = r.get('file')
  // No UPDATE sem troca de arquivo, `file` chega como o NOME gravado (string).
  const temArquivo =
    (!!arquivo && typeof arquivo === 'object') || (typeof arquivo === 'string' && arquivo !== '')
  const videoUrl = r.getString('video_url')

  if (kind === 'photo') {
    if (!temArquivo) {
      throw new BadRequestError('Foto precisa de upload do arquivo. Foto por URL não é aceita.')
    }
    if (videoUrl !== '') {
      throw new BadRequestError('`video_url` só vale para vídeo. Foto é sempre upload.')
    }
  } else if (kind === 'video') {
    if (!temArquivo && videoUrl === '') {
      throw new BadRequestError('Vídeo precisa de upload ou de `video_url`.')
    }
  } else {
    throw new BadRequestError('`kind` precisa ser "photo" ou "video".')
  }

  const licenca = r.getString('license_type')
  const LICENCAS = [
    'figaro_commercial',
    'licensed',
    'press_kit',
    'courtesy',
    'CC_BY',
    'CC_BY_SA',
    'CC0',
  ]
  if (licenca === '') {
    throw new BadRequestError('Toda mídia precisa de `license_type`.')
  }
  if (LICENCAS.indexOf(licenca) < 0) {
    throw new BadRequestError('Licença "' + licenca + '" não é aceita. Use: ' + LICENCAS.join(', '))
  }

  if (licenca === 'CC_BY' || licenca === 'CC_BY_SA') {
    if (r.getString('photographer').trim() === '') {
      throw new BadRequestError('Licença ' + licenca + ' exige `photographer`.')
    }
    if (r.getString('license_ref').trim() === '') {
      throw new BadRequestError('Licença ' + licenca + ' exige `license_ref` (o link da licença).')
    }
  }
  // CC0: crédito recomendado, não exigido.

  if (!r.getBool('rights_guaranteed')) {
    throw new BadRequestError(
      'Marque a confirmação de direitos. Sem a declaração o Core bloqueia a publicação.',
    )
  }

  if (r.getBool('ai_generated') && r.getString('ai_tool').trim() === '') {
    throw new BadRequestError('Mídia gerada ou editada por IA precisa de `ai_tool`.')
  }

  e.next()
}, 'media')
