import { createClient } from '@supabase/supabase-js'

// Configuration Supabase - Utilise TOUJOURS la base de données locale
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables. Please check your .env.local file.')
}

// Vérification de l'utilisation de la base de données locale
if (typeof window !== 'undefined' && supabaseUrl.includes('127.0.0.1') && process.env.NODE_ENV === 'development') {
  console.log('Utilisation de la base de données Supabase locale:', supabaseUrl)
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Admin client for operations that need service role permissions (bypasses RLS)
// On the client side, SUPABASE_SERVICE_ROLE_KEY is not available (no NEXT_PUBLIC_ prefix),
// so we fall back to supabaseAnonKey to avoid "supabaseKey is required" crash.
// Admin operations will only work server-side where the env var is set.
const adminKey = supabaseServiceRoleKey || supabaseAnonKey
export const supabaseAdmin = createClient(supabaseUrl, adminKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

// Types générés pour Supabase
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          nom: string
          prenom: string
          telephone: string | null
          role: 'admin' | 'manager' | 'comptable' | 'receptionniste'
          hotel_id: number | null
          statut: 'actif' | 'inactif'
          date_creation: string
          derniere_connexion: string | null
          permissions: Record<string, unknown> | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          email: string
          nom: string
          prenom: string
          telephone?: string | null
          role: 'admin' | 'manager' | 'comptable' | 'receptionniste'
          hotel_id?: number | null
          statut?: 'actif' | 'inactif'
          date_creation?: string
          derniere_connexion?: string | null
          permissions?: Record<string, unknown> | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          nom?: string
          prenom?: string
          telephone?: string | null
          role?: 'admin' | 'manager' | 'comptable' | 'receptionniste'
          hotel_id?: number | null
          statut?: 'actif' | 'inactif'
          date_creation?: string
          derniere_connexion?: string | null
          permissions?: Record<string, unknown> | null
          created_at?: string
          updated_at?: string
        }
      }
      hotels: {
        Row: {
          id: number
          nom: string
          adresse: string
          ville: string
          code_postal: string
          telephone: string | null
          email: string | null
          gestionnaire: string | null
          statut: 'ACTIF' | 'INACTIF'
          chambres_total: number
          chambres_occupees: number
          taux_occupation: number
          siret: string | null
          tva_intracommunautaire: string | null
          directeur: string | null
          telephone_directeur: string | null
          email_directeur: string | null
          capacite: number | null
          categories: string[] | null
          services: string[] | null
          horaires: Record<string, unknown> | null
          // Nouveaux champs d'adresse
          adresse_ligne_2: string | null
          region: string | null
          pays: string | null
          telephone_2: string | null
          fax: string | null
          site_web: string | null
          // Nouveaux champs de description et branding
          description: string | null
          logo_url: string | null
          images: Record<string, unknown>[] | null
          amenities: Record<string, unknown>[] | null
          // Nouveaux champs opérationnels
          check_in_time: string | null
          check_out_time: string | null
          policies: Record<string, unknown> | null
          contact_info: Record<string, unknown> | null
          // Champs manquants mais requis
          user_owner_id: string
          // Nouveaux champs de gestion avancée
          type_etablissement: 'hotel' | 'residence' | 'foyer' | 'chrs' | 'chr' | 'autre' | null
          license_number: string | null
          date_ouverture: string | null
          classement_etoiles: number | null
          surface_totale: number | null
          nombre_etages: number | null
          parking_places: number | null
          accessibilite: Record<string, unknown> | null
          certifications: string[] | null
          notes_internes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          nom: string
          adresse: string
          ville: string
          code_postal: string
          telephone?: string | null
          email?: string | null
          gestionnaire?: string | null
          statut?: 'ACTIF' | 'INACTIF'
          chambres_total?: number
          chambres_occupees?: number
          taux_occupation?: number
          siret?: string | null
          tva_intracommunautaire?: string | null
          directeur?: string | null
          telephone_directeur?: string | null
          email_directeur?: string | null
          capacite?: number | null
          categories?: string[] | null
          services?: string[] | null
          horaires?: Record<string, unknown> | null
          // Nouveaux champs d'adresse
          adresse_ligne_2?: string | null
          region?: string | null
          pays?: string | null
          telephone_2?: string | null
          fax?: string | null
          site_web?: string | null
          // Nouveaux champs de description et branding
          description?: string | null
          logo_url?: string | null
          images?: Record<string, unknown>[] | null
          amenities?: Record<string, unknown>[] | null
          // Nouveaux champs opérationnels
          check_in_time?: string | null
          check_out_time?: string | null
          policies?: Record<string, unknown> | null
          contact_info?: Record<string, unknown> | null
          // Champ requis pour l'authentification
          user_owner_id: string
          // Nouveaux champs de gestion avancée
          type_etablissement?: 'hotel' | 'residence' | 'foyer' | 'chrs' | 'chr' | 'autre' | null
          license_number?: string | null
          date_ouverture?: string | null
          classement_etoiles?: number | null
          surface_totale?: number | null
          nombre_etages?: number | null
          parking_places?: number | null
          accessibilite?: Record<string, unknown> | null
          certifications?: string[] | null
          notes_internes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          nom?: string
          adresse?: string
          ville?: string
          code_postal?: string
          telephone?: string | null
          email?: string | null
          gestionnaire?: string | null
          statut?: 'ACTIF' | 'INACTIF'
          chambres_total?: number
          chambres_occupees?: number
          taux_occupation?: number
          siret?: string | null
          tva_intracommunautaire?: string | null
          directeur?: string | null
          telephone_directeur?: string | null
          email_directeur?: string | null
          capacite?: number | null
          categories?: string[] | null
          services?: string[] | null
          horaires?: Record<string, unknown> | null
          // Nouveaux champs d'adresse
          adresse_ligne_2?: string | null
          region?: string | null
          pays?: string | null
          telephone_2?: string | null
          fax?: string | null
          site_web?: string | null
          // Nouveaux champs de description et branding
          description?: string | null
          logo_url?: string | null
          images?: Record<string, unknown>[] | null
          amenities?: Record<string, unknown>[] | null
          // Nouveaux champs opérationnels
          check_in_time?: string | null
          check_out_time?: string | null
          policies?: Record<string, unknown> | null
          contact_info?: Record<string, unknown> | null
          // user_owner_id ne peut pas être modifié après création
          // Nouveaux champs de gestion avancée
          type_etablissement?: 'hotel' | 'residence' | 'foyer' | 'chrs' | 'chr' | 'autre' | null
          license_number?: string | null
          date_ouverture?: string | null
          classement_etoiles?: number | null
          surface_totale?: number | null
          nombre_etages?: number | null
          parking_places?: number | null
          accessibilite?: Record<string, unknown> | null
          certifications?: string[] | null
          notes_internes?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      rooms: {
        Row: {
          id: number
          hotel_id: number
          numero: string
          prix: number
          statut: 'disponible' | 'occupee' | 'maintenance' | 'maintenance_disponible' | 'maintenance_occupee' | 'maintenance_hors_usage'
          description: string | null
          floor: number | null
          room_size: number | null
          bed_type: string | null
          images: Record<string, unknown>[] | null
          amenities: Record<string, unknown>[] | null
          equipment_ids: number[] | null
          last_cleaned: string | null
          notes: string | null
          category_id: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          hotel_id: number
          numero: string
          prix: number
          statut?: 'disponible' | 'occupee' | 'maintenance' | 'maintenance_disponible' | 'maintenance_occupee' | 'maintenance_hors_usage'
          description?: string | null
          floor?: number | null
          room_size?: number | null
          bed_type?: string | null
          images?: Record<string, unknown>[] | null
          amenities?: Record<string, unknown>[] | null
          equipment_ids?: number[] | null
          last_cleaned?: string | null
          notes?: string | null
          category_id?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          hotel_id?: number
          numero?: string
          prix?: number
          statut?: 'disponible' | 'occupee' | 'maintenance' | 'maintenance_disponible' | 'maintenance_occupee' | 'maintenance_hors_usage'
          description?: string | null
          floor?: number | null
          room_size?: number | null
          bed_type?: string | null
          images?: Record<string, unknown>[] | null
          amenities?: Record<string, unknown>[] | null
          equipment_ids?: number[] | null
          last_cleaned?: string | null
          notes?: string | null
          category_id?: number | null
          created_at?: string
          updated_at?: string
        }
      }
      usagers: {
        Row: {
          id: number
          numero_usager: string
          prescripteur_id: number
          nom: string
          prenom: string
          date_naissance: string | null
          lieu_naissance: string | null
          nationalite: string | null
          telephone: string | null
          email: string | null
          autonomie_level: 'Autonome' | 'Semi-autonome' | 'Non-autonome' | null
          statut: 'actif' | 'inactif' | 'archive'
          created_at: string
          updated_at: string
          created_by: string | null
          updated_by: string | null
        }
        Insert: {
          id?: number
          numero_usager?: string
          prescripteur_id: number
          nom: string
          prenom: string
          date_naissance?: string | null
          lieu_naissance?: string | null
          nationalite?: string | null
          telephone?: string | null
          email?: string | null
          autonomie_level?: 'Autonome' | 'Semi-autonome' | 'Non-autonome' | null
          statut?: 'actif' | 'inactif' | 'archive'
          created_at?: string
          updated_at?: string
          created_by?: string | null
          updated_by?: string | null
        }
        Update: {
          id?: number
          numero_usager?: string
          prescripteur_id?: number
          nom?: string
          prenom?: string
          date_naissance?: string | null
          lieu_naissance?: string | null
          nationalite?: string | null
          telephone?: string | null
          email?: string | null
          autonomie_level?: 'Autonome' | 'Semi-autonome' | 'Non-autonome' | null
          statut?: 'actif' | 'inactif' | 'archive'
          created_at?: string
          updated_at?: string
          created_by?: string | null
          updated_by?: string | null
        }
      }
      individus: {
        Row: {
          id: number
          usager_id: number
          nom: string
          prenom: string
          date_naissance: string | null
          lieu_naissance: string | null
          sexe: 'M' | 'F' | 'Autre' | null
          telephone: string | null
          email: string | null
          relation: 'Conjoint' | 'Enfant' | 'Parent' | 'Frère/Sœur' | 'Grand-parent' | 'Petit-enfant' | 'Autre' | null
          is_chef_famille: boolean
          created_at: string
          updated_at: string
          created_by: string | null
          updated_by: string | null
        }
        Insert: {
          id?: number
          usager_id: number
          nom: string
          prenom: string
          date_naissance?: string | null
          lieu_naissance?: string | null
          sexe?: 'M' | 'F' | 'Autre' | null
          telephone?: string | null
          email?: string | null
          relation?: 'Conjoint' | 'Enfant' | 'Parent' | 'Frère/Sœur' | 'Grand-parent' | 'Petit-enfant' | 'Autre' | null
          is_chef_famille?: boolean
          created_at?: string
          updated_at?: string
          created_by?: string | null
          updated_by?: string | null
        }
        Update: {
          id?: number
          usager_id?: number
          nom?: string
          prenom?: string
          date_naissance?: string | null
          lieu_naissance?: string | null
          sexe?: 'M' | 'F' | 'Autre' | null
          telephone?: string | null
          email?: string | null
          relation?: 'Conjoint' | 'Enfant' | 'Parent' | 'Frère/Sœur' | 'Grand-parent' | 'Petit-enfant' | 'Autre' | null
          is_chef_famille?: boolean
          created_at?: string
          updated_at?: string
          created_by?: string | null
          updated_by?: string | null
        }
      }
      operateurs_sociaux: {
        Row: {
          id: number
          nom: string
          prenom: string
          organisation: string
          telephone: string | null
          email: string | null
          statut: 'actif' | 'inactif'
          specialite: string | null
          zone_intervention: string | null
          nombre_reservations: number
          date_creation: string
          notes: string | null
          siret: string | null
          adresse: string | null
          responsable: string | null
          telephone_responsable: string | null
          email_responsable: string | null
          agrement: string | null
          date_agrement: string | null
          zone_intervention_array: string[] | null
          specialites: string[] | null
          partenariats: string[] | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          nom: string
          prenom: string
          organisation: string
          telephone?: string | null
          email?: string | null
          statut?: 'actif' | 'inactif'
          specialite?: string | null
          zone_intervention?: string | null
          nombre_reservations?: number
          date_creation?: string
          notes?: string | null
          siret?: string | null
          adresse?: string | null
          responsable?: string | null
          telephone_responsable?: string | null
          email_responsable?: string | null
          agrement?: string | null
          date_agrement?: string | null
          zone_intervention_array?: string[] | null
          specialites?: string[] | null
          partenariats?: string[] | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          nom?: string
          prenom?: string
          organisation?: string
          telephone?: string | null
          email?: string | null
          statut?: 'actif' | 'inactif'
          specialite?: string | null
          zone_intervention?: string | null
          nombre_reservations?: number
          date_creation?: string
          notes?: string | null
          siret?: string | null
          adresse?: string | null
          responsable?: string | null
          telephone_responsable?: string | null
          email_responsable?: string | null
          agrement?: string | null
          date_agrement?: string | null
          zone_intervention_array?: string[] | null
          specialites?: string[] | null
          partenariats?: string[] | null
          created_at?: string
          updated_at?: string
        }
      }
      reservations: {
        Row: {
          id: number
          usager_id: number
          chambre_id: number
          hotel_id: number
          date_arrivee: string
          date_depart: string
          statut: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'CONFIRMEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE'
          prescripteur: string
          prescripteur_id: number | null
          prix: number
          duree: number
          operateur_id: number | null
          notes: string | null
          reservation_number: string | null
          adults_count: number
          children_count: number
          room_rate: number | null
          total_amount: number | null
          special_requests: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          usager_id: number
          chambre_id: number
          hotel_id: number
          date_arrivee: string
          date_depart: string
          statut?: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'CONFIRMEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE'
          prescripteur: string
          prescripteur_id?: number | null
          prix: number
          duree?: number
          operateur_id?: number | null
          notes?: string | null
          reservation_number?: string | null
          adults_count?: number
          children_count?: number
          room_rate?: number | null
          total_amount?: number | null
          special_requests?: string | null
        }
        Update: {
          id?: number
          usager_id?: number
          chambre_id?: number
          hotel_id?: number
          date_arrivee?: string
          date_depart?: string
          statut?: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'CONFIRMEE' | 'EN_COURS' | 'TERMINEE' | 'ANNULEE'
          prescripteur?: string
          prescripteur_id?: number | null
          prix?: number
          duree?: number
          operateur_id?: number | null
          notes?: string | null
          reservation_number?: string | null
          adults_count?: number
          children_count?: number
          room_rate?: number | null
          total_amount?: number | null
          special_requests?: string | null
        }
      }
      conventions_prix: {
        Row: {
          id: number
          operateur_id: number
          hotel_id: number
          type_chambre: string
          prix_conventionne: number
          prix_standard: number
          reduction: number
          date_debut: string
          date_fin: string | null
          statut: 'active' | 'expiree' | 'suspendue'
          conditions: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          operateur_id: number
          hotel_id: number
          type_chambre: string
          prix_conventionne: number
          prix_standard: number
          reduction: number
          date_debut: string
          date_fin?: string | null
          statut?: 'active' | 'expiree' | 'suspendue'
          conditions?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          operateur_id?: number
          hotel_id?: number
          type_chambre?: string
          prix_conventionne?: number
          prix_standard?: number
          reduction?: number
          date_debut?: string
          date_fin?: string | null
          statut?: 'active' | 'expiree' | 'suspendue'
          conditions?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      processus_reservations: {
        Row: {
          id: number
          reservation_id: number
          statut: 'en_cours' | 'termine' | 'annule'
          date_debut: string
          date_fin: string | null
          duree_estimee: number | null
          priorite: 'basse' | 'normale' | 'haute' | 'urgente'
          etapes: Record<string, unknown>[] | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          reservation_id: number
          statut?: 'en_cours' | 'termine' | 'annule'
          date_debut?: string
          date_fin?: string | null
          duree_estimee?: number | null
          priorite?: 'basse' | 'normale' | 'haute' | 'urgente'
          etapes?: Record<string, unknown>[] | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          reservation_id?: number
          statut?: 'en_cours' | 'termine' | 'annule'
          date_debut?: string
          date_fin?: string | null
          duree_estimee?: number | null
          priorite?: 'basse' | 'normale' | 'haute' | 'urgente'
          etapes?: Record<string, unknown>[] | null
          created_at?: string
          updated_at?: string
        }
      }
      conversations: {
        Row: {
          id: number
          operateur_id: number
          admin_id: string | null
          sujet: string
          date_creation: string
          date_dernier_message: string
          nombre_messages: number
          statut: 'active' | 'terminee' | 'archivée'
          derniere_message: string | null
          non_lus: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          operateur_id: number
          admin_id?: string | null
          sujet: string
          date_creation?: string
          date_dernier_message?: string
          nombre_messages?: number
          statut?: 'active' | 'terminee' | 'archivée'
          derniere_message?: string | null
          non_lus?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          operateur_id?: number
          admin_id?: string | null
          sujet?: string
          date_creation?: string
          date_dernier_message?: string
          nombre_messages?: number
          statut?: 'active' | 'terminee' | 'archivée'
          derniere_message?: string | null
          non_lus?: number
          created_at?: string
          updated_at?: string
        }
      }
      messages: {
        Row: {
          id: number
          conversation_id: number
          expediteur_id: string | null
          expediteur_type: 'admin' | 'operateur'
          destinataire_id: number | null
          destinataire_type: 'admin' | 'operateur'
          sujet: string | null
          contenu: string
          date_envoi: string
          date_lecture: string | null
          statut: 'envoye' | 'lu' | 'repondu'
          priorite: 'normale' | 'importante' | 'urgente'
          piece_jointe: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          conversation_id: number
          expediteur_id?: string | null
          expediteur_type: 'admin' | 'operateur'
          destinataire_id?: number | null
          destinataire_type: 'admin' | 'operateur'
          sujet?: string | null
          contenu: string
          date_envoi?: string
          date_lecture?: string | null
          statut?: 'envoye' | 'lu' | 'repondu'
          priorite?: 'normale' | 'importante' | 'urgente'
          piece_jointe?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          conversation_id?: number
          expediteur_id?: string | null
          expediteur_type?: 'admin' | 'operateur'
          destinataire_id?: number | null
          destinataire_type?: 'admin' | 'operateur'
          sujet?: string | null
          contenu?: string
          date_envoi?: string
          date_lecture?: string | null
          statut?: 'envoye' | 'lu' | 'repondu'
          priorite?: 'normale' | 'importante' | 'urgente'
          piece_jointe?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      document_templates: {
        Row: {
          id: number
          nom: string
          type: 'facture' | 'bon_reservation' | 'prolongation_reservation' | 'fin_prise_charge'
          description: string | null
          contenu: string
          variables: Record<string, unknown> | null
          statut: 'actif' | 'inactif'
          date_creation: string
          date_modification: string
          version: string
          format: 'pdf' | 'docx' | 'html'
          en_tete: string | null
          pied_de_page: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          nom: string
          type: 'facture' | 'bon_reservation' | 'prolongation_reservation' | 'fin_prise_charge'
          description?: string | null
          contenu: string
          variables?: Record<string, unknown> | null
          statut?: 'actif' | 'inactif'
          date_creation?: string
          date_modification?: string
          version?: string
          format?: 'pdf' | 'docx' | 'html'
          en_tete?: string | null
          pied_de_page?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          nom?: string
          type?: 'facture' | 'bon_reservation' | 'prolongation_reservation' | 'fin_prise_charge'
          description?: string | null
          contenu?: string
          variables?: Record<string, unknown> | null
          statut?: 'actif' | 'inactif'
          date_creation?: string
          date_modification?: string
          version?: string
          format?: 'pdf' | 'docx' | 'html'
          en_tete?: string | null
          pied_de_page?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      documents: {
        Row: {
          id: number
          template_id: number
          reservation_id: number | null
          nom: string
          type: string
          contenu: string
          variables_remplies: Record<string, unknown> | null
          date_generation: string
          fichier_url: string | null
          statut: 'genere' | 'envoye' | 'archive'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          template_id: number
          reservation_id?: number | null
          nom: string
          type: string
          contenu: string
          variables_remplies?: Record<string, unknown> | null
          date_generation?: string
          fichier_url?: string | null
          statut?: 'genere' | 'envoye' | 'archive'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          template_id?: number
          reservation_id?: number | null
          nom?: string
          type?: string
          contenu?: string
          variables_remplies?: Record<string, unknown> | null
          date_generation?: string
          fichier_url?: string | null
          statut?: 'genere' | 'envoye' | 'archive'
          created_at?: string
          updated_at?: string
        }
      }
      notifications: {
        Row: {
          id: number
          user_id: string | null
          type: 'success' | 'warning' | 'info' | 'error'
          message: string
          lu: boolean
          date_creation: string
          created_at: string
        }
        Insert: {
          id?: number
          user_id?: string | null
          type: 'success' | 'warning' | 'info' | 'error'
          message: string
          lu?: boolean
          date_creation?: string
          created_at?: string
        }
        Update: {
          id?: number
          user_id?: string | null
          type?: 'success' | 'warning' | 'info' | 'error'
          message?: string
          lu?: boolean
          date_creation?: string
          created_at?: string
        }
      }
      clients: {
        Row: {
          id: number
          nom: string
          prenom: string | null
          email: string | null
          telephone: string | null
          adresse: string | null
          ville: string | null
          code_postal: string | null
          client_type: 'Particulier' | 'Entreprise' | 'Association'
          statut: 'actif' | 'inactif' | 'prospect'
          numero_client: string | null
          raison_sociale: string | null
          siret: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          nom: string
          prenom?: string | null
          email?: string | null
          telephone?: string | null
          adresse?: string | null
          ville?: string | null
          code_postal?: string | null
          client_type: 'Particulier' | 'Entreprise' | 'Association'
          statut?: 'actif' | 'inactif' | 'prospect'
          numero_client?: string | null
          raison_sociale?: string | null
          siret?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          nom?: string
          prenom?: string | null
          email?: string | null
          telephone?: string | null
          adresse?: string | null
          ville?: string | null
          code_postal?: string | null
          client_type?: 'Particulier' | 'Entreprise' | 'Association'
          statut?: 'actif' | 'inactif' | 'prospect'
          numero_client?: string | null
          raison_sociale?: string | null
          siret?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      referents: {
        Row: {
          id: number
          client_id: number
          nom: string
          prenom: string | null
          fonction: string | null
          telephone: string | null
          email: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          client_id: number
          nom: string
          prenom?: string | null
          fonction?: string | null
          telephone?: string | null
          email?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          client_id?: number
          nom?: string
          prenom?: string | null
          fonction?: string | null
          telephone?: string | null
          email?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      conventions_tarifaires: {
        Row: {
          id: number
          client_id: number
          category_id: number | null
          hotel_id: number | null
          date_debut: string | null
          date_fin: string | null
          prix_defaut: number | null
          prix_janvier: number | null
          prix_fevrier: number | null
          prix_mars: number | null
          prix_avril: number | null
          prix_mai: number | null
          prix_juin: number | null
          prix_juillet: number | null
          prix_aout: number | null
          prix_septembre: number | null
          prix_octobre: number | null
          prix_novembre: number | null
          prix_decembre: number | null
          reduction_pourcentage: number | null
          forfait_mensuel: number | null
          conditions: string | null
          active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          client_id: number
          category_id?: number | null
          hotel_id?: number | null
          date_debut?: string | null
          date_fin?: string | null
          prix_defaut?: number | null
          prix_janvier?: number | null
          prix_fevrier?: number | null
          prix_mars?: number | null
          prix_avril?: number | null
          prix_mai?: number | null
          prix_juin?: number | null
          prix_juillet?: number | null
          prix_aout?: number | null
          prix_septembre?: number | null
          prix_octobre?: number | null
          prix_novembre?: number | null
          prix_decembre?: number | null
          reduction_pourcentage?: number | null
          forfait_mensuel?: number | null
          conditions?: string | null
          active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          client_id?: number
          category_id?: number | null
          hotel_id?: number | null
          date_debut?: string | null
          date_fin?: string | null
          prix_defaut?: number | null
          prix_janvier?: number | null
          prix_fevrier?: number | null
          prix_mars?: number | null
          prix_avril?: number | null
          prix_mai?: number | null
          prix_juin?: number | null
          prix_juillet?: number | null
          prix_aout?: number | null
          prix_septembre?: number | null
          prix_octobre?: number | null
          prix_novembre?: number | null
          prix_decembre?: number | null
          reduction_pourcentage?: number | null
          forfait_mensuel?: number | null
          conditions?: string | null
          active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      establishments: {
        Row: {
          id: number
          name: string
          type: string
          address: string | null
          city: string | null
          postal_code: string | null
          country: string | null
          phone: string | null
          email: string | null
          website: string | null
          description: string | null
          logo: string | null
          facilities: Record<string, unknown>[] | null
          policies: Record<string, unknown> | null | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          name: string
          type?: string
          address?: string | null
          city?: string | null
          postal_code?: string | null
          country?: string | null
          phone?: string | null
          email?: string | null
          website?: string | null
          description?: string | null
          logo?: string | null
          facilities?: Record<string, unknown>[] | null
          policies?: Record<string, unknown> | null | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          name?: string
          type?: string
          address?: string | null
          city?: string | null
          postal_code?: string | null
          country?: string | null
          phone?: string | null
          email?: string | null
          website?: string | null
          description?: string | null
          logo?: string | null
          facilities?: Record<string, unknown>[] | null
          policies?: Record<string, unknown> | null | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      equipments: {
        Row: {
          id: number
          nom: string
          nom_en: string | null
          description: string | null
          description_en: string | null
          icone: string | null
          categorie: 'connectivity' | 'services' | 'wellness' | 'accessibility' | 'security' | 'recreation' | 'general'
          couleur: string | null
          est_premium: boolean
          ordre_affichage: number
          est_actif: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          nom: string
          nom_en?: string | null
          description?: string | null
          description_en?: string | null
          icone?: string | null
          categorie?: 'connectivity' | 'services' | 'wellness' | 'accessibility' | 'security' | 'recreation' | 'general'
          couleur?: string | null
          est_premium?: boolean
          ordre_affichage?: number
          est_actif?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          nom?: string
          nom_en?: string | null
          description?: string | null
          description_en?: string | null
          icone?: string | null
          categorie?: 'connectivity' | 'services' | 'wellness' | 'accessibility' | 'security' | 'recreation' | 'general'
          couleur?: string | null
          est_premium?: boolean
          ordre_affichage?: number
          est_actif?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      room_categories: {
        Row: {
          id: number
          hotel_id: number | null
          name: string
          capacity: number
          surface: number | null
          icon: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          hotel_id?: number | null
          name: string
          capacity: number
          surface?: number | null
          icon?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          hotel_id?: number | null
          name?: string
          capacity?: number
          surface?: number | null
          icon?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      maintenance_tasks: {
        Row: {
          id: number
          titre: string
          description: string | null
          priorite: 'faible' | 'moyenne' | 'haute' | 'urgente'
          responsable: string | null
          date_echeance: string | null
          notes: string | null
          statut: 'en_attente' | 'en_cours' | 'terminee' | 'annulee'
          room_id: number | null
          hotel_id: number
          user_owner_id: string
          created_by: string | null
          created_at: string
          updated_at: string
          completed_at: string | null
        }
        Insert: {
          id?: number
          titre: string
          description?: string | null
          priorite?: 'faible' | 'moyenne' | 'haute' | 'urgente'
          responsable?: string | null
          date_echeance?: string | null
          notes?: string | null
          statut?: 'en_attente' | 'en_cours' | 'terminee' | 'annulee'
          room_id?: number | null
          hotel_id: number
          user_owner_id: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
          completed_at?: string | null
        }
        Update: {
          id?: number
          titre?: string
          description?: string | null
          priorite?: 'faible' | 'moyenne' | 'haute' | 'urgente'
          responsable?: string | null
          date_echeance?: string | null
          notes?: string | null
          statut?: 'en_attente' | 'en_cours' | 'terminee' | 'annulee'
          room_id?: number | null
          hotel_id?: number
          user_owner_id?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
          completed_at?: string | null
        }
      }
      equipment_assignments: {
        Row: {
          id: number
          hotel_id: number
          equipment_id: number
          room_id: number | null
          est_disponible: boolean
          est_gratuit: boolean | null
          est_fonctionnel: boolean | null
          prix_supplement: number | null
          description_specifique: string | null
          horaires_disponibilite: Record<string, unknown> | null
          conditions_usage: string | null
          date_ajout: string
          date_installation: string | null
          date_derniere_maj: string
          date_derniere_verification: string | null
          notes_internes: string | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: number
          hotel_id: number
          equipment_id: number
          room_id?: number | null
          est_disponible?: boolean
          est_gratuit?: boolean | null
          est_fonctionnel?: boolean | null
          prix_supplement?: number | null
          description_specifique?: string | null
          horaires_disponibilite?: Record<string, unknown> | null
          conditions_usage?: string | null
          date_ajout?: string
          date_installation?: string | null
          date_derniere_maj?: string
          date_derniere_verification?: string | null
          notes_internes?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: number
          hotel_id?: number
          equipment_id?: number
          room_id?: number | null
          est_disponible?: boolean
          est_gratuit?: boolean | null
          est_fonctionnel?: boolean | null
          prix_supplement?: number | null
          description_specifique?: string | null
          horaires_disponibilite?: Record<string, unknown> | null
          conditions_usage?: string | null
          date_ajout?: string
          date_installation?: string | null
          date_derniere_maj?: string
          date_derniere_verification?: string | null
          notes_internes?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}

// Types utilitaires
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type Inserts<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type Updates<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']

// Types spécifiques
export type User = Tables<'users'>
export type Hotel = Tables<'hotels'>
export type Establishment = Tables<'hotels'> // Alias pour clarté
export type Room = Tables<'rooms'>
export type RoomInsert = Inserts<'rooms'>
export type RoomUpdate = Updates<'rooms'>

export type RoomCategory = Tables<'room_categories'>
export type RoomCategoryInsert = Inserts<'room_categories'>
export type RoomCategoryUpdate = Updates<'room_categories'>
export type Usager = Tables<'usagers'>
export type OperateurSocial = Tables<'operateurs_sociaux'>
export type Reservation = Tables<'reservations'>
export type ConventionPrix = Tables<'conventions_prix'>
export type ProcessusReservation = Tables<'processus_reservations'>
export type Conversation = Tables<'conversations'>
export type Message = Tables<'messages'>
export type DocumentTemplate = Tables<'document_templates'>
export type Document = Tables<'documents'>
export type Notification = Tables<'notifications'>
export type Client = Tables<'clients'>
export type Referent = Tables<'referents'>
export type ConventionTarifaire = Tables<'conventions_tarifaires'>
export type MaintenanceTask = Tables<'maintenance_tasks'>
export type MaintenanceTaskInsert = Inserts<'maintenance_tasks'>
export type MaintenanceTaskUpdate = Updates<'maintenance_tasks'>

// Type for maintenance_tasks with foreign key expansion
// Used when querying with .select('*, room:rooms(numero, bed_type), hotel:hotels(nom)')
export interface MaintenanceTaskWithRelations extends MaintenanceTask {
  room?: { numero: string; bed_type: string } | null;
  hotel?: { nom: string } | null;
}

// Type for conventions_tarifaires with foreign key expansion
// Used when querying with .select('*, clients(raison_sociale), room_categories(name, capacity), hotels(nom)')
export interface ConventionTarifaireWithRelations extends ConventionTarifaire {
  clients?: { raison_sociale: string | null };
  room_categories?: { name: string | null; capacity: number | null };
  hotels?: { nom: string | null };
}

export type Equipment = Tables<'equipments'>
export type EquipmentInsert = Inserts<'equipments'>
export type EquipmentUpdate = Updates<'equipments'>
export type EquipmentAssignment = Tables<'equipment_assignments'>
export type EquipmentAssignmentInsert = Inserts<'equipment_assignments'>
export type EquipmentAssignmentUpdate = Updates<'equipment_assignments'>

// Backward compatibility types (deprecated - use EquipmentAssignment instead)
// HotelEquipment, HotelEquipmentInsert, HotelEquipmentUpdate are now defined as interfaces below
export type RoomEquipment = EquipmentAssignment
export type RoomEquipmentInsert = EquipmentAssignmentInsert
export type RoomEquipmentUpdate = EquipmentAssignmentUpdate

// Extended types with relationships
export interface EquipmentWithHotelInfo extends Equipment {
  equipment_assignment?: EquipmentAssignment
  is_available_in_hotel?: boolean
  is_free?: boolean
  supplement_price?: number | null
}

export interface EquipmentAssignmentWithDetails extends EquipmentAssignment {
  equipment?: Equipment
}

// Backward compatibility types (deprecated - use EquipmentAssignmentWithDetails instead)
export interface HotelEquipmentWithDetails extends EquipmentAssignment {
  equipment?: Equipment
}

// RoomEquipmentWithDetails is defined below extending RoomEquipmentAssignment

// Client types constants
export const CLIENT_TYPES = ['Particulier', 'Entreprise', 'Association'] as const
export type ClientCategory = typeof CLIENT_TYPES[number]

// Simplified client types
export interface ClientWithDetails extends Client {
  referents?: Referent[]
  conventions?: ConventionTarifaire[]
}

export interface ClientFormData {
  // Basic info (essential only)
  nom: string
  prenom?: string
  raison_sociale?: string
  siret?: string
  email?: string
  telephone?: string
  adresse?: string
  code_postal?: string
  ville?: string
  client_type: ClientCategory
  statut?: 'actif' | 'inactif' | 'prospect'
  
  // Billing information
  mode_paiement?: 'virement' | 'cheque' | 'especes' | 'carte'
  delai_paiement?: number
  taux_tva?: number
  
  // Referent data
  referent_nom?: string
  referent_prenom?: string
  referent_telephone?: string
  referent_email?: string
  referent_fonction?: string
  
  // Convention data (only for non-Particulier)
  convention_date_debut?: string
  convention_date_fin?: string
  convention_reduction_pourcentage?: number
  convention_forfait_mensuel?: number
  convention_conditions?: string
  convention_active?: boolean
}

export interface ClientSearchResult {
  id: number
  numero_client: string
  nom_complet: string
  client_type: ClientCategory
  email?: string
  telephone?: string
  ville?: string
  statut: string
  date_creation: string
}

export interface ClientStatistics {
  total_clients: number
  clients_actifs: number
  nouveaux_ce_mois: number
}

// Simplified referent and convention form data
export interface ReferentFormData {
  nom: string
  prenom?: string
  fonction?: string
  telephone?: string
  email?: string
}

export interface ConventionFormData {
  date_debut?: string
  date_fin?: string
  reduction_pourcentage?: number
  forfait_mensuel?: number
  conditions?: string
  active: boolean
}

// Room-specific types for API responses
export interface RoomAvailabilityCheck {
  available: boolean
  conflictingReservations?: any[]
  reason?: string
}

export interface RoomFilters {
  statut?: 'disponible' | 'occupee' | 'maintenance' | 'maintenance_disponible' | 'maintenance_occupee' | 'maintenance_hors_usage'
  floor?: number
  bed_type?: string
  limit?: number
  offset?: number
}

export interface RoomStatistics {
  total: number
  available: number
  occupied: number
  maintenance: number
  occupancyRate: number
  averagePrice?: number
  roomsByType: Record<string, number>
  roomsByFloor?: Record<string, number>
  potentialRevenue?: number
}

// Fonctions helper pour les établissements
export const establishmentHelpers = {
  // Récupérer tous les établissements actifs
  async getActiveEstablishments() {
    return await supabase
      .from('hotels')
      .select('*')
      .eq('is_active', true)
      .order('nom')
  },


  // Créer un établissement avec catégories par défaut
  async createEstablishmentWithDefaults(data: Inserts<'hotels'>) {
    const { data: establishment, error } = await supabase.rpc(
      'create_establishment_with_default_categories',
      {
        p_nom: data.nom,
        p_adresse: data.adresse,
        p_ville: data.ville,
        p_code_postal: data.code_postal,
        p_telephone: data.telephone,
        p_email: data.email,
        p_description: data.description,
        p_type_etablissement: data.type_etablissement || 'hotel'
      }
    )
    return { data: establishment, error }
  },

  // Obtenir les statistiques d'un établissement
  async getEstablishmentStatistics(id: number) {
    return await supabase.rpc('get_hotel_statistics', { p_hotel_id: id })
  }
}


// Fonctions helper pour les équipements
// ====================================
// Hotel-specific Equipment Types
// ====================================

// Hotel Equipment (hotel-owned equipment catalog)
export interface HotelEquipment {
  id: number
  hotel_id: number
  nom: string
  description: string | null
  categorie: 'connectivity' | 'services' | 'wellness' | 'accessibility' | 'security' | 'recreation' | 'general'
  icone: string | null
  couleur: string | null
  est_premium: boolean
  est_actif: boolean
  ordre_affichage: number
  created_at: string
  updated_at: string
}

export interface HotelEquipmentInsert {
  hotel_id: number
  nom: string
  description?: string | null
  categorie?: 'connectivity' | 'services' | 'wellness' | 'accessibility' | 'security' | 'recreation' | 'general'
  icone?: string | null
  couleur?: string | null
  est_premium?: boolean
  est_actif?: boolean
  ordre_affichage?: number
}

export interface HotelEquipmentUpdate {
  nom?: string
  description?: string | null
  categorie?: 'connectivity' | 'services' | 'wellness' | 'accessibility' | 'security' | 'recreation' | 'general'
  icone?: string | null
  couleur?: string | null
  est_premium?: boolean
  est_actif?: boolean
  ordre_affichage?: number
}

// Room Equipment Assignments (links hotel equipment to rooms)
export interface RoomEquipmentAssignment {
  id: number
  room_id: number
  hotel_equipment_id: number
  est_fonctionnel: boolean
  notes: string | null
  date_installation: string | null
  created_at: string
  updated_at: string
}

export interface RoomEquipmentAssignmentInsert {
  room_id: number
  hotel_equipment_id: number
  est_fonctionnel?: boolean
  notes?: string | null
  date_installation?: string | null
}

export interface RoomEquipmentWithDetails extends RoomEquipmentAssignment {
  hotel_equipment?: HotelEquipment
}

export const equipmentHelpers = {
  // Récupérer tous les équipements actifs
  async getAllEquipments() {
    return await supabase
      .from('equipments')
      .select('*')
      .eq('est_actif', true)
      .order('categorie, ordre_affichage')
  },

  // Récupérer les équipements par catégorie
  async getEquipmentsByCategory(category: string) {
    return await supabase
      .from('equipments')
      .select('*')
      .eq('categorie', category)
      .eq('est_actif', true)
      .order('ordre_affichage')
  },


  // Obtenir les statistiques des équipements
  async getEquipmentStatistics() {
    return await supabase.rpc('get_equipment_statistics')
  }
}


// API Layer References
// For establishments CRUD operations, use the dedicated API:
// import { establishmentsApi } from '@/lib/api/establishments'

// =============================================
// INDIVIDUS TYPE ALIASES
// =============================================

// Type aliases for easier usage throughout the application
export type IndividuRow = Database['public']['Tables']['individus']['Row']
export type IndividuInsert = Database['public']['Tables']['individus']['Insert'] 
export type IndividuUpdate = Database['public']['Tables']['individus']['Update']

// Extended type with calculated fields (for frontend use)
export interface IndividuWithExtras extends IndividuRow {
  age?: number
  usager?: {
    nom: string
    prenom: string
  }
}

// Type for the statistics function result
export interface IndividuStats {
  total_count: number
  adults_count: number
  children_count: number
  has_chef_famille: boolean
  relations_summary: Record<string, number>
}
// =============================================
// TYPES COMPTABILITÉ
// =============================================

export interface TauxTva {
  id: number
  hotel_id: number | null
  nom: string
  taux: number
  type: 'normal' | 'reduit' | 'super_reduit' | 'zero' | 'exonere'
  actif: boolean
  created_at: string
  updated_at: string
}

export interface ComptesComptables {
  id: number
  hotel_id: number | null
  numero: string
  nom: string
  type: 'actif' | 'passif' | 'charge' | 'produit'
  actif: boolean
  created_at: string
  updated_at: string
}

export interface CentreAnalytique {
  id: number
  hotel_id: number | null
  code: string
  nom: string
  type: 'etablissement' | 'service' | 'projet'
  budget: number
  actif: boolean
  created_at: string
  updated_at: string
}

export interface JournalComptable {
  id: number
  hotel_id: number
  code: string
  nom: string
  type: 'VTE' | 'RGL' | 'OD' | 'CAI'
  actif: boolean
  created_at: string
}

export interface Facture {
  id: number
  hotel_id: number
  numero: string
  type: 'standard' | 'proforma' | 'groupe' | 'avoir'
  client_id: number | null
  client_nom: string | null
  client_email: string | null
  client_adresse: string | null
  client_siret: string | null
  reservation_id: number | null
  operateur_id: number | null
  facture_originale_id: number | null
  date_emission: string
  date_echeance: string | null
  montant_ht: number
  montant_tva: number
  montant_ttc: number
  montant_paye: number
  statut: 'brouillon' | 'emise' | 'payee' | 'partiellement_payee' | 'annulee' | 'en_retard'
  notes: string | null
  reference_externe: string | null
  conditions_paiement: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface LigneFacture {
  id: number
  facture_id: number
  description: string
  quantite: number
  prix_unitaire_ht: number
  taux_tva_id: number | null
  taux_tva_valeur: number
  remise_pourcentage: number
  montant_ht: number
  montant_tva: number
  montant_ttc: number
  centre_analytique_id: number | null
  ordre: number
  created_at: string
}

export interface Paiement {
  id: number
  facture_id: number
  hotel_id: number
  date_paiement: string
  montant: number
  moyen_paiement: 'especes' | 'cb' | 'cheque' | 'virement' | 'carte_cadeau' | 'ota'
  statut: 'en_attente' | 'valide' | 'annule' | 'rembourse'
  reference: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface EcritureComptable {
  id: number
  journal_id: number | null
  hotel_id: number
  date_ecriture: string
  numero_ecriture: string | null
  piece_reference: string | null
  libelle: string
  compte_debit: string | null
  compte_credit: string | null
  montant: number
  facture_id: number | null
  paiement_id: number | null
  statut: 'brouillon' | 'valide' | 'cloture'
  centre_analytique_id: number | null
  created_by: string | null
  created_at: string
  updated_at: string
  // Relations jointes
  journal?: JournalComptable
  facture?: Facture
}

export interface ExportComptable {
  id: number
  hotel_id: number
  type_export: 'fec' | 'csv' | 'sage' | 'ebp' | 'xml'
  periode_debut: string
  periode_fin: string
  nb_ecritures: number
  fichier_nom: string | null
  fichier_url: string | null
  statut: 'genere' | 'telecharge' | 'archive'
  created_by: string | null
  created_at: string
}

export interface ParametresComptables {
  id: number
  hotel_id: number
  prefixe_facture: string
  sequence_facture: number
  taux_tva_defaut: number
  compte_ventes: string
  compte_tva_collectee: string
  compte_clients: string
  devise: string
  pied_page_facture: string | null
  conditions_paiement_defaut: string | null
  logo_facture_url: string | null
  created_at: string
  updated_at: string
}

export interface TaxeSejour {
  id: number
  hotel_id: number
  periode_debut: string
  periode_fin: string
  montant_par_nuit: number
  nombre_nuitees: number
  montant_total: number
  statut: 'calcule' | 'declare' | 'paye'
  notes: string | null
  created_at: string
  updated_at: string
}

// Types étendus avec relations
export interface FactureWithDetails extends Facture {
  lignes?: LigneFacture[]
  paiements?: Paiement[]
}

export interface FacturePeriode {
  id: number
  facture_id: number
  reservation_id: number
  prolongation_id: number | null
  type_periode: 'periode_initiale' | 'prolongation' | 'bon_commande' | 'personnalise'
  date_debut: string
  date_fin: string
  nuits: number
  prix_nuit: number
  montant_ht: number
  montant_tva: number
  montant_ttc: number
  statut: 'facturee' | 'avoir' | 'annulee'
  avoir_facture_id: number | null
  bon_commande_ref: string | null
  created_at: string
  updated_at: string
}

export interface PaiementWithFacture extends Paiement {
  facture?: Facture
}
