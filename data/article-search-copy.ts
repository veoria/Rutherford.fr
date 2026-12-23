/**
 * Title and description shown in search results, when they should differ from
 * the title on the page. Written from the Search Console queries of 23 Dec 2026
 * for the articles with many impressions and few clicks. Titles stay under 60
 * characters and descriptions under 155.
 */
type SearchCopy = Record<string, { title: string; description: string }>;

export const ARTICLE_SEARCH_COPY: Record<string, SearchCopy> = {
  'extended-gamut-ecg-when-7-color-pays-off': {
    en: { title: 'Expanded gamut printing (ECG): when does it pay off?', description: 'Expanded or extended gamut replaces mixed spot inks with a fixed 7-color set. See what it saves, what it costs and which job mix makes it pay.' },
    fr: { title: 'Gamme étendue (ECG) : quand devient-elle rentable ?', description: 'La gamme étendue remplace les tons directs par sept encres fixes. Ce qu’elle économise, ce qu’elle coûte et le mix de travaux qui la rend rentable.' },
    de: { title: 'Erweiterter Farbraum (ECG): Wann lohnt er sich?', description: 'Der erweiterte Farbraum ersetzt Sonderfarben durch sieben feste Farben. Was er spart, was er kostet und bei welchem Auftragsmix er sich rechnet.' },
    it: { title: 'Gamma estesa (ECG): quando conviene davvero?', description: 'La gamma estesa sostituisce le tinte piatte con sette inchiostri fissi. Cosa fa risparmiare, quanto costa e con quale mix di lavori conviene.' },
    es: { title: 'Gama extendida (ECG): ¿cuándo sale rentable?', description: 'La gama extendida sustituye las tintas directas por siete tintas fijas. Qué ahorra, qué cuesta y con qué mix de trabajos sale rentable.' },
    pt: { title: 'Gama estendida (ECG): quando compensa?', description: 'A gama estendida substitui as cores diretas por sete tintas fixas. O que poupa, o que custa e com que mix de trabalhos compensa.' },
  },
  'm0-m1-m2-m3-measurement-conditions-print': {
    en: { title: 'M0, M1, M2 or M3: which measurement mode to use?', description: 'Same sheet, different numbers? What M0, M1, M2 and M3 change in a color reading, how UV and paper brighteners play a part, and which one to use.' },
    fr: { title: 'M0, M1, M2 ou M3 : quelle condition de mesure choisir ?', description: 'Même feuille, chiffres différents ? Ce que M0, M1, M2 et M3 changent à la mesure, le rôle des UV et des azurants, et laquelle utiliser.' },
    de: { title: 'M0, M1, M2 oder M3: Welche Messbedingung wählen?', description: 'Gleicher Bogen, andere Werte? Was M0, M1, M2 und M3 an der Messung ändern, welche Rolle UV und Aufheller spielen und welche Sie verwenden.' },
    it: { title: 'M0, M1, M2 o M3: quale condizione di misura usare?', description: 'Stesso foglio, numeri diversi? Cosa cambiano M0, M1, M2 e M3 nella misura, il ruolo di UV e sbiancanti ottici e quale usare.' },
    es: { title: 'M0, M1, M2 o M3: ¿qué condición de medición usar?', description: '¿El mismo pliego y cifras distintas? Qué cambian M0, M1, M2 y M3 en la medición, el papel de los UV y los blanqueantes, y cuál usar.' },
    pt: { title: 'M0, M1, M2 ou M3: que condição de medição usar?', description: 'A mesma folha, números diferentes? O que M0, M1, M2 e M3 mudam na medição, o papel dos UV e dos branqueadores, e qual utilizar.' },
  },
  'closed-loop-color-control-offset-guide': {
    en: { title: 'Closed-loop color control in offset: how it works', description: 'Measure the sheet, compare it with the target, correct the ink keys. How closed-loop color control works on an offset press and what it changes.' },
    fr: { title: 'Contrôle couleur closed-loop en offset : le guide', description: 'Mesurer la feuille, la comparer à la cible, corriger les vis d’encrier. Comment fonctionne le closed-loop sur une presse offset et ce qu’il change.' },
    de: { title: 'Closed-Loop-Farbregelung im Offsetdruck: der Leitfaden', description: 'Bogen messen, mit dem Zielwert vergleichen, Farbzonenschrauben korrigieren. So arbeitet Closed-Loop an der Offsetdruckmaschine und das ändert sich.' },
    it: { title: 'Controllo colore closed-loop in offset: la guida', description: 'Misurare il foglio, confrontarlo con il target, correggere le chiavi di inchiostro. Come funziona il closed-loop in offset e cosa cambia.' },
    es: { title: 'Control del color closed-loop en offset: la guía', description: 'Medir el pliego, compararlo con el objetivo, corregir las llaves de tinta. Cómo funciona el closed-loop en una prensa offset y qué cambia.' },
    pt: { title: 'Controlo de cor closed-loop em offset: o guia', description: 'Medir a folha, compará-la com o objetivo, corrigir as chaves de tinta. Como funciona o closed-loop numa máquina offset e o que muda.' },
  },
};
