/**
 * Route API OCR — côté serveur uniquement
 *
 * Supporte deux backends (par ordre de priorité) :
 *   1. Gemini Vision (GEMINI_API_KEY) — extraction structurée directe, plus simple
 *   2. Google Cloud Vision (GOOGLE_VISION_CREDENTIALS JSON base64) — OCR classique
 *
 * Les credentials ne quittent jamais le serveur.
 * Jamais de NEXT_PUBLIC_ pour ces variables.
 */
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ServiceAccount {
  type: string;
  project_id: string;
  private_key: string;
  client_email: string;
  token_uri: string;
}

interface OcrApiResponse {
  success: boolean;
  text?: string;
  error?: string;
}

// ─── Utilitaires ──────────────────────────────────────────────────────────────

function base64url(input: string | Buffer): string {
  const buf = typeof input === 'string' ? Buffer.from(input) : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ─── Backend 1 : Gemini Vision ────────────────────────────────────────────────

/**
 * Utilise Gemini 1.5 Flash pour extraire le texte d'un document.
 * Auth : simple clé API (GEMINI_API_KEY ou GOOGLE_AI_API_KEY).
 */
async function callGeminiVision(imageBase64: string, mimeType: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY non configuré');

  const prompt = `Tu es un assistant OCR spécialisé dans les documents de réservation hôtelière sociale française.
Lis attentivement ce document et retourne UNIQUEMENT le texte brut intégral extrait, sans reformulation ni interprétation.
Inclus toutes les données visibles : tableaux, en-têtes, corps, pieds de page.`;

  const body = {
    contents: [{
      parts: [
        { text: prompt },
        { inline_data: { mime_type: mimeType, data: imageBase64 } },
      ],
    }],
    generationConfig: { temperature: 0, maxOutputTokens: 4096 },
  };

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );

  type GeminiResp = {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message: string };
  };

  const data = await res.json() as GeminiResp;

  if (data.error) throw new Error(`Gemini API : ${data.error.message}`);

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  if (!text) throw new Error('Gemini : aucun texte retourné');
  return text;
}

// ─── Backend 2 : Google Cloud Vision (service account) ───────────────────────

function loadVisionCredentials(): ServiceAccount {
  const raw = process.env.GOOGLE_VISION_CREDENTIALS;
  if (!raw || raw.startsWith('REMPLACER_')) {
    throw new Error('GOOGLE_VISION_CREDENTIALS non configuré dans .env.local');
  }

  let json: string;
  try {
    const decoded = Buffer.from(raw, 'base64').toString('utf-8');
    json = decoded.startsWith('{') ? decoded : raw;
  } catch {
    json = raw;
  }

  const creds = JSON.parse(json) as ServiceAccount;
  if (!creds.client_email) throw new Error('client_email manquant dans le service account');
  if (!creds.private_key)  throw new Error('private_key manquant dans le service account');
  return creds;
}

async function getVisionAccessToken(creds: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header  = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify({
    iss:   creds.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-vision',
    aud:   creds.token_uri || 'https://oauth2.googleapis.com/token',
    iat:   now,
    exp:   now + 3600,
  }));

  const data = `${header}.${payload}`;
  const sign = crypto.createSign('RSA-SHA256');
  sign.write(data);
  sign.end();
  const sig = base64url(sign.sign(creds.private_key));
  const jwt = `${data}.${sig}`;

  const tokenRes = await fetch(creds.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  const tok = await tokenRes.json() as { access_token?: string; error?: string; error_description?: string };
  if (!tok.access_token) {
    throw new Error(`Auth Google échouée : ${tok.error} — ${tok.error_description ?? ''}`);
  }
  return tok.access_token;
}

async function callVisionApi(imageBase64: string, mimeType: string): Promise<string> {
  const creds = loadVisionCredentials();
  const token = await getVisionAccessToken(creds);

  const res = await fetch('https://vision.googleapis.com/v1/images:annotate', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [{
        image: { content: imageBase64 },
        features: [{ type: 'DOCUMENT_TEXT_DETECTION', maxResults: 1 }],
        imageContext: { languageHints: ['fr'] },
      }],
    }),
  });

  type VisionResp = {
    responses?: Array<{
      fullTextAnnotation?: { text: string };
      error?: { message: string; code: number };
    }>;
    error?: { message: string };
  };

  const data = await res.json() as VisionResp;
  if (data.error) throw new Error(`Vision API : ${data.error.message}`);

  const apiErr = data.responses?.[0]?.error;
  if (apiErr) throw new Error(`Vision API erreur ${apiErr.code} : ${apiErr.message}`);

  return data.responses?.[0]?.fullTextAnnotation?.text ?? '';
}

// ─── Handler principal ────────────────────────────────────────────────────────

export async function POST(request: NextRequest): Promise<NextResponse<OcrApiResponse>> {
  try {
    const body = await request.json() as { imageBase64?: string; mimeType?: string };
    const { imageBase64, mimeType = 'image/jpeg' } = body;

    if (!imageBase64) {
      return NextResponse.json({ success: false, error: 'Aucune image fournie' }, { status: 400 });
    }

    let text = '';
    const errors: string[] = [];

    // Tente Gemini en priorité (plus simple à configurer)
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY;
    const hasGemini = !!(geminiKey && !geminiKey.startsWith('REMPLACER_'));
    const hasVision = !!(process.env.GOOGLE_VISION_CREDENTIALS &&
                         !process.env.GOOGLE_VISION_CREDENTIALS.startsWith('REMPLACER_'));

    if (hasGemini) {
      try {
        text = await callGeminiVision(imageBase64, mimeType);
      } catch (e) {
        errors.push(`Gemini: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    // Fallback Vision API si Gemini échoue ou non configuré
    if (!text && hasVision) {
      try {
        text = await callVisionApi(imageBase64, mimeType);
      } catch (e) {
        errors.push(`Vision: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    if (!text) {
      const noConfig = !hasGemini && !hasVision;
      const msg = noConfig
        ? 'Aucun service OCR configuré. Ajoutez GEMINI_API_KEY ou GOOGLE_VISION_CREDENTIALS dans .env.local'
        : `OCR échoué : ${errors.join(' | ')}`;
      return NextResponse.json({ success: false, error: msg }, { status: 500 });
    }

    return NextResponse.json({ success: true, text });

  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur OCR inconnue';
    console.error('[OCR API]', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
