/**
 * Parser OCR — Extraction de données depuis un texte brut OCR
 *
 * Spécialisé pour les documents de réservation sociale française :
 * - Bon de Réservation SamuSocial / SIAO
 * - Bon de Prise en Charge
 * - Lettre prescripteur
 */
// Type défini ici pour éviter la dépendance circulaire avec ocrService.ts
export interface ExtractedReservationData {
  nom: string;
  prenom: string;
  dateEntree: string;
  dateSortie: string;
  nombrePersonnes: number;
  typeChambre: string;
  etablissementNom?: string;
  referenceDossier?: string;
  prescripteur?: string;
  commentaire?: string;
  confidence: number;
}

interface ParseResult {
  data: ExtractedReservationData;
  rawFields: Record<string, string>;
}

/**
 * Parse le texte brut OCR et extrait les données de réservation.
 * Retourne les données avec un score de confiance (0-100).
 */
export function parseOcrText(text: string): ParseResult {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  let nom             = '';
  let prenom          = '';
  let dateEntree      = '';
  let dateSortie      = '';
  let nombrePersonnes = 1;
  let typeChambre     = '';
  let etablissementNom: string | undefined;
  let referenceDossier: string | undefined;
  let prescripteur: string | undefined;
  let commentaire: string | undefined;

  const rawFields: Record<string, string> = {};
  let fieldsFound = 0;
  const totalExpected = 8;

  // ── Référence dossier ─────────────────────────────────────────────────────
  // Formats: "référence HEBER-202105-194-N" | "HEBER-202105-194-N" | "Réf : XX-XXXXXX"
  const refPatterns = [
    /r[eé]f[eé]rence\s+([A-Z]+-\d{4,6}-\d+-[A-Z0-9]+)/i,
    /([A-Z]{2,8}-\d{4,6}-\d+-[A-Z0-9]+)/,
    /r[eé]f(?:[eé]rence)?\s*:?\s*([A-Z0-9][-A-Z0-9/]+)/i,
  ];
  for (const p of refPatterns) {
    const m = text.match(p);
    if (m) { referenceDossier = m[1].trim(); rawFields.ref = referenceDossier; fieldsFound++; break; }
  }

  // ── Dates ─────────────────────────────────────────────────────────────────
  // "Du 01/05/2021 au 07/05/2021" | "Du 01/05/2021 au 07/05/2021 matin"
  const dateRangeMatch = text.match(
    /[Dd]u\s+(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{4})\s+au\s+(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{4})/i
  );
  if (dateRangeMatch) {
    dateEntree = normalizeDate(dateRangeMatch[1]);
    dateSortie = normalizeDate(dateRangeMatch[2]);
    rawFields.dateEntree = dateEntree;
    rawFields.dateSortie = dateSortie;
    if (dateEntree) fieldsFound++;
    if (dateSortie) fieldsFound++;
  }

  // Fallback: "Arrivée : 01/05/2021" / "Départ : 07/05/2021"
  if (!dateEntree) {
    const arr = text.match(/[Aa]rriv[eé]e?\s*:?\s*(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{4})/);
    if (arr) { dateEntree = normalizeDate(arr[1]); rawFields.dateEntree = dateEntree; fieldsFound++; }
  }
  if (!dateSortie) {
    const dep = text.match(/[Dd][eé]part\s*:?\s*(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{4})/);
    if (dep) { dateSortie = normalizeDate(dep[1]); rawFields.dateSortie = dateSortie; fieldsFound++; }
  }

  // ── Établissement ────────────────────────────────────────────────────────
  // "Hôtel les Relais Bleus" | "Résidence X" | "Foyer Y"
  const hotelPatterns = [
    /([Hh][ôo]tel\s+[A-Za-zÀ-ÿ\s\-'']+?)(?:\n|\d{5}|,)/,
    /([Rr][eé]sidence\s+[A-Za-zÀ-ÿ\s\-'']+?)(?:\n|\d{5}|,)/,
    /([Ff]oyer\s+[A-Za-zÀ-ÿ\s\-'']+?)(?:\n|\d{5}|,)/,
    /([Mm]aison\s+[A-Za-zÀ-ÿ\s\-'']+?)(?:\n|\d{5}|,)/,
  ];
  for (const p of hotelPatterns) {
    const m = text.match(p);
    if (m) {
      etablissementNom = m[1].replace(/\s+/g, ' ').trim();
      rawFields.etablissement = etablissementNom;
      fieldsFound++;
      break;
    }
  }

  // ── Usager principal ──────────────────────────────────────────────────────
  // Stratégie 1 (Vision OCR, tableau linéarisé) :
  //   L'OCR génère des colonnes séparées par \n. Le pattern clé est une ligne
  //   "NOM_TOUT_MAJUSCULES Prénom" APRÈS les en-têtes "Nom"/"Prénom".
  //   Ex: "SANDOGO\nNom\nPrénom\nSOUMAHORO Massohona\n..." → on cherche SOUMAHORO
  const prenomHeaderIdx = text.indexOf('Prénom');
  const nomHeaderIdx    = text.search(/\bNom\b/);
  const tableStart = prenomHeaderIdx > 0
    ? prenomHeaderIdx
    : (nomHeaderIdx > 0 ? nomHeaderIdx : 0);
  const textForName = text.slice(tableStart);
  // Regex ligne: ^ALLCAPS<espace>Mixedcase (ancrée début de ligne, multiline)
  const lineNameMatch = textForName.match(
    /^([A-ZÀÂÄÉÈÊËÏÎÔÙÛÜ]{2,}(?:-[A-ZÀÂÄÉÈÊËÏÎÔÙÛÜ]+)*)\s+([A-ZÀ-Ü][a-zà-ü][A-Za-zÀ-ÿ\-]+(?:[ \t]+[A-ZÀ-Ü][a-zà-ü][A-Za-zÀ-ÿ\-]+)?)/m
  );
  if (lineNameMatch) {
    nom    = lineNameMatch[1].trim();
    prenom = lineNameMatch[2].trim().split(/\s+/).slice(0, 2).join(' ');
    rawFields.nom    = nom;
    rawFields.prenom = prenom;
    fieldsFound += 2;
  }

  // Stratégie 2 (fallback, Gemini OCR bien formaté) :
  //   "SOUMAHORO Massohona Adulte 30 ans..."
  if (!nom) {
    const usagerRegex = /([A-ZÀÂÄÉÈÊËÏÎÔÙÛÜ]{2,}(?:[\- ][A-ZÀÂÄÉÈÊËÏÎÔÙÛÜ]+)*)\s+([A-ZÀ-Ü][a-zà-ü][A-Za-zÀ-ÿ]+)\s+(?:Adulte|Enfant)/g;
    const SKIP_PRENOMS = new Set(['Nom', 'Prénom', 'Prenom', 'Type', 'Age', 'Genre']);
    let m: RegExpExecArray | null;
    while ((m = usagerRegex.exec(text)) !== null) {
      const candidatePrenom = m[2].trim();
      if (!SKIP_PRENOMS.has(candidatePrenom)) {
        nom    = m[1].trim().split(/\s+/)[0];
        prenom = candidatePrenom;
        rawFields.nom    = nom;
        rawFields.prenom = prenom;
        fieldsFound += 2;
        break;
      }
    }
  }

  // ── Nombre de personnes ──────────────────────────────────────────────────
  const adulteCount = (text.match(/\bAdulte\b/gi) || []).length;
  const enfantCount = (text.match(/\bEnfant\b/gi) || []).length;
  if (adulteCount > 0) {
    nombrePersonnes = adulteCount + enfantCount;
    rawFields.nombrePersonnes = String(nombrePersonnes);
    fieldsFound++;
  }
  // Fallback: "Nb per : 2" ou "2 personnes"
  if (nombrePersonnes === 1) {
    const nbPerMatch = text.match(/[Nn]b\s+per(?:sonnes?)?\s*:?\s*(\d+)/);
    if (nbPerMatch) { nombrePersonnes = parseInt(nbPerMatch[1]); fieldsFound++; }
  }

  // ── Type de chambre ───────────────────────────────────────────────────────
  if (/\bstudio\b/i.test(text))                          typeChambre = 'Studio';
  else if (/chambre\s+double/i.test(text))               typeChambre = 'Chambre double';
  else if (/chambre\s+simple/i.test(text))               typeChambre = 'Chambre simple';
  else if (/chambre\s+twin/i.test(text))                 typeChambre = 'Chambre twin';
  else if (/chambre\s+familiale/i.test(text))            typeChambre = 'Chambre familiale';
  else if (/chambre\s+pmr/i.test(text))                  typeChambre = 'Chambre PMR';
  else if (/\bsuite\b/i.test(text))                      typeChambre = 'Suite';
  else if (/\bduplex\b/i.test(text))                     typeChambre = 'Duplex';
  else if (/\bloft\b/i.test(text))                       typeChambre = 'Loft';
  else if (/\bf[12345]\b/i.test(text) || /\bt[2345]\b/i.test(text)) {
    const fMatch = text.match(/\b(F[12345]|T[2345])\b/i);
    if (fMatch) typeChambre = fMatch[1].toUpperCase();
  }
  else if (/\bchambre\b/i.test(text))                    typeChambre = 'Chambre simple';
  if (typeChambre) { rawFields.typeChambre = typeChambre; }

  // ── Prescripteur ─────────────────────────────────────────────────────────
  // "SAMU SOCIAL PARIS" | "samusocialParis" (Vision camelCase) | "SIAO" | organisation en en-tête
  const samuCamelMatch = text.match(/samusocial([A-Za-z]+)/i);
  if (samuCamelMatch) {
    prescripteur = `SAMU SOCIAL ${samuCamelMatch[1].toUpperCase()}`;
    rawFields.prescripteur = prescripteur;
    fieldsFound++;
  }
  if (!prescripteur) {
    const prescPatterns = [
      /\b(SAMU\s+SOCIAL\s+(?:DE\s+)?[A-Z]+(?:\s+[A-Z]+)?)\b/i,
      /\b(SIAO\s+\d+(?:\s+[A-Z]+)?)\b/i,
      /\b(CAF\s+(?:DE\s+)?[A-Z]+)\b/i,
      /\b(CCAS\s+(?:DE\s+)?[A-Za-z]+)\b/i,
      /[Pp]rescripteur\s*:?\s*([A-Za-zÀ-ÿ\s\-]+?)(?:\n|$)/,
    ];
    for (const p of prescPatterns) {
      const m = text.match(p);
      if (m) { prescripteur = m[1].trim(); rawFields.prescripteur = prescripteur; fieldsFound++; break; }
    }
  }

  // ── Commentaire ───────────────────────────────────────────────────────────
  // Durée du séjour, type d'hébergement
  const dureeMatch = text.match(/\((\d+)\s*nuits?\)/i);
  if (dureeMatch) commentaire = `${dureeMatch[1]} nuits`;

  // ── Score de confiance ────────────────────────────────────────────────────
  const confidence = Math.min(100, Math.round((fieldsFound / totalExpected) * 100));

  return {
    data: {
      nom:             nom     || '',
      prenom:          prenom  || '',
      dateEntree:      dateEntree  || '',
      dateSortie:      dateSortie  || '',
      nombrePersonnes,
      typeChambre:     typeChambre || 'Chambre simple',
      etablissementNom,
      referenceDossier,
      prescripteur,
      commentaire,
      confidence: Math.max(confidence, 15),
    },
    rawFields,
  };
}

/**
 * Normalise une date au format YYYY-MM-DD.
 * Accepte: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY
 */
function normalizeDate(raw: string): string {
  const parts = raw.split(/[/\-.]/);
  if (parts.length !== 3) return '';

  // Détermine si c'est DD/MM/YYYY ou YYYY/MM/DD
  const [a, b, c] = parts;
  if (a.length === 4) {
    // YYYY-MM-DD déjà
    return `${a}-${b.padStart(2, '0')}-${c.padStart(2, '0')}`;
  }
  // DD/MM/YYYY → YYYY-MM-DD
  return `${c}-${b.padStart(2, '0')}-${a.padStart(2, '0')}`;
}
