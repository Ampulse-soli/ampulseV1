// ── Minimal shared CSS injected into every template ──
const MINIMAL_CSS = `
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
.attention{font-size:11px;margin:10px 0 14px}
.doc-title{text-align:center;margin:16px 0 14px;padding:10px 0;border-top:1px solid #ccc;border-bottom:1px solid #ccc}
.doc-title h1{font-size:21px;font-weight:bold;color:#1a1a1a;text-transform:uppercase;letter-spacing:1px}
.doc-ref{font-size:10px;color:#888;margin-top:3px}
table{width:100%;border-collapse:collapse;margin-bottom:10px;font-size:11px}
th{background:#eeeeee;border:1px solid #aaa;padding:5px 7px;font-weight:bold;text-align:center;font-size:11px}
td{border:1px solid #aaa;padding:5px 7px;vertical-align:middle}
.sec-title{font-size:11px;font-weight:bold;margin:14px 0 6px;padding-bottom:3px;border-bottom:1px solid #ccc;text-transform:uppercase;letter-spacing:.4px}
.field-grid{display:grid;grid-template-columns:150px 1fr 150px 1fr;gap:4px 12px;font-size:11px;margin-bottom:10px}
.field-grid-2{display:grid;grid-template-columns:150px 1fr;gap:4px 12px;font-size:11px;margin-bottom:10px}
.fld{color:#555;font-size:10.5px}
.fval{font-size:11px;font-weight:500}
.totals-block{display:flex;justify-content:flex-end;margin-top:4px}
.totals-inner{min-width:260px;border:1px solid #ccc}
.tot-row{display:flex;justify-content:space-between;padding:4px 8px;font-size:11px;border-bottom:1px solid #eee}
.tot-row.final{font-weight:bold;font-size:12px;background:#eeeeee;border-bottom:none;padding:5px 8px}
.highlight-box{background:#f5f5f5;border:1px solid #ccc;border-left:3px solid #1a1a1a;padding:8px 12px;margin:10px 0;font-size:11px}
.legal-text{font-size:10px;color:#555;line-height:1.5;text-align:justify;margin-top:14px;padding-top:10px;border-top:1px solid #eee}
.doc-footer{border-top:1px solid #bbb;margin-top:14px;padding-top:8px;text-align:center;font-size:10px;color:#777;line-height:1.6}
`;

export const getModernTemplate = (type: string): string => {
  switch (type) {

    // ════════════════════════════════════════════════════
    //  FACTURE
    // ════════════════════════════════════════════════════
    case 'facture':
      return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>${MINIMAL_CSS}</style>
</head>
<body>
<div class="doc-wrap">

  <!-- HEADER -->
  <div data-section="header" class="doc-header">
    <div class="logo-block">
      <img class="logo-slot" src="" alt="Logo" />
      <div class="org-name">{{nom_etablissement}}</div>
      <div class="org-sub">{{adresse_etablissement}}</div>
      <div class="org-sub">Tél : {{telephone_etablissement}} &nbsp;|&nbsp; {{email_etablissement}}</div>
    </div>
    <div class="doc-issue">
      <strong>FACTURE N° {{numero_facture}}</strong><br>
      Date : {{date_generation}}<br>
      Échéance : {{date_echeance}}<br>
      SIRET : {{siret}}<br>
      TVA : {{tva_intracommunautaire}}
    </div>
  </div>

  <!-- EXPÉDITEUR / DESTINATAIRE -->
  <div data-section="sender" class="sender-block">
    <strong>{{nom_etablissement}}</strong> &mdash; {{adresse_etablissement}}<br>
    SIRET&nbsp;: {{siret}} &nbsp;|&nbsp; IBAN&nbsp;: {{iban}} &nbsp;|&nbsp; BIC&nbsp;: {{bic}}
  </div>

  <div data-section="invoice-client">
    <div class="sec-title">Destinataire</div>
    <div class="field-grid">
      <span class="fld">Nom / Organisme</span>
      <span class="fval">{{nom_destinataire}}</span>
      <span class="fld">Service</span>
      <span class="fval">{{service_destinataire}}</span>

      <span class="fld">Adresse</span>
      <span class="fval">{{adresse_destinataire}}</span>
      <span class="fld">N° de marché</span>
      <span class="fval">{{numero_marche}}</span>

      <span class="fld">Email</span>
      <span class="fval">{{email_destinataire}}</span>
      <span class="fld">Période de facturation</span>
      <span class="fval">{{date_debut}} &ndash; {{date_fin}}</span>
    </div>
  </div>

  <!-- PRESTATIONS -->
  <div data-section="services">
    <div class="sec-title">Détail des prestations</div>
    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Chambre</th>
          <th>Période</th>
          <th>Nb nuits</th>
          <th>Prix HT / nuit</th>
          <th>Total HT</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Hébergement &mdash; {{type_chambre}}</td>
          <td style="text-align:center">{{numero_chambre}}</td>
          <td style="text-align:center">{{date_arrivee}} &ndash; {{date_depart}}</td>
          <td style="text-align:center">{{nombre_nuits}}</td>
          <td style="text-align:right">{{prix_nuit}} €</td>
          <td style="text-align:right">{{total_ht}} €</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- TOTAUX -->
  <div data-section="totals">
    <div class="totals-block">
      <div class="totals-inner">
        <div class="tot-row"><span>Sous-total HT</span><span>{{total_ht}} €</span></div>
        <div class="tot-row"><span>TVA (0 % — art. 293B CGI)</span><span>0,00 €</span></div>
        <div class="tot-row final"><span>TOTAL TTC</span><span>{{total_ttc}} €</span></div>
      </div>
    </div>
  </div>

  <!-- PAIEMENT -->
  <div data-section="payment">
    <div class="sec-title" style="margin-top:12px">Informations de paiement</div>
    <div class="field-grid">
      <span class="fld">Mode de paiement</span>
      <span class="fval">Virement bancaire</span>
      <span class="fld">Délai</span>
      <span class="fval">30 jours</span>

      <span class="fld">IBAN</span>
      <span class="fval">{{iban}}</span>
      <span class="fld">BIC</span>
      <span class="fval">{{bic}}</span>
    </div>
  </div>

  <!-- MENTIONS LÉGALES -->
  <div data-section="legal">
    <div class="legal-text">
      Conformément à la loi n°92-1442 du 31 décembre 1992, tout retard de paiement entraîne de plein droit, dès le lendemain de la date d'échéance, l'application de pénalités de retard calculées au taux d'intérêt légal multiplié par 3, ainsi qu'une indemnité forfaitaire pour frais de recouvrement de 40 €.
      TVA non applicable — art. 293B du CGI. {{mentions_legales}}
    </div>
  </div>

  <!-- PIED DE PAGE -->
  <div data-section="page-number">
    <div class="doc-footer">
      {{nom_etablissement}} &mdash; {{adresse_etablissement}}<br>
      SIRET : {{siret}} &nbsp;|&nbsp; {{pied_de_page}}
    </div>
  </div>

</div>
</body>
</html>`;

    // ════════════════════════════════════════════════════
    //  BON DE RÉSERVATION
    // ════════════════════════════════════════════════════
    case 'bon_reservation':
      return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>${MINIMAL_CSS}</style>
</head>
<body>
<div class="doc-wrap">

  <!-- HEADER -->
  <div data-section="header" class="doc-header">
    <div class="logo-block">
      <img class="logo-slot" src="" alt="Logo" />
      <div class="org-name">{{nom_etablissement}}</div>
      <div class="org-sub">{{adresse_etablissement}}</div>
      <div class="org-sub">Tél : {{telephone_etablissement}} &nbsp;|&nbsp; {{email_etablissement}}</div>
    </div>
    <div class="doc-issue">
      <strong>Émis le : {{date_generation}}</strong><br>
      SIRET : {{siret}}<br>
      {{nom_etablissement}}
    </div>
  </div>

  <!-- EXPÉDITEUR -->
  <div data-section="sender" class="sender-block">
    <strong>{{nom_etablissement}}</strong><br>
    {{adresse_etablissement}} &nbsp;|&nbsp; Tél : {{telephone_etablissement}} &nbsp;|&nbsp; {{email_etablissement}}
  </div>

  <!-- PRESCRIPTEUR -->
  <div data-section="prescripteur">
    <div class="attention">
      À l'attention de : <strong>{{nom_prescripteur}}</strong> &mdash; {{organisme_prescripteur}}
    </div>
  </div>

  <!-- TITRE -->
  <div class="doc-title">
    <h1>Bon de Réservation</h1>
    <div class="doc-ref">Réf. N° {{numero_reservation}}</div>
  </div>

  <!-- HÉBERGEMENT -->
  <div data-section="hebergement">
    <div class="sec-title">Hébergement</div>
    <table>
      <thead>
        <tr>
          <th>Établissement</th>
          <th>N° Chambre</th>
          <th>Type</th>
          <th>Cap. chb</th>
          <th>Nb pers.</th>
          <th>Prix nuit HT</th>
          <th>Prix nuit TTC</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{{nom_etablissement}}</td>
          <td style="text-align:center">{{numero_chambre}}</td>
          <td style="text-align:center">{{type_chambre}}</td>
          <td style="text-align:center">{{nombre_personnes}}</td>
          <td style="text-align:center">{{nombre_personnes}}</td>
          <td style="text-align:right">{{prix_nuit}} €</td>
          <td style="text-align:right">{{prix_nuit}} €</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- SÉJOUR -->
  <div data-section="sejour">
    <div class="sec-title">Période de séjour</div>
    <table>
      <thead>
        <tr>
          <th>Date d'arrivée</th>
          <th>Date de départ</th>
          <th>Nb nuits</th>
          <th>Nb facturées</th>
          <th>Total TTC</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:center">{{date_arrivee}}</td>
          <td style="text-align:center">{{date_depart}}</td>
          <td style="text-align:center">{{nombre_nuits}}</td>
          <td style="text-align:center">{{nombre_nuits}}</td>
          <td style="text-align:right;font-weight:bold">{{total_ttc}} €</td>
        </tr>
      </tbody>
    </table>
    <div class="field-grid-2" style="margin-top:6px">
      <span class="fld">Prise en charge</span>
      <span class="fval">{{prise_charge}} €</span>
      <span class="fld">Reste à charge</span>
      <span class="fval">{{reste_charge}} €</span>
    </div>
  </div>

  <!-- BÉNÉFICIAIRE -->
  <div data-section="beneficiaire">
    <div class="sec-title">Bénéficiaire</div>
    <div class="field-grid">
      <span class="fld">Nom</span>
      <span class="fval">{{nom_beneficiaire}}</span>
      <span class="fld">Prénom</span>
      <span class="fval">{{prenom_beneficiaire}}</span>

      <span class="fld">Adresse</span>
      <span class="fval">{{adresse_beneficiaire}}</span>
      <span class="fld">Téléphone</span>
      <span class="fval">{{telephone_beneficiaire}}</span>
    </div>
  </div>

  <!-- OCCUPANTS -->
  <div data-section="occupants">
    <div class="sec-title">Occupants</div>
    <table>
      <thead>
        <tr>
          <th>Nom</th>
          <th>Prénom</th>
          <th>Type</th>
          <th>Âge</th>
          <th>Date de naissance</th>
          <th>Chambre</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{{chef_famille}}</td>
          <td>&mdash;</td>
          <td>Chef de famille</td>
          <td>&mdash;</td>
          <td>&mdash;</td>
          <td>{{numero_chambre}}</td>
        </tr>
        <tr>
          <td colspan="6" style="color:#aaa;font-style:italic;text-align:center">{{occupant_1}}</td>
        </tr>
        <tr>
          <td colspan="6" style="color:#aaa;font-style:italic;text-align:center">{{occupant_2}}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- CONFIRMATION -->
  <div data-section="confirmation">
    <div class="highlight-box">
      <strong>Confirmation de réservation</strong><br>
      Cette réservation est confirmée sous réserve de disponibilité et de la validation du prescripteur.
      Toute annulation doit être notifiée au moins 48h à l'avance.<br>
      <strong>Prescripteur :</strong> {{nom_prescripteur}} &mdash; {{organisme_prescripteur}}<br>
      <strong>Conditions particulières :</strong> {{conditions_particulieres}}
    </div>
  </div>

  <!-- PIED DE PAGE -->
  <div data-section="footer">
    <div class="doc-footer">
      {{nom_etablissement}} &mdash; {{adresse_etablissement}}<br>
      SIRET : {{siret}} &nbsp;|&nbsp; {{email_etablissement}} &nbsp;|&nbsp; Tél : {{telephone_etablissement}}<br>
      {{pied_de_page}}
    </div>
  </div>

</div>
</body>
</html>`;

    // ════════════════════════════════════════════════════
    //  PROLONGATION DE RÉSERVATION
    // ════════════════════════════════════════════════════
    case 'prolongation_reservation':
      return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>${MINIMAL_CSS}</style>
</head>
<body>
<div class="doc-wrap">

  <!-- HEADER -->
  <div data-section="header" class="doc-header">
    <div class="logo-block">
      <img class="logo-slot" src="" alt="Logo" />
      <div class="org-name">{{nom_etablissement}}</div>
      <div class="org-sub">{{adresse_etablissement}}</div>
      <div class="org-sub">Tél : {{telephone_etablissement}} &nbsp;|&nbsp; {{email_etablissement}}</div>
    </div>
    <div class="doc-issue">
      <strong>Émis le : {{date_generation}}</strong><br>
      SIRET : {{siret}}<br>
      {{nom_etablissement}}
    </div>
  </div>

  <!-- EXPÉDITEUR -->
  <div data-section="sender" class="sender-block">
    <strong>{{nom_etablissement}}</strong><br>
    {{adresse_etablissement}} &nbsp;|&nbsp; Tél : {{telephone_etablissement}} &nbsp;|&nbsp; {{email_etablissement}}
  </div>

  <!-- PRESCRIPTEUR -->
  <div data-section="prescripteur">
    <div class="attention">
      À l'attention de : <strong>{{nom_prescripteur}}</strong> &mdash; {{organisme_prescripteur}}
    </div>
  </div>

  <!-- TITRE -->
  <div class="doc-title">
    <h1>Prolongation de Réservation</h1>
    <div class="doc-ref">Prolongation N° {{numero_prolongation}} &nbsp;|&nbsp; Réservation N° {{numero_reservation}}</div>
  </div>

  <!-- INFOS PROLONGATION -->
  <div data-section="info-prolongation">
    <div class="sec-title">Informations de la prolongation</div>
    <div class="field-grid">
      <span class="fld">N° Prolongation</span>
      <span class="fval">{{numero_prolongation}}</span>
      <span class="fld">N° Réservation initial</span>
      <span class="fval">{{numero_reservation}}</span>

      <span class="fld">Bénéficiaire</span>
      <span class="fval">{{nom_beneficiaire}} {{prenom_beneficiaire}}</span>
      <span class="fld">Chambre</span>
      <span class="fval">{{numero_chambre}} &mdash; {{type_chambre}}</span>
    </div>
  </div>

  <!-- PÉRIODES -->
  <div data-section="periodes">
    <div class="sec-title">Périodes</div>
    <table>
      <thead>
        <tr>
          <th></th>
          <th>Date de début</th>
          <th>Date de fin</th>
          <th>Nb nuits</th>
          <th>Prix / nuit</th>
          <th>Total TTC</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Période initiale</strong></td>
          <td style="text-align:center">{{date_arrivee}}</td>
          <td style="text-align:center">{{date_depart}}</td>
          <td style="text-align:center">{{nombre_nuits}}</td>
          <td style="text-align:right">{{prix_nuit}} €</td>
          <td style="text-align:right">{{total_ttc}} €</td>
        </tr>
        <tr style="background:#f9f9f9">
          <td><strong>Prolongation</strong></td>
          <td style="text-align:center">{{date_debut}}</td>
          <td style="text-align:center">{{date_fin}}</td>
          <td style="text-align:center">{{nombre_nuits}}</td>
          <td style="text-align:right">{{prix_nuit}} €</td>
          <td style="text-align:right;font-weight:bold">{{montant_supplementaire}} €</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- INFOS FINANCIÈRES -->
  <div data-section="financier">
    <div class="sec-title">Informations financières</div>
    <div class="field-grid">
      <span class="fld">Montant supplémentaire</span>
      <span class="fval">{{montant_supplementaire}} €</span>
      <span class="fld">Prise en charge</span>
      <span class="fval">{{prise_charge}} €</span>

      <span class="fld">Reste à charge</span>
      <span class="fval">{{reste_charge}} €</span>
      <span class="fld">Coût total prolongation</span>
      <span class="fval" style="font-weight:bold">{{cout_prestation}} €</span>
    </div>
  </div>

  <!-- HÉBERGEMENT -->
  <div data-section="hebergement">
    <div class="sec-title">Hébergement</div>
    <div class="field-grid">
      <span class="fld">Établissement</span>
      <span class="fval">{{nom_etablissement}}</span>
      <span class="fld">Chambre</span>
      <span class="fval">{{numero_chambre}} &mdash; {{type_chambre}}</span>

      <span class="fld">Adresse</span>
      <span class="fval" style="grid-column:2/5">{{adresse_etablissement}}</span>
    </div>
  </div>

  <!-- OCCUPANTS -->
  <div data-section="occupants">
    <div class="sec-title">Occupants</div>
    <table>
      <thead>
        <tr>
          <th>Nom</th>
          <th>Prénom</th>
          <th>Type</th>
          <th>Chambre</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{{chef_famille}}</td>
          <td>&mdash;</td>
          <td>Chef de famille</td>
          <td>{{numero_chambre}}</td>
        </tr>
        <tr>
          <td colspan="4" style="color:#aaa;font-style:italic;text-align:center">{{occupant_1}}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- MOTIF -->
  <div data-section="motif">
    <div class="sec-title">Motif de prolongation</div>
    <div class="highlight-box">{{informations_complementaires}}</div>
  </div>

  <!-- CONFIRMATION -->
  <div data-section="confirmation">
    <div class="highlight-box">
      <strong>Validation de la prolongation</strong><br>
      Cette prolongation est émise suite à la demande du prescripteur et sous réserve de disponibilité.<br>
      <strong>Prescripteur :</strong> {{nom_prescripteur}} &mdash; {{organisme_prescripteur}}<br>
      <strong>Conditions particulières :</strong> {{conditions_particulieres}}
    </div>
  </div>

  <!-- PIED DE PAGE -->
  <div data-section="footer">
    <div class="doc-footer">
      {{nom_etablissement}} &mdash; {{adresse_etablissement}}<br>
      SIRET : {{siret}} &nbsp;|&nbsp; {{email_etablissement}} &nbsp;|&nbsp; Tél : {{telephone_etablissement}}<br>
      {{pied_de_page}}
    </div>
  </div>

</div>
</body>
</html>`;

    // ════════════════════════════════════════════════════
    //  FIN DE PRISE EN CHARGE
    // ════════════════════════════════════════════════════
    case 'fin_prise_charge':
      return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>${MINIMAL_CSS}</style>
</head>
<body>
<div class="doc-wrap">

  <!-- HEADER -->
  <div data-section="header" class="doc-header">
    <div class="logo-block">
      <img class="logo-slot" src="" alt="Logo" />
      <div class="org-name">{{nom_etablissement}}</div>
      <div class="org-sub">{{adresse_etablissement}}</div>
      <div class="org-sub">Tél : {{telephone_etablissement}} &nbsp;|&nbsp; {{email_etablissement}}</div>
    </div>
    <div class="doc-issue">
      <strong>Émis le : {{date_generation}}</strong><br>
      SIRET : {{siret}}<br>
      {{nom_etablissement}}
    </div>
  </div>

  <!-- EXPÉDITEUR -->
  <div data-section="sender" class="sender-block">
    <strong>{{nom_etablissement}}</strong><br>
    {{adresse_etablissement}} &nbsp;|&nbsp; Tél : {{telephone_etablissement}} &nbsp;|&nbsp; {{email_etablissement}}
  </div>

  <!-- PRESCRIPTEUR -->
  <div data-section="prescripteur-destinataire">
    <div class="attention">
      À l'attention de : <strong>{{nom_prescripteur}}</strong> &mdash; {{organisme_prescripteur}}
    </div>
  </div>

  <!-- TITRE -->
  <div class="doc-title">
    <h1>Fin de Prise en Charge</h1>
    <div class="doc-ref">N° {{numero_fin_charge}} &nbsp;|&nbsp; Réservation N° {{numero_reservation}}</div>
  </div>

  <!-- INFOS FIN DE PRISE EN CHARGE -->
  <div data-section="info-fin">
    <div class="sec-title">Informations de fin de prise en charge</div>
    <div class="field-grid">
      <span class="fld">N° Fin de charge</span>
      <span class="fval">{{numero_fin_charge}}</span>
      <span class="fld">N° Réservation</span>
      <span class="fval">{{numero_reservation}}</span>

      <span class="fld">Date d'arrivée</span>
      <span class="fval">{{date_arrivee}}</span>
      <span class="fld">Date de départ</span>
      <span class="fval">{{date_depart}}</span>

      <span class="fld">Durée totale</span>
      <span class="fval">{{nombre_nuits}} nuits</span>
      <span class="fld">Date de fin de charge</span>
      <span class="fval">{{date_fin}}</span>
    </div>
  </div>

  <!-- OCCUPANTS -->
  <div data-section="occupants">
    <div class="sec-title">Occupants</div>
    <table>
      <thead>
        <tr>
          <th>Nom</th>
          <th>Prénom</th>
          <th>Type</th>
          <th>Date de naissance</th>
          <th>Chambre</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{{chef_famille}}</td>
          <td>&mdash;</td>
          <td>Chef de famille</td>
          <td>&mdash;</td>
          <td>{{numero_chambre}}</td>
        </tr>
        <tr>
          <td colspan="5" style="color:#aaa;font-style:italic;text-align:center">{{occupant_1}}</td>
        </tr>
        <tr>
          <td colspan="5" style="color:#aaa;font-style:italic;text-align:center">{{occupant_2}}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- HÉBERGEMENT -->
  <div data-section="hebergement">
    <div class="sec-title">Hébergement</div>
    <div class="field-grid">
      <span class="fld">Établissement</span>
      <span class="fval">{{nom_etablissement}}</span>
      <span class="fld">Chambre</span>
      <span class="fval">{{numero_chambre}} &mdash; {{type_chambre}}</span>

      <span class="fld">Adresse</span>
      <span class="fval" style="grid-column:2/5">{{adresse_etablissement}}</span>
    </div>
  </div>

  <!-- PRESCRIPTEUR / FINANCEUR -->
  <div data-section="prescripteur-financeur">
    <div class="sec-title">Prescripteur / Financeur</div>
    <div class="field-grid">
      <span class="fld">Prescripteur</span>
      <span class="fval">{{nom_prescripteur}}</span>
      <span class="fld">Organisme</span>
      <span class="fval">{{organisme_prescripteur}}</span>

      <span class="fld">Téléphone</span>
      <span class="fval">{{telephone_prescripteur}}</span>
      <span class="fld">Email</span>
      <span class="fval">{{email_prescripteur}}</span>
    </div>
  </div>

  <!-- RÉCAPITULATIF FINANCIER -->
  <div data-section="recapitulatif">
    <div class="sec-title">Récapitulatif financier</div>
    <table>
      <thead>
        <tr>
          <th>Période</th>
          <th>Nb nuits</th>
          <th>Prix / nuit TTC</th>
          <th>Total facturé</th>
          <th>Prise en charge</th>
          <th>Reste à charge</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{{date_arrivee}} &ndash; {{date_depart}}</td>
          <td style="text-align:center">{{nombre_nuits}}</td>
          <td style="text-align:right">{{prix_nuit}} €</td>
          <td style="text-align:right">{{total_ttc}} €</td>
          <td style="text-align:right">{{prise_charge}} €</td>
          <td style="text-align:right;font-weight:bold">{{reste_charge}} €</td>
        </tr>
      </tbody>
    </table>
    <div class="totals-block" style="margin-top:6px">
      <div class="totals-inner">
        <div class="tot-row"><span>Total facturé TTC</span><span>{{total_ttc}} €</span></div>
        <div class="tot-row"><span>Total prise en charge</span><span>{{prise_charge}} €</span></div>
        <div class="tot-row final"><span>Reste à charge</span><span>{{reste_charge}} €</span></div>
      </div>
    </div>
  </div>

  <!-- INSTRUCTIONS DE LIBÉRATION -->
  <div data-section="liberation">
    <div class="sec-title">Instructions de libération</div>
    <div class="highlight-box">
      La chambre {{numero_chambre}} doit être libérée le <strong>{{date_fin}}</strong> avant 11h00.<br>
      Toute prolongation devra faire l'objet d'une nouvelle demande auprès du prescripteur.<br>
      En cas de difficultés, contacter le service : {{telephone_etablissement}}
    </div>
  </div>

  <!-- OBSERVATIONS -->
  <div data-section="observations">
    <div class="sec-title">Observations</div>
    <div class="highlight-box">{{conditions_particulieres}}</div>
  </div>

  <!-- INFORMATIONS COMPLÉMENTAIRES -->
  <div data-section="complementaires">
    <div class="sec-title">Informations complémentaires</div>
    <div class="field-grid-2">
      <span class="fld">Informations</span>
      <span class="fval">{{informations_complementaires}}</span>
    </div>
  </div>

  <!-- LÉGAL -->
  <div class="legal-text">
    Ce document atteste la fin de la prise en charge par l'organisme prescripteur. Il est établi conformément à la convention signée entre {{nom_etablissement}} et {{organisme_prescripteur}}.
    Document généré automatiquement — {{date_generation}}
  </div>

  <!-- PIED DE PAGE -->
  <div data-section="footer">
    <div class="doc-footer">
      {{nom_etablissement}} &mdash; {{adresse_etablissement}}<br>
      SIRET : {{siret}} &nbsp;|&nbsp; {{email_etablissement}} &nbsp;|&nbsp; Tél : {{telephone_etablissement}}<br>
      {{pied_de_page}}
    </div>
  </div>

</div>
</body>
</html>`;

    default:
      return '';
  }
};

// ── Couleurs primaires par type de template ──
const TEMPLATE_PRIMARY_COLORS: Record<string, { primary: string; secondary: string }> = {
  facture:                    { primary: '#1a1a1a', secondary: '#1a1a1a' },
  bon_reservation:            { primary: '#1a1a1a', secondary: '#1a1a1a' },
  prolongation_reservation:   { primary: '#1a1a1a', secondary: '#1a1a1a' },
  fin_prise_charge:           { primary: '#1a1a1a', secondary: '#1a1a1a' },
};

/** Retourne la couleur primaire par défaut d'un type de template */
export function getTemplateDefaultColor(type: string): string {
  return TEMPLATE_PRIMARY_COLORS[type]?.primary ?? '#1a1a1a';
}

/** Remplace la couleur et injecte le logo dans un template HTML */
export function applyTemplateCustomizations(
  html: string,
  type: string,
  options: { couleur?: string; logo?: string; afficherLogo?: boolean }
): string {
  let result = html;

  // ── Couleur personnalisée ──
  if (options.couleur) {
    const colors = TEMPLATE_PRIMARY_COLORS[type];
    if (colors && options.couleur !== colors.primary) {
      // Replace accent color in border, border-left, background, font-weight bold borders
      result = result.split(colors.primary).join(options.couleur);
      if (colors.secondary !== colors.primary) {
        result = result.split(colors.secondary).join(options.couleur);
      }
    }
  }

  // ── Logo ──
  if (options.afficherLogo && options.logo) {
    // Show logo-slot img and set its src
    result = result.replace(
      '<img class="logo-slot" src="" alt="Logo" />',
      `<img class="logo-slot" src="${options.logo}" alt="Logo" style="display:block" />`
    );
  }

  return result;
}

// ── Section definitions for each template type ──

export interface TemplateSectionDef {
  id: string;
  label: string;
  description: string;
  required: boolean;
}

export const TEMPLATE_SECTIONS: Record<string, TemplateSectionDef[]> = {
  facture: [
    { id: 'header', label: 'En-tête', description: 'Logo, nom établissement, numéro de facture', required: true },
    { id: 'sender', label: 'Expéditeur', description: 'Coordonnées de l\'établissement', required: false },
    { id: 'invoice-client', label: 'Destinataire', description: 'Nom, adresse, service, n° marché', required: true },
    { id: 'services', label: 'Prestations', description: 'Tableau des prestations', required: true },
    { id: 'totals', label: 'Totaux', description: 'Sous-total, TVA, Total TTC', required: true },
    { id: 'payment', label: 'Paiement', description: 'Mode de paiement, IBAN, BIC', required: false },
    { id: 'legal', label: 'Mentions légales', description: 'Conditions, pénalités, mentions', required: false },
    { id: 'page-number', label: 'Pied de page', description: 'SIRET et coordonnées', required: false },
  ],
  bon_reservation: [
    { id: 'header', label: 'En-tête', description: 'Logo, nom établissement, date d\'émission', required: true },
    { id: 'sender', label: 'Expéditeur', description: 'Coordonnées de l\'établissement', required: false },
    { id: 'prescripteur', label: 'Prescripteur', description: 'À l\'attention de...', required: false },
    { id: 'hebergement', label: 'Hébergement', description: 'Établissement, chambre, prix', required: true },
    { id: 'sejour', label: 'Période de séjour', description: 'Dates, durée, tarifs, prise en charge', required: true },
    { id: 'beneficiaire', label: 'Bénéficiaire', description: 'Identité du bénéficiaire', required: true },
    { id: 'occupants', label: 'Occupants', description: 'Liste des occupants', required: false },
    { id: 'confirmation', label: 'Confirmation', description: 'Encart de confirmation', required: false },
    { id: 'footer', label: 'Pied de page', description: 'SIRET et coordonnées', required: false },
  ],
  prolongation_reservation: [
    { id: 'header', label: 'En-tête', description: 'Logo, nom établissement, date d\'émission', required: true },
    { id: 'sender', label: 'Expéditeur', description: 'Coordonnées de l\'établissement', required: false },
    { id: 'prescripteur', label: 'Prescripteur', description: 'À l\'attention de...', required: false },
    { id: 'info-prolongation', label: 'Infos prolongation', description: 'N° prolongation, n° réservation', required: true },
    { id: 'periodes', label: 'Périodes', description: 'Dates initiales et nouvelles', required: true },
    { id: 'financier', label: 'Infos financières', description: 'Supplément, prise en charge', required: true },
    { id: 'hebergement', label: 'Hébergement', description: 'Établissement, chambre', required: false },
    { id: 'occupants', label: 'Occupants', description: 'Liste des occupants', required: false },
    { id: 'motif', label: 'Motif', description: 'Motif de prolongation', required: false },
    { id: 'confirmation', label: 'Confirmation', description: 'Encart de validation', required: false },
    { id: 'footer', label: 'Pied de page', description: 'SIRET et coordonnées', required: false },
  ],
  fin_prise_charge: [
    { id: 'header', label: 'En-tête', description: 'Logo, nom établissement, date d\'émission', required: true },
    { id: 'sender', label: 'Expéditeur', description: 'Coordonnées de l\'établissement', required: false },
    { id: 'prescripteur-destinataire', label: 'Destinataire', description: 'À l\'attention de...', required: false },
    { id: 'info-fin', label: 'Infos fin de charge', description: 'N° réservation, dates, durée', required: true },
    { id: 'occupants', label: 'Occupants', description: 'Liste des occupants', required: true },
    { id: 'hebergement', label: 'Hébergement', description: 'Établissement, chambre', required: true },
    { id: 'prescripteur-financeur', label: 'Prescripteur / Financeur', description: 'Organisme, contacts', required: false },
    { id: 'recapitulatif', label: 'Récapitulatif financier', description: 'Montants facturés et réglés', required: true },
    { id: 'liberation', label: 'Instructions de libération', description: 'Date et conditions de libération', required: false },
    { id: 'observations', label: 'Observations', description: 'Notes et observations', required: false },
    { id: 'complementaires', label: 'Infos complémentaires', description: 'Informations additionnelles', required: false },
    { id: 'footer', label: 'Pied de page', description: 'SIRET et coordonnées', required: false },
  ],
};

/** Injects a <script> into the preview HTML that hides the given sections */
export function getSectionHidingScript(hiddenSections: string[]): string {
  if (hiddenSections.length === 0) return '';
  return `<script>
(function(){
  var H=${JSON.stringify(hiddenSections)};
  // New templates: hide via data-section attribute
  var els=document.querySelectorAll('[data-section]');
  for(var i=0;i<els.length;i++){
    var s=els[i].getAttribute('data-section');
    if(H.indexOf(s)!==-1) els[i].style.display='none';
  }
  // Legacy: class-based selectors for old templates
  var cm={sender:'.sender-info','invoice-client':'.invoice-details',totals:'.totals-section',payment:'.payment-info',legal:'.legal-mentions','page-number':'.page-number'};
  for(var k in cm){if(H.indexOf(k)!==-1){var q=document.querySelectorAll(cm[k]);for(var j=0;j<q.length;j++)q[j].style.display='none'}}
  if(H.indexOf('services')!==-1){var t=document.querySelectorAll('.services-table');for(var i=0;i<t.length;i++){t[i].style.display='none';var p=t[i].previousElementSibling;if(p&&p.tagName==='H3')p.style.display='none'}}
  if(H.indexOf('header')!==-1){var h=document.querySelector('.header');if(h)h.style.display='none'}
  if(H.indexOf('footer')!==-1){var f=document.querySelector('.footer');if(f)f.style.display='none'}
  if(H.indexOf('confirmation')!==-1){var b=document.querySelectorAll('.content > .highlight-box');for(var i=0;i<b.length;i++)b[i].style.display='none'}
})();
</script>`;
}
