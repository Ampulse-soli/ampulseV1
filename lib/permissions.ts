// Granular permission system - Based on real CRM features
// Inspired by Shopify's permission model

export interface PermissionDef {
  id: string;
  label: string;
  children?: PermissionDef[];
}

export interface PermissionSection {
  id: string;
  label: string;
  description: string;
  permissions: PermissionDef[];
}

export const PERMISSIONS_SCHEMA: PermissionSection[] = [
  {
    id: 'reserver',
    label: 'Réserver',
    description: 'Recherche de disponibilité et création de réservation',
    permissions: [
      { id: 'reserver.voir', label: 'Voir l\'interface de réservation' },
      { id: 'reserver.creer', label: 'Créer une réservation' },
    ]
  },
  {
    id: 'reservations',
    label: 'Réservations',
    description: 'Liste, détail et gestion des réservations',
    permissions: [
      { id: 'reservations.voir_liste', label: 'Voir la liste des réservations' },
      { id: 'reservations.voir_detail', label: 'Ouvrir le détail d\'une réservation' },
      {
        id: 'reservations.modifier',
        label: 'Modifier une réservation',
        children: [
          { id: 'reservations.changer_chambre', label: 'Changer de chambre' },
          { id: 'reservations.prolonger', label: 'Prolonger une prise en charge' },
          { id: 'reservations.fin_pec', label: 'Effectuer une fin de prise en charge' },
        ]
      },
      { id: 'reservations.confirmer', label: 'Confirmer une réservation' },
      { id: 'reservations.annuler', label: 'Annuler une réservation' },
      { id: 'reservations.supprimer', label: 'Supprimer une réservation' },
      {
        id: 'reservations.documents',
        label: 'Documents de réservation',
        children: [
          { id: 'reservations.bon_reservation', label: 'Générer le bon de réservation' },
          { id: 'reservations.bon_prolongation', label: 'Générer le bon de prolongation' },
          { id: 'reservations.bon_fin_pec', label: 'Générer le bon de fin de PEC' },
          { id: 'reservations.facture', label: 'Générer la facture' },
          { id: 'reservations.telecharger', label: 'Télécharger les documents' },
        ]
      },
    ]
  },
  {
    id: 'calendrier',
    label: 'Calendrier',
    description: 'Planning et visualisation des chambres',
    permissions: [
      { id: 'calendrier.voir', label: 'Voir le calendrier' },
      { id: 'calendrier.modifier_etat', label: 'Modifier l\'état d\'une chambre' },
    ]
  },
  {
    id: 'etablissements',
    label: 'Établissements',
    description: 'Gestion des établissements hôteliers',
    permissions: [
      { id: 'etablissements.voir', label: 'Voir les établissements' },
      { id: 'etablissements.creer', label: 'Créer un établissement' },
      { id: 'etablissements.modifier', label: 'Modifier un établissement' },
      { id: 'etablissements.supprimer', label: 'Supprimer un établissement' },
    ]
  },
  {
    id: 'chambres',
    label: 'Chambres',
    description: 'Gestion des chambres, catégories et équipements',
    permissions: [
      { id: 'chambres.voir', label: 'Voir les chambres' },
      { id: 'chambres.creer', label: 'Ajouter une chambre' },
      { id: 'chambres.modifier', label: 'Modifier une chambre' },
      { id: 'chambres.supprimer', label: 'Supprimer une chambre' },
      { id: 'chambres.categories', label: 'Gérer les catégories de chambre' },
      { id: 'chambres.equipements', label: 'Gérer les équipements' },
    ]
  },
  {
    id: 'clients',
    label: 'Clients',
    description: 'Gestion des clients et fiches client',
    permissions: [
      { id: 'clients.voir', label: 'Voir la liste des clients' },
      { id: 'clients.voir_detail', label: 'Ouvrir une fiche client' },
      { id: 'clients.creer', label: 'Créer un client' },
      { id: 'clients.modifier', label: 'Modifier un client' },
      { id: 'clients.supprimer', label: 'Supprimer un client' },
    ]
  },
  {
    id: 'prescripteurs',
    label: 'Prescripteurs',
    description: 'Opérateurs sociaux, référents et conventions',
    permissions: [
      { id: 'prescripteurs.voir', label: 'Voir les prescripteurs' },
      { id: 'prescripteurs.creer', label: 'Créer un prescripteur' },
      { id: 'prescripteurs.modifier', label: 'Modifier un prescripteur' },
      { id: 'prescripteurs.supprimer', label: 'Supprimer un prescripteur' },
      { id: 'prescripteurs.referents', label: 'Gérer les référents' },
      { id: 'prescripteurs.conventions', label: 'Gérer les conventions de prix' },
    ]
  },
  {
    id: 'maintenance',
    label: 'Maintenance',
    description: 'Tâches de maintenance des chambres',
    permissions: [
      { id: 'maintenance.voir', label: 'Voir les tâches' },
      { id: 'maintenance.creer', label: 'Créer une tâche' },
      { id: 'maintenance.modifier', label: 'Modifier une tâche' },
      { id: 'maintenance.supprimer', label: 'Supprimer une tâche' },
      { id: 'maintenance.changer_statut', label: 'Changer le statut d\'une tâche' },
    ]
  },
  {
    id: 'comptabilite',
    label: 'Comptabilité',
    description: 'Facturation, paiements, journaux et exports',
    permissions: [
      { id: 'comptabilite.voir', label: 'Voir la comptabilité' },
      { id: 'comptabilite.facturation', label: 'Gérer la facturation' },
      { id: 'comptabilite.paiements', label: 'Enregistrer les paiements' },
      { id: 'comptabilite.journaux', label: 'Accéder aux journaux comptables' },
      { id: 'comptabilite.analytique', label: 'Accéder à l\'analytique comptable' },
      { id: 'comptabilite.tva', label: 'Gérer la TVA et taxes' },
      { id: 'comptabilite.exports', label: 'Exporter les données comptables' },
    ]
  },
  {
    id: 'documents',
    label: 'Documents',
    description: 'Modèles de documents et configuration société',
    permissions: [
      { id: 'documents.voir', label: 'Voir les documents et modèles' },
      { id: 'documents.creer_template', label: 'Créer un modèle de document' },
      { id: 'documents.modifier_template', label: 'Modifier un modèle' },
      { id: 'documents.supprimer_template', label: 'Supprimer un modèle' },
      { id: 'documents.config_societe', label: 'Configurer les informations société' },
      { id: 'documents.telecharger', label: 'Télécharger les documents' },
    ]
  },
  {
    id: 'analyses',
    label: 'Analyses de données',
    description: 'Rapports et statistiques',
    permissions: [
      { id: 'analyses.voir', label: 'Voir les analyses et rapports' },
      { id: 'analyses.exporter', label: 'Exporter les rapports en PDF' },
    ]
  },
  {
    id: 'parametres',
    label: 'Paramètres',
    description: 'Configuration de l\'application',
    permissions: [
      { id: 'parametres.voir', label: 'Voir les paramètres' },
      { id: 'parametres.modifier', label: 'Modifier les paramètres' },
      { id: 'parametres.historique', label: 'Consulter l\'historique des modifications' },
    ]
  },
  {
    id: 'utilisateurs',
    label: 'Utilisateurs',
    description: 'Gestion des comptes utilisateurs',
    permissions: [
      { id: 'utilisateurs.voir', label: 'Voir les utilisateurs' },
      { id: 'utilisateurs.creer', label: 'Créer un utilisateur' },
      { id: 'utilisateurs.modifier', label: 'Modifier un utilisateur' },
      { id: 'utilisateurs.supprimer', label: 'Supprimer un utilisateur' },
      { id: 'utilisateurs.gerer_permissions', label: 'Gérer les rôles et permissions' },
    ]
  },
];

// Helper: Get all permission IDs from the schema (flat list)
export function getAllPermissionIds(): string[] {
  const ids: string[] = [];
  for (const section of PERMISSIONS_SCHEMA) {
    for (const perm of section.permissions) {
      ids.push(perm.id);
      if (perm.children) {
        for (const child of perm.children) {
          ids.push(child.id);
        }
      }
    }
  }
  return ids;
}

// Helper: Get section-level permission needed for sidebar tab visibility
export const TAB_PERMISSION_MAP: Record<string, string> = {
  'reservations-disponibilite': 'reserver.voir',
  'reservations-calendrier': 'calendrier.voir',
  'reservations-liste': 'reservations.voir_liste',
  'maintenance': 'maintenance.voir',
  'analyses-donnees': 'analyses.voir',
  'comptabilite': 'comptabilite.voir',
  'clients': 'clients.voir',
  'gestion-etablissement': 'etablissements.voir',
  'parametres': 'parametres.voir',
};

// Helper: count permissions in a section (including children)
export function countSectionPermissions(section: PermissionSection): number {
  let count = 0;
  for (const perm of section.permissions) {
    count++;
    if (perm.children) count += perm.children.length;
  }
  return count;
}

// Helper: count granted permissions in a section
export function countGrantedInSection(section: PermissionSection, granted: Set<string>): number {
  let count = 0;
  for (const perm of section.permissions) {
    if (granted.has(perm.id)) count++;
    if (perm.children) {
      for (const child of perm.children) {
        if (granted.has(child.id)) count++;
      }
    }
  }
  return count;
}

// Helper: get all permission IDs in a section
export function getSectionPermissionIds(section: PermissionSection): string[] {
  const ids: string[] = [];
  for (const perm of section.permissions) {
    ids.push(perm.id);
    if (perm.children) {
      for (const child of perm.children) {
        ids.push(child.id);
      }
    }
  }
  return ids;
}
