import { Reservation, Hotel, OperateurSocial, DocumentTemplate } from '../types/index';

export interface UsagerData {
  id: number;
  nom: string;
  prenom: string;
  dateNaissance?: string | null;
  lieuNaissance?: string | null;
  nationalite?: string | null;
  telephone?: string | null;
  email?: string | null;
}

export interface IndividuData {
  nom: string;
  prenom: string;
  relation?: string | null;
  isChefFamille: boolean;
}

export interface ReservationData {
  reservation: Reservation;
  hotel?: Hotel;
  operateur?: OperateurSocial;
  chambre?: {
    numero: string;
    type: string;
    prix: number;
  };
  usagerData?: UsagerData;
  individusData?: IndividuData[];
}

export interface PDFVariableMapping {
  [key: string]: string;
}

export class ReservationToPDFMapper {
  /**
   * Mappe les données de réservation vers les variables PDF
   */
  static mapReservationToVariables(
    reservationData: ReservationData,
    template: DocumentTemplate
  ): PDFVariableMapping {
    console.log('mapReservationToVariables - Input:', { reservationData, template });
    const { reservation, hotel, operateur, chambre, usagerData } = reservationData;
    const variables: PDFVariableMapping = {};

    // Variables communes pour tous les templates
    variables['date_generation'] = new Date().toLocaleDateString('fr-FR');
    variables['DATE_ACTUELLE'] = new Date().toLocaleDateString('fr-FR');

    // Variables spécifiques à la réservation
    variables['numero_reservation'] = reservation.id.toString();
    variables['usager'] = reservation.usager;
    variables['date_arrivee'] = this.formatDate(reservation.dateArrivee);
    variables['date_depart'] = this.formatDate(reservation.dateDepart);
    variables['nombre_nuits'] = reservation.duree.toString();
    variables['prix_nuit'] = reservation.prix.toFixed(2);
    variables['total'] = (reservation.prix * reservation.duree).toFixed(2);
    variables['prescripteur'] = reservation.prescripteur;

    // Variables de l'hôtel
    if (hotel) {
      variables['nom_hotel'] = hotel.nom;
      variables['adresse_hotel'] = `${hotel.adresse}, ${hotel.codePostal} ${hotel.ville}`;
      variables['nom_etablissement'] = hotel.nom;
      variables['adresse_etablissement'] = `${hotel.adresse}, ${hotel.codePostal} ${hotel.ville}`;
      variables['telephone_etablissement'] = hotel.telephone || '';
      variables['email_etablissement'] = hotel.email || '';
      variables['siret_etablissement'] = hotel.siret || 'À compléter';
      variables['tva_etablissement'] = hotel.tvaIntracommunautaire || 'À compléter';
      variables['directeur_etablissement'] = hotel.directeur || hotel.gestionnaire || 'À compléter';
      variables['telephone_directeur'] = hotel.telephoneDirecteur || hotel.telephone || '';
      variables['email_directeur'] = hotel.emailDirecteur || hotel.email || '';
      variables['capacite_etablissement'] = hotel.capacite?.toString() || hotel.chambresTotal?.toString() || '';
      variables['iban'] = hotel.iban || 'À compléter';
      variables['bic'] = hotel.bic || 'À compléter';
    }

    // Variables de la chambre
    if (chambre) {
      variables['numero_chambre'] = chambre.numero;
      variables['type_chambre'] = chambre.type || 'Standard';
      variables['prix_chambre'] = chambre.prix.toFixed(2);
    }

    // Variables de l'opérateur social
    const prescripteurTexte = (reservation as any).prescripteur || '';
    if (operateur) {
      variables['nom_prescripteur'] = `${operateur.prenom} ${operateur.nom}`;
      variables['organisme_prescripteur'] = operateur.organisation;
      variables['telephone_prescripteur'] = operateur.telephone || '';
      variables['email_prescripteur'] = operateur.email || '';
      variables['siret_prescripteur'] = operateur.siret || 'À compléter';
      variables['adresse_prescripteur'] = operateur.adresse || 'À compléter';
      variables['responsable_prescripteur'] = operateur.responsable || `${operateur.prenom} ${operateur.nom}`;
      variables['telephone_responsable'] = operateur.telephoneResponsable || operateur.telephone || '';
      variables['email_responsable'] = operateur.emailResponsable || operateur.email || '';
      variables['agrement_prescripteur'] = operateur.agrement || 'À compléter';
      variables['date_agrement'] = operateur.dateAgrement || 'À compléter';
    } else if (prescripteurTexte) {
      // Fallback : utiliser le champ texte prescripteur si l'objet opérateur n'est pas disponible
      variables['nom_prescripteur'] = prescripteurTexte;
      variables['organisme_prescripteur'] = prescripteurTexte;
      variables['telephone_prescripteur'] = 'À compléter';
      variables['email_prescripteur'] = 'À compléter';
      variables['siret_prescripteur'] = 'À compléter';
      variables['adresse_prescripteur'] = 'À compléter';
      variables['responsable_prescripteur'] = prescripteurTexte;
      variables['telephone_responsable'] = 'À compléter';
      variables['email_responsable'] = 'À compléter';
      variables['agrement_prescripteur'] = 'À compléter';
      variables['date_agrement'] = 'À compléter';
    }

    // Mapping spécifique selon le type de template
    let result: PDFVariableMapping;
    switch (template.type) {
      case 'bon_reservation':
        result = this.mapBonReservation(reservationData, variables);
        break;
      case 'prolongation_reservation':
        result = this.mapProlongationReservation(reservationData, variables);
        break;
      case 'fin_prise_charge':
        result = this.mapFinPriseCharge(reservationData, variables);
        break;
      case 'facture':
        result = this.mapFacture(reservationData, variables);
        break;
      default:
        result = variables;
    }

    console.log('mapReservationToVariables - Result:', result);
    return result;
  }

  /**
   * Mapping pour les bons de réservation
   */
  private static mapBonReservation(
    reservationData: ReservationData,
    baseVariables: PDFVariableMapping
  ): PDFVariableMapping {
    const { reservation, operateur, usagerData, individusData } = reservationData;
    const variables = { ...baseVariables };

    variables['numero_bon'] = `BR-${reservation.id.toString().padStart(6, '0')}`;

    // Données du bénéficiaire depuis la base de données
    const usagerParts = reservation.usager.split(' ');
    variables['nom_beneficiaire'] = usagerData?.nom || usagerParts[0] || '';
    variables['prenom_beneficiaire'] = usagerData?.prenom || usagerParts.slice(1).join(' ') || '';
    variables['date_naissance'] = usagerData?.dateNaissance
      ? this.formatDate(usagerData.dateNaissance)
      : 'À compléter';
    variables['lieu_naissance'] = usagerData?.lieuNaissance || 'À compléter';
    variables['nationalite'] = usagerData?.nationalite || 'À compléter';
    variables['adresse_beneficiaire'] = 'À compléter';
    variables['telephone_beneficiaire'] = usagerData?.telephone || 'À compléter';
    variables['email_beneficiaire'] = usagerData?.email || '';
    variables['numero_secu'] = '';
    variables['situation_familiale'] = 'À compléter';
    variables['nombre_enfants'] = individusData
      ? individusData.filter(i => i.relation === 'Enfant').length.toString()
      : '0';
    variables['revenus'] = '0';
    variables['prestations'] = '';

    variables['prise_charge'] = variables['total'];
    variables['reste_charge'] = '0.00';
    variables['conditions_particulieres'] = 'Conditions standard';
    variables['date_signature'] = new Date().toLocaleDateString('fr-FR');

    // Variables destinataire — depuis les données réelles de l'opérateur
    variables['nom_destinataire'] = operateur?.organisation || reservation.prescripteur || 'À compléter';
    variables['numero_marche'] = 'À compléter';
    variables['tva_intracommunautaire'] = operateur?.siret || 'À compléter';
    variables['service_destinataire'] = operateur?.organisation || reservation.prescripteur || 'À compléter';
    variables['adresse_destinataire'] = operateur?.adresse || 'À compléter';
    variables['email_destinataire'] = operateur?.email || 'À compléter';
    variables['date_debut'] = this.formatDateLong(reservation.dateArrivee);
    variables['date_fin'] = this.formatDateLong(reservation.dateDepart);

    // Occupants depuis les données réelles de la base
    const totalPersonnes = individusData ? individusData.length : 1;
    variables['nombre_personnes'] = totalPersonnes.toString();

    const chefFamille = individusData?.find(i => i.isChefFamille);
    variables['chef_famille'] = chefFamille
      ? `${chefFamille.prenom} ${chefFamille.nom}`
      : reservation.usager;

    const autresIndividus = individusData?.filter(i => !i.isChefFamille) || [];
    variables['occupant_1'] = autresIndividus[0] ? `${autresIndividus[0].prenom} ${autresIndividus[0].nom}` : '';
    variables['occupant_2'] = autresIndividus[1] ? `${autresIndividus[1].prenom} ${autresIndividus[1].nom}` : '';
    variables['occupant_3'] = autresIndividus[2] ? `${autresIndividus[2].prenom} ${autresIndividus[2].nom}` : '';

    variables['informations_complementaires'] = '';
    variables['cout_prestation'] = `${reservation.prix.toFixed(2)} € TTC`;

    return variables;
  }

  /**
   * Mapping pour les prolongations de réservation
   */
  private static mapProlongationReservation(
    reservationData: ReservationData,
    baseVariables: PDFVariableMapping
  ): PDFVariableMapping {
    const { reservation, operateur, individusData } = reservationData;
    const variables = { ...baseVariables };

    variables['numero_prolongation'] = `PROL-${reservation.id.toString().padStart(6, '0')}`;
    variables['numero_bon_initial'] = `BR-${reservation.id.toString().padStart(6, '0')}`;
    variables['date_arrivee_initial'] = this.formatDate(reservation.dateArrivee);
    variables['date_depart_initial'] = this.formatDate(reservation.dateDepart);
    variables['nouvelle_date_depart'] = this.formatDate(reservation.dateDepart);
    variables['nuits_supplementaires'] = reservation.duree.toString();
    variables['motif_prolongation'] = 'À compléter';
    variables['total_supplement'] = (reservation.prix * reservation.duree).toFixed(2);
    variables['prise_charge'] = variables['total_supplement'];
    variables['reste_charge'] = '0.00';
    variables['date_signature'] = new Date().toLocaleDateString('fr-FR');

    // Variables destinataire — depuis les données réelles de l'opérateur
    variables['nom_destinataire'] = operateur?.organisation || reservation.prescripteur || 'À compléter';
    variables['numero_marche'] = 'À compléter';
    variables['tva_intracommunautaire'] = operateur?.siret || 'À compléter';
    variables['service_destinataire'] = operateur?.organisation || reservation.prescripteur || 'À compléter';
    variables['adresse_destinataire'] = operateur?.adresse || 'À compléter';
    variables['email_destinataire'] = operateur?.email || 'À compléter';
    variables['date_debut'] = this.formatDateLong(reservation.dateArrivee);
    variables['date_fin'] = this.formatDateLong(reservation.dateDepart);

    const totalPersonnes = individusData ? individusData.length : 1;
    variables['nombre_personnes'] = totalPersonnes.toString();

    const chefFamille = individusData?.find(i => i.isChefFamille);
    variables['occupant_principal'] = chefFamille
      ? `${chefFamille.prenom} ${chefFamille.nom}`
      : reservation.usager;

    const autresIndividus = individusData?.filter(i => !i.isChefFamille) || [];
    variables['occupant_2'] = autresIndividus[0] ? `${autresIndividus[0].prenom} ${autresIndividus[0].nom}` : '';
    variables['occupant_3'] = autresIndividus[1] ? `${autresIndividus[1].prenom} ${autresIndividus[1].nom}` : '';

    variables['informations_complementaires'] = '';
    variables['cout_prestation'] = `${(reservation.prix * reservation.duree).toFixed(2)} € TTC`;

    return variables;
  }

  /**
   * Mapping pour les fins de prise en charge
   */
  private static mapFinPriseCharge(
    reservationData: ReservationData,
    baseVariables: PDFVariableMapping
  ): PDFVariableMapping {
    const { reservation, operateur, individusData } = reservationData;
    const variables = { ...baseVariables };

    variables['numero_fin_charge'] = `FIN-${reservation.id.toString().padStart(6, '0')}`;
    variables['numero_bon_initial'] = `BR-${reservation.id.toString().padStart(6, '0')}`;
    variables['duree_totale'] = reservation.duree.toString();
    variables['motif_fin_charge'] = 'À compléter';
    variables['total_facture'] = (reservation.prix * reservation.duree).toFixed(2);
    variables['total_prise_charge'] = variables['total_facture'];
    variables['reste_charge'] = '0.00';
    variables['montant_regle'] = '0.00';
    variables['solde'] = '0.00';
    variables['observations'] = 'À compléter';
    variables['date_signature'] = new Date().toLocaleDateString('fr-FR');

    // Variables destinataire — depuis les données réelles de l'opérateur
    variables['nom_destinataire'] = operateur?.organisation || reservation.prescripteur || 'À compléter';
    variables['numero_marche'] = 'À compléter';
    variables['tva_intracommunautaire'] = operateur?.siret || 'À compléter';
    variables['service_destinataire'] = operateur?.organisation || reservation.prescripteur || 'À compléter';
    variables['adresse_destinataire'] = operateur?.adresse || 'À compléter';
    variables['email_destinataire'] = operateur?.email || 'À compléter';
    variables['date_fin_prise_charge'] = this.formatDateLong(reservation.dateDepart);

    const totalPersonnes = individusData ? individusData.length : 1;
    variables['nombre_personnes'] = totalPersonnes.toString();

    const chefFamille = individusData?.find(i => i.isChefFamille);
    variables['chef_famille'] = chefFamille
      ? `${chefFamille.prenom} ${chefFamille.nom}`
      : reservation.usager;

    const autresIndividus = individusData?.filter(i => !i.isChefFamille) || [];
    variables['occupant_1'] = autresIndividus[0] ? `${autresIndividus[0].prenom} ${autresIndividus[0].nom}` : '';
    variables['occupant_2'] = autresIndividus[1] ? `${autresIndividus[1].prenom} ${autresIndividus[1].nom}` : '';

    variables['date_limite_liberation'] = this.formatDateShort(reservation.dateDepart);
    variables['informations_complementaires'] = 'À compléter';
    variables['client_vsp'] = operateur?.organisation || reservation.prescripteur || 'À compléter';

    return variables;
  }

  /**
   * Mapping pour les factures
   */
  private static mapFacture(
    reservationData: ReservationData,
    baseVariables: PDFVariableMapping
  ): PDFVariableMapping {
    const { reservation, hotel, operateur, usagerData } = reservationData;
    const variables = { ...baseVariables };

    const currentDate = new Date();
    const dueDate = new Date(currentDate.getTime() + 30 * 24 * 60 * 60 * 1000);

    variables['numero_facture'] = `FAC-${currentDate.getFullYear()}-${reservation.id.toString().padStart(6, '0')}`;
    variables['date_facture'] = currentDate.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    variables['date_echeance'] = dueDate.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    variables['reference_client'] = `${currentDate.getFullYear()}-${reservation.id.toString().padStart(4, '0')}`;
    variables['periode_facturation'] = currentDate.toLocaleDateString('fr-FR', {
      month: 'long',
      year: 'numeric'
    });

    // Informations destinataire depuis les données réelles de l'opérateur
    variables['nom_destinataire'] = operateur?.organisation || reservation.prescripteur || 'À compléter';
    variables['numero_marche'] = 'À compléter';
    variables['tva_destinataire'] = operateur?.siret || 'À compléter';
    variables['service_destinataire'] = operateur?.organisation || reservation.prescripteur || 'À compléter';
    variables['adresse_destinataire'] = operateur?.adresse || 'À compléter';
    variables['email_destinataire'] = operateur?.email || 'À compléter';

    // Calculs financiers (prix déjà TTC dans le système social)
    const totalTTC = reservation.prix * reservation.duree;
    const tvaRate = 0; // Hébergement social souvent exonéré de TVA
    const tva = totalTTC * tvaRate;
    const sousTotalHT = totalTTC - tva;

    variables['sous_total_ht'] = sousTotalHT.toFixed(2);
    variables['tva'] = tva.toFixed(2);
    variables['total_ttc'] = totalTTC.toFixed(2);

    // Informations de paiement depuis les données réelles de l'hôtel
    variables['mode_paiement'] = 'Virement bancaire';
    variables['iban'] = hotel?.iban || 'À compléter';
    variables['bic'] = hotel?.bic || 'À compléter';

    // Description de la prestation
    const nomUsager = usagerData?.nom || reservation.usager.split(' ')[0] || '';
    variables['description_prestation'] = `Hébergement — Famille ${nomUsager.toUpperCase()}`;
    variables['periode_prestation'] = `${this.formatDate(reservation.dateArrivee)} au ${this.formatDate(reservation.dateDepart)}`;
    variables['nombre_nuits_prestation'] = reservation.duree.toString();
    variables['prix_unitaire_prestation'] = reservation.prix.toFixed(2);
    variables['total_ht_prestation'] = sousTotalHT.toFixed(2);

    return variables;
  }

  /**
   * Formate une date au format court (DD/MM/YYYY)
   */
  private static formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR');
  }

  /**
   * Formate une date au format court pour libération (DD-MM-YYYY)
   */
  private static formatDateShort(dateString: string): string {
    const date = new Date(dateString);
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  }

  /**
   * Formate une date au format long (Jour DD Mois YYYY)
   */
  private static formatDateLong(dateString: string): string {
    const date = new Date(dateString);
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    };
    return date.toLocaleDateString('fr-FR', options);
  }

  /**
   * Obtient les templates compatibles pour une réservation
   */
  static getCompatibleTemplates(
    templates: DocumentTemplate[],
    reservationData: ReservationData
  ): DocumentTemplate[] {
    return templates.filter(template => template.statut === 'actif');
  }

  /**
   * Valide si une réservation peut générer un type de document
   */
  static canGenerateDocument(
    template: DocumentTemplate,
    reservationData: ReservationData
  ): { canGenerate: boolean; missingData: string[] } {
    const missingData: string[] = [];

    if (!reservationData.reservation) {
      missingData.push('Données de réservation');
    }

    if (!reservationData.hotel) {
      missingData.push('Informations de l\'hôtel');
    }

    const hasPrescripteurInfo = !!reservationData.operateur || !!(reservationData.reservation as any)?.prescripteur;

    switch (template.type) {
      case 'bon_reservation':
        if (!hasPrescripteurInfo) {
          missingData.push('Informations du prescripteur');
        }
        break;
      case 'prolongation_reservation':
        if (!hasPrescripteurInfo) {
          missingData.push('Informations du prescripteur');
        }
        break;
      case 'fin_prise_charge':
        break;
      case 'facture':
        break;
    }

    return {
      canGenerate: missingData.length === 0,
      missingData
    };
  }
}
