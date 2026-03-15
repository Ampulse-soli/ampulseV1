/**
 * Source unique de génération PDF pour factures et avoirs.
 * Utilise le même design (CSS) que les templates modernTemplates.ts
 * pour assurer une cohérence visuelle sur toute la plateforme.
 */
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import type { FactureWithDetails, LigneFacture, Paiement } from '@/lib/supabase';
import { loadCompanyConfig, companyConfigToVariables } from './pdfGenerator';

// ── Helpers ──────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d: string) => {
  const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
};

const STATUT_LABELS: Record<string, string> = {
  brouillon: 'BROUILLON', emise: 'ÉMISE', payee: 'PAYÉE',
  partiellement_payee: 'PARTIEL', annulee: 'ANNULÉE', en_retard: 'EN RETARD',
};

const MOYEN_LABELS: Record<string, string> = {
  especes: 'Espèces', cb: 'Carte bancaire', cheque: 'Chèque',
  virement: 'Virement', carte_cadeau: 'Carte cadeau', ota: 'OTA',
};

// ── CSS partagé (même base que modernTemplates.ts) ──────────────────────────

const DOC_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#1a1a1a;background:#fff;padding:28px 36px;line-height:1.5}
.doc-wrap{max-width:740px;margin:0 auto}
.doc-header{display:flex;align-items:flex-start;justify-content:space-between;padding-bottom:12px;border-bottom:2px solid #1a1a1a;margin-bottom:14px}
.logo-block{display:flex;flex-direction:column;align-items:flex-start}
.logo-slot{display:none;max-height:52px;max-width:180px;object-fit:contain;margin-bottom:4px}
.org-name{font-size:13px;font-weight:bold;margin-top:2px}
.org-sub{font-size:8.5px;color:#777}
.doc-issue{text-align:right;font-size:10px;line-height:1.8}
.doc-issue strong{font-size:11px}
.sender-block{font-size:10px;line-height:1.7;margin:10px 0 12px;padding:8px 10px;background:#f7f7f7;border-left:3px solid #1a1a1a}
.doc-title{text-align:center;margin:16px 0 14px;padding:10px 0;border-top:1px solid #ccc;border-bottom:1px solid #ccc}
.doc-title h1{font-size:21px;font-weight:bold;color:#1a1a1a;text-transform:uppercase;letter-spacing:1px}
.doc-title .doc-ref{font-size:10px;color:#888;margin-top:3px}
.sec-title{font-size:11px;font-weight:bold;margin:14px 0 6px;padding-bottom:3px;border-bottom:1px solid #ccc;text-transform:uppercase;letter-spacing:.4px}
.field-grid{display:grid;grid-template-columns:150px 1fr 150px 1fr;gap:4px 12px;font-size:11px;margin-bottom:10px}
.fld{color:#555;font-size:10.5px}
.fval{font-size:11px;font-weight:500}
table{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:11px}
th{background:#eeeeee;border:1px solid #aaa;padding:5px 7px;font-weight:bold;text-align:center;font-size:11px}
td{border:1px solid #aaa;padding:5px 7px;vertical-align:middle}
.totals-block{display:flex;justify-content:flex-end;margin-top:4px}
.totals-inner{min-width:280px;border:1px solid #ccc}
.tot-row{display:flex;justify-content:space-between;padding:4px 8px;font-size:11px;border-bottom:1px solid #eee}
.tot-row.final{font-weight:bold;font-size:12px;background:#eeeeee;border-bottom:none;padding:5px 8px}
.tot-row.paid{color:#16a34a}
.tot-row.due{color:#dc2626}
.paiement-row{display:flex;justify-content:space-between;align-items:center;padding:3px 8px;font-size:10px;border-bottom:1px solid #f0f0f0}
.paiement-row .montant{color:#16a34a;font-weight:bold}
.legal-text{font-size:10px;color:#555;line-height:1.5;text-align:justify;margin-top:14px;padding-top:10px;border-top:1px solid #eee}
.doc-footer{border-top:1px solid #bbb;margin-top:14px;padding-top:8px;text-align:center;font-size:10px;color:#777;line-height:1.6}
.badge{display:inline-block;padding:2px 10px;border-radius:3px;font-size:9px;font-weight:bold;color:#fff;margin-left:8px}
.badge-emise{background:#2563eb}
.badge-payee{background:#16a34a}
.badge-partiellement_payee{background:#ea580c}
.badge-annulee{background:#6b7280}
.badge-brouillon{background:#9ca3af}
.badge-en_retard{background:#dc2626}
.avoir-accent{color:#9333ea}
.avoir-header{border-bottom-color:#9333ea !important}
.avoir-header .org-name{color:#9333ea}
`;

// ── Générateur HTML ─────────────────────────────────────────────────────────

function buildFactureHTML(data: FactureWithDetails, hotelNom: string): string {
  const isAvoir = data.type === 'avoir';
  const lignes = data.lignes || [];
  const paiements = data.paiements || [];

  // Charger config entreprise
  const companyConfig = loadCompanyConfig();
  const cv = companyConfig ? companyConfigToVariables(companyConfig) : {} as Record<string, string>;

  const nomEtab = cv.nom_etablissement || hotelNom;
  const adresseEtab = cv.adresse_complete_entreprise || cv.adresse_etablissement || '';
  const telEtab = cv.telephone_etablissement || '';
  const emailEtab = cv.email_etablissement || '';
  const siret = cv.siret || '';
  const tva = cv.tva_intracommunautaire || '';
  const iban = cv.iban || '';
  const bic = cv.bic || '';
  const piedDePage = cv.pied_de_page || '';
  const mentionsLegales = cv.mentions_legales || '';

  const docTitle = isAvoir ? 'AVOIR' : 'FACTURE';
  const headerClass = isAvoir ? 'doc-header avoir-header' : 'doc-header';
  const titleClass = isAvoir ? 'avoir-accent' : '';

  // Extraire le nom de l'usager pris en charge depuis les notes
  const usagerMatch = data.notes?.match(/Usager pris en charge\s*:\s*(.+?)(?:\s*$)/);
  const usagerNom = usagerMatch ? usagerMatch[1].trim() : '';

  // Lignes du tableau
  const lignesHTML = lignes.map((l: LigneFacture, i: number) => `
    <tr style="background:${i % 2 === 0 ? '#fff' : '#f9fafb'}">
      <td>${l.description}</td>
      <td style="text-align:center">${l.quantite}</td>
      <td style="text-align:right">${fmt(l.prix_unitaire_ht)} €</td>
      <td style="text-align:center">${l.taux_tva_valeur}%</td>
      <td style="text-align:right">${fmt(l.montant_ht)} €</td>
      <td style="text-align:right">${fmt(l.montant_ttc)} €</td>
    </tr>
  `).join('');

  // Paiements
  const paiementsHTML = paiements.length > 0 ? `
    <div class="sec-title" style="margin-top:14px">Historique des paiements</div>
    ${paiements.map((p: Paiement, i: number) => `
      <div class="paiement-row" style="background:${i % 2 === 0 ? '#f9fafb' : '#fff'}">
        <span>${fmtDate(p.date_paiement)}</span>
        <span>${MOYEN_LABELS[p.moyen_paiement] || p.moyen_paiement}</span>
        <span>${p.reference || ''}</span>
        <span class="montant">+${fmt(p.montant)} €</span>
      </div>
    `).join('')}
  ` : '';

  // Totaux supplémentaires (payé / restant)
  let totauxSupp = '';
  if (!isAvoir && data.montant_paye > 0) {
    totauxSupp += `<div class="tot-row paid"><span>Payé</span><span>${fmt(data.montant_paye)} €</span></div>`;
    const restant = data.montant_ttc - data.montant_paye;
    if (restant > 0) {
      totauxSupp += `<div class="tot-row due"><span>Restant dû</span><span>${fmt(restant)} €</span></div>`;
    }
  }

  // Référence facture originale pour les avoirs
  const refOrigine = isAvoir && data.facture_originale_id
    ? `<div style="font-size:10px;color:#9333ea;margin-top:4px">Réf. facture originale : ${data.notes || ''}</div>`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>${DOC_CSS}</style>
</head>
<body>
<div class="doc-wrap">

  <!-- HEADER -->
  <div class="${headerClass}">
    <div class="logo-block">
      <img class="logo-slot" src="" alt="Logo" />
      <div class="org-name">${nomEtab}</div>
      <div class="org-sub">${adresseEtab}</div>
      ${telEtab || emailEtab ? `<div class="org-sub">${[telEtab ? `Tél : ${telEtab}` : '', emailEtab].filter(Boolean).join(' | ')}</div>` : ''}
    </div>
    <div class="doc-issue">
      <strong class="${titleClass}">${docTitle} N° ${data.numero}</strong><br>
      Date : ${fmtDate(data.date_emission)}<br>
      ${data.date_echeance ? `Échéance : ${fmtDate(data.date_echeance)}<br>` : ''}
      ${siret ? `SIRET : ${siret}<br>` : ''}
      ${tva ? `TVA : ${tva}` : ''}
      <span class="badge badge-${data.statut}">${STATUT_LABELS[data.statut] || data.statut.toUpperCase()}</span>
    </div>
  </div>

  <!-- EXPÉDITEUR -->
  <div class="sender-block">
    <strong>${nomEtab}</strong> &mdash; ${adresseEtab}
    ${siret ? ` | SIRET : ${siret}` : ''}${iban ? ` | IBAN : ${iban}` : ''}${bic ? ` | BIC : ${bic}` : ''}
  </div>

  <!-- CLIENT -->
  <div class="sec-title">Facturé à</div>
  <div class="field-grid">
    <span class="fld">Client</span>
    <span class="fval">${data.client_nom || '—'}</span>
    <span class="fld">Email</span>
    <span class="fval">${data.client_email || '—'}</span>
    <span class="fld">Adresse</span>
    <span class="fval">${data.client_adresse || '—'}</span>
    <span class="fld">SIRET</span>
    <span class="fval">${data.client_siret || '—'}</span>
  </div>
  ${refOrigine}

  <!-- USAGER PRIS EN CHARGE -->
  ${usagerNom ? `
  <div class="sec-title">Usager pris en charge</div>
  <div class="field-grid">
    <span class="fld">Nom</span>
    <span class="fval">${usagerNom}</span>
    <span class="fld">N° Réservation</span>
    <span class="fval">${data.reservation_id ? `#${data.reservation_id}` : '—'}</span>
  </div>
  ` : ''}

  <!-- LIGNES -->
  <div class="sec-title">Détail des prestations</div>
  <table>
    <thead>
      <tr>
        <th style="text-align:left">Description</th>
        <th>Qté</th>
        <th>P.U. HT</th>
        <th>TVA</th>
        <th>HT</th>
        <th>TTC</th>
      </tr>
    </thead>
    <tbody>
      ${lignesHTML || '<tr><td colspan="6" style="text-align:center;color:#999">Aucune ligne</td></tr>'}
    </tbody>
  </table>

  <!-- TOTAUX -->
  <div class="totals-block">
    <div class="totals-inner">
      <div class="tot-row"><span>Sous-total HT</span><span>${fmt(data.montant_ht)} €</span></div>
      <div class="tot-row"><span>TVA</span><span>${fmt(data.montant_tva)} €</span></div>
      <div class="tot-row final"><span>TOTAL TTC</span><span>${fmt(data.montant_ttc)} €</span></div>
      ${totauxSupp}
    </div>
  </div>

  <!-- PAIEMENTS -->
  ${paiementsHTML}

  <!-- NOTES -->
  ${data.notes ? `<div style="margin-top:12px;font-size:10px;font-style:italic;color:#666">Notes : ${data.notes.replace(/\s*—\s*Usager pris en charge\s*:.+$/, '')}</div>` : ''}

  <!-- INFORMATIONS DE PAIEMENT -->
  ${!isAvoir && (iban || bic) ? `
  <div class="sec-title" style="margin-top:14px">Informations de paiement</div>
  <div class="field-grid">
    <span class="fld">Mode de paiement</span>
    <span class="fval">Virement bancaire</span>
    <span class="fld">Délai</span>
    <span class="fval">${data.conditions_paiement || '30 jours'}</span>
    <span class="fld">IBAN</span>
    <span class="fval">${iban}</span>
    <span class="fld">BIC</span>
    <span class="fval">${bic}</span>
  </div>` : ''}

  <!-- MENTIONS LÉGALES -->
  <div class="legal-text">
    Conformément à la loi n°92-1442 du 31 décembre 1992, tout retard de paiement entraîne de plein droit l'application de pénalités de retard calculées au taux d'intérêt légal multiplié par 3, ainsi qu'une indemnité forfaitaire de 40 €.
    ${mentionsLegales}
  </div>

  <!-- PIED DE PAGE -->
  <div class="doc-footer">
    ${nomEtab} &mdash; ${adresseEtab}
    ${siret ? ` | SIRET : ${siret}` : ''}
    ${piedDePage ? `<br>${piedDePage}` : ''}
    <br>Document généré le ${new Date().toLocaleDateString('fr-FR')}
  </div>

</div>
</body>
</html>`;
}

// ── Fonction publique : génération et téléchargement PDF ─────────────────────

export async function generateFactureDocument(
  data: FactureWithDetails,
  hotelNom: string,
  options?: { download?: boolean }
): Promise<Blob> {
  const html = buildFactureHTML(data, hotelNom);

  // Rendu HTML → Canvas → PDF (même pipeline que PDFGenerator)
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;
  tempDiv.style.position = 'absolute';
  tempDiv.style.left = '-9999px';
  tempDiv.style.top = '0';
  tempDiv.style.width = '800px';
  tempDiv.style.backgroundColor = 'white';
  document.body.appendChild(tempDiv);

  try {
    const canvas = await html2canvas(tempDiv, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const imgData = canvas.toDataURL('image/png');
    const pdfWidth = 210;
    const imgWidth = pdfWidth - 40;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    pdf.addImage(imgData, 'PNG', 20, 20, imgWidth, imgHeight);

    const blob = pdf.output('blob');

    if (options?.download !== false) {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${data.numero}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    return blob;
  } finally {
    document.body.removeChild(tempDiv);
  }
}
