// Text of the ColorConnect page (/colorconnect) in the six site languages. Plain data module (no 'use client'):
// the client page and its diagram and demo read it, and so does the route for its localized metadata.
// Images, links, video ids and positions stay in the components; only words live here.
// French typography: a no-break space (\u00a0) before : ; ? ! and inside « », and to keep a short last word on its line.
import type { Locale } from '@/components/language-provider';

export type CcScreenKey = 'floor' | 'jobs' | 'offset' | 'zones1' | 'zones3' | 'flexo' | 'inks' | 'ppwr';

// A caption of the diagram: its lines are cut by hand, once for the wide drawing and once for the phone one.
type DiagramBlock = { title: string; wide: string[]; tall: string[] };

export type ColorConnectDiagramCopy = {
  pre: DiagramBlock;
  off: DiagramBlock;
  flx: DiagramBlock;
  ppl: DiagramBlock;
  titleWide: string;
  titleTall: string;
  titleErp: string;
  soonTitle: string;
  soonTag: string;
  jobs: string;
  presets: string;
  liveData: string;
  hubWide: string[];
  hubTall: string[];
};

export type ColorConnectAppCopy = {
  menu: { overview: string; projects: string; inks: string; ppwr: string };
  spots: {
    heidelberg: string;
    nilpeter: string;
    exitTv: string;
    offsetJob: string;
    flexoJob: string;
    colorloopTab: string;
    back: string;
    nextSheet: string;
    prevSheet: string;
  };
  screens: Record<CcScreenKey, { title: string; body: string }>;
  chips: Record<Exclude<CcScreenKey, 'zones3'>, string>;
  next: string;
  navAria: string;
  screenAlt: (title: string) => string;
};

export type ColorConnectCopy = {
  metaTitle: string;
  metaDescription: string;
  ogAlt: string;
  h1: string;
  heroLede: string;
  bookDemo: string;
  watchPitch: string;
  devicesAria: string;
  loopAria: string;
  play: (label: string) => string;
  pitchH2: string;
  pitchLede: string;
  pitchLabel: string;
  portalH2: string;
  portal: { title: string; text: string; alt: string }[];
  secureH2: string;
  secureLede: string;
  secureNote: string;
  demoH2: string;
  demoLede: string;
  tourH2: string;
  tourLede: string;
  tourLabel: string;
  chaptersAria: string;
  chapters: string[];
  essentials: { title: string; body: string }[];
  groupH2: string;
  groupLede: string;
  by: string;
  group: { body: string; soon?: string; link: string }[];
  faqH2: string;
  faq: { q: string; a: string }[];
  endH2: string;
  endBody: string;
  checkPress: string;
  diagram: ColorConnectDiagramCopy;
  app: ColorConnectAppCopy;
};

const en: ColorConnectCopy = {
  metaTitle: 'ColorConnect | Your whole print shop on one screen',
  metaDescription:
    'The print shop portal for offset and flexo pressrooms: jobs prepared from your prepress files, every press live on one screen, color history from ColorLoop presses, PPWR and DPP evidence from your own jobs.',
  ogAlt: 'ColorConnect on an iMac: your whole print shop on one screen',
  h1: 'Your whole print shop on one screen.',
  heroLede: 'The print shop portal for offset and flexo pressrooms. It prepares each job and follows production live, in any browser.',
  bookDemo: 'Book a demo',
  watchPitch: 'Watch the pitch',
  devicesAria: 'ColorConnect running on an iMac, with its keyboard and mouse',
  loopAria: 'ColorConnect in use: a job from prepress, the ink keys corrected live, the ink and substrate library',
  play: (label) => `Play: ${label}`,
  pitchH2: 'Your print shop, in your hands.',
  pitchLede: 'An alert on a press during a coffee break: makeready, or a real problem? FX answers from his tablet.',
  pitchLabel: 'François-Xavier David presents ColorConnect, one minute',
  portalH2: 'One portal between prepress, presses and people.',
  portal: [
    {
      title: 'From prepress',
      text: 'Files dropped in a folder become jobs, with their inks and coverage.',
      alt: 'Production jobs created from prepress files, with artwork, plates and ink per 1,000 sheets',
    },
    {
      title: 'To every press',
      text: 'Offset with ColorLoop, flexo with DeltaOne. Presets go out, live data comes back.',
      alt: 'Ink key corrections measured sheet after sheet on an offset press',
    },
    {
      title: 'Back to your people',
      text: 'Your team on any screen, your customers through a secure link, PPWR evidence per job.',
      alt: 'ColorConnect on an iPhone',
    },
  ],
  secureH2: 'All your data, secured.',
  secureLede: 'ColorConnect runs on your own server. Production files and customer data stay in your print shop.',
  secureNote: 'Built for the EU Cyber Resilience Act (CRA).',
  demoH2: 'Click around ColorConnect.',
  demoLede: 'Real screens, demo data. Click a press, a job or the menu.',
  tourH2: 'The full tour, by FX.',
  tourLede: 'Eight minutes in front of the press floor screen. Pick a chapter.',
  tourLabel: 'ColorConnect tour by François-Xavier David, 8 minutes 35',
  chaptersAria: 'Chapters',
  chapters: [
    'Every press on one screen',
    'Live status, speed and consumption',
    'The overview',
    'Projects and job scores',
    'Flexo, measured inline',
    'Control bars, built for each press',
    'Inks, substrates and PPWR',
    'Several plants, one system',
  ],
  essentials: [
    { title: 'In your print shop', body: 'A Windows workstation or server. Production files and customer data stay with you.' },
    { title: 'In any browser', body: 'Office, pressroom, tablet or phone. Accounts, roles and two-factor authentication.' },
    { title: 'In 8 languages', body: 'English, French, German, Spanish, Portuguese, Italian, Chinese and Thai.' },
  ],
  groupH2: 'Three products, one\u00a0screen.',
  groupLede: 'ColorLoop and DeltaOne today. PPWR\u00a0Connect\u00a0next.',
  by: 'by',
  group: [
    { body: 'Closed-loop color control for offset presses. It presets the ink keys and corrects them at the console.', link: 'Discover ColorLoop' },
    { body: 'Inline color control for label and flexo presses. It measures every ink without stopping the press.', link: 'Discover DeltaOne' },
    {
      body: 'Packaging compliance with the EU PPWR. One record per packaging item, through to EPR.',
      soon: 'Coming soon to ColorConnect',
      link: 'Visit PPWR Connect',
    },
  ],
  faqH2: 'ColorConnect questions.',
  faq: [
    {
      q: 'Does ColorConnect measure or correct color?',
      a: 'No. ColorLoop presets and corrects the ink on sheetfed offset presses, and DeltaOne measures inline on flexo and label presses. ColorConnect prepares the jobs and brings their data back to your team.',
    },
    {
      q: 'Which presses can it connect?',
      a: 'Offset presses equipped with ColorLoop report color and production live. Flexo connections are confirmed for your presses during the project.',
    },
    {
      q: 'Does ColorConnect certify my packaging?',
      a: 'No. It helps you prepare the evidence your customers and the regulation ask for, from the data your production already creates. Compliance modules depend on your license.',
    },
    {
      q: 'What do we need to install it?',
      a: 'A Windows workstation or server in the print shop, prepress files dropped in a folder as today, and a web browser on the workstations that need it.',
    },
  ],
  endH2: 'See it on your own files.',
  endBody: 'A demo on your presses and your prepress files. ColorConnect and ColorLoop are sold by Rutherford.fr and developed by Veoria.',
  checkPress: 'Check your press, free',
  diagram: {
    pre: { title: 'Prepress', wide: ['PDF and CIP3 files dropped in a', 'folder become jobs, with their inks.'], tall: ['PDF and CIP3 files dropped in a', 'folder become jobs, with their inks.'] },
    off: { title: 'Offset presses', wide: ['ColorLoop at the console measures', 'the sheets and corrects the ink keys.'], tall: ['ColorLoop at the console measures', 'the sheets and corrects the ink keys.'] },
    flx: { title: 'Flexo and label presses', wide: ['DeltaOne measures every ink', 'inline, without stopping the press.'], tall: ['DeltaOne measures every ink', 'inline, without stopping the press.'] },
    ppl: { title: 'Your team and customers', wide: ['Every job live on any screen,', 'with PPWR evidence per job.'], tall: ['Every job live on any screen,', 'with PPWR evidence per job.'] },
    titleWide:
      'How ColorConnect works: ColorConnect runs on your own server and shows the live press floor. Prepress files become jobs, presets go to offset presses with ColorLoop and to flexo presses with DeltaOne, live data comes back, and your team and customers follow every job.',
    titleTall: 'How ColorConnect works, from prepress to the presses and back to your people.',
    titleErp: ' Coming soon: links to your ERP, ink kitchen and stock.',
    soonTitle: 'ERP, ink kitchen and stock',
    soonTag: 'Coming soon',
    jobs: 'jobs',
    presets: 'presets',
    liveData: 'live data',
    hubWide: ['Runs on your own server, in your print shop.'],
    hubTall: ['Runs on your own server,', 'in your print shop.'],
  },
  app: {
    menu: { overview: 'Overview', projects: 'Projects', inks: 'Inks and substrates', ppwr: 'PPWR' },
    spots: {
      heidelberg: 'Open the job on the Heidelberg press',
      nilpeter: 'Open the job on the Nilpeter press',
      exitTv: 'Exit the TV view',
      offsetJob: 'Open the offset job Demo_DRUPA',
      flexoJob: 'Open the flexo job demo job',
      colorloopTab: 'Open the ColorLoop tab',
      back: 'Back to projects',
      nextSheet: 'Next sheet',
      prevSheet: 'Previous sheet',
    },
    screens: {
      floor: {
        title: 'Every press, live.',
        body: 'The shop-floor screen shows which presses run, their speed and their score. Click a press to open its job.',
      },
      jobs: {
        title: 'Every job, prepared.',
        body: 'Prepress drops the files in a folder, as today. Each job arrives with its preview, inks and ink coverage.',
      },
      offset: {
        title: 'Ready for the offset press.',
        body: 'Press, schedule, substrate and ink per color. At the console, ColorLoop finds the same job, with nothing to retype.',
      },
      zones1: {
        title: 'Sheet 1, straight off the press.',
        body: 'Every ink zone of every measured sheet. Red and yellow are out of tolerance. Click the arrow to see sheet 3.',
      },
      zones3: {
        title: 'Sheet 3, into tolerance.',
        body: 'ColorLoop corrected after each measurement. Two sheets later, the zones are green, and the job keeps the whole history.',
      },
      flexo: {
        title: 'Flexo, measured inline.',
        body: 'DeltaOne measures the running web. ΔE per ink, speed and every measurement stay with the job.',
      },
      inks: {
        title: 'Inks and substrates, documented.',
        body: 'Each ink carries its composition and compliance data. A non-compliant color shows at once.',
      },
      ppwr: {
        title: 'Evidence from your own jobs.',
        body: 'A PPWR evaluation per job, from data your production already creates. ColorConnect helps you prepare evidence. It does not certify.',
      },
    },
    chips: { floor: 'Press floor', jobs: 'Jobs', offset: 'Offset job', zones1: 'Ink zones', flexo: 'Flexo job', inks: 'Inks', ppwr: 'PPWR' },
    next: 'Next screen',
    navAria: 'ColorConnect screens',
    screenAlt: (title) => `ColorConnect: ${title}`,
  },
};

const fr: ColorConnectCopy = {
  metaTitle: 'ColorConnect | Toute votre imprimerie sur un seul écran',
  metaDescription:
    'Le portail d’atelier pour l’offset et la flexo\u00a0: travaux préparés depuis vos fichiers du prépresse, chaque presse en direct sur un seul écran, historique couleur des presses ColorLoop, justificatifs PPWR et DPP tirés de vos propres travaux.',
  ogAlt: 'ColorConnect sur un iMac\u00a0: toute votre imprimerie sur un seul écran',
  h1: 'Toute l’imprimerie sur un seul écran.',
  heroLede: 'Le portail d’atelier pour l’offset et la flexo. Il prépare chaque travail et suit la production en direct, sur navigateur.',
  bookDemo: 'Réserver une démo',
  watchPitch: 'Voir le film',
  devicesAria: 'ColorConnect sur un iMac, avec son clavier et sa souris',
  loopAria:
    'ColorConnect en service\u00a0: un travail venu du prépresse, les vis d’encrier corrigées en direct, la bibliothèque d’encres et de substrats',
  play: (label) => `Lancer le film\u00a0: ${label}`,
  pitchH2: 'Votre imprimerie, entre vos mains.',
  pitchLede: 'Une alerte sur une presse à la pause café\u00a0: calage, ou vrai problème\u00a0? FX répond depuis sa tablette.',
  pitchLabel: 'François-Xavier David présente ColorConnect, une minute',
  portalH2: 'Un portail entre prépresse, presses et équipes.',
  portal: [
    {
      title: 'Du prépresse',
      text: 'Les fichiers déposés dans un dossier deviennent des travaux, avec leurs encres et leur taux de couverture.',
      alt: 'Travaux de production créés depuis les fichiers du prépresse, avec visuel, plaques et encre pour 1\u00a0000 feuilles',
    },
    {
      title: 'À chaque presse',
      text: 'L’offset avec ColorLoop, la flexo avec DeltaOne. Le préréglage part, les données reviennent.',
      alt: 'Corrections des vis d’encrier mesurées feuille après feuille sur une presse offset',
    },
    {
      title: 'Retour aux équipes',
      text: 'Vos équipes sur tous les écrans, vos clients par un lien sécurisé, les justificatifs PPWR de chaque travail.',
      alt: 'ColorConnect sur un iPhone',
    },
  ],
  secureH2: 'Vos données, en sécurité.',
  secureLede: 'ColorConnect est installé sur votre propre serveur. Fichiers et données clients restent chez vous.',
  secureNote: 'Conçu pour le règlement européen Cyber Resilience Act (CRA).',
  demoH2: 'Faites le tour de ColorConnect.',
  demoLede: 'De vrais écrans, des données de démonstration. Cliquez sur une presse, un travail ou le menu.',
  tourH2: 'La visite complète, par FX.',
  tourLede: 'Huit minutes devant l’écran d’atelier. Choisissez un chapitre.',
  tourLabel: 'Visite de ColorConnect par François-Xavier David, 8\u00a0minutes\u00a035',
  chaptersAria: 'Chapitres',
  chapters: [
    'Toutes les presses sur un écran',
    'État, vitesse et consommation en direct',
    'La vue d’ensemble',
    'Projets et scores des travaux',
    'La flexo, mesurée en ligne',
    'Bandes de contrôle propres à chaque presse',
    'Encres, substrats et PPWR',
    'Plusieurs sites, un seul système',
  ],
  essentials: [
    { title: 'Dans votre imprimerie', body: 'Un poste Windows ou un serveur. Fichiers de production et données clients restent chez vous.' },
    { title: 'Dans tout navigateur', body: 'Bureau, atelier, tablette ou téléphone. Comptes, rôles et authentification à deux facteurs.' },
    { title: 'En 8\u00a0langues', body: 'Anglais, français, allemand, espagnol, portugais, italien, chinois et thaï.' },
  ],
  groupH2: 'Trois produits, un seul\u00a0écran.',
  groupLede: 'ColorLoop et DeltaOne aujourd’hui. PPWR\u00a0Connect\u00a0bientôt.',
  by: 'par',
  group: [
    {
      body: 'Contrôle couleur closed-loop pour les presses offset. Il prérègle les vis d’encrier et les corrige à la console.',
      link: 'Découvrir ColorLoop',
    },
    {
      body: 'Contrôle couleur en ligne pour les presses flexo et étiquettes. Il mesure chaque encre sans arrêter la presse.',
      link: 'Découvrir DeltaOne',
    },
    {
      body: 'La conformité des emballages au règlement européen PPWR. Une fiche par emballage, jusqu’à la REP.',
      soon: 'Bientôt dans ColorConnect',
      link: 'Visiter PPWR Connect',
    },
  ],
  faqH2: 'Vos questions sur\u00a0ColorConnect.',
  faq: [
    {
      q: 'ColorConnect mesure-t-il ou corrige-t-il la couleur\u00a0?',
      a: 'Non. ColorLoop prérègle et corrige l’encrage sur les presses offset feuille à feuille, et DeltaOne mesure en ligne sur les presses flexo et étiquettes. ColorConnect prépare les travaux et ramène leurs données à vos équipes.',
    },
    {
      q: 'Quelles presses peut-il connecter\u00a0?',
      a: 'Les presses offset équipées de ColorLoop remontent la couleur et la production en direct. Les connexions flexo sont confirmées pour vos presses au cours du projet.',
    },
    {
      q: 'ColorConnect certifie-t-il mes\u00a0emballages\u00a0?',
      a: 'Non. Il vous aide à préparer les justificatifs demandés par vos clients et par la réglementation, à partir des données que votre production crée déjà. Les modules de conformité dépendent de votre licence.',
    },
    {
      q: 'Que faut-il pour l’installer\u00a0?',
      a: 'Un poste Windows ou un serveur dans l’imprimerie, les fichiers du prépresse déposés dans un dossier comme aujourd’hui, et un navigateur web sur les postes qui en ont besoin.',
    },
  ],
  endH2: 'Voyez-le sur vos propres fichiers.',
  endBody: 'Une démo sur vos presses et vos fichiers du prépresse. ColorConnect et ColorLoop sont vendus par Rutherford.fr et développés par Veoria.',
  checkPress: 'Vérifiez votre presse gratuitement',
  diagram: {
    pre: {
      title: 'Prépresse',
      wide: ['Les PDF et CIP3 déposés dans un dossier', 'deviennent des travaux, avec leurs encres.'],
      tall: ['Les PDF et CIP3 déposés dans un dossier', 'deviennent des travaux, avec leurs encres.'],
    },
    off: {
      title: 'Presses offset',
      wide: ['À la console, ColorLoop mesure les feuilles', 'et corrige les vis d’encrier.'],
      tall: ['À la console, ColorLoop mesure les feuilles', 'et corrige les vis d’encrier.'],
    },
    flx: {
      title: 'Presses flexo et étiquettes',
      wide: ['DeltaOne mesure chaque encre', 'en ligne, sans arrêter la presse.'],
      tall: ['DeltaOne mesure chaque encre', 'en ligne, sans arrêter la presse.'],
    },
    ppl: {
      title: 'Vos équipes et vos clients',
      wide: ['Chaque travail en direct, sur tout écran,', 'avec ses justificatifs PPWR.'],
      tall: ['Chaque travail en direct, sur tout écran,', 'avec ses justificatifs PPWR.'],
    },
    titleWide:
      'Fonctionnement de ColorConnect\u00a0: ColorConnect est installé sur votre propre serveur et affiche l’atelier en direct. Les fichiers du prépresse deviennent des travaux, les préréglages partent vers les presses offset équipées de ColorLoop et les presses flexo équipées de DeltaOne, les données reviennent en direct, et vos équipes et vos clients suivent chaque travail.',
    titleTall: 'Fonctionnement de ColorConnect, du prépresse aux presses et retour vers vos équipes.',
    titleErp: ' Bientôt\u00a0: liaisons avec votre ERP, votre cuisine à encres et votre stock.',
    soonTitle: 'ERP, cuisine à encres et stock',
    soonTag: 'Bientôt',
    jobs: 'travaux',
    presets: 'préréglages',
    liveData: 'données',
    hubWide: ['Sur votre propre serveur, dans votre imprimerie.'],
    hubTall: ['Sur votre propre serveur,', 'dans votre imprimerie.'],
  },
  app: {
    menu: { overview: 'Vue d’ensemble', projects: 'Projets', inks: 'Encres et substrats', ppwr: 'PPWR' },
    spots: {
      heidelberg: 'Ouvrir le travail de la presse Heidelberg',
      nilpeter: 'Ouvrir le travail de la presse Nilpeter',
      exitTv: 'Quitter la vue TV',
      offsetJob: 'Ouvrir le travail offset Demo_DRUPA',
      flexoJob: 'Ouvrir le travail flexo «\u00a0demo job\u00a0»',
      colorloopTab: 'Ouvrir l’onglet ColorLoop',
      back: 'Retour aux projets',
      nextSheet: 'Feuille suivante',
      prevSheet: 'Feuille précédente',
    },
    screens: {
      floor: {
        title: 'Toutes les presses, en direct.',
        body: 'L’écran d’atelier montre quelles presses tournent, leur vitesse et leur score. Cliquez sur une presse pour ouvrir son travail.',
      },
      jobs: {
        title: 'Chaque travail, préparé.',
        body: 'Le prépresse met les fichiers dans un dossier, comme\u00a0avant. Chaque travail arrive avec aperçu, encres et couverture.',
      },
      offset: {
        title: 'Prêt pour la presse offset.',
        body: 'Presse, planning, substrat et encre par couleur. À la console, ColorLoop retrouve le même travail, sans rien ressaisir.',
      },
      zones1: {
        title: 'Feuille\u00a01, tout juste sortie de presse.',
        body: 'Chaque zone d’encrage, chaque feuille. Le\u00a0rouge\u00a0et\u00a0le\u00a0jaune sont hors tolérance. La flèche mène à la feuille\u00a03.',
      },
      zones3: {
        title: 'Feuille\u00a03, dans la tolérance.',
        body: 'ColorLoop a corrigé après chaque mesure. Deux feuilles plus tard, les zones sont vertes, et le travail garde tout l’historique.',
      },
      flexo: {
        title: 'La flexo, mesurée en ligne.',
        body: 'DeltaOne mesure la bande en marche. Le ΔE par encre, la vitesse et chaque mesure restent attachés au travail.',
      },
      inks: {
        title: 'Encres et substrats, documentés.',
        body: 'Chaque encre porte sa composition et ses données de conformité. Une couleur non conforme se voit tout de suite.',
      },
      ppwr: {
        title: 'Des justificatifs tirés de vos travaux.',
        body: 'Une évaluation PPWR par travail, à partir des données que votre production crée déjà. ColorConnect vous aide à préparer les justificatifs. Il ne certifie pas.',
      },
    },
    chips: { floor: 'Atelier', jobs: 'Travaux', offset: 'Travail offset', zones1: 'Zones d’encrage', flexo: 'Travail flexo', inks: 'Encres', ppwr: 'PPWR' },
    next: 'Écran suivant',
    navAria: 'Écrans de ColorConnect',
    screenAlt: (title) => `ColorConnect\u00a0: ${title}`,
  },
};

const de: ColorConnectCopy = {
  metaTitle: 'ColorConnect | Ihre ganze Druckerei auf einem Bildschirm',
  metaDescription:
    'Das Druckerei-Portal für Offset- und Flexodruck: Aufträge aus Ihren Druckvorstufen-Dateien vorbereitet, jede Maschine live auf einem Bildschirm, Farbhistorie der ColorLoop-Maschinen, PPWR- und DPP-Nachweise aus Ihren eigenen Aufträgen.',
  ogAlt: 'ColorConnect auf einem iMac: Ihre ganze Druckerei auf einem Bildschirm',
  h1: 'Die ganze Druckerei, ein Bildschirm.',
  heroLede: 'Das Druckerei-Portal für Offset und Flexo. Es bereitet jeden Auftrag vor und zeigt die Produktion live, im Browser.',
  bookDemo: 'Demo vereinbaren',
  watchPitch: 'Film ansehen',
  devicesAria: 'ColorConnect auf einem iMac, mit Tastatur und Maus',
  loopAria:
    'ColorConnect im Einsatz: ein Auftrag aus der Druckvorstufe, die Farbzonenschrauben live korrigiert, die Bibliothek der Farben und Bedruckstoffe',
  play: (label) => `Abspielen: ${label}`,
  pitchH2: 'Ihre Druckerei, in Ihrer Hand.',
  pitchLede: 'Ein Alarm an einer Maschine in der Kaffeepause: Einrichten oder ein echtes Problem? FX antwortet vom Tablet aus.',
  pitchLabel: 'François-Xavier David stellt ColorConnect vor, eine Minute',
  portalH2: 'Ein Portal: Vorstufe, Maschinen, Team.',
  portal: [
    {
      title: 'Aus der Druckvorstufe',
      text: 'In einem Ordner abgelegte Dateien werden zu Aufträgen, mit ihren Farben und der Flächendeckung.',
      alt: 'Aus Druckvorstufen-Dateien erstellte Produktionsaufträge, mit Motiv, Platten und Farbe pro 1.000 Bogen',
    },
    {
      title: 'An jede Maschine',
      text: 'Offset mit ColorLoop, Flexo mit DeltaOne. Vorgaben gehen raus, Live-Daten kommen zurück.',
      alt: 'Korrekturen der Farbzonenschrauben, Bogen für Bogen gemessen an einer Offsetmaschine',
    },
    {
      title: 'Zurück zu Ihrem Team',
      text: 'Ihr Team auf jedem Bildschirm, Ihre Kunden über einen sicheren Link, PPWR-Nachweise pro Auftrag.',
      alt: 'ColorConnect auf einem iPhone',
    },
  ],
  secureH2: 'Alle Ihre Daten, gut geschützt.',
  secureLede: 'ColorConnect läuft auf Ihrem eigenen Server. Produktions- und Kundendaten bleiben bei Ihnen.',
  secureNote: 'Entwickelt für den EU Cyber Resilience Act (CRA).',
  demoH2: 'Probieren Sie ColorConnect aus.',
  demoLede: 'Echte Bildschirme, Demodaten. Klicken Sie auf eine Maschine, einen Auftrag oder das Menü.',
  tourH2: 'Der ganze Rundgang, mit FX.',
  tourLede: 'Acht Minuten vor dem Bildschirm im Drucksaal. Wählen Sie ein Kapitel.',
  tourLabel: 'ColorConnect-Rundgang mit François-Xavier David, 8 Minuten 35',
  chaptersAria: 'Kapitel',
  chapters: [
    'Alle Maschinen auf einem\u00a0Bildschirm',
    'Status, Geschwindigkeit und Verbrauch live',
    'Die Übersicht',
    'Projekte und Scores der Aufträge',
    'Flexo, inline gemessen',
    'Kontrollstreifen für jede\u00a0Maschine',
    'Farben, Bedruckstoffe und PPWR',
    'Mehrere Werke, ein System',
  ],
  essentials: [
    { title: 'In Ihrer Druckerei', body: 'Ein Windows-Arbeitsplatz oder -Server. Produktionsdateien und Kundendaten bleiben bei Ihnen.' },
    { title: 'In jedem Browser', body: 'Büro, Drucksaal, Tablet oder Smartphone. Zwei-Faktor-Authentifizierung, Konten und\u00a0Rollen.' },
    { title: 'In 8 Sprachen', body: 'Englisch, Französisch, Deutsch, Spanisch, Portugiesisch, Italienisch, Chinesisch und Thai.' },
  ],
  groupH2: 'Drei Produkte, ein\u00a0Bildschirm.',
  groupLede: 'ColorLoop und DeltaOne heute. PPWR\u00a0Connect\u00a0demnächst.',
  by: 'von',
  group: [
    {
      body: 'Closed-Loop-Farbregelung für Offsetmaschinen: Voreinstellung der Farbzonenschrauben und Korrektur am Druckpult.',
      link: 'ColorLoop entdecken',
    },
    {
      body: 'Inline-Farbkontrolle für Etiketten- und Flexodruck. Jede Farbe wird gemessen, ohne die Maschine anzuhalten.',
      link: 'DeltaOne entdecken',
    },
    {
      body: 'Verpackungskonformität nach der EU-PPWR. Ein Datensatz pro Verpackung, bis zur EPR.',
      soon: 'Demnächst in ColorConnect',
      link: 'PPWR Connect besuchen',
    },
  ],
  faqH2: 'Ihre Fragen zu\u00a0ColorConnect.',
  faq: [
    {
      q: 'Misst oder korrigiert ColorConnect die Farbe?',
      a: 'Nein. ColorLoop stellt die Farbe an Bogenoffsetmaschinen vor und korrigiert sie, DeltaOne misst inline an Flexo- und Etikettendruckmaschinen. ColorConnect bereitet die Aufträge vor und bringt ihre Daten zu Ihrem Team zurück.',
    },
    {
      q: 'Welche Maschinen lassen sich\u00a0anbinden?',
      a: 'Offsetmaschinen mit ColorLoop melden Farbe und Produktion live. Flexo-Anbindungen werden für Ihre Maschinen im Laufe des Projekts bestätigt.',
    },
    {
      q: 'Zertifiziert ColorConnect meine\u00a0Verpackungen?',
      a: 'Nein. Es hilft Ihnen, die Nachweise vorzubereiten, die Ihre Kunden und die Verordnung verlangen, aus den Daten, die Ihre Produktion bereits erzeugt. Die Konformitätsmodule hängen von Ihrer Lizenz ab.',
    },
    {
      q: 'Was brauchen wir für die\u00a0Installation?',
      a: 'Einen Windows-Arbeitsplatz oder -Server in der Druckerei, Druckvorstufen-Dateien, die wie heute in einem Ordner abgelegt werden, und einen Webbrowser an den Arbeitsplätzen, die ihn brauchen.',
    },
  ],
  endH2: 'Sehen Sie es mit Ihren Dateien.',
  endBody: 'Eine Demo mit Ihren Maschinen und Ihren Druckvorstufen-Dateien. ColorConnect und ColorLoop werden von Rutherford.fr vertrieben und von Veoria entwickelt.',
  checkPress: 'Maschine kostenlos prüfen',
  diagram: {
    pre: {
      title: 'Druckvorstufe',
      wide: ['PDF- und CIP3-Dateien im Ordner werden', 'zu Aufträgen, mit ihren Farben.'],
      tall: ['PDF- und CIP3-Dateien im Ordner werden', 'zu Aufträgen, mit ihren Farben.'],
    },
    off: {
      title: 'Offsetdruck',
      wide: ['ColorLoop misst am Druckpult die Bogen', 'und korrigiert die Farbzonenschrauben.'],
      tall: ['ColorLoop misst am Druckpult die Bogen', 'und korrigiert die Farbzonenschrauben.'],
    },
    flx: {
      title: 'Flexo- und Etikettendruck',
      wide: ['DeltaOne misst jede Farbe inline,', 'ohne die Maschine anzuhalten.'],
      tall: ['DeltaOne misst jede Farbe inline,', 'ohne die Maschine anzuhalten.'],
    },
    ppl: {
      title: 'Ihr Team und Ihre Kunden',
      wide: ['Jeder Auftrag live auf jedem Bildschirm,', 'mit PPWR-Nachweisen pro Auftrag.'],
      tall: ['Jeder Auftrag live auf jedem Bildschirm,', 'mit PPWR-Nachweisen pro Auftrag.'],
    },
    titleWide:
      'So funktioniert ColorConnect: ColorConnect läuft auf Ihrem eigenen Server und zeigt den Drucksaal live. Druckvorstufen-Dateien werden zu Aufträgen, Vorgaben gehen an Offsetmaschinen mit ColorLoop und an Flexomaschinen mit DeltaOne, Live-Daten kommen zurück, und Ihr Team und Ihre Kunden verfolgen jeden Auftrag.',
    titleTall: 'So funktioniert ColorConnect, von der Druckvorstufe zu den Maschinen und zurück zu Ihrem Team.',
    titleErp: ' Demnächst: Anbindung an Ihr ERP, Ihre Farbküche und Ihr Lager.',
    soonTitle: 'ERP, Farbküche und Lager',
    soonTag: 'Demnächst',
    jobs: 'Aufträge',
    presets: 'Vorgaben',
    liveData: 'Live-Daten',
    hubWide: ['Läuft auf Ihrem eigenen Server,', 'in Ihrer Druckerei.'],
    hubTall: ['Läuft auf Ihrem eigenen Server,', 'in Ihrer Druckerei.'],
  },
  app: {
    menu: { overview: 'Übersicht', projects: 'Projekte', inks: 'Farben und Bedruckstoffe', ppwr: 'PPWR' },
    spots: {
      heidelberg: 'Auftrag an der Heidelberg öffnen',
      nilpeter: 'Auftrag an der Nilpeter öffnen',
      exitTv: 'TV-Ansicht verlassen',
      offsetJob: 'Offsetauftrag Demo_DRUPA öffnen',
      flexoJob: 'Flexoauftrag „demo job“ öffnen',
      colorloopTab: 'Reiter ColorLoop öffnen',
      back: 'Zurück zu den Projekten',
      nextSheet: 'Nächster Bogen',
      prevSheet: 'Vorheriger Bogen',
    },
    screens: {
      floor: {
        title: 'Jede Maschine, live.',
        body: 'Der Drucksaal-Bildschirm zeigt laufende Maschinen mit\u00a0Geschwindigkeit und Score. Ein Klick öffnet den Auftrag.',
      },
      jobs: {
        title: 'Jeder Auftrag, vorbereitet.',
        body: 'Die Vorstufe legt die Dateien wie heute in einen Ordner. Jeder\u00a0Auftrag hat Vorschau, Farben und Flächendeckung.',
      },
      offset: {
        title: 'Bereit für die Offsetmaschine.',
        body: 'Maschine, Termin, Bedruckstoff und Farbe je Druckwerk. Am\u00a0Druckpult hat ColorLoop den Auftrag, ohne Neueingabe.',
      },
      zones1: {
        title: 'Bogen\u00a01, frisch aus der Maschine.',
        body: 'Jede Farbzone jedes gemessenen Bogens. Rot und Gelb sind außer Toleranz. Klicken Sie auf den Pfeil für Bogen\u00a03.',
      },
      zones3: {
        title: 'Bogen\u00a03, in der Toleranz.',
        body: 'ColorLoop hat nach jeder Messung korrigiert. Zwei Bogen später sind die Zonen grün, und der Auftrag behält die ganze Historie.',
      },
      flexo: {
        title: 'Flexo, inline gemessen.',
        body: 'DeltaOne misst die laufende Bahn. ΔE je Farbe, Geschwindigkeit und jede Messung bleiben beim Auftrag.',
      },
      inks: {
        title: 'Farben und Bedruckstoffe, erfasst.',
        body: 'Jede Farbe trägt ihre Zusammensetzung und ihre Konformitätsdaten. Eine nicht konforme Farbe fällt sofort auf.',
      },
      ppwr: {
        title: 'Nachweise aus Ihren Aufträgen.',
        body: 'Eine PPWR-Bewertung pro Auftrag, aus Daten, die Ihre Produktion bereits erzeugt. ColorConnect hilft Ihnen, Nachweise vorzubereiten. Es zertifiziert nicht.',
      },
    },
    chips: { floor: 'Drucksaal', jobs: 'Aufträge', offset: 'Offsetauftrag', zones1: 'Farbzonen', flexo: 'Flexoauftrag', inks: 'Farben', ppwr: 'PPWR' },
    next: 'Nächster Bildschirm',
    navAria: 'ColorConnect-Bildschirme',
    screenAlt: (title) => `ColorConnect: ${title}`,
  },
};

const it: ColorConnectCopy = {
  metaTitle: 'ColorConnect | Tutta la sua tipografia su un solo schermo',
  metaDescription:
    'Il portale della tipografia per offset e flexo: lavori preparati dai suoi file di prestampa, ogni macchina in diretta su un solo schermo, storico colore delle macchine ColorLoop, evidenze PPWR e DPP dai suoi lavori.',
  ogAlt: 'ColorConnect su un iMac: tutta la sua tipografia su un solo schermo',
  h1: 'Tutta la tipografia su un solo schermo.',
  heroLede: 'Il portale della tipografia offset e flexo. Prepara ogni lavoro e segue la produzione in diretta, nel browser.',
  bookDemo: 'Prenota una demo',
  watchPitch: 'Guarda il video',
  devicesAria: 'ColorConnect su un iMac, con tastiera e mouse',
  loopAria:
    'ColorConnect in uso: un lavoro dalla prestampa, le chiavi di inchiostro corrette in diretta, la libreria di inchiostri e supporti',
  play: (label) => `Avvia: ${label}`,
  pitchH2: 'La sua tipografia, nelle sue mani.',
  pitchLede: 'Un allarme su una macchina durante la pausa caffè: avviamento o vero problema? FX risponde dal tablet.',
  pitchLabel: 'François-Xavier David presenta ColorConnect, un minuto',
  portalH2: 'Un portale tra prestampa, macchine e team.',
  portal: [
    {
      title: 'Dalla prestampa',
      text: 'I file depositati in una cartella diventano lavori, con i loro inchiostri e la copertura.',
      alt: 'Lavori di produzione creati dai file di prestampa, con grafica, lastre e inchiostro per 1.000 fogli',
    },
    {
      title: 'A ogni macchina',
      text: 'Offset con ColorLoop, flexo con DeltaOne. I preset partono, i dati live tornano.',
      alt: 'Correzioni delle chiavi di inchiostro misurate foglio dopo foglio su una macchina offset',
    },
    {
      title: 'Ritorno alle persone',
      text: 'Il suo team su ogni schermo, i suoi clienti tramite un link sicuro, le evidenze PPWR di ogni lavoro.',
      alt: 'ColorConnect su un iPhone',
    },
  ],
  secureH2: 'Tutti i suoi dati, al sicuro.',
  secureLede: 'ColorConnect funziona sul suo server. File e dati dei clienti restano in tipografia.',
  secureNote: 'Progettato per il Cyber Resilience Act (CRA) dell’UE.',
  demoH2: 'Faccia un giro in ColorConnect.',
  demoLede: 'Schermate reali, dati dimostrativi. Clicchi su una macchina, un lavoro o il menu.',
  tourH2: 'Il tour completo, con FX.',
  tourLede: 'Otto minuti davanti allo schermo della sala stampa. Scelga un capitolo.',
  tourLabel: 'Tour di ColorConnect con François-Xavier David, 8 minuti e 35',
  chaptersAria: 'Capitoli',
  chapters: [
    'Tutte le macchine su un solo schermo',
    'Stato, velocità e consumi in diretta',
    'La panoramica',
    'Progetti e punteggi dei lavori',
    'Flexo, misurata in linea',
    'Barre di controllo per ogni\u00a0macchina',
    'Inchiostri, supporti e PPWR',
    'Più stabilimenti, un solo sistema',
  ],
  essentials: [
    { title: 'Nella sua tipografia', body: 'Una postazione o un server Windows. File di produzione e dati dei clienti restano in azienda.' },
    { title: 'In qualsiasi browser', body: 'Ufficio, sala stampa, tablet o telefono. Account, ruoli e autenticazione a due fattori.' },
    { title: 'In 8 lingue', body: 'Inglese, francese, tedesco, spagnolo, portoghese, italiano, cinese e thailandese.' },
  ],
  groupH2: 'Tre prodotti, un solo\u00a0schermo.',
  groupLede: 'ColorLoop e DeltaOne oggi. PPWR\u00a0Connect\u00a0a\u00a0seguire.',
  by: 'di',
  group: [
    {
      body: 'Controllo colore closed-loop per macchine offset. Preimposta le chiavi di inchiostro e le corregge al pulpito.',
      link: 'Scopri ColorLoop',
    },
    {
      body: 'Controllo colore in linea per macchine flexo e per etichette. Misura ogni inchiostro senza fermare la macchina.',
      link: 'Scopri DeltaOne',
    },
    {
      body: 'Conformità degli imballaggi al PPWR europeo. Una scheda per ogni imballaggio, fino alla EPR.',
      soon: 'Presto in ColorConnect',
      link: 'Visita PPWR Connect',
    },
  ],
  faqH2: 'Domande frequenti su\u00a0ColorConnect.',
  faq: [
    {
      q: 'ColorConnect misura o corregge\u00a0il\u00a0colore?',
      a: 'No. ColorLoop preimposta e corregge l’inchiostro sulle macchine offset a foglio, e DeltaOne misura in linea sulle macchine flexo e per etichette. ColorConnect prepara i lavori e riporta i loro dati al suo team.',
    },
    {
      q: 'Quali macchine può collegare?',
      a: 'Le macchine offset dotate di ColorLoop trasmettono colore e produzione in diretta. I collegamenti flexo vengono confermati per le sue macchine durante il progetto.',
    },
    {
      q: 'ColorConnect certifica i miei\u00a0imballaggi?',
      a: 'No. La aiuta a preparare le evidenze che i suoi clienti e il regolamento richiedono, dai dati che la sua produzione crea già. I moduli di conformità dipendono dalla sua licenza.',
    },
    {
      q: 'Che cosa serve per installarlo?',
      a: 'Una postazione o un server Windows in tipografia, i file di prestampa depositati in una cartella come oggi, e un browser web sulle postazioni che ne hanno bisogno.',
    },
  ],
  endH2: 'Lo veda sui suoi file.',
  endBody: 'Una demo sulle sue macchine e sui suoi file di prestampa. ColorConnect e ColorLoop sono venduti da Rutherford.fr e sviluppati da Veoria.',
  checkPress: 'Verifica gratuita della macchina',
  diagram: {
    pre: {
      title: 'Prestampa',
      wide: ['I PDF e CIP3 depositati in una cartella', 'diventano lavori, con i loro inchiostri.'],
      tall: ['I PDF e CIP3 depositati in una cartella', 'diventano lavori, con i loro inchiostri.'],
    },
    off: {
      title: 'Macchine offset',
      wide: ['Al pulpito, ColorLoop misura i fogli', 'e corregge le chiavi di inchiostro.'],
      tall: ['Al pulpito, ColorLoop misura i fogli', 'e corregge le chiavi di inchiostro.'],
    },
    flx: {
      title: 'Macchine flexo e per etichette',
      wide: ['DeltaOne misura ogni inchiostro', 'in linea, senza fermare la macchina.'],
      tall: ['DeltaOne misura ogni inchiostro', 'in linea, senza fermare la macchina.'],
    },
    ppl: {
      title: 'Il suo team e i suoi clienti',
      wide: ['Ogni lavoro in diretta su ogni schermo,', 'con le evidenze PPWR di ogni lavoro.'],
      tall: ['Ogni lavoro in diretta su ogni schermo,', 'con le evidenze PPWR di ogni lavoro.'],
    },
    titleWide:
      'Come funziona ColorConnect: ColorConnect funziona sul suo server e mostra la sala stampa in diretta. I file di prestampa diventano lavori, i preset vanno alle macchine offset con ColorLoop e alle macchine flexo con DeltaOne, i dati live tornano, e il suo team e i suoi clienti seguono ogni lavoro.',
    titleTall: 'Come funziona ColorConnect, dalla prestampa alle macchine e ritorno alle persone.',
    titleErp: ' Prossimamente: collegamenti con il suo ERP, la cucina colori e il magazzino.',
    soonTitle: 'ERP, cucina colori e magazzino',
    soonTag: 'Prossimamente',
    jobs: 'lavori',
    presets: 'preset',
    liveData: 'dati live',
    hubWide: ['Funziona sul suo server, nella sua tipografia.'],
    hubTall: ['Funziona sul suo server,', 'nella sua tipografia.'],
  },
  app: {
    menu: { overview: 'Panoramica', projects: 'Progetti', inks: 'Inchiostri e supporti', ppwr: 'PPWR' },
    spots: {
      heidelberg: 'Apri il lavoro della macchina Heidelberg',
      nilpeter: 'Apri il lavoro della macchina Nilpeter',
      exitTv: 'Esci dalla vista TV',
      offsetJob: 'Apri il lavoro offset Demo_DRUPA',
      flexoJob: 'Apri il lavoro flexo «demo job»',
      colorloopTab: 'Apri la scheda ColorLoop',
      back: 'Torna ai progetti',
      nextSheet: 'Foglio successivo',
      prevSheet: 'Foglio precedente',
    },
    screens: {
      floor: {
        title: 'Ogni macchina, in diretta.',
        body: 'Lo schermo di reparto mostra le macchine in funzione, con velocità e punteggio. Un clic ne apre il lavoro.',
      },
      jobs: {
        title: 'Ogni lavoro, preparato.',
        body: 'La prestampa deposita i file in una cartella, come oggi. Ogni lavoro arriva con anteprima, inchiostri e copertura.',
      },
      offset: {
        title: 'Pronto per la macchina offset.',
        body: 'Macchina, data, supporto e inchiostro per colore. Al pulpito, ColorLoop ritrova lo stesso lavoro, senza ridigitare nulla.',
      },
      zones1: {
        title: 'Foglio\u00a01, fresco di stampa.',
        body: 'Ogni zona di inchiostro di ogni foglio misurato. Rosso\u00a0e\u00a0giallo sono fuori tolleranza. La freccia porta al foglio\u00a03.',
      },
      zones3: {
        title: 'Foglio\u00a03, in tolleranza.',
        body: 'ColorLoop ha corretto dopo ogni misura. Due fogli dopo, le zone sono verdi, e il lavoro conserva tutto lo storico.',
      },
      flexo: {
        title: 'Flexo, misurata in linea.',
        body: 'DeltaOne misura il nastro in movimento. ΔE per inchiostro, velocità e ogni misura restano con il lavoro.',
      },
      inks: {
        title: 'Inchiostri e supporti, documentati.',
        body: 'Ogni inchiostro riporta la sua composizione e i dati di conformità. Un colore non conforme si vede subito.',
      },
      ppwr: {
        title: 'Evidenze dai suoi lavori.',
        body: 'Una valutazione PPWR per lavoro, dai dati che la sua produzione crea già. ColorConnect la aiuta a preparare le evidenze. Non certifica.',
      },
    },
    chips: { floor: 'Sala stampa', jobs: 'Lavori', offset: 'Lavoro offset', zones1: 'Zone di inchiostro', flexo: 'Lavoro flexo', inks: 'Inchiostri', ppwr: 'PPWR' },
    next: 'Schermata successiva',
    navAria: 'Schermate di ColorConnect',
    screenAlt: (title) => `ColorConnect: ${title}`,
  },
};

const es: ColorConnectCopy = {
  metaTitle: 'ColorConnect | Toda su imprenta en una sola pantalla',
  metaDescription:
    'El portal de la imprenta para offset y flexo: trabajos preparados a partir de sus archivos de preimpresión, cada prensa en directo en una sola pantalla, historial de color de las prensas ColorLoop, evidencias PPWR y DPP de sus propios trabajos.',
  ogAlt: 'ColorConnect en un iMac: toda su imprenta en una sola pantalla',
  h1: 'Toda su imprenta en una sola pantalla.',
  heroLede: 'El portal de la imprenta para offset y flexo. Prepara cada trabajo y sigue la producción en directo, en el navegador.',
  bookDemo: 'Reservar una demo',
  watchPitch: 'Ver el vídeo',
  devicesAria: 'ColorConnect en un iMac, con su teclado y su ratón',
  loopAria:
    'ColorConnect en uso: un trabajo desde preimpresión, las llaves de tinta corregidas en directo, la biblioteca de tintas y sustratos',
  play: (label) => `Reproducir: ${label}`,
  pitchH2: 'Su imprenta, en sus manos.',
  pitchLede: 'Una alerta en una prensa a la hora del café: ¿puesta a punto o problema real? FX responde desde la tableta.',
  pitchLabel: 'François-Xavier David presenta ColorConnect, un minuto',
  portalH2: 'Un portal entre preimpresión, prensas y personas.',
  portal: [
    {
      title: 'Desde preimpresión',
      text: 'Los archivos depositados en una carpeta se convierten en trabajos, con sus tintas y su cobertura.',
      alt: 'Trabajos de producción creados a partir de archivos de preimpresión, con arte final, planchas y tinta por 1.000 pliegos',
    },
    {
      title: 'A cada prensa',
      text: 'Offset con ColorLoop, flexo con DeltaOne. Los preajustes salen, los datos vuelven en directo.',
      alt: 'Correcciones de las llaves de tinta medidas pliego a pliego en una prensa offset',
    },
    {
      title: 'De vuelta a las personas',
      text: 'Su equipo en cualquier pantalla, sus clientes mediante un enlace seguro, las evidencias PPWR de cada trabajo.',
      alt: 'ColorConnect en un iPhone',
    },
  ],
  secureH2: 'Todos sus datos, bien protegidos.',
  secureLede: 'ColorConnect funciona en su propio servidor. Archivos y datos de clientes se quedan con usted.',
  secureNote: 'Diseñado para el Cyber Resilience Act (CRA) de la UE.',
  demoH2: 'Dé una vuelta por ColorConnect.',
  demoLede: 'Pantallas reales, datos de demostración. Haga clic en una prensa, un trabajo o el menú.',
  tourH2: 'La visita completa, con FX.',
  tourLede: 'Ocho minutos ante la pantalla del taller. Elija un capítulo.',
  tourLabel: 'Visita de ColorConnect con François-Xavier David, 8 minutos 35',
  chaptersAria: 'Capítulos',
  chapters: [
    'Todas las prensas en una pantalla',
    'Estado, velocidad y consumo en directo',
    'La vista general',
    'Proyectos y puntuación de los trabajos',
    'Flexo, medida en línea',
    'Barras de control para cada prensa',
    'Tintas, sustratos y PPWR',
    'Varias plantas, un solo sistema',
  ],
  essentials: [
    { title: 'En su imprenta', body: 'Un puesto o servidor Windows. Los archivos de producción y los datos de clientes se quedan con usted.' },
    { title: 'En cualquier navegador', body: 'Oficina, taller, tableta o móvil. Cuentas, roles y autenticación de dos factores.' },
    { title: 'En 8 idiomas', body: 'Inglés, francés, alemán, español, portugués, italiano, chino y tailandés.' },
  ],
  groupH2: 'Tres productos, una sola\u00a0pantalla.',
  groupLede: 'ColorLoop y DeltaOne hoy. PPWR\u00a0Connect,\u00a0próximamente.',
  by: 'de',
  group: [
    {
      body: 'Control del color closed-loop para prensas offset. Preajusta las llaves de tinta y las corrige en la consola.',
      link: 'Descubrir ColorLoop',
    },
    {
      body: 'Control del color en línea para prensas flexo y de etiquetas. Mide cada tinta sin detener la prensa.',
      link: 'Descubrir DeltaOne',
    },
    {
      body: 'Conformidad de los envases con el PPWR europeo. Un registro por envase, hasta la RAP.',
      soon: 'Próximamente en ColorConnect',
      link: 'Visitar PPWR Connect',
    },
  ],
  faqH2: 'ColorConnect en preguntas.',
  faq: [
    {
      q: '¿ColorConnect mide o corrige el\u00a0color?',
      a: 'No. ColorLoop preajusta y corrige la tinta en las prensas offset de pliego, y DeltaOne mide en línea en las prensas flexo y de etiquetas. ColorConnect prepara los trabajos y devuelve sus datos a su equipo.',
    },
    {
      q: '¿Qué prensas puede conectar?',
      a: 'Las prensas offset equipadas con ColorLoop transmiten el color y la producción en directo. Las conexiones flexo se confirman para sus prensas durante el proyecto.',
    },
    {
      q: '¿ColorConnect certifica mis\u00a0envases?',
      a: 'No. Le ayuda a preparar las evidencias que piden sus clientes y la normativa, a partir de los datos que su producción ya genera. Los módulos de conformidad dependen de su licencia.',
    },
    {
      q: '¿Qué se necesita para instalarlo?',
      a: 'Un puesto o servidor Windows en la imprenta, los archivos de preimpresión depositados en una carpeta como hoy, y un navegador web en los puestos que lo necesiten.',
    },
  ],
  endH2: 'Véalo con sus propios archivos.',
  endBody: 'Una demo en sus prensas y con sus archivos de preimpresión. ColorConnect y ColorLoop los vende Rutherford.fr y los desarrolla Veoria.',
  checkPress: 'Compruebe gratis su prensa',
  diagram: {
    pre: {
      title: 'Preimpresión',
      wide: ['Los PDF y CIP3 depositados en una carpeta', 'se convierten en trabajos, con sus tintas.'],
      tall: ['Los PDF y CIP3 depositados en una carpeta', 'se convierten en trabajos, con sus tintas.'],
    },
    off: {
      title: 'Prensas offset',
      wide: ['En la consola, ColorLoop mide los pliegos', 'y corrige las llaves de tinta.'],
      tall: ['En la consola, ColorLoop mide los pliegos', 'y corrige las llaves de tinta.'],
    },
    flx: {
      title: 'Prensas flexo y de etiquetas',
      wide: ['DeltaOne mide cada tinta', 'en línea, sin detener la prensa.'],
      tall: ['DeltaOne mide cada tinta', 'en línea, sin detener la prensa.'],
    },
    ppl: {
      title: 'Su equipo y sus clientes',
      wide: ['Cada trabajo en directo en su pantalla,', 'con sus evidencias PPWR.'],
      tall: ['Cada trabajo en directo en su pantalla,', 'con sus evidencias PPWR.'],
    },
    titleWide:
      'Cómo funciona ColorConnect: ColorConnect funciona en su propio servidor y muestra el taller en directo. Los archivos de preimpresión se convierten en trabajos, los preajustes van a las prensas offset con ColorLoop y a las prensas flexo con DeltaOne, los datos vuelven en directo, y su equipo y sus clientes siguen cada trabajo.',
    titleTall: 'Cómo funciona ColorConnect, de la preimpresión a las prensas y de vuelta a las personas.',
    titleErp: ' Próximamente: conexión con su ERP, su cocina de tintas y su stock.',
    soonTitle: 'ERP, cocina de tintas y stock',
    soonTag: 'Próximamente',
    jobs: 'trabajos',
    presets: 'preajustes',
    liveData: 'datos',
    hubWide: ['Funciona en su propio servidor, en su imprenta.'],
    hubTall: ['Funciona en su propio servidor,', 'en su imprenta.'],
  },
  app: {
    menu: { overview: 'Vista general', projects: 'Proyectos', inks: 'Tintas y sustratos', ppwr: 'PPWR' },
    spots: {
      heidelberg: 'Abrir el trabajo de la prensa Heidelberg',
      nilpeter: 'Abrir el trabajo de la prensa Nilpeter',
      exitTv: 'Salir de la vista TV',
      offsetJob: 'Abrir el trabajo offset Demo_DRUPA',
      flexoJob: 'Abrir el trabajo flexo «demo job»',
      colorloopTab: 'Abrir la pestaña ColorLoop',
      back: 'Volver a proyectos',
      nextSheet: 'Pliego siguiente',
      prevSheet: 'Pliego anterior',
    },
    screens: {
      floor: {
        title: 'Cada prensa, en directo.',
        body: 'La pantalla del taller muestra las prensas en marcha, su velocidad y su puntuación. Un clic abre su trabajo.',
      },
      jobs: {
        title: 'Cada trabajo, preparado.',
        body: 'Preimpresión deja los archivos en una carpeta, como hoy. Cada trabajo llega con vista previa, tintas y cobertura.',
      },
      offset: {
        title: 'Listo para la prensa offset.',
        body: 'Prensa, fecha, sustrato y tinta por color. En la consola, ColorLoop encuentra el mismo trabajo, sin volver a teclearlo.',
      },
      zones1: {
        title: 'Pliego\u00a01, recién salido de la prensa.',
        body: 'Cada zona de tinta, pliego a pliego. El rojo y el amarillo están fuera de tolerancia. La flecha lleva al pliego\u00a03.',
      },
      zones3: {
        title: 'Pliego\u00a03, dentro de tolerancia.',
        body: 'ColorLoop corrigió tras cada medición. Dos pliegos después, las zonas están en verde, y el trabajo conserva todo el historial.',
      },
      flexo: {
        title: 'Flexo, medida en línea.',
        body: 'DeltaOne mide la banda en marcha. El ΔE por tinta, la velocidad y cada medición quedan con el trabajo.',
      },
      inks: {
        title: 'Tintas y sustratos, documentados.',
        body: 'Cada tinta lleva su composición y sus datos de conformidad. Un color no conforme se ve al instante.',
      },
      ppwr: {
        title: 'Evidencias de sus propios trabajos.',
        body: 'Una evaluación PPWR por trabajo, a partir de los datos que su producción ya genera. ColorConnect le ayuda a preparar las evidencias. No certifica.',
      },
    },
    chips: { floor: 'Taller', jobs: 'Trabajos', offset: 'Trabajo offset', zones1: 'Zonas de tinta', flexo: 'Trabajo flexo', inks: 'Tintas', ppwr: 'PPWR' },
    next: 'Pantalla siguiente',
    navAria: 'Pantallas de ColorConnect',
    screenAlt: (title) => `ColorConnect: ${title}`,
  },
};

const pt: ColorConnectCopy = {
  metaTitle: 'ColorConnect | Toda a sua gráfica num só ecrã',
  metaDescription:
    'O portal da gráfica para offset e flexografia: trabalhos preparados a partir dos seus ficheiros de pré-impressão, cada máquina em direto num só ecrã, histórico de cor das máquinas ColorLoop, evidências PPWR e DPP dos seus próprios trabalhos.',
  ogAlt: 'ColorConnect num iMac: toda a sua gráfica num só ecrã',
  h1: 'Toda a sua gráfica num só ecrã.',
  heroLede: 'O portal da gráfica para offset e flexo. Prepara cada trabalho e acompanha a produção em direto, no navegador.',
  bookDemo: 'Marcar uma demo',
  watchPitch: 'Ver o vídeo',
  devicesAria: 'ColorConnect num iMac, com teclado e rato',
  loopAria:
    'ColorConnect em utilização: um trabalho vindo da pré-impressão, as chaves de tinta corrigidas em direto, a biblioteca de tintas e suportes',
  play: (label) => `Reproduzir: ${label}`,
  pitchH2: 'A sua gráfica, nas suas mãos.',
  pitchLede: 'Um alerta numa máquina na pausa para o café: acerto ou problema real? O FX responde a partir do tablet.',
  pitchLabel: 'François-Xavier David apresenta o ColorConnect, um minuto',
  portalH2: 'Um só portal: pré-impressão, máquinas, pessoas.',
  portal: [
    {
      title: 'Da pré-impressão',
      text: 'Os ficheiros depositados numa pasta tornam-se trabalhos, com as suas tintas e a cobertura.',
      alt: 'Trabalhos de produção criados a partir dos ficheiros de pré-impressão, com arte final, chapas e tinta por 1.000 folhas',
    },
    {
      title: 'Para cada máquina',
      text: 'Offset com o ColorLoop, flexografia com o DeltaOne. Os pré-ajustes saem, os dados regressam em direto.',
      alt: 'Correções das chaves de tinta medidas folha a folha numa máquina offset',
    },
    {
      title: 'De volta às pessoas',
      text: 'A sua equipa em qualquer ecrã, os seus clientes através de uma ligação segura, as evidências PPWR de cada trabalho.',
      alt: 'ColorConnect num iPhone',
    },
  ],
  secureH2: 'Todos os seus dados, protegidos.',
  secureLede: 'O ColorConnect funciona no seu próprio servidor. Ficheiros e dados dos clientes ficam consigo.',
  secureNote: 'Concebido para o Cyber Resilience Act (CRA) da UE.',
  demoH2: 'Clique e explore o ColorConnect.',
  demoLede: 'Ecrãs reais, dados de demonstração. Clique numa máquina, num trabalho ou no menu.',
  tourH2: 'A visita completa, com o FX.',
  tourLede: 'Oito minutos diante do ecrã da sala de impressão. Escolha um capítulo.',
  tourLabel: 'Visita ao ColorConnect com François-Xavier David, 8 minutos e 35',
  chaptersAria: 'Capítulos',
  chapters: [
    'Todas as máquinas num só ecrã',
    'Estado, velocidade e consumo em direto',
    'A vista geral',
    'Projetos e pontuação dos trabalhos',
    'Flexografia, medida em linha',
    'Barras de controlo para cada máquina',
    'Tintas, suportes e PPWR',
    'Várias fábricas, um só sistema',
  ],
  essentials: [
    { title: 'Na sua gráfica', body: 'Um posto de trabalho ou servidor Windows. Os ficheiros de produção e os dados dos clientes ficam consigo.' },
    { title: 'Em qualquer navegador', body: 'Escritório, sala de impressão, tablet ou telemóvel. Contas, perfis e autenticação de dois fatores.' },
    { title: 'Em 8 línguas', body: 'Inglês, francês, alemão, espanhol, português, italiano, chinês e tailandês.' },
  ],
  groupH2: 'Três produtos, um só\u00a0ecrã.',
  groupLede: 'ColorLoop e DeltaOne hoje. PPWR\u00a0Connect\u00a0a\u00a0seguir.',
  by: 'da',
  group: [
    {
      body: 'Controlo de cor closed-loop para máquinas offset. Pré-ajusta as chaves de tinta e corrige-as na consola.',
      link: 'Descobrir o ColorLoop',
    },
    {
      body: 'Controlo de cor em linha para máquinas flexo e de etiquetas. Mede cada tinta sem parar a máquina.',
      link: 'Descobrir o DeltaOne',
    },
    {
      body: 'Conformidade das embalagens com o PPWR europeu. Um registo por embalagem, até à RAP.',
      soon: 'Brevemente no ColorConnect',
      link: 'Visitar o PPWR Connect',
    },
  ],
  faqH2: 'Perguntas sobre o ColorConnect.',
  faq: [
    {
      q: 'O ColorConnect mede ou corrige\u00a0a\u00a0cor?',
      a: 'Não. O ColorLoop pré-ajusta e corrige a tinta nas máquinas offset de folha, e o DeltaOne mede em linha nas máquinas flexo e de etiquetas. O ColorConnect prepara os trabalhos e devolve os seus dados à sua equipa.',
    },
    {
      q: 'Que máquinas pode ligar?',
      a: 'As máquinas offset equipadas com o ColorLoop transmitem a cor e a produção em direto. As ligações flexo são confirmadas para as suas máquinas durante o projeto.',
    },
    {
      q: 'O ColorConnect certifica as minhas\u00a0embalagens?',
      a: 'Não. Ajuda-o a preparar as evidências que os seus clientes e o regulamento pedem, a partir dos dados que a sua produção já cria. Os módulos de conformidade dependem da sua licença.',
    },
    {
      q: 'O que é preciso para o instalar?',
      a: 'Um posto de trabalho ou servidor Windows na gráfica, os ficheiros de pré-impressão depositados numa pasta como hoje, e um navegador web nos postos que precisem dele.',
    },
  ],
  endH2: 'Veja-o com os seus próprios ficheiros.',
  endBody: 'Uma demo nas suas máquinas e com os seus ficheiros de pré-impressão. O ColorConnect e o ColorLoop são vendidos pela Rutherford.fr e desenvolvidos pela Veoria.',
  checkPress: 'Verifique grátis a sua máquina',
  diagram: {
    pre: {
      title: 'Pré-impressão',
      wide: ['Os PDF e CIP3 depositados numa pasta', 'tornam-se trabalhos, com as suas tintas.'],
      tall: ['Os PDF e CIP3 depositados numa pasta', 'tornam-se trabalhos, com as suas tintas.'],
    },
    off: {
      title: 'Máquinas offset',
      wide: ['Na consola, o ColorLoop mede as folhas', 'e corrige as chaves de tinta.'],
      tall: ['Na consola, o ColorLoop mede as folhas', 'e corrige as chaves de tinta.'],
    },
    flx: {
      title: 'Máquinas flexo e de etiquetas',
      wide: ['O DeltaOne mede cada tinta', 'em linha, sem parar a máquina.'],
      tall: ['O DeltaOne mede cada tinta', 'em linha, sem parar a máquina.'],
    },
    ppl: {
      title: 'A sua equipa e os clientes',
      wide: ['Cada trabalho em direto, em qualquer ecrã,', 'com as evidências PPWR de cada trabalho.'],
      tall: ['Cada trabalho em direto, em qualquer ecrã,', 'com as evidências PPWR de cada trabalho.'],
    },
    titleWide:
      'Como funciona o ColorConnect: o ColorConnect funciona no seu próprio servidor e mostra a sala de impressão em direto. Os ficheiros de pré-impressão tornam-se trabalhos, os pré-ajustes seguem para as máquinas offset com o ColorLoop e para as máquinas flexo com o DeltaOne, os dados regressam em direto, e a sua equipa e os seus clientes acompanham cada trabalho.',
    titleTall: 'Como funciona o ColorConnect, da pré-impressão às máquinas e de volta às pessoas.',
    titleErp: ' Brevemente: ligação ao seu ERP, à cozinha de tintas e ao stock.',
    soonTitle: 'ERP, cozinha de tintas e stock',
    soonTag: 'Brevemente',
    jobs: 'trabalhos',
    presets: 'pré-ajustes',
    liveData: 'dados',
    hubWide: ['Funciona no seu próprio servidor, na sua gráfica.'],
    hubTall: ['Funciona no seu próprio servidor,', 'na sua gráfica.'],
  },
  app: {
    menu: { overview: 'Vista geral', projects: 'Projetos', inks: 'Tintas e suportes', ppwr: 'PPWR' },
    spots: {
      heidelberg: 'Abrir o trabalho da máquina Heidelberg',
      nilpeter: 'Abrir o trabalho da máquina Nilpeter',
      exitTv: 'Sair da vista TV',
      offsetJob: 'Abrir o trabalho offset Demo_DRUPA',
      flexoJob: 'Abrir o trabalho flexo «demo job»',
      colorloopTab: 'Abrir o separador ColorLoop',
      back: 'Voltar aos projetos',
      nextSheet: 'Folha seguinte',
      prevSheet: 'Folha anterior',
    },
    screens: {
      floor: {
        title: 'Cada máquina, em direto.',
        body: 'O ecrã da sala de impressão mostra as máquinas ativas, com velocidade e pontuação. Um clique abre o trabalho.',
      },
      jobs: {
        title: 'Cada trabalho, preparado.',
        body: 'A pré-impressão deixa os ficheiros numa pasta, como hoje. Cada trabalho traz pré-visualização, tintas e cobertura.',
      },
      offset: {
        title: 'Pronto para a máquina offset.',
        body: 'Máquina, planeamento, suporte e tinta por cor. Na consola, o\u00a0ColorLoop abre o mesmo trabalho, sem reescrever nada.',
      },
      zones1: {
        title: 'Folha\u00a01, acabada de sair da máquina.',
        body: 'Cada zona de tinta, folha a folha. O vermelho e\u00a0o\u00a0amarelo estão fora de tolerância. A seta leva à folha\u00a03.',
      },
      zones3: {
        title: 'Folha\u00a03, dentro da tolerância.',
        body: 'O ColorLoop corrigiu após cada medição. Duas folhas depois, as zonas estão verdes, e o trabalho guarda todo o histórico.',
      },
      flexo: {
        title: 'Flexografia, medida em linha.',
        body: 'O DeltaOne mede a banda em movimento. O ΔE por tinta, a velocidade e cada medição ficam com o trabalho.',
      },
      inks: {
        title: 'Tintas e suportes, documentados.',
        body: 'Cada tinta traz a sua composição e os dados de conformidade. Uma cor não conforme vê-se de imediato.',
      },
      ppwr: {
        title: 'Evidências dos seus trabalhos.',
        body: 'Uma avaliação PPWR por trabalho, a partir dos dados que a sua produção já cria. O ColorConnect ajuda-o a preparar as evidências. Não certifica.',
      },
    },
    chips: {
      floor: 'Sala de impressão',
      jobs: 'Trabalhos',
      offset: 'Trabalho offset',
      zones1: 'Zonas de tinta',
      flexo: 'Trabalho flexo',
      inks: 'Tintas',
      ppwr: 'PPWR',
    },
    next: 'Ecrã seguinte',
    navAria: 'Ecrãs do ColorConnect',
    screenAlt: (title) => `ColorConnect: ${title}`,
  },
};

export const COLORCONNECT_COPY: Record<Locale, ColorConnectCopy> = { en, fr, de, it, es, pt };
