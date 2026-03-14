-- Migration 073: Granular permission system
-- Replaces the old module-level permissions with individual permission keys
-- Each row = one granted permission for a user

CREATE TABLE IF NOT EXISTS user_granular_permissions (
  id SERIAL PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(profile_id, permission_key)
);

-- Enable RLS
ALTER TABLE user_granular_permissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies (same pattern as user_permissions)
CREATE POLICY "Users can view permissions of same account"
  ON user_granular_permissions FOR SELECT
  USING (
    profile_id IN (
      SELECT p.id FROM profiles p
      WHERE p.account_id = (SELECT account_id FROM profiles WHERE id = auth.uid())
    )
  );

CREATE POLICY "Owner can manage permissions"
  ON user_granular_permissions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND is_owner = true
    )
  );

-- Create index for faster lookups
CREATE INDEX idx_granular_perms_profile ON user_granular_permissions(profile_id);
CREATE INDEX idx_granular_perms_key ON user_granular_permissions(permission_key);

-- Migrate existing permissions to granular format
-- Map old module+action to new permission keys
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT * FROM user_permissions LOOP
    -- reserver (was reservations_disponibilite)
    IF r.module = 'reservations_disponibilite' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reserver.voir') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reserver.creer') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- reservations
    IF r.module = 'reservations' THEN
      IF r.can_view THEN
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.voir_liste') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.voir_detail') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'calendrier.voir') ON CONFLICT DO NOTHING;
      END IF;
      IF r.can_create OR r.can_update THEN
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.modifier') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.confirmer') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.changer_chambre') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.prolonger') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.fin_pec') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'calendrier.modifier_etat') ON CONFLICT DO NOTHING;
      END IF;
      IF r.can_delete THEN
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.supprimer') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.annuler') ON CONFLICT DO NOTHING;
      END IF;
      IF r.can_export THEN
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.documents') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.bon_reservation') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.bon_prolongation') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.bon_fin_pec') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.facture') ON CONFLICT DO NOTHING;
        INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'reservations.telecharger') ON CONFLICT DO NOTHING;
      END IF;
    END IF;

    -- etablissements
    IF r.module = 'etablissements' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'etablissements.voir') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'etablissements.creer') ON CONFLICT DO NOTHING; END IF;
      IF r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'etablissements.modifier') ON CONFLICT DO NOTHING; END IF;
      IF r.can_delete THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'etablissements.supprimer') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- chambres
    IF r.module = 'chambres' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'chambres.voir') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'chambres.creer') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'chambres.categories') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'chambres.equipements') ON CONFLICT DO NOTHING; END IF;
      IF r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'chambres.modifier') ON CONFLICT DO NOTHING; END IF;
      IF r.can_delete THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'chambres.supprimer') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- clients
    IF r.module = 'clients' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'clients.voir') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'clients.voir_detail') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'clients.creer') ON CONFLICT DO NOTHING; END IF;
      IF r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'clients.modifier') ON CONFLICT DO NOTHING; END IF;
      IF r.can_delete THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'clients.supprimer') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- prescripteurs
    IF r.module = 'prescripteurs' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'prescripteurs.voir') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'prescripteurs.creer') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'prescripteurs.referents') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'prescripteurs.conventions') ON CONFLICT DO NOTHING; END IF;
      IF r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'prescripteurs.modifier') ON CONFLICT DO NOTHING; END IF;
      IF r.can_delete THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'prescripteurs.supprimer') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- maintenance
    IF r.module = 'maintenance' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'maintenance.voir') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'maintenance.creer') ON CONFLICT DO NOTHING; END IF;
      IF r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'maintenance.modifier') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'maintenance.changer_statut') ON CONFLICT DO NOTHING; END IF;
      IF r.can_delete THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'maintenance.supprimer') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- comptabilite
    IF r.module = 'comptabilite' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'comptabilite.voir') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'comptabilite.journaux') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'comptabilite.analytique') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create OR r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'comptabilite.facturation') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'comptabilite.paiements') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'comptabilite.tva') ON CONFLICT DO NOTHING; END IF;
      IF r.can_export THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'comptabilite.exports') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- documents
    IF r.module = 'documents' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'documents.voir') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'documents.telecharger') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'documents.creer_template') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'documents.config_societe') ON CONFLICT DO NOTHING; END IF;
      IF r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'documents.modifier_template') ON CONFLICT DO NOTHING; END IF;
      IF r.can_delete THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'documents.supprimer_template') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- analyses (was tableau_de_bord)
    IF r.module = 'tableau_de_bord' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'analyses.voir') ON CONFLICT DO NOTHING; END IF;
      IF r.can_export THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'analyses.exporter') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- parametres
    IF r.module = 'parametres' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'parametres.voir') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'parametres.historique') ON CONFLICT DO NOTHING; END IF;
      IF r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'parametres.modifier') ON CONFLICT DO NOTHING; END IF;
    END IF;

    -- utilisateurs
    IF r.module = 'utilisateurs' THEN
      IF r.can_view THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'utilisateurs.voir') ON CONFLICT DO NOTHING; END IF;
      IF r.can_create THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'utilisateurs.creer') ON CONFLICT DO NOTHING; INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'utilisateurs.gerer_permissions') ON CONFLICT DO NOTHING; END IF;
      IF r.can_update THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'utilisateurs.modifier') ON CONFLICT DO NOTHING; END IF;
      IF r.can_delete THEN INSERT INTO user_granular_permissions (profile_id, permission_key) VALUES (r.profile_id, 'utilisateurs.supprimer') ON CONFLICT DO NOTHING; END IF;
    END IF;
  END LOOP;
END $$;
