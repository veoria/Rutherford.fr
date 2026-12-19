'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { MemberRole, OrgMember, ResellerClientOrg, Team } from '@/lib/organizations';
import { SiteFooter } from '@/components/site-footer';
import { SiteNav } from '@/components/site-nav';
import { type Locale, useLanguage } from '@/components/language-provider';
import type { AccountType } from '@/data/account-types';
import { AccountSystems, type ClientSystem } from '@/components/account-systems';
import { AccountInstallations, type AccountInstallation, type AccountSite } from '@/components/account-installations';
import { ResellerReport, type ReportData } from '@/components/reseller-report';
import { AccountSubnav } from '@/components/account-subnav';
import { PreviewBar, previewHref, type PreviewContext } from '@/components/account-preview-bar';
import { PressCard, workshopCopy, type WorkshopPress } from '@/components/account-workshop';

export type ResellerClient = {
  name: string;
  country: string | null;
  presses: number;
  eligible: number;
  open: number;
  // Installed base (client_systems) of the linked client org, when known.
  systems?: number;
  updates?: number;
};

type Props = {
  activity?: ReportData | null;
  accountType: AccountType;
  team: Team;
  selfId: string;
  networkResellers: ResellerClientOrg[];
  email: string;
  memberSince: string | null;
  profile: {
    fullName: string | null;
    avatarUrl: string | null;
    country: string | null;
    company: string | null;
    jobTitle: string | null;
  };
  consoleStat: { eligible: number; open: number };
  supportStat: { status: string | null; newMessage: boolean };
  resellerClients: ResellerClient[];
  systems: ClientSystem[];
  installations?: AccountInstallation[];
  sites?: AccountSite[];
  // "Mon atelier" — the client's declared presses (client accounts only).
  presses?: WorkshopPress[];
  // ColorMix (colorloop.ai) signs in with this account: when its files in the
  // 'cmx' bucket were last saved, null when the account has none.
  colormixSavedAt?: string | null;
  // Read-only admin preview ("view as client"): hides every action that would
  // act on the admin's own session (edit profile, sign out, uploads, team mgmt).
  preview?: boolean;
  // Where the preview's « Retour admin » link goes (fiche utilisateur par
  // défaut, ou page organisation quand l'aperçu est ouvert depuis celle-ci).
  previewBack?: string;
};

export type AccountHubProps = Props;

// Accent colour per role (matches the design handoff).
const TONE: Record<AccountType, string> = {
  client: '#1B6FF3',
  reseller: '#1E874B',
  distributor: '#F28B1F',
  team: '#16130F',
};

// Co-brand badge for the X-Rite distributor space.
const PARTNER_BADGE: Record<Locale, string> = {
  en: 'Official X-Rite PANTONE partner',
  fr: 'Partenaire officiel X-Rite PANTONE',
  de: 'Offizieller X-Rite PANTONE Partner',
  it: 'Partner ufficiale X-Rite PANTONE',
  es: 'Partner oficial X-Rite PANTONE',
  pt: 'Parceiro oficial X-Rite PANTONE',
};

// Co-brand badge for reseller partners — their logo is set by the Rutherford
// team in the org back-office and surfaced at the top of their space.
const RESELLER_BADGE: Record<Locale, string> = {
  en: 'Official Rutherford partner',
  fr: 'Partenaire officiel Rutherford',
  de: 'Offizieller Rutherford-Partner',
  it: 'Partner ufficiale Rutherford',
  es: 'Partner oficial Rutherford',
  pt: 'Parceiro oficial Rutherford',
};

// En aperçu, /account/* rendrait l'espace de l'admin connecté : l'atelier et
// le parc ont leurs pages d'aperçu (/admin/users/[id]/preview/*) ; console,
// équipe et support ouvrent la vue admin des données de CE compte.
const PREVIEW_TILES_ADMIN: Record<Locale, string> = {
  en: 'Console, team and support open the matching admin view',
  fr: 'Console, équipe et support ouvrent la vue admin correspondante',
  de: 'Konsole, Team und Support öffnen die entsprechende Admin-Ansicht',
  it: 'Console, team e supporto aprono la vista admin corrispondente',
  es: 'Consola, equipo y soporte abren la vista de administración correspondiente',
  pt: 'Consola, equipa e suporte abrem a vista de administração correspondente',
};

type Copy = {
  eyebrow: string;
  roles: Record<AccountType, string>;
  editProfile: string;
  signOut: string;
  quickAccess: string;
  tiles: {
    consoleT: string; consoleS: string;
    supportT: string; supportS: string;
    teamT: string; teamS: string;
    clientsT: string; clientsS: string;
    networkT: string; networkS: string;
    adminT: string; adminS: string;
  };
  stat: {
    eligible: (n: number) => string;
    open: (n: number) => string;
    supportReply: string;
    supportOpen: string;
    supportAction: string;
    supportNewMsg: string;
    youOnly: string;
    clientsCount: (n: number) => string;
    networkSoon: string;
    backoffice: string;
  };
  manage: {
    teamTitle: string; teamSub: string;
    clientsTitle: string; clientsSub: string;
    networkTitle: string; networkSub: string;
    tabNetwork: (n: number) => string;
    tabClients: (n: number) => string;
    tabTeam: string;
    owner: string;
    inviteMember: string; inviteClient: string; addReseller: string;
    soonTeam: string; soonNetwork: string; clientsEmpty: string;
    pressUnit: (n: number) => string;
    eligibleShort: (n: number) => string;
    openShort: (n: number) => string;
    systemsShort: (n: number) => string;
    updatesShort: (n: number) => string;
    adminTitle: string; adminSub: string; adminCta: string;
    adminTag: string; memberTag: string; invitedTag: string; invitePending: string; inviteSend: string; inviteEmailPh: string;
    remove: string; revoke: string; networkEmpty: string;
  };
  supportH: string;
  supportChat: string; supportChatS: string;
  supportHelp: string; supportHelpS: string;
  supportMail: string; supportMailS: string;
};

const COPY: Record<Locale, Copy> = {
  en: {
    eyebrow: 'Your account',
    roles: { client: 'Client', reseller: 'Reseller', distributor: 'X-Rite distributor', team: 'Rutherford team' },
    editProfile: 'Edit profile', signOut: 'Sign out', quickAccess: 'Quick access',
    tiles: {
      consoleT: 'Console Validation', consoleS: 'Your press validations',
      supportT: 'Support', supportS: 'Help & documentation',
      teamT: 'My team', teamS: 'Manage your operators',
      clientsT: 'My clients', clientsS: 'Printers you follow',
      networkT: 'My network', networkS: 'Partner resellers',
      adminT: 'Admin', adminS: 'Back-office',
    },
    stat: {
      eligible: (n) => `${n} eligible`, open: (n) => `${n} in progress`,
      supportReply: 'Reply within 1 business day', supportOpen: 'Ticket in progress', supportAction: 'Action needed', supportNewMsg: 'New message', youOnly: 'Just you',
      clientsCount: (n) => `${n} client${n === 1 ? '' : 's'}`, networkSoon: 'Coming soon', backoffice: 'Back-office',
    },
    manage: {
      teamTitle: 'My team', teamSub: 'Who can access this account',
      clientsTitle: 'Clients & team', clientsSub: 'Your clients and your team',
      networkTitle: 'Reseller network', networkSub: 'The resellers in your network',
      tabNetwork: (n) => `Network (${n})`, tabClients: (n) => `Clients (${n})`, tabTeam: 'Team', owner: 'Owner',
      inviteMember: 'Invite a member', inviteClient: 'Invite a client', addReseller: 'Add a reseller',
      soonTeam: 'Team invitations are coming soon.', soonNetwork: 'Your network will appear here.', clientsEmpty: 'No client validations yet.',
      pressUnit: (n) => `${n} press${n === 1 ? '' : 'es'}`, eligibleShort: (n) => `${n} eligible`, openShort: (n) => `${n} open`,
      systemsShort: (n) => `${n} system${n === 1 ? '' : 's'}`, updatesShort: (n) => `${n} update${n === 1 ? '' : 's'} pending`,
      adminTitle: 'Back-office', adminSub: 'Rutherford team tools', adminCta: 'Open admin',
      adminTag: 'Admin', memberTag: 'Member', invitedTag: 'Invited', invitePending: 'Invitation sent', inviteSend: 'Send invite', inviteEmailPh: 'name@company.com',
      remove: 'Remove', revoke: 'Revoke', networkEmpty: 'No resellers in your network yet.',
    },
    supportH: 'Support',
    supportChat: 'Chat with support', supportChatS: 'Reply within one business day',
    supportHelp: 'Help center', supportHelpS: 'Product guides & docs',
    supportMail: 'Email us', supportMailS: 'contact@rutherford.fr',
  },
  fr: {
    eyebrow: 'Votre compte',
    roles: { client: 'Client', reseller: 'Revendeur', distributor: 'Distributeur X-Rite', team: 'Équipe Rutherford' },
    editProfile: 'Modifier le profil', signOut: 'Se déconnecter', quickAccess: 'Accès rapide',
    tiles: {
      consoleT: 'Console Validation', consoleS: 'Vos validations de presse',
      supportT: 'Support', supportS: 'Aide & documentation',
      teamT: 'Mon équipe', teamS: 'Gérez vos opérateurs',
      clientsT: 'Mes clients', clientsS: 'Imprimeurs que vous suivez',
      networkT: 'Mon réseau', networkS: 'Revendeurs partenaires',
      adminT: 'Admin', adminS: 'Back-office',
    },
    stat: {
      eligible: (n) => `${n} éligible${n === 1 ? '' : 's'}`, open: (n) => `${n} en cours`,
      supportReply: 'Réponse < 1 j ouvré', supportOpen: 'Ticket en cours', supportAction: 'Action requise', supportNewMsg: 'Nouveau message', youOnly: 'Vous uniquement',
      clientsCount: (n) => `${n} client${n === 1 ? '' : 's'}`, networkSoon: 'Bientôt', backoffice: 'Back-office',
    },
    manage: {
      teamTitle: 'Mon équipe', teamSub: 'Qui peut accéder à ce compte',
      clientsTitle: 'Clients & équipe', clientsSub: 'Vos clients et votre équipe',
      networkTitle: 'Réseau revendeurs', networkSub: 'Les revendeurs de votre réseau',
      tabNetwork: (n) => `Réseau (${n})`, tabClients: (n) => `Clients (${n})`, tabTeam: 'Équipe', owner: 'Propriétaire',
      inviteMember: 'Inviter un membre', inviteClient: 'Inviter un client', addReseller: 'Ajouter un revendeur',
      soonTeam: 'Les invitations d’équipe arrivent bientôt.', soonNetwork: 'Votre réseau apparaîtra ici.', clientsEmpty: 'Aucune validation client pour l’instant.',
      pressUnit: (n) => `${n} presse${n === 1 ? '' : 's'}`, eligibleShort: (n) => `${n} éligible${n === 1 ? '' : 's'}`, openShort: (n) => `${n} en cours`,
      systemsShort: (n) => `${n} système${n === 1 ? '' : 's'}`, updatesShort: (n) => `${n} mise${n === 1 ? '' : 's'} à jour en attente`,
      adminTitle: 'Back-office', adminSub: 'Outils de l’équipe Rutherford', adminCta: 'Ouvrir l’admin',
      adminTag: 'Admin', memberTag: 'Membre', invitedTag: 'Invité', invitePending: 'Invitation envoyée', inviteSend: 'Envoyer l’invitation', inviteEmailPh: 'nom@entreprise.com',
      remove: 'Retirer', revoke: 'Révoquer', networkEmpty: 'Aucun revendeur dans votre réseau pour l’instant.',
    },
    supportH: 'Support',
    supportChat: 'Discuter avec le support', supportChatS: 'Réponse en moins d’un jour ouvré',
    supportHelp: 'Centre d’aide', supportHelpS: 'Guides & documentation produit',
    supportMail: 'Nous écrire', supportMailS: 'contact@rutherford.fr',
  },
  de: {
    eyebrow: 'Ihr Konto',
    roles: { client: 'Kunde', reseller: 'Wiederverkäufer', distributor: 'X-Rite-Distributor', team: 'Rutherford-Team' },
    editProfile: 'Profil bearbeiten', signOut: 'Abmelden', quickAccess: 'Schnellzugriff',
    tiles: {
      consoleT: 'Console Validation', consoleS: 'Ihre Maschinen-Validierungen',
      supportT: 'Support', supportS: 'Hilfe & Dokumentation',
      teamT: 'Mein Team', teamS: 'Verwalten Sie Ihre Bediener',
      clientsT: 'Meine Kunden', clientsS: 'Druckereien, die Sie betreuen',
      networkT: 'Mein Netzwerk', networkS: 'Partner-Wiederverkäufer',
      adminT: 'Admin', adminS: 'Back-office',
    },
    stat: {
      eligible: (n) => `${n} geeignet`, open: (n) => `${n} laufend`,
      supportReply: 'Antwort < 1 Werktag', supportOpen: 'Ticket in Bearbeitung', supportAction: 'Aktion erforderlich', supportNewMsg: 'Neue Nachricht', youOnly: 'Nur Sie',
      clientsCount: (n) => `${n} Kunde${n === 1 ? '' : 'n'}`, networkSoon: 'Demnächst', backoffice: 'Back-office',
    },
    manage: {
      teamTitle: 'Mein Team', teamSub: 'Wer auf dieses Konto zugreifen kann',
      clientsTitle: 'Kunden & Team', clientsSub: 'Ihre Kunden und Ihr Team',
      networkTitle: 'Wiederverkäufer-Netzwerk', networkSub: 'Die Wiederverkäufer in Ihrem Netzwerk',
      tabNetwork: (n) => `Netzwerk (${n})`, tabClients: (n) => `Kunden (${n})`, tabTeam: 'Team', owner: 'Inhaber',
      inviteMember: 'Mitglied einladen', inviteClient: 'Kunde einladen', addReseller: 'Wiederverkäufer hinzufügen',
      soonTeam: 'Team-Einladungen folgen in Kürze.', soonNetwork: 'Ihr Netzwerk erscheint hier.', clientsEmpty: 'Noch keine Kunden-Validierungen.',
      pressUnit: (n) => `${n} Maschine${n === 1 ? '' : 'n'}`, eligibleShort: (n) => `${n} geeignet`, openShort: (n) => `${n} offen`,
      systemsShort: (n) => `${n} System${n === 1 ? '' : 'e'}`, updatesShort: (n) => `${n} Update${n === 1 ? '' : 's'} ausstehend`,
      adminTitle: 'Back-office', adminSub: 'Werkzeuge des Rutherford-Teams', adminCta: 'Admin öffnen',
      adminTag: 'Admin', memberTag: 'Mitglied', invitedTag: 'Eingeladen', invitePending: 'Einladung gesendet', inviteSend: 'Einladung senden', inviteEmailPh: 'name@firma.com',
      remove: 'Entfernen', revoke: 'Zurückziehen', networkEmpty: 'Noch keine Wiederverkäufer in Ihrem Netzwerk.',
    },
    supportH: 'Support',
    supportChat: 'Mit dem Support chatten', supportChatS: 'Antwort < 1 Werktag',
    supportHelp: 'Hilfecenter', supportHelpS: 'Produktanleitungen & Doku',
    supportMail: 'Schreiben Sie uns', supportMailS: 'contact@rutherford.fr',
  },
  it: {
    eyebrow: 'Il suo account',
    roles: { client: 'Cliente', reseller: 'Rivenditore', distributor: 'Distributore X-Rite', team: 'Team Rutherford' },
    editProfile: 'Modifica profilo', signOut: 'Esci', quickAccess: 'Accesso rapido',
    tiles: {
      consoleT: 'Console Validation', consoleS: 'Le sue validazioni di macchina',
      supportT: 'Support', supportS: 'Aiuto & documentazione',
      teamT: 'Il mio team', teamS: 'Gestisca i suoi operatori',
      clientsT: 'I miei clienti', clientsS: 'Stampatori che segue',
      networkT: 'La mia rete', networkS: 'Rivenditori partner',
      adminT: 'Admin', adminS: 'Back-office',
    },
    stat: {
      eligible: (n) => `${n} idonee`, open: (n) => `${n} in corso`,
      supportReply: 'Risposta < 1 g lavorativo', supportOpen: 'Ticket in corso', supportAction: 'Azione richiesta', supportNewMsg: 'Nuovo messaggio', youOnly: 'Solo lei',
      clientsCount: (n) => `${n} client${n === 1 ? 'e' : 'i'}`, networkSoon: 'Presto', backoffice: 'Back-office',
    },
    manage: {
      teamTitle: 'Il mio team', teamSub: 'Chi può accedere a questo account',
      clientsTitle: 'Clienti & team', clientsSub: 'I suoi clienti e il suo team',
      networkTitle: 'Rete rivenditori', networkSub: 'I rivenditori della sua rete',
      tabNetwork: (n) => `Rete (${n})`, tabClients: (n) => `Clienti (${n})`, tabTeam: 'Team', owner: 'Proprietario',
      inviteMember: 'Invita un membro', inviteClient: 'Invita un cliente', addReseller: 'Aggiungi un rivenditore',
      soonTeam: 'Gli inviti al team arrivano presto.', soonNetwork: 'La sua rete apparirà qui.', clientsEmpty: 'Nessuna validazione cliente per ora.',
      pressUnit: (n) => `${n} macchin${n === 1 ? 'a' : 'e'}`, eligibleShort: (n) => `${n} idonee`, openShort: (n) => `${n} in corso`,
      systemsShort: (n) => `${n} sistem${n === 1 ? 'a' : 'i'}`, updatesShort: (n) => `${n} aggiornament${n === 1 ? 'o' : 'i'} in attesa`,
      adminTitle: 'Back-office', adminSub: 'Strumenti del team Rutherford', adminCta: 'Apri admin',
      adminTag: 'Admin', memberTag: 'Membro', invitedTag: 'Invitato', invitePending: 'Invito inviato', inviteSend: 'Invia invito', inviteEmailPh: 'nome@azienda.com',
      remove: 'Rimuovi', revoke: 'Revoca', networkEmpty: 'Ancora nessun rivenditore nella sua rete.',
    },
    supportH: 'Support',
    supportChat: 'Chatta con il supporto', supportChatS: 'Risposta entro 1 g lavorativo',
    supportHelp: 'Centro assistenza', supportHelpS: 'Guide & documentazione',
    supportMail: 'Scrivici', supportMailS: 'contact@rutherford.fr',
  },
  es: {
    eyebrow: 'Su cuenta',
    roles: { client: 'Cliente', reseller: 'Revendedor', distributor: 'Distribuidor X-Rite', team: 'Equipo Rutherford' },
    editProfile: 'Editar perfil', signOut: 'Cerrar sesión', quickAccess: 'Acceso rápido',
    tiles: {
      consoleT: 'Console Validation', consoleS: 'Sus validaciones de prensa',
      supportT: 'Support', supportS: 'Ayuda & documentación',
      teamT: 'Mi equipo', teamS: 'Gestione sus operadores',
      clientsT: 'Mis clientes', clientsS: 'Impresores que sigue',
      networkT: 'Mi red', networkS: 'Revendedores asociados',
      adminT: 'Admin', adminS: 'Back-office',
    },
    stat: {
      eligible: (n) => `${n} aptas`, open: (n) => `${n} en curso`,
      supportReply: 'Respuesta < 1 día hábil', supportOpen: 'Ticket en curso', supportAction: 'Acción requerida', supportNewMsg: 'Nuevo mensaje', youOnly: 'Solo usted',
      clientsCount: (n) => `${n} cliente${n === 1 ? '' : 's'}`, networkSoon: 'Pronto', backoffice: 'Back-office',
    },
    manage: {
      teamTitle: 'Mi equipo', teamSub: 'Quién puede acceder a esta cuenta',
      clientsTitle: 'Clientes & equipo', clientsSub: 'Sus clientes y su equipo',
      networkTitle: 'Red de revendedores', networkSub: 'Los revendedores de su red',
      tabNetwork: (n) => `Red (${n})`, tabClients: (n) => `Clientes (${n})`, tabTeam: 'Equipo', owner: 'Propietario',
      inviteMember: 'Invitar a un miembro', inviteClient: 'Invitar a un cliente', addReseller: 'Añadir un revendedor',
      soonTeam: 'Las invitaciones de equipo llegan pronto.', soonNetwork: 'Su red aparecerá aquí.', clientsEmpty: 'Aún no hay validaciones de clientes.',
      pressUnit: (n) => `${n} prensa${n === 1 ? '' : 's'}`, eligibleShort: (n) => `${n} aptas`, openShort: (n) => `${n} en curso`,
      systemsShort: (n) => `${n} sistema${n === 1 ? '' : 's'}`, updatesShort: (n) => `${n} actualizaci${n === 1 ? 'ón' : 'ones'} pendiente${n === 1 ? '' : 's'}`,
      adminTitle: 'Back-office', adminSub: 'Herramientas del equipo Rutherford', adminCta: 'Abrir admin',
      adminTag: 'Admin', memberTag: 'Miembro', invitedTag: 'Invitado', invitePending: 'Invitación enviada', inviteSend: 'Enviar invitación', inviteEmailPh: 'nombre@empresa.com',
      remove: 'Quitar', revoke: 'Revocar', networkEmpty: 'Aún no hay revendedores en su red.',
    },
    supportH: 'Support',
    supportChat: 'Chatear con soporte', supportChatS: 'Respuesta en menos de 1 día hábil',
    supportHelp: 'Centro de ayuda', supportHelpS: 'Guías & documentación',
    supportMail: 'Escríbanos', supportMailS: 'contact@rutherford.fr',
  },
  pt: {
    eyebrow: 'A sua conta',
    roles: { client: 'Cliente', reseller: 'Revendedor', distributor: 'Distribuidor X-Rite', team: 'Equipa Rutherford' },
    editProfile: 'Editar perfil', signOut: 'Terminar sessão', quickAccess: 'Acesso rápido',
    tiles: {
      consoleT: 'Console Validation', consoleS: 'As suas validações de máquina',
      supportT: 'Support', supportS: 'Ajuda & documentação',
      teamT: 'A minha equipa', teamS: 'Faça a gestão dos seus operadores',
      clientsT: 'Os meus clientes', clientsS: 'Impressores que acompanha',
      networkT: 'A minha rede', networkS: 'Revendedores parceiros',
      adminT: 'Admin', adminS: 'Back-office',
    },
    stat: {
      eligible: (n) => `${n} elegíve${n === 1 ? 'l' : 'is'}`, open: (n) => `${n} em curso`,
      supportReply: 'Resposta < 1 dia útil', supportOpen: 'Ticket em curso', supportAction: 'Ação necessária', supportNewMsg: 'Nova mensagem', youOnly: 'Apenas você',
      clientsCount: (n) => `${n} cliente${n === 1 ? '' : 's'}`, networkSoon: 'Em breve', backoffice: 'Back-office',
    },
    manage: {
      teamTitle: 'A minha equipa', teamSub: 'Quem pode aceder a esta conta',
      clientsTitle: 'Clientes & equipa', clientsSub: 'Os seus clientes e a sua equipa',
      networkTitle: 'Rede de revendedores', networkSub: 'Os revendedores da sua rede',
      tabNetwork: (n) => `Rede (${n})`, tabClients: (n) => `Clientes (${n})`, tabTeam: 'Equipa', owner: 'Proprietário',
      inviteMember: 'Convidar um membro', inviteClient: 'Convidar um cliente', addReseller: 'Adicionar um revendedor',
      soonTeam: 'Os convites de equipa chegam em breve.', soonNetwork: 'A sua rede aparecerá aqui.', clientsEmpty: 'Ainda não há validações de clientes.',
      pressUnit: (n) => `${n} máquina${n === 1 ? '' : 's'}`, eligibleShort: (n) => `${n} elegíve${n === 1 ? 'l' : 'is'}`, openShort: (n) => `${n} em curso`,
      systemsShort: (n) => `${n} sistema${n === 1 ? '' : 's'}`, updatesShort: (n) => `${n} atualizaç${n === 1 ? 'ão' : 'ões'} pendente${n === 1 ? '' : 's'}`,
      adminTitle: 'Back-office', adminSub: 'Ferramentas da equipa Rutherford', adminCta: 'Abrir admin',
      adminTag: 'Admin', memberTag: 'Membro', invitedTag: 'Convidado', invitePending: 'Convite enviado', inviteSend: 'Enviar convite', inviteEmailPh: 'nome@empresa.com',
      remove: 'Remover', revoke: 'Revogar', networkEmpty: 'Ainda não há revendedores na sua rede.',
    },
    supportH: 'Support',
    supportChat: 'Falar com o support', supportChatS: 'Resposta em menos de 1 dia útil',
    supportHelp: 'Centro de ajuda', supportHelpS: 'Guias & documentação',
    supportMail: 'Escreva-nos', supportMailS: 'contact@rutherford.fr',
  },
};

// "À faire maintenant" hero copy — the single most important action.
const HERO: Record<
  Locale,
  {
    eyebrow: string;
    eligibleTitle: (n: number) => string; eligibleSub: string; eligibleCta: string;
    supportTitle: string; supportSub: string; supportCta: string;
    okTitle: string;
    remSupportT: string; remSupportS: string; remUpdateT: string;
  }
> = {
  en: {
    eyebrow: 'To do now',
    eligibleTitle: (n) => `${n} press${n === 1 ? ' is' : 'es are'} eligible to connect`,
    eligibleSub: 'Connect them to enable closed-loop color control and cut makeready waste from the next run.',
    eligibleCta: 'Connect my presses',
    supportTitle: 'Our team has replied to your ticket', supportSub: 'Pick up the conversation and keep your request moving.', supportCta: 'Open support',
    okTitle: 'You’re all set',
    remSupportT: 'Support ticket', remSupportS: 'A reply is waiting for you', remUpdateT: 'Update available',
  },
  fr: {
    eyebrow: 'À faire maintenant',
    eligibleTitle: (n) => `${n} presse${n === 1 ? '' : 's'} éligible${n === 1 ? '' : 's'} à la connexion`,
    eligibleSub: 'Connectez-les pour activer le contrôle couleur closed-loop et réduire la gâche au calage dès la prochaine série.',
    eligibleCta: 'Connecter mes presses',
    supportTitle: 'Notre équipe a répondu à votre ticket', supportSub: 'Reprenez la conversation pour faire avancer votre demande.', supportCta: 'Ouvrir le support',
    okTitle: 'Tout est à jour',
    remSupportT: 'Ticket de support', remSupportS: 'Une réponse vous attend', remUpdateT: 'Mise à jour disponible',
  },
  de: {
    eyebrow: 'Jetzt zu erledigen',
    eligibleTitle: (n) => `${n} ${n === 1 ? 'Maschine ist' : 'Maschinen sind'} verbindungsbereit`,
    eligibleSub: 'Verbinden Sie sie für die Closed-Loop-Farbregelung und weniger Makulatur beim Einrichten ab dem nächsten Auftrag.',
    eligibleCta: 'Maschinen verbinden',
    supportTitle: 'Unser Team hat auf Ihr Ticket geantwortet', supportSub: 'Setzen Sie das Gespräch fort und bringen Sie Ihre Anfrage voran.', supportCta: 'Support öffnen',
    okTitle: 'Alles erledigt',
    remSupportT: 'Support-Ticket', remSupportS: 'Eine Antwort wartet auf Sie', remUpdateT: 'Update verfügbar',
  },
  it: {
    eyebrow: 'Da fare ora',
    eligibleTitle: (n) => `${n} macchin${n === 1 ? 'a idonea' : 'e idonee'} alla connessione`,
    eligibleSub: 'Le colleghi per attivare il controllo colore closed-loop e ridurre lo scarto di avviamento dalla prossima tiratura.',
    eligibleCta: 'Collega le mie macchine',
    supportTitle: 'Il nostro team ha risposto al suo ticket', supportSub: 'Riprenda la conversazione e faccia avanzare la sua richiesta.', supportCta: 'Apri il supporto',
    okTitle: 'Tutto in regola',
    remSupportT: 'Ticket di supporto', remSupportS: 'Una risposta la aspetta', remUpdateT: 'Aggiornamento disponibile',
  },
  es: {
    eyebrow: 'Por hacer ahora',
    eligibleTitle: (n) => `${n} prensa${n === 1 ? '' : 's'} apta${n === 1 ? '' : 's'} para conexión`,
    eligibleSub: 'Conéctelas para activar el control del color closed-loop y reducir el desperdicio de puesta a punto desde la próxima tirada.',
    eligibleCta: 'Conectar mis prensas',
    supportTitle: 'Nuestro equipo respondió a su ticket', supportSub: 'Retome la conversación y haga avanzar su solicitud.', supportCta: 'Abrir soporte',
    okTitle: 'Todo al día',
    remSupportT: 'Ticket de soporte', remSupportS: 'Una respuesta le espera', remUpdateT: 'Actualización disponible',
  },
  pt: {
    eyebrow: 'A fazer agora',
    eligibleTitle: (n) => `${n} máquina${n === 1 ? '' : 's'} elegíve${n === 1 ? 'l' : 'is'} para ligação`,
    eligibleSub: 'Ligue-as para ativar o controlo de cor closed-loop e reduzir o desperdício na preparação já na próxima tiragem.',
    eligibleCta: 'Ligar as minhas máquinas',
    supportTitle: 'A nossa equipa respondeu ao seu ticket', supportSub: 'Retome a conversa e faça avançar o seu pedido.', supportCta: 'Abrir o support',
    okTitle: 'Está tudo em dia',
    remSupportT: 'Ticket de support', remSupportS: 'Uma resposta aguarda-o', remUpdateT: 'Atualização disponível',
  },
};

// "Mon atelier" on the hub: the tile, the section and the next-step banner
// that sends a client to declare their presses.
const ATELIER: Record<
  Locale,
  {
    tileS: string;
    heading: string;
    note: string;
    manage: string;
    more: (n: number) => string;
    emptyTitle: string;
    emptySub: string;
    emptyCta: string;
    okSubClient: string;
    okCtaClient: string;
    okSubPartner: string;
    okCtaPartner: string;
  }
> = {
  en: {
    tileS: 'Your presses and plants',
    heading: 'My pressroom',
    note: 'The presses you declared, by plant',
    manage: 'Manage my pressroom',
    more: (n) => `+ ${n} more`,
    emptyTitle: 'Describe your pressroom',
    emptySub: 'Add your presses and plants: our team prepares validations, quotes and support from them.',
    emptyCta: 'Add my presses',
    okSubClient: 'Keep your pressroom up to date or request a console validation.',
    okCtaClient: 'Open my pressroom',
    okSubPartner: 'Request a console validation for one of your clients.',
    okCtaPartner: 'Request a validation',
  },
  fr: {
    tileS: 'Vos presses et vos sites',
    heading: 'Mon atelier',
    note: 'Les presses que vous avez déclarées, par site',
    manage: 'Gérer mon atelier',
    more: (n) => `+ ${n} autre${n === 1 ? '' : 's'}`,
    emptyTitle: 'Décrivez votre atelier',
    emptySub: 'Ajoutez vos presses et vos sites : notre équipe s’en sert pour préparer validations, devis et support.',
    emptyCta: 'Ajouter mes presses',
    okSubClient: 'Tenez votre atelier à jour ou demandez une validation console.',
    okCtaClient: 'Ouvrir mon atelier',
    okSubPartner: 'Demandez une validation console pour l’un de vos clients.',
    okCtaPartner: 'Demander une validation',
  },
  de: {
    tileS: 'Ihre Druckmaschinen und Werke',
    heading: 'Meine Druckerei',
    note: 'Ihre erfassten Druckmaschinen, nach Werk',
    manage: 'Druckerei verwalten',
    more: (n) => `+ ${n} weitere`,
    emptyTitle: 'Beschreiben Sie Ihre Druckerei',
    emptySub: 'Erfassen Sie Ihre Druckmaschinen und Werke: Unser Team bereitet damit Validierungen, Angebote und Support vor.',
    emptyCta: 'Druckmaschinen erfassen',
    okSubClient: 'Halten Sie Ihre Druckerei aktuell oder fordern Sie eine Konsolenvalidierung an.',
    okCtaClient: 'Druckerei öffnen',
    okSubPartner: 'Fordern Sie eine Konsolenvalidierung für einen Ihrer Kunden an.',
    okCtaPartner: 'Validierung anfragen',
  },
  it: {
    tileS: 'Le Sue macchine e stabilimenti',
    heading: 'La mia sala stampa',
    note: 'Le macchine dichiarate, per stabilimento',
    manage: 'Gestisci la sala stampa',
    more: (n) => `+ altr${n === 1 ? 'a' : 'e'} ${n}`,
    emptyTitle: 'Descriva la Sua sala stampa',
    emptySub: 'Aggiunga macchine e stabilimenti: il nostro team li usa per preparare validazioni, preventivi e supporto.',
    emptyCta: 'Aggiungi le mie macchine',
    okSubClient: 'Mantenga aggiornata la sala stampa o richieda una validazione console.',
    okCtaClient: 'Apri la sala stampa',
    okSubPartner: 'Richieda una validazione console per uno dei Suoi clienti.',
    okCtaPartner: 'Richiedi una validazione',
  },
  es: {
    tileS: 'Sus prensas y plantas',
    heading: 'Mi sala de prensa',
    note: 'Las prensas que ha declarado, por planta',
    manage: 'Gestionar mi sala de prensa',
    more: (n) => `+ ${n} más`,
    emptyTitle: 'Describa su sala de prensa',
    emptySub: 'Añada sus prensas y plantas: nuestro equipo las usa para preparar validaciones, presupuestos y soporte.',
    emptyCta: 'Añadir mis prensas',
    okSubClient: 'Mantenga su sala de prensa al día o solicite una validación de consola.',
    okCtaClient: 'Abrir mi sala de prensa',
    okSubPartner: 'Solicite una validación de consola para uno de sus clientes.',
    okCtaPartner: 'Solicitar una validación',
  },
  pt: {
    tileS: 'As suas máquinas e fábricas',
    heading: 'A minha sala de impressão',
    note: 'As máquinas que declarou, por fábrica',
    manage: 'Gerir a sala de impressão',
    more: (n) => `+ ${n} outra${n === 1 ? '' : 's'}`,
    emptyTitle: 'Descreva a sua sala de impressão',
    emptySub: 'Adicione as suas máquinas e fábricas: a nossa equipa usa-as para preparar validações, orçamentos e suporte.',
    emptyCta: 'Adicionar as minhas máquinas',
    okSubClient: 'Mantenha a sua sala de impressão atualizada ou peça uma validação de consola.',
    okCtaClient: 'Abrir a sala de impressão',
    okSubPartner: 'Peça uma validação de consola para um dos seus clientes.',
    okCtaPartner: 'Pedir uma validação',
  },
};

// Partner « Parc clients » tile (reseller / distributor).
const PARC_TILE: Record<Locale, { t: string; s: string }> = {
  en: { t: 'Client fleet', s: 'Presses equipped and to equip' },
  fr: { t: 'Parc clients', s: 'Presses équipées et à équiper' },
  de: { t: 'Kundenpark', s: 'Ausgestattete und auszustattende Maschinen' },
  it: { t: 'Parco clienti', s: 'Macchine equipaggiate e da equipaggiare' },
  es: { t: 'Parque de clientes', s: 'Prensas equipadas y por equipar' },
  pt: { t: 'Parque de clientes', s: 'Máquinas equipadas e por equipar' },
};

// Tile label = the subnav tab label, so the two read the same.
const ATELIER_T: Record<Locale, string> = {
  en: 'My pressroom',
  fr: 'Mon atelier',
  de: 'Meine Druckerei',
  it: 'Sala stampa',
  es: 'Sala de prensa',
  pt: 'Sala de impressão',
};

const ICON: Record<string, ReactNode> = {
  atelier: <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M3 20V10l5 3V10l5 3V7l8 4v9H3z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M7 17h2M12 17h2M17 17h1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  console: <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.7"/><path d="M3 9h18M7 14h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><circle cx="16.5" cy="14" r="1.3" fill="currentColor"/></svg>,
  support: <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M5 18l-2 3V8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H5z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 10h6M9 13h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  team: <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="9" cy="9" r="3" stroke="currentColor" strokeWidth="1.7"/><path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><path d="M16 6.5a3 3 0 0 1 0 5.8M17.5 19c0-2.2-.9-3.9-2.2-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  network: <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="5" r="2.4" stroke="currentColor" strokeWidth="1.7"/><circle cx="5" cy="18" r="2.4" stroke="currentColor" strokeWidth="1.7"/><circle cx="19" cy="18" r="2.4" stroke="currentColor" strokeWidth="1.7"/><path d="M12 7.4v3.6M10.4 13l-3.4 3M13.6 13l3.4 3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  clients: <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M4 20V9l8-5 8 5v11" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 20v-5h6v5" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg>,
  admin: <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 3l7 3v5c0 4.2-2.8 7.5-7 9-4.2-1.5-7-4.8-7-9V6l7-3z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg>,
  arrow: <svg className="ah-tile-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M5 12h13m0 0-5-5m5 5-5 5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  chevR: <svg className="ah-support-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  chat: <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M5 16l-2 3V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg>,
  doc: <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 3h8l4 4v14H6z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M14 3v4h4M9 13h6M9 16h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>,
  mail: <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.7"/><path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg>,
};

function initials(name: string | null, email: string): string {
  const base = (name ?? '').trim();
  if (base) {
    const parts = base.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || base[0].toUpperCase();
  }
  return (email[0] ?? '?').toUpperCase();
}

function fmtMonth(iso: string | null, locale: Locale): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  } catch {
    return '';
  }
}

// adminHref : destination de la tuile en aperçu admin — la vue admin des mêmes
// données pour CE compte (fiche user / page org), jamais /account/* qui rendrait
// l'espace de l'admin connecté.
type Tile = { ic: string; cls: string; t: string; s: string; href: string; adminHref?: string; statDot?: string; statV: string; statM?: string };

export function AccountHub(props: Props) {
  const { accountType, team, selfId, networkResellers, email, memberSince, profile, consoleStat, supportStat, resellerClients, systems, installations = [], sites = [], presses = [], colormixSavedAt = null, preview = false, previewBack } = props;
  const previewCtx: PreviewContext = { userId: selfId, accountType, back: previewBack, name: profile.fullName };
  const { locale } = useLanguage();
  const t = COPY[locale];
  const accent = TONE[accountType];
  // Resellers get the same top co-brand strip as X-Rite, using the org logo
  // the Rutherford team uploads in the back-office (null until one is set).
  const resellerLogo = accountType === 'reseller' ? team.org?.logoUrl ?? null : null;
  // Clients see their own company logo at the top when one is set.
  const clientLogo = accountType === 'client' ? team.org?.logoUrl ?? null : null;
  const a = ATELIER[locale];
  const wt = workshopCopy(locale);
  const isClient = accountType === 'client';
  const consoleStatV = consoleStat.eligible > 0 ? t.stat.eligible(consoleStat.eligible) : t.stat.open(consoleStat.open);
  const consoleStatM = consoleStat.eligible > 0 && consoleStat.open > 0 ? t.stat.open(consoleStat.open) : '';

  // En aperçu : équipe/clients → page org quand le compte en a une, sinon fiche user.
  const previewFiche = `/admin/users/${selfId}`;
  const previewOrgHref = team.org?.id ? `/admin/orgs/${team.org.id}` : previewFiche;

  const atelierTile: Tile = {
    ic: 'atelier',
    cls: 'blue',
    t: ATELIER_T[locale],
    s: a.tileS,
    href: '/account/atelier',
    adminHref: previewHref(previewCtx, 'atelier'),
    statDot: presses.length ? 'blue' : 'amber',
    statV: wt.statPresses(presses.length),
    statM: sites.length ? wt.statSites(sites.length) : '',
  };
  const consoleTile: Tile = { ic: 'console', cls: 'ink', t: t.tiles.consoleT, s: t.tiles.consoleS, href: '/account/console-validations', adminHref: `${previewFiche}#validations`, statDot: consoleStat.eligible > 0 ? 'green' : 'amber', statV: consoleStatV, statM: consoleStatM };
  const supportStatV = supportStat.newMessage
    ? t.stat.supportNewMsg
    : supportStat.status === 'waiting_customer'
      ? t.stat.supportAction
      : supportStat.status
        ? t.stat.supportOpen
        : t.stat.supportReply;
  const supportDot =
    supportStat.newMessage || supportStat.status === 'waiting_customer'
      ? 'amber'
      : supportStat.status
        ? 'blue'
        : undefined;
  const supportTile: Tile = { ic: 'support', cls: 'ink', t: t.tiles.supportT, s: t.tiles.supportS, href: '/account/support', adminHref: `${previewFiche}#support`, statDot: supportDot, statV: supportStatV };

  let roleTile: Tile;
  if (accountType === 'reseller') {
    roleTile = { ic: 'clients', cls: 'green', t: t.tiles.clientsT, s: t.tiles.clientsS, href: '/account/team', adminHref: previewOrgHref, statDot: 'green', statV: t.stat.clientsCount(resellerClients.length) };
  } else if (accountType === 'distributor') {
    roleTile = { ic: 'network', cls: 'violet', t: t.tiles.networkT, s: t.tiles.networkS, href: '/account/team', adminHref: previewOrgHref, statV: t.stat.networkSoon };
  } else if (accountType === 'team') {
    // Back-office entry for all staff. /admin enforces the real gate (team
    // domain + 2FA); non-admins land in a read-only view there.
    roleTile = { ic: 'admin', cls: 'ink', t: t.tiles.adminT, s: t.tiles.adminS, href: '/admin', adminHref: previewFiche, statV: t.stat.backoffice };
  } else {
    roleTile = { ic: 'team', cls: 'green', t: t.tiles.teamT, s: t.tiles.teamS, href: '/account/team', adminHref: previewOrgHref, statV: t.stat.youOnly };
  }

  // Console tile is hidden for the Rutherford team (per-role visibility
  // matrix): press validations are meaningless on a staff account.
  const fleetSystems = resellerClients.reduce((n, c) => n + (c.systems ?? 0), 0);
  const fleetUpdates = resellerClients.reduce((n, c) => n + (c.updates ?? 0), 0);
  const parcTile: Tile = {
    ic: 'atelier',
    cls: 'blue',
    t: PARC_TILE[locale].t,
    s: PARC_TILE[locale].s,
    href: '/account/parc',
    adminHref: previewHref(previewCtx, 'parc'),
    statDot: fleetUpdates ? 'amber' : fleetSystems ? 'green' : undefined,
    statV: t.manage.systemsShort(fleetSystems),
    statM: fleetUpdates ? t.manage.updatesShort(fleetUpdates) : '',
  };
  const tiles: Tile[] =
    accountType === 'reseller' || accountType === 'distributor'
      ? [parcTile, roleTile, consoleTile, supportTile]
      : accountType === 'team'
        ? [roleTile, supportTile]
        : [atelierTile, consoleTile, roleTile, supportTile];

  // "À faire maintenant" — surface the single most important action.
  const h = HERO[locale];
  let hero: { title: string; sub: string; cta: string; href: string };
  // The "connect my presses" variant is client-only: a partner's eligible
  // validations belong to their clients and must not read first-person.
  if (!preview && accountType === 'client' && consoleStat.eligible > 0) {
    hero = { title: h.eligibleTitle(consoleStat.eligible), sub: h.eligibleSub, cta: h.eligibleCta, href: '/account/console-validations' };
  } else if (!preview && (supportStat.newMessage || supportStat.status === 'waiting_customer')) {
    hero = { title: h.supportTitle, sub: h.supportSub, cta: h.supportCta, href: '/account/support' };
  } else if (isClient && !presses.length) {
    hero = { title: a.emptyTitle, sub: a.emptySub, cta: a.emptyCta, href: '/account/atelier' };
  } else if (isClient) {
    hero = { title: h.okTitle, sub: a.okSubClient, cta: a.okCtaClient, href: '/account/atelier' };
  } else if (accountType === 'team') {
    hero = { title: h.okTitle, sub: t.manage.adminSub, cta: t.manage.adminCta, href: '/admin' };
  } else {
    hero = { title: h.okTitle, sub: a.okSubPartner, cta: a.okCtaPartner, href: '/console-validation' };
  }
  const reminders: { ic: ReactNode; title: string; sub: string; href: string }[] = [];
  // Update reminders anchor into the client-only "My system" section below,
  // so they are gated the same way.
  const pendingUpdates = accountType === 'client' ? installations.filter((s) => s.updateAvailable) : [];
  if (pendingUpdates.length) {
    reminders.push({
      ic: ICON.console,
      title: h.remUpdateT,
      sub: pendingUpdates.map((s) => `${s.product}${s.latestVersion ? ' → ' + s.latestVersion : ''}`).join(' · '),
      href: '#account-system',
    });
  }
  if (props.activity) reminders.push({ ic: ICON.console, title: a.okCtaPartner, sub: t.tiles.consoleS, href: '/console-validation' });
  if (supportStat.status) reminders.push({ ic: ICON.support, title: h.remSupportT, sub: h.remSupportS, href: '/account/support' });

  return (
    <main className="page-shell" id="top">
      <SiteNav current="account" />
      {preview ? (
        <PreviewBar ctx={previewCtx} current="dashboard" />      ) : (
        <AccountSubnav current="dashboard" />
      )}
      {accountType === 'distributor' ? (
        <div className="ah-cobrand-strip">
          <div className="container ah-cobrand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="ah-cobrand-logo" src="/images/xrite-logo-black.png" alt="X-Rite PANTONE" />
            <span className="ah-cobrand-badge">{PARTNER_BADGE[locale]}</span>
          </div>
        </div>
      ) : resellerLogo ? (
        <div className="ah-cobrand-strip">
          <div className="container ah-cobrand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="ah-cobrand-logo" src={resellerLogo} alt={team.org?.name ?? ''} />
            <span className="ah-cobrand-badge">{RESELLER_BADGE[locale]}</span>
          </div>
        </div>
      ) : clientLogo ? (
        <div className="ah-cobrand-strip">
          <div className="container ah-cobrand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="ah-cobrand-logo" src={clientLogo} alt={team.org?.name ?? profile.company ?? ''} />
            {profile.company || team.org?.name ? (
              <span className="ah-cobrand-badge">{profile.company ?? team.org?.name}</span>
            ) : null}
          </div>
        </div>
      ) : null}

      <section className="ah-section section">
        <div className="container ah-wrap" style={{ ['--role' as string]: accent }}>
          {/* Profile band */}
          <div className="ah-profile">
            <MediaUpload
              kind="avatar"
              currentUrl={profile.avatarUrl}
              fallback={initials(profile.fullName, email)}
              shape="circle"
              editable={!preview}
              bg={accent}
              fg="#ffffff"
            />
            <div className="ah-id">
              <div className="ah-eyebrow">{t.eyebrow}</div>
              <div className="ah-name-row">
                <h1 className="ah-name">{profile.fullName || email}</h1>
                <span className="ah-role"><span className="ah-role-dot" />{t.roles[accountType]}</span>
              </div>
              <div className="ah-co">
                {/* Company logo lives in the account subnav (top-right) + the
                    Profil › Société card now, so no logo tile here. */}
                {profile.company ? <span className="ah-co-name">{profile.company}</span> : null}
                <span className="ah-meta">
                  {email}
                  {memberSince ? <span className="ah-since"> · {fmtMonth(memberSince, locale)}</span> : null}
                </span>
              </div>
            </div>
            {/* En aperçu, le retour vit dans le bandeau supérieur — pas de
                doublon ici. */}
            {preview ? null : (
              <div className="ah-actions">
                <a className="button button-light" href="/account/profile">{t.editProfile}</a>
                <form action="/api/auth/sign-out" method="post">
                  <button type="submit" className="button button-light">{t.signOut}</button>
                </form>
              </div>
            )}
          </div>

          {accountType === 'reseller' && props.activity ? (
            <ResellerReport data={props.activity} directory={resellerClients} locale={locale} />
          ) : null}

          {/* À faire maintenant — top action + reminders (not in admin preview) */}
          {!preview ? (
            <>
              {!props.activity && <div className="ah-hero">
                <div>
                  <p className="ah-hero-eyebrow">{h.eyebrow}</p>
                  <h2 className="ah-hero-title">{hero.title}</h2>
                  <p className="ah-hero-sub">{hero.sub}</p>
                </div>
                <a className="ah-hero-cta" href={hero.href}>
                  {hero.cta} <span aria-hidden="true">→</span>
                </a>
              </div>}
              {reminders.length ? (
                <div className="ah-reminders">
                  {reminders.map((r, i) => (
                    <a className="ah-reminder" href={r.href} key={i}>
                      <span className="ah-reminder-ic">{r.ic}</span>
                      <span className="ah-reminder-main">
                        <span className="ah-reminder-t">{r.title}</span>
                        <span className="ah-reminder-s">{r.sub}</span>
                      </span>
                      <span className="ah-reminder-chev">{ICON.chevR}</span>
                    </a>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {/* Quick access — en aperçu, /account/* rendrait l'espace de l'admin
              connecté : chaque tuile pointe donc vers la vue admin des mêmes
              données pour ce compte (fiche user #ancre / page org). */}
          <div className="ah-section-h">
            <span className="ah-section-t">{t.quickAccess}</span>
            {preview ? <span className="ah-section-note">{PREVIEW_TILES_ADMIN[locale]}</span> : null}
          </div>
          <div className="ah-tiles">
            {tiles.map((tile, i) => {
              const href = preview ? tile.adminHref : tile.href;
              const body = (
                <>
                  <div className={`ah-tile-ic ${tile.cls}`}>{ICON[tile.ic]}</div>
                  <div className="ah-tile-t">{tile.t}{href ? ICON.arrow : null}</div>
                  <div className="ah-tile-s">{tile.s}</div>
                  <div className="ah-tile-stat">
                    {tile.statDot ? <span className={`ah-pulse ${tile.statDot}`} /> : null}
                    {tile.statV}
                    {tile.statM ? <span className="ah-mono"> · {tile.statM}</span> : null}
                  </div>
                </>
              );
              return href ? (
                <a className="ah-tile" href={href} key={i}>{body}</a>
              ) : (
                <div className="ah-tile ah-tile-static" aria-disabled="true" key={i}>{body}</div>
              );
            })}
          </div>

          {/* Client-only sections (per-role visibility matrix): plants/licenses
              and first-person presses make no sense for partners or team. */}
          {accountType === 'client' ? (
            <>
              <WorkshopSection presses={presses} sites={sites} preview={preview} previewCtx={previewCtx} />

              {/* My system — licenses, AnyDesk, updates (set in the org back-office;
                  renders nothing until the Rutherford team adds a system) */}
              <AccountInstallations installations={installations} sites={sites} accent={accent} preview={preview} />

              {/* Console validations (prospection) — renders nothing when there are none */}
              <AccountSystems systems={systems} accent={accent} preview={preview} />
            </>
          ) : null}

          {/* Body */}
          <div className="ah-grid">
            <div className="ah-stack">
              <ManagePanel
                accountType={accountType}
                team={team}
                selfId={selfId}
                networkResellers={networkResellers}
                clients={resellerClients}
                preview={preview}
              />
            </div>
            <aside className="ah-aside">
              <ColormixMini locale={locale} savedAt={colormixSavedAt} preview={preview} />
              <SupportMini t={t} preview={preview} />
            </aside>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

// "Mon atelier" preview: up to four presses, then a link to the full page.
function WorkshopSection({
  presses,
  sites,
  preview,
  previewCtx,
}: {
  presses: WorkshopPress[];
  sites: AccountSite[];
  preview: boolean;
  previewCtx: PreviewContext;
}) {
  const { locale } = useLanguage();
  const a = ATELIER[locale];
  const wt = workshopCopy(locale);
  if (!presses.length) return null;
  const siteById = new Map(sites.map((s) => [s.id, s]));
  const shown = presses.slice(0, 4);
  const rest = presses.length - shown.length;
  const href = preview ? previewHref(previewCtx, 'atelier') : '/account/atelier';
  return (
    <section className="ah-atelier" aria-labelledby="ah-atelier-t">
      <div className="ah-section-h">
        <span className="ah-section-t" id="ah-atelier-t">{a.heading}</span>
        <span className="ah-section-note">{a.note}</span>
        <a className="ah-section-link" href={href}>
          {rest > 0 ? `${a.more(rest)} · ` : ''}
          {a.manage} <span aria-hidden="true">→</span>
        </a>
      </div>
      <div className="ah-atelier-grid">
        {shown.map((p) => {
          const site = p.siteId ? siteById.get(p.siteId) : undefined;
          return (
            <PressCard
              key={p.id}
              press={p}
              site={site ? { id: site.id, name: site.name, city: site.city, country: site.country, address: null, postalCode: null } : null}
              t={wt}
              locale={locale}
              href={preview ? previewHref(previewCtx, `atelier/${p.id}`) : `/account/atelier/${p.id}`}
              compact
            />
          );
        })}
      </div>
    </section>
  );
}

function PersonRow({
  av,
  accent,
  name,
  sub,
  tag,
  square,
  right,
}: {
  av: string;
  accent: string;
  name: string;
  sub: string;
  tag?: string;
  square?: boolean;
  right?: ReactNode;
}) {
  return (
    <div className="ah-person">
      <span className={`ah-mono-av${square ? ' sq' : ''}`} style={{ background: `${accent}1A`, color: accent }}>{av}</span>
      <div className="ah-person-main">
        <div className="ah-person-n">{name}{tag ? <span className="ah-tag">{tag}</span> : null}</div>
        <div className="ah-person-sub">{sub}</div>
      </div>
      {right ?? null}
    </div>
  );
}

function roleTag(t: Copy, role: MemberRole): string {
  return role === 'owner' ? t.manage.owner : role === 'admin' ? t.manage.adminTag : t.manage.memberTag;
}

function MemberControls({ t, member }: { t: Copy; member: OrgMember }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (req: () => Promise<Response>) => {
    setBusy(true);
    try {
      const res = await req();
      if (res.ok) router.refresh();
    } catch {
      /* ignore */
    }
    setBusy(false);
  };
  return (
    <span className="ah-member-ctl">
      <select
        className="ah-role-select"
        value={member.role}
        disabled={busy}
        onChange={(e) =>
          run(() =>
            fetch('/api/account/team/member', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ userId: member.userId, role: e.target.value }),
            })
          )
        }
      >
        <option value="member">{t.manage.memberTag}</option>
        <option value="admin">{t.manage.adminTag}</option>
      </select>
      <button
        type="button"
        className="ah-member-remove"
        disabled={busy}
        title={t.manage.remove}
        aria-label={t.manage.remove}
        onClick={() =>
          run(() => fetch(`/api/account/team/member?userId=${encodeURIComponent(member.userId)}`, { method: 'DELETE' }))
        }
      >
        ✕
      </button>
    </span>
  );
}

function RevokeButton({ t, invitationId }: { t: Copy; invitationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="ah-revoke"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const res = await fetch(`/api/account/team/member?invitationId=${encodeURIComponent(invitationId)}`, {
            method: 'DELETE',
          });
          if (res.ok) router.refresh();
        } catch {
          /* ignore */
        }
        setBusy(false);
      }}
    >
      {t.manage.revoke}
    </button>
  );
}

function MediaUpload({
  kind,
  currentUrl,
  fallback,
  shape,
  editable,
  bg,
  fg,
}: {
  kind: 'avatar' | 'logo';
  currentUrl: string | null;
  fallback: ReactNode;
  shape: 'circle' | 'square';
  editable: boolean;
  bg: string;
  fg: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const cls = `ah-media ah-media-${shape}${editable ? ' is-editable' : ''}`;
  const inner = (
    <>
      {currentUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={currentUrl} alt="" />
      ) : (
        <span className="ah-media-fallback" style={{ color: fg }}>{fallback}</span>
      )}
      {editable ? (
        <span className="ah-media-cam">
          {busy ? (
            '…'
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M4 8.5h3l1.2-2h7.6L17 8.5h3v10H4v-10z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              <circle cx="12" cy="13" r="3" stroke="currentColor" strokeWidth="1.7" />
            </svg>
          )}
        </span>
      ) : null}
    </>
  );
  if (!editable) {
    return (
      <span className={cls} style={{ background: bg }}>
        {inner}
      </span>
    );
  }
  return (
    <label className={cls} style={{ background: bg }}>
      {inner}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        hidden
        disabled={busy}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          const fd = new FormData();
          fd.append('file', file);
          fd.append('kind', kind);
          try {
            const res = await fetch('/api/account/media', { method: 'POST', body: fd });
            if (res.ok) router.refresh();
          } catch {
            /* ignore */
          }
          setBusy(false);
          e.target.value = '';
        }}
      />
    </label>
  );
}

function InviteForm({ t, kind = 'member' }: { t: Copy; kind?: 'member' | 'client' | 'reseller' }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setError(false);
    try {
      const res = await fetch('/api/account/team/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), role: 'member', kind }),
      });
      if (res.ok) {
        setEmail('');
        router.refresh();
      } else {
        setError(true);
      }
    } catch {
      setError(true);
    }
    setBusy(false);
  };

  return (
    <form className="ah-invite-form" onSubmit={submit}>
      <input
        type="email"
        className={`ah-invite-input${error ? ' err' : ''}`}
        placeholder={t.manage.inviteEmailPh}
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setError(false);
        }}
        disabled={busy}
        required
      />
      <button type="submit" className="ah-invite-send" disabled={busy}>
        {busy ? '…' : t.manage.inviteSend}
      </button>
    </form>
  );
}

export function ManagePanel({
  accountType,
  team,
  selfId,
  networkResellers,
  clients,
  preview = false,
}: {
  accountType: AccountType;
  team: Team;
  selfId: string;
  networkResellers: ResellerClientOrg[];
  clients: ResellerClient[];
  // Aperçu admin : masque les actions (inviter/retirer/back-office) qui, sinon,
  // s'exécuteraient sur la session de l'admin connecté, pas sur le client montré.
  preview?: boolean;
}) {
  const { locale } = useLanguage();
  const t = COPY[locale];
  const [tab, setTab] = useState<'network' | 'clients' | 'team'>(
    accountType === 'distributor' ? 'network' : accountType === 'reseller' ? 'clients' : 'team'
  );
  const accent = TONE[accountType];
  const title = accountType === 'distributor' ? t.manage.networkTitle : accountType === 'reseller' ? t.manage.clientsTitle : t.manage.teamTitle;
  const sub = accountType === 'distributor' ? t.manage.networkSub : accountType === 'reseller' ? t.manage.clientsSub : t.manage.teamSub;
  const canManage = !preview && (team.myRole === 'owner' || team.myRole === 'admin');

  // Rutherford staff reach the back-office from here. /admin enforces the real
  // gate (team domain + 2FA) and shows non-admins a read-only view.
  if (accountType === 'team') {
    return (
      <div className="ah-card" id="account-manage">
        <div className="ah-card-h">
          <div>
            <div className="ah-card-t">{t.manage.adminTitle}</div>
            <div className="ah-card-s">{t.manage.adminSub}</div>
          </div>
        </div>
        <div className="ah-card-bd">
          {preview ? (
            <span className="button button-dark" aria-disabled="true" style={{ opacity: 0.55, pointerEvents: 'none' }}>{t.manage.adminCta} →</span>
          ) : (
            <a className="button button-dark" href="/admin">{t.manage.adminCta} →</a>
          )}
        </div>
      </div>
    );
  }

  const teamView = (
    <>
      <div className="ah-people">
        {team.members.map((m) => (
          <PersonRow
            key={m.userId}
            av={initials(m.name, m.email)}
            accent={accent}
            name={m.name || m.email}
            sub={m.email}
            tag={roleTag(t, m.role)}
            right={canManage && m.role !== 'owner' && m.userId !== selfId ? <MemberControls t={t} member={m} /> : undefined}
          />
        ))}
        {team.pending.map((p) => (
          <PersonRow
            key={p.id}
            av={initials(null, p.email)}
            accent={accent}
            name={p.email}
            sub={t.manage.invitePending}
            tag={t.manage.invitedTag}
            right={canManage ? <RevokeButton t={t} invitationId={p.id} /> : undefined}
          />
        ))}
      </div>
      {canManage ? <InviteForm t={t} /> : null}
    </>
  );

  return (
    <div className="ah-card" id="account-manage">
      <div className="ah-card-h">
        <div><div className="ah-card-t">{title}</div><div className="ah-card-s">{sub}</div></div>
      </div>

      {accountType === 'distributor' || accountType === 'reseller' ? (
        <div className="ah-tabs">
          {accountType === 'distributor' ? (
            <button className={`ah-tab${tab === 'network' ? ' on' : ''}`} onClick={() => setTab('network')}>{t.manage.tabNetwork(networkResellers.length)}</button>
          ) : null}
          <button className={`ah-tab${tab === 'clients' ? ' on' : ''}`} onClick={() => setTab('clients')}>{t.manage.tabClients(clients.length)}</button>
          <button className={`ah-tab${tab === 'team' ? ' on' : ''}`} onClick={() => setTab('team')}>{t.manage.tabTeam}</button>
        </div>
      ) : null}

      <div className="ah-card-bd">
        {tab === 'network' ? (
          <>
            {networkResellers.length ? (
              <div className="ah-people">
                {networkResellers.map((r) => (
                  <PersonRow
                    key={r.orgId}
                    av={initials(r.name, r.name)}
                    accent={accent}
                    square
                    name={r.name}
                    sub={`${r.country ? r.country + ' · ' : ''}${t.stat.clientsCount(r.memberCount)}`}
                  />
                ))}
              </div>
            ) : (
              <p className="ah-empty">{t.manage.networkEmpty}</p>
            )}
            {canManage ? <InviteForm t={t} kind="reseller" /> : null}
          </>
        ) : tab === 'clients' ? (
          <>
            {clients.length ? (
              <div className="ah-people">
                {clients.map((c, i) => (
                  <PersonRow
                    key={i}
                    av={initials(c.name, c.name)}
                    accent={accent}
                    square
                    name={c.name}
                    sub={`${c.country ? c.country + ' · ' : ''}${t.manage.pressUnit(c.presses)}${c.eligible ? ' · ' + t.manage.eligibleShort(c.eligible) : ''}${c.open ? ' · ' + t.manage.openShort(c.open) : ''}${c.systems ? ' · ' + t.manage.systemsShort(c.systems) : ''}`}
                    right={c.updates ? <span className="ah-sys-pill amber">{t.manage.updatesShort(c.updates)}</span> : undefined}
                  />
                ))}
              </div>
            ) : (
              <p className="ah-empty">{t.manage.clientsEmpty}</p>
            )}
            {canManage ? <InviteForm t={t} kind="client" /> : null}
          </>
        ) : (
          teamView
        )}
      </div>
    </div>
  );
}

// ColorMix: the ink formulation tool on colorloop.ai, signed in with this same
// Rutherford account. Says when its data was last saved, else what it is.
const COLORMIX_URL = 'https://colorloop.ai/color-mix.html#kitchen';
const COLORMIX: Record<Locale, { open: string; about: string; saved: (d: string) => string }> = {
  en: { open: 'Open ColorMix', about: 'Spot color formulation with your own measurements, in your browser', saved: (d) => `Your colors and formulas, saved ${d}` },
  fr: { open: 'Ouvrir ColorMix', about: 'Formulation des tons directs avec vos propres mesures, dans votre navigateur', saved: (d) => `Vos couleurs et formules, enregistrées le ${d}` },
  de: { open: 'ColorMix öffnen', about: 'Sonderfarben mit Ihren eigenen Messungen formulieren, im Browser', saved: (d) => `Ihre Farben und Rezepturen, gespeichert am ${d}` },
  it: { open: 'Apri ColorMix', about: 'Formulazione delle tinte piatte con le sue misure, nel browser', saved: (d) => `I suoi colori e le sue formule, salvati il ${d}` },
  es: { open: 'Abrir ColorMix', about: 'Formulación de tintas directas con sus propias mediciones, en su navegador', saved: (d) => `Sus colores y fórmulas, guardados el ${d}` },
  pt: { open: 'Abrir o ColorMix', about: 'Formulação de cores diretas com as suas próprias medições, no seu navegador', saved: (d) => `As suas cores e fórmulas, guardadas a ${d}` },
};
const ICON_COLORMIX = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 3.5c3 3.6 5.5 6.7 5.5 9.9a5.5 5.5 0 0 1-11 0c0-3.2 2.5-6.3 5.5-9.9z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
);

function ColormixMini({ locale, savedAt, preview = false }: { locale: Locale; savedAt: string | null; preview?: boolean }) {
  const c = COLORMIX[locale];
  let day = '';
  if (savedAt) {
    try {
      day = new Date(savedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
      day = '';
    }
  }
  const body = (
    <>
      <span className="ah-support-ic">{ICON_COLORMIX}</span>
      <span className="ah-support-main"><span className="ah-support-t">{c.open}</span><span className="ah-support-s">{day ? c.saved(day) : c.about}</span></span>
      {ICON.chevR}
    </>
  );
  return (
    <div className="ah-mini">
      <div className="ah-mini-h">ColorMix</div>
      {preview ? (
        <span className="ah-support-row ah-static" aria-disabled="true">{body}</span>
      ) : (
        <a className="ah-support-row" href={COLORMIX_URL}>{body}</a>
      )}
    </div>
  );
}

function SupportMini({ t, preview = false }: { t: Copy; preview?: boolean }) {
  const rows: [ReactNode, string, string, string][] = [
    [ICON.chat, t.supportChat, t.supportChatS, '/support'],
    [ICON.doc, t.supportHelp, t.supportHelpS, '/blog'],
    [ICON.mail, t.supportMail, t.supportMailS, 'mailto:contact@rutherford.fr'],
  ];
  return (
    <div className="ah-mini">
      <div className="ah-mini-h">{t.supportH}</div>
      {rows.map(([ic, title, s, href], i) => {
        const body = (
          <>
            <span className="ah-support-ic">{ic}</span>
            <span className="ah-support-main"><span className="ah-support-t">{title}</span><span className="ah-support-s">{s}</span></span>
            {ICON.chevR}
          </>
        );
        // Aperçu admin : /support s'ouvrirait avec la session de l'admin
        // connecté (formulaire pré-rempli à son nom) — rangées inertes.
        return preview ? (
          <span className="ah-support-row ah-static" aria-disabled="true" key={i}>{body}</span>
        ) : (
          <a className="ah-support-row" href={href as string} key={i}>{body}</a>
        );
      })}
    </div>
  );
}
