// valida_midia.pb.js — nenhuma mídia entra sem direitos declarados
//
// FONTE: o DDL de `public.entity_media` do Core, enviado pelo Daniel em 07/12.
// As regras abaixo são TRANSCRIÇÃO das constraints do Core, não política minha:
//
//   entity_media_license_type_chk:
//     license_type in ('copyright','CC_BY','CC_BY_SA','CC0',
//                      'figaro_commercial','guest_consent')
//     → SEIS valores. Antes aqui havia 7, com três que o Core nunca teve
//       (licensed, press_kit, courtesy). Eram invenção minha.
//
//   entity_media_cc_photographer_chk:
//     license_type not in ('CC_BY','CC_BY_SA') or photographer is not null
//     → CC BY / CC BY-SA exigem fotógrafo. CC0 NÃO exige (crédito recomendado).
//
//   entity_media_media_type_chk:
//     media_type in ('image','video','document','audio','embed')
//     → `photo` não existe; foto é `image`.
//
//   license_type é `not null default 'figaro_commercial'` no Core.
//
// MAIS AS REGRAS DE PRODUTO (decisão do Daniel, 07/12)
//   1. IMAGEM é UPLOAD, nunca URL ("para fotos sempre upload sem URL").
//   2. VÍDEO aceita upload OU link; incorporado usa `embed_url`.
//   3. `rights_guaranteed` marcado — sem a declaração o Core bloqueia.
//   4. `ai_generated` exige `ai_tool`.
//
// ARMADILHA MEDIDA: no hook de REQUEST o campo de arquivo NÃO vem como string.
// Vem como OBJETO `{reader, name, originalName, size}` quando há upload e como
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
  const embedUrl = r.getString('embed_url')

  if (kind === 'image') {
    if (!temArquivo) {
      throw new BadRequestError('Imagem precisa de upload do arquivo. Foto por URL não é aceita.')
    }
    if (videoUrl !== '') {
      throw new BadRequestError('`video_url` só vale para vídeo. Imagem é sempre upload.')
    }
  } else if (kind === 'video') {
    if (!temArquivo && videoUrl === '') {
      throw new BadRequestError('Vídeo precisa de upload ou de `video_url`.')
    }
  } else if (kind === 'embed') {
    if (embedUrl === '') {
      throw new BadRequestError('Tipo incorporado precisa de `embed_url` (YouTube, TikTok).')
    }
  } else if (kind === 'document' || kind === 'audio') {
    if (!temArquivo) {
      throw new BadRequestError('Documento e áudio precisam de upload do arquivo.')
    }
  } else {
    throw new BadRequestError(
      '`kind` precisa ser image, video, document, audio ou embed — os mesmos tipos do Core.',
    )
  }

  const licenca = r.getString('license_type')
  const LICENCAS = ['copyright', 'CC_BY', 'CC_BY_SA', 'CC0', 'figaro_commercial', 'guest_consent']
  if (licenca === '') {
    throw new BadRequestError(
      'Escolha a origem da imagem antes de enviar. É o `license_type` do Core: ' +
        LICENCAS.join(', ') +
        '.',
    )
  }
  if (LICENCAS.indexOf(licenca) < 0) {
    throw new BadRequestError(
      'Licença "' + licenca + '" não existe no Core. Use uma destas: ' + LICENCAS.join(', ') + '.',
    )
  }

  // CC BY e CC BY-SA: o CHECK do Core exige fotógrafo. E o crédito do Core é
  // montado com photographer + license_ref, então sem o link ele sai capenga.
  if (licenca === 'CC_BY' || licenca === 'CC_BY_SA') {
    if (r.getString('photographer').trim() === '') {
      throw new BadRequestError(
        'Licença ' +
          licenca +
          ' exige `photographer`: o crédito do Core é "Foto de {autor} — ' +
          licenca.replace('_', ' ') +
          '". Sem o autor, o crédito sai errado.',
      )
    }
    if (r.getString('license_ref').trim() === '') {
      throw new BadRequestError('Licença ' + licenca + ' exige `license_ref` (o link da licença).')
    }
  }
  // CC0: no Core o crédito é recomendado, não condição.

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
  const embedUrl = r.getString('embed_url')

  if (kind === 'image') {
    if (!temArquivo) {
      throw new BadRequestError('Imagem precisa de upload do arquivo. Foto por URL não é aceita.')
    }
    if (videoUrl !== '') {
      throw new BadRequestError('`video_url` só vale para vídeo. Imagem é sempre upload.')
    }
  } else if (kind === 'video') {
    if (!temArquivo && videoUrl === '') {
      throw new BadRequestError('Vídeo precisa de upload ou de `video_url`.')
    }
  } else if (kind === 'embed') {
    if (embedUrl === '') {
      throw new BadRequestError('Tipo incorporado precisa de `embed_url` (YouTube, TikTok).')
    }
  } else if (kind === 'document' || kind === 'audio') {
    if (!temArquivo) {
      throw new BadRequestError('Documento e áudio precisam de upload do arquivo.')
    }
  } else {
    throw new BadRequestError(
      '`kind` precisa ser image, video, document, audio ou embed — os mesmos tipos do Core.',
    )
  }

  const licenca = r.getString('license_type')
  const LICENCAS = ['copyright', 'CC_BY', 'CC_BY_SA', 'CC0', 'figaro_commercial', 'guest_consent']
  if (licenca === '') {
    throw new BadRequestError('Toda mídia precisa de `license_type`.')
  }
  if (LICENCAS.indexOf(licenca) < 0) {
    throw new BadRequestError(
      'Licença "' + licenca + '" não existe no Core. Use: ' + LICENCAS.join(', ') + '.',
    )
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
