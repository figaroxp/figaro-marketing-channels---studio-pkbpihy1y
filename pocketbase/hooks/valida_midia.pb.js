// valida_midia.pb.js — nenhuma mídia entra sem direitos declarados
//
// REGRA DO CORE (especificação do Daniel, 07/12/2026):
//   "nenhuma imagem é publicada sem origem e licença declaradas"
//   e, sobre a declaração de responsabilidade:
//   "Se desmarcado, a função mediaBlockers sinaliza a mídia e o Publish
//    Engine bloqueia a publicação."
//
// Este hook aplica a MESMA regra no ponto de gravação do Studio, porque é mais
// barato recusar aqui do que descobrir no Core que a peça não publica.
//
// O QUE ELE GARANTE
//   1. FOTO é UPLOAD, nunca URL (decisão do Daniel: "para fotos sempre upload
//      sem URL"). Foto por link escapa do controle de direitos: o arquivo pode
//      sumir, mudar ou nunca ter sido licenciado.
//   2. VÍDEO aceita upload OU `video_url` — os dois, como ele pediu.
//   3. `license_type` sempre presente, e só os 7 valores do Core. CC-BY-NC e
//      CC-BY-ND NÃO estão na lista: a Figaro comercializa experiências, então
//      licença não-comercial ou sem-derivados é proibida (Lei 9.610/98).
//   4. Licença CC_BY / CC_BY_SA / CC0 exige `photographer` — o crédito do Core
//      é montado com photographer + license, e `credit` sozinho só vale para
//      copyright.
//   5. `rights_guaranteed` tem de estar marcado. Sem a declaração, o Core
//      bloqueia a publicação — e eu prefiro bloquear a gravação.
//   6. `ai_generated` exige `ai_tool`.
//
// O QUE ELE NÃO FAZ: não checa se a imagem tem a dimensão mínima da
// superfície. Isso é conferência editorial (o gabarito está em
// `image_surface_specs` e aparece na tela), não impedimento de gravar um
// rascunho.
//
// Nota (JSVM): lógica inline em cada callback — o deploy recusa função de
// nível superior dentro de callback, e cada callback roda em VM próprio.

onRecordCreateRequest((e) => {
  const r = e.record
  const kind = r.getString('kind')
  const arquivo = r.getString('file')
  const videoUrl = r.getString('video_url')

  // 1 e 2 — foto é upload; vídeo pode ser link
  if (kind === 'photo') {
    if (arquivo === '') {
      throw new BadRequestError(
        'Foto precisa de upload do arquivo (`file`). Foto por URL não é aceita.',
      )
    }
    if (videoUrl !== '') {
      throw new BadRequestError('`video_url` só vale para vídeo. Foto é sempre upload.')
    }
  } else if (kind === 'video') {
    if (arquivo === '' && videoUrl === '') {
      throw new BadRequestError('Vídeo precisa de upload ou de `video_url`.')
    }
  } else {
    throw new BadRequestError('`kind` precisa ser "photo" ou "video".')
  }

  // 3 — licença obrigatória, do conjunto do Core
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
      'Toda mídia precisa de `license_type`. Licenças não comerciais (CC-BY-NC) e ' +
        'sem derivados (CC-BY-ND) não são aceitas: a Figaro comercializa experiências.',
    )
  }
  if (LICENCAS.indexOf(licenca) < 0) {
    throw new BadRequestError('Licença "' + licenca + '" não é aceita. Use: ' + LICENCAS.join(', '))
  }

  // 4 — CC exige fotógrafo
  if (licenca === 'CC_BY' || licenca === 'CC_BY_SA' || licenca === 'CC0') {
    if (r.getString('photographer').trim() === '') {
      throw new BadRequestError(
        'Licença ' +
          licenca +
          ' exige `photographer`. O crédito do Core usa ' +
          'photographer + license; `credit` sozinho só vale para copyright.',
      )
    }
  }

  // 5 — declaração de responsabilidade
  if (!r.getBool('rights_guaranteed')) {
    throw new BadRequestError(
      'Marque `rights_guaranteed`: "Confirmo que possuo autorização escrita ou ' +
        'licença para uso comercial desta imagem pela Figaro XP". Sem isso o Core ' +
        'bloqueia a publicação.',
    )
  }

  // 6 — IA declarada exige ferramenta
  if (r.getBool('ai_generated') && r.getString('ai_tool').trim() === '') {
    throw new BadRequestError('Mídia gerada por IA precisa de `ai_tool`.')
  }

  e.next()
}, 'media')

onRecordUpdateRequest((e) => {
  const r = e.record
  const kind = r.getString('kind')
  const arquivo = r.getString('file')
  const videoUrl = r.getString('video_url')

  if (kind === 'photo') {
    if (arquivo === '') {
      throw new BadRequestError(
        'Foto precisa de upload do arquivo (`file`). Foto por URL não é aceita.',
      )
    }
    if (videoUrl !== '') {
      throw new BadRequestError('`video_url` só vale para vídeo. Foto é sempre upload.')
    }
  } else if (kind === 'video') {
    if (arquivo === '' && videoUrl === '') {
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

  if (licenca === 'CC_BY' || licenca === 'CC_BY_SA' || licenca === 'CC0') {
    if (r.getString('photographer').trim() === '') {
      throw new BadRequestError('Licença ' + licenca + ' exige `photographer`.')
    }
  }

  if (!r.getBool('rights_guaranteed')) {
    throw new BadRequestError(
      'Marque `rights_guaranteed`. Sem a declaração o Core bloqueia a publicação.',
    )
  }

  if (r.getBool('ai_generated') && r.getString('ai_tool').trim() === '') {
    throw new BadRequestError('Mídia gerada por IA precisa de `ai_tool`.')
  }

  e.next()
}, 'media')
