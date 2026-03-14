import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { DocumentTemplate, DocumentVariable, CompanyConfig } from '../types/index';
import { getModernTemplate, getSectionHidingScript, applyTemplateCustomizations } from './modernTemplates';

export const COMPANY_CONFIG_STORAGE_KEY = 'solireserve_company_config';

export function loadCompanyConfig(): CompanyConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(COMPANY_CONFIG_STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function companyConfigToVariables(config: CompanyConfig): Record<string, string> {
  const adresseComplete = [config.adresse, config.codePostal && config.ville ? `${config.codePostal} ${config.ville}` : (config.codePostal || config.ville || '')].filter(Boolean).join(', ');

  return {
    // Variables nommées entreprise
    nom_entreprise: config.nom || '',
    raison_sociale: config.raisonSociale || config.nom || '',
    adresse_entreprise: config.adresse || '',
    adresse_complete_entreprise: adresseComplete,
    code_postal_entreprise: config.codePostal || '',
    ville_entreprise: config.ville || '',
    telephone_entreprise: config.telephone || '',
    email_entreprise: config.email || '',
    site_web: config.siteWeb || '',
    siret_entreprise: config.siret || '',
    siren_entreprise: config.siren || '',
    tva_entreprise: config.tvaIntracommunautaire || '',
    iban_entreprise: config.iban || '',
    bic_entreprise: config.bic || '',
    logo_entreprise: config.logo || '',
    mentions_legales: config.mentionsLegales || '',
    conditions_paiement: config.conditionsPaiement || '',
    delai_paiement: config.delaiPaiement || '',
    pied_de_page_entreprise: config.piedDePage || '',
    texte_libre: config.texteLibre || '',
    couleur_principale: config.couleurPrincipale || '#f97316',
    // Aliases pour les templates existants (nommés "etablissement" ou "hotel")
    nom_etablissement: config.nom || '',
    adresse_etablissement: adresseComplete,
    telephone_etablissement: config.telephone || '',
    email_etablissement: config.email || '',
    nom_hotel: config.nom || '',
    adresse_hotel: adresseComplete,
    siret: config.siret || '',
    siren: config.siren || '',
    tva_intracommunautaire: config.tvaIntracommunautaire || '',
    iban: config.iban || '',
    bic: config.bic || '',
    pied_de_page: config.piedDePage || '',
  };
}

// Variables injectées automatiquement par la plateforme (données métier)
export const PLATFORM_BUSINESS_VAR_NAMES = new Set([
  // Identification documents
  'numero_facture', 'numero_bon', 'numero_reservation', 'numero_prolongation', 'numero_fin_charge', 'numero_marche',
  // Dates
  'date_generation', 'DATE_ACTUELLE', 'date_echeance', 'date_arrivee', 'date_depart',
  'date_debut', 'date_fin', 'date_signature', 'date_naissance',
  // Client / Bénéficiaire
  'nom_client', 'prenom_client', 'adresse_client', 'telephone_client', 'email_client',
  'nom_beneficiaire', 'prenom_beneficiaire', 'adresse_beneficiaire', 'telephone_beneficiaire',
  'usager',
  // Prescripteur / Opérateur / Destinataire
  'nom_prescripteur', 'organisme_prescripteur', 'telephone_prescripteur', 'email_prescripteur',
  'nom_destinataire', 'service_destinataire', 'adresse_destinataire', 'email_destinataire',
  // Chambre / Réservation
  'numero_chambre', 'type_chambre', 'nombre_nuits', 'nombre_personnes',
  'prescripteur',
  // Tarifs / Montants
  'prix_nuit', 'total_ht', 'tva', 'total_ttc', 'total', 'cout_prestation',
  'prise_charge', 'reste_charge', 'montant_supplementaire',
  // Occupants
  'occupant_principal', 'chef_famille', 'occupant_1', 'occupant_2', 'occupant_3',
  // Compléments
  'conditions_particulieres', 'informations_complementaires',
  // Variables héritées hotel (surchargées par données réservation)
  'siret_etablissement', 'tva_etablissement', 'directeur_etablissement',
  'telephone_directeur', 'email_directeur', 'capacite_etablissement',
]);

// Liste des noms de variables auto-remplies depuis la config entreprise
export const COMPANY_AUTO_VAR_NAMES = new Set([
  'nom_entreprise', 'raison_sociale', 'adresse_entreprise', 'adresse_complete_entreprise',
  'code_postal_entreprise', 'ville_entreprise', 'telephone_entreprise', 'email_entreprise',
  'site_web', 'siret_entreprise', 'siren_entreprise', 'tva_entreprise', 'iban_entreprise',
  'bic_entreprise', 'logo_entreprise', 'mentions_legales', 'conditions_paiement',
  'delai_paiement', 'pied_de_page_entreprise', 'texte_libre', 'couleur_principale',
  'nom_etablissement', 'adresse_etablissement', 'telephone_etablissement', 'email_etablissement',
  'nom_hotel', 'adresse_hotel', 'siret', 'siren', 'tva_intracommunautaire', 'iban', 'bic',
  'pied_de_page',
]);

export interface PDFGenerationOptions {
  template: DocumentTemplate;
  variables: Record<string, string>;
  filename?: string;
  format?: 'A4' | 'A3' | 'Letter';
  orientation?: 'portrait' | 'landscape';
}

export class PDFGenerator {
  private static formatPageSize(format: string, orientation: string): [number, number] {
    const sizes = {
      A4: [210, 297],
      A3: [297, 420],
      Letter: [216, 279]
    };
    
    const [width, height] = sizes[format as keyof typeof sizes] || sizes.A4;
    return orientation === 'landscape' ? [height, width] : [width, height];
  }

  private static replaceVariables(content: string, variables: Record<string, string>): string {
    let processedContent = content;
    
    // Remplacer toutes les variables {{variable}} par leurs valeurs
    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      let displayValue = value || '';
      // Convertir YYYY-MM-DD → DD/MM/YYYY pour l'affichage dans le document
      const isoDate = displayValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (isoDate) displayValue = `${isoDate[3]}/${isoDate[2]}/${isoDate[1]}`;
      processedContent = processedContent.replace(regex, displayValue);
    });

    // Remplacer la date actuelle si présente
    const currentDate = new Date().toLocaleDateString('fr-FR');
    processedContent = processedContent.replace(/{{DATE_ACTUELLE}}/g, currentDate);
    processedContent = processedContent.replace(/{{date_generation}}/g, currentDate);

    // Nettoyage final : supprimer tout placeholder {{...}} restant
    processedContent = processedContent.replace(/\{\{[a-zA-Z0-9_]+\}\}/g, '');

    return processedContent;
  }

  private static formatContentForPDF(content: string): string {
    // Convertir le contenu en HTML formaté pour le PDF
    const lines = content.split('\n');
    let htmlContent = '<div style="font-family: Arial, sans-serif; font-size: 12px; line-height: 1.4; padding: 20px;">';
    
    lines.forEach(line => {
      line = line.trim();
      if (!line) {
        htmlContent += '<br>';
      } else if (line.startsWith('EN-TÊTE EXPÉDITEUR:')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">EN-TÊTE EXPÉDITEUR</h3>';
      } else if (line.startsWith('STRUCTURE DU DOCUMENT:')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">STRUCTURE DU DOCUMENT</h3>';
      } else if (line.startsWith('INFORMATIONS DESTINATAIRE:')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">INFORMATIONS DESTINATAIRE</h3>';
      } else if (line.startsWith('DÉTAILS DE LA')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">' + line + '</h3>';
      } else if (line.startsWith('OCCUPANTS:')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">OCCUPANTS</h3>';
      } else if (line.startsWith('INSTRUCTION DE LIBÉRATION:')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">INSTRUCTION DE LIBÉRATION</h3>';
      } else if (line.startsWith('INFORMATIONS COMPLÉMENTAIRES:')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">INFORMATIONS COMPLÉMENTAIRES</h3>';
      } else if (line.startsWith('INFORMATIONS FINANCIÈRES:')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">INFORMATIONS FINANCIÈRES</h3>';
      } else if (line.startsWith('MISE EN FORME:')) {
        htmlContent += '<h3 style="color: #f97316; font-size: 16px; margin-top: 20px; margin-bottom: 10px;">MISE EN FORME</h3>';
      } else if (line.includes(':')) {
        const [label, value] = line.split(':');
        htmlContent += `<p><strong>${label}:</strong> ${value}</p>`;
      } else {
        htmlContent += `<p>${line}</p>`;
      }
    });
    
    htmlContent += '</div>';
    return htmlContent;
  }

  static async generatePDF(options: PDFGenerationOptions): Promise<Blob> {
    const { template, variables, filename = 'document.pdf', format = 'A4', orientation = 'portrait' } = options;

    // Injecter les variables entreprise (priorité basse — écrasées par les variables explicites)
    const companyConfig = loadCompanyConfig();
    const companyVars = companyConfig ? companyConfigToVariables(companyConfig) : {};
    const mergedVariables = { ...companyVars, ...variables };

    // Vérifier s'il existe un template moderne pour ce type
    const modernTemplate = getModernTemplate(template.type);
    
    let htmlContent: string;
    
    if (modernTemplate) {
      // Utiliser le template moderne
      htmlContent = this.replaceVariables(modernTemplate, mergedVariables);
      // Appliquer couleur et logo personnalisés
      htmlContent = applyTemplateCustomizations(htmlContent, template.type, {
        couleur: template.couleurPrincipale,
        logo: mergedVariables.logo_entreprise,
        afficherLogo: template.afficherLogo,
      });
      // Appliquer les sections masquées si définies
      if (template.hiddenSections && template.hiddenSections.length > 0) {
        const script = getSectionHidingScript(template.hiddenSections);
        if (script) htmlContent = htmlContent.replace('</body>', `${script}\n</body>`);
      }
    } else {
      // Utiliser l'ancien format
      const processedContent = this.replaceVariables(template.contenu, mergedVariables);
      htmlContent = this.formatContentForPDF(processedContent);
    }
    
    // Créer un élément temporaire pour le rendu
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlContent;
    tempDiv.style.position = 'absolute';
    tempDiv.style.left = '-9999px';
    tempDiv.style.top = '0';
    tempDiv.style.width = '800px';
    tempDiv.style.backgroundColor = 'white';
    document.body.appendChild(tempDiv);

    try {
      // Convertir en canvas
      const canvas = await html2canvas(tempDiv, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff'
      });

      // Créer le PDF
      const [width, height] = this.formatPageSize(format, orientation);
      const pdf = new jsPDF({
        orientation: orientation as 'portrait' | 'landscape',
        unit: 'mm',
        format: format as 'a4' | 'a3' | 'letter'
      });

      // Ajouter l'en-tête si défini
      if (template.enTete) {
        const enTete = this.replaceVariables(template.enTete, mergedVariables);
        pdf.setFontSize(14);
        pdf.setTextColor(249, 115, 22); // Orange
        pdf.text(enTete, 20, 20);
        pdf.setDrawColor(249, 115, 22);
        pdf.line(20, 25, width - 20, 25);
      }

      // Ajouter le contenu principal
      const imgData = canvas.toDataURL('image/png');
      const imgWidth = width - 40;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', 20, template.enTete ? 35 : 20, imgWidth, imgHeight);

      // Ajouter le pied de page si défini
      if (template.piedDePage) {
        const piedDePage = this.replaceVariables(template.piedDePage, mergedVariables);
        pdf.setFontSize(10);
        pdf.setTextColor(100, 100, 100);
        pdf.text(piedDePage, 20, height - 10);
      }

      // Générer le blob
      const pdfBlob = pdf.output('blob');
      
      return pdfBlob;
    } finally {
      // Nettoyer l'élément temporaire
      document.body.removeChild(tempDiv);
    }
  }

  static async downloadPDF(options: PDFGenerationOptions): Promise<void> {
    try {
      const blob = await this.generatePDF(options);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = options.filename || 'document.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Erreur lors de la génération du PDF:', error);
      throw error;
    }
  }

  static async previewPDF(options: PDFGenerationOptions): Promise<string> {
    try {
      const blob = await this.generatePDF(options);
      const url = URL.createObjectURL(blob);
      return url;
    } catch (error) {
      console.error('Erreur lors de la prévisualisation du PDF:', error);
      throw error;
    }
  }
}

// Fonction utilitaire pour valider les variables requises
export function validateRequiredVariables(template: DocumentTemplate, variables: Record<string, string>): string[] {
  const missingVariables: string[] = [];
  
  template.variables.forEach(variable => {
    if (variable.obligatoire && (!variables[variable.nom] || variables[variable.nom].trim() === '')) {
      missingVariables.push(variable.nom);
    }
  });
  
  return missingVariables;
}

// Fonction utilitaire pour obtenir les exemples de variables
export function getVariableExamples(template: DocumentTemplate): Record<string, string> {
  const examples: Record<string, string> = {};
  
  template.variables.forEach(variable => {
    if (variable.exemple) {
      examples[variable.nom] = variable.exemple;
    }
  });
  
  return examples;
} 