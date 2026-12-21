// Shared by the campaign editor and the read-only Academy examples.
export function models(b) {
  const topic = b === 'R' ? 'le suivi de la couleur sur presse' : 'vos projets d’impression';
  const intro = {
    channel: 'email',
    delay: 0,
    subject: 'Un échange avec {{organisation}}',
    body:
      'Bonjour {{prenom}},\n\nQui pilote ' +
      topic +
      ' chez {{organisation}} ? J’aimerais comprendre vos priorités et les points qui vous font perdre du temps.\n\nAuriez-vous un créneau pour en parler cette semaine ?\n\nL’équipe {{societe}}',
  };
  const invite = {
    channel: 'invite',
    delay: 2,
    subject: '',
    body:
      'Bonjour {{prenom}}, je travaille chez {{societe}}. J’aimerais échanger avec vous sur ' +
      topic +
      ' chez {{organisation}}.',
  };
  const message = {
    channel: 'linkedin',
    delay: 3,
    subject: '',
    body: 'Bonjour {{prenom}}, merci pour la mise en relation. Sur quel sujet votre équipe souhaite-t-elle progresser en priorité cette année ?',
  };
  const follow = {
    channel: 'email',
    delay: 4,
    subject: 'Reprendre contact avec {{organisation}}',
    body:
      'Bonjour {{prenom}},\n\nJe reviens vers vous concernant ' +
      topic +
      '. Est-ce le bon moment pour en discuter ou préférez-vous que je vous recontacte plus tard ?\n\nL’équipe {{societe}}',
  };
  return [
    {
      title: 'Prise de contact',
      info: 'Un e-mail, une invitation, puis une relance.',
      steps: [intro, invite, follow],
    },
    {
      title: 'Conversation LinkedIn',
      info: 'Inviter puis écrire après acceptation.',
      steps: [{ ...invite, delay: 0 }, message],
    },
    {
      title: 'Suivi client',
      info: 'Faire un point par e-mail puis appeler.',
      steps: [
        {
          ...intro,
          subject: 'Un point avec votre équipe',
          body: 'Bonjour {{prenom}},\n\nComment se passe la production chez {{organisation}} ? Avez-vous rencontré un point sur lequel nous pourrions vous aider ?\n\nL’équipe {{societe}}',
        },
        {
          channel: 'call',
          delay: 5,
          subject: '',
          body: 'Demander à {{prenom}} ce qui pourrait être amélioré et convenir de la prochaine étape.',
        },
      ],
    },
    ...(b === 'R' ? [{
      title: 'Relance par e-mail',
      info: 'Deux e-mails à quatre jours d’intervalle. Même responsable pour les deux étapes.',
      steps: [intro, follow],
    }] : []),
  ];
}
