/**
 * OCR Service — Extraction de données depuis un document
 *
 * Phase 2 : Intégration Google Cloud Vision API (côté serveur via /api/ocr)
 *
 * Architecture sécurisée :
 *   Browser → POST /api/ocr (image base64) → Serveur → Google Vision API
 *   Les credentials Google ne quittent jamais le serveur.
 *
 * Phase 1 (mock) conservée en fallback développement si les credentials
 * ne sont pas encore configurés.
 */
import { parseOcrText, type ExtractedReservationData } from './ocrParser';
export type { ExtractedReservationData } from './ocrParser';

export interface OcrResult {
  success: boolean;
  data?: ExtractedReservationData;
  error?: string;
  rawText?: string;          // Texte brut extrait (utile pour debug)
}

/**
 * Convertit un fichier en base64 (compatible navigateur).
 */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // result = "data:image/jpeg;base64,/9j/4AAQ..."
      const base64 = result.split(',')[1];
      if (!base64) { reject(new Error('Conversion base64 échouée')); return; }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Lecture du fichier échouée'));
    reader.readAsDataURL(file);
  });
}

/**
 * Extrait les données de réservation depuis un fichier document.
 *
 * Appelle la route API /api/ocr (côté serveur) qui communique avec
 * Google Cloud Vision. Les credentials ne sont jamais exposés au client.
 *
 * En développement, si les credentials ne sont pas configurés, retourne
 * une erreur explicite (plus de mock silencieux).
 */
export async function extractReservationDataFromDocument(file: File): Promise<OcrResult> {
  try {
    // 1. Convertir l'image en base64
    const imageBase64 = await fileToBase64(file);

    // 2. Appeler la route API serveur
    const response = await fetch('/api/ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64,
        mimeType: file.type || 'image/jpeg',
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
      return {
        success: false,
        error: (err as { error?: string }).error || `Erreur serveur : ${response.status}`,
      };
    }

    const result = await response.json() as { success: boolean; text?: string; error?: string };

    if (!result.success || !result.text) {
      return {
        success: false,
        error: result.error || 'Aucun texte extrait du document',
      };
    }

    const rawText = result.text;

    if (!rawText.trim()) {
      return {
        success: false,
        error: 'Le document ne contient pas de texte lisible',
      };
    }

    // 3. Parser le texte extrait
    const { data } = parseOcrText(rawText);

    // 4. Valider les champs minimum requis
    if (!data.dateEntree || !data.dateSortie) {
      // Retourner quand même le résultat — l'utilisateur pourra compléter manuellement
      return {
        success: true,
        data: { ...data, confidence: Math.min(data.confidence, 50) },
        rawText,
      };
    }

    return {
      success: true,
      data,
      rawText,
    };

  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Erreur inattendue lors de l\'analyse OCR',
    };
  }
}
