-- =============================================
-- MIGRATION 064: Tables comptables manquantes
-- (Suite de 063 - tables qui ont échoué à cause de FK opérateurs_sociaux)
-- Migration non-destructive - CREATE TABLE IF NOT EXISTS
-- Date: 2026-03-12
-- =============================================

-- =============================================
-- 5. FACTURES (sans FK operateurs_sociaux inexistant)
-- =============================================
CREATE TABLE IF NOT EXISTS factures (
  id BIGSERIAL PRIMARY KEY,
  hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE RESTRICT,
  numero VARCHAR(50) NOT NULL UNIQUE,
  type VARCHAR(20) NOT NULL DEFAULT 'standard',
  -- standard, proforma, groupe, avoir

  -- Informations client
  client_id BIGINT REFERENCES clients(id) ON DELETE SET NULL,
  client_nom VARCHAR(200),
  client_email VARCHAR(200),
  client_adresse TEXT,
  client_siret VARCHAR(50),

  -- Liens optionnels (operateur_id sans FK car table operateurs_sociaux absente)
  reservation_id BIGINT REFERENCES reservations(id) ON DELETE SET NULL,
  operateur_id BIGINT, -- référence libre sans FK
  facture_originale_id BIGINT, -- auto-ref ajoutée après création

  -- Dates
  date_emission DATE NOT NULL DEFAULT CURRENT_DATE,
  date_echeance DATE,

  -- Montants
  montant_ht DECIMAL(12,2) NOT NULL DEFAULT 0,
  montant_tva DECIMAL(12,2) NOT NULL DEFAULT 0,
  montant_ttc DECIMAL(12,2) NOT NULL DEFAULT 0,
  montant_paye DECIMAL(12,2) NOT NULL DEFAULT 0,

  -- Statut
  statut VARCHAR(30) NOT NULL DEFAULT 'brouillon',
  -- brouillon, emise, payee, partiellement_payee, annulee, en_retard

  -- Métadonnées
  notes TEXT,
  reference_externe VARCHAR(100),
  conditions_paiement TEXT,

  -- Audit
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-référence pour avoirs
ALTER TABLE factures
  ADD COLUMN IF NOT EXISTS facture_originale_id_fk BIGINT REFERENCES factures(id) ON DELETE SET NULL;

COMMENT ON TABLE factures IS 'Factures, proformas, avoirs par établissement';

-- =============================================
-- 6. LIGNES DE FACTURE
-- =============================================
CREATE TABLE IF NOT EXISTS lignes_facture (
  id BIGSERIAL PRIMARY KEY,
  facture_id BIGINT NOT NULL REFERENCES factures(id) ON DELETE CASCADE,
  description VARCHAR(500) NOT NULL,
  quantite DECIMAL(10,3) NOT NULL DEFAULT 1,
  prix_unitaire_ht DECIMAL(12,2) NOT NULL DEFAULT 0,
  taux_tva_id BIGINT REFERENCES taux_tva(id) ON DELETE SET NULL,
  taux_tva_valeur DECIMAL(5,2) NOT NULL DEFAULT 0,
  remise_pourcentage DECIMAL(5,2) DEFAULT 0,
  montant_ht DECIMAL(12,2) NOT NULL DEFAULT 0,
  montant_tva DECIMAL(12,2) NOT NULL DEFAULT 0,
  montant_ttc DECIMAL(12,2) NOT NULL DEFAULT 0,
  centre_analytique_id BIGINT REFERENCES centres_analytiques(id) ON DELETE SET NULL,
  ordre INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE lignes_facture IS 'Lignes détail des factures';

-- =============================================
-- 7. PAIEMENTS
-- =============================================
CREATE TABLE IF NOT EXISTS paiements (
  id BIGSERIAL PRIMARY KEY,
  facture_id BIGINT NOT NULL REFERENCES factures(id) ON DELETE RESTRICT,
  hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE RESTRICT,
  date_paiement DATE NOT NULL DEFAULT CURRENT_DATE,
  montant DECIMAL(12,2) NOT NULL,
  moyen_paiement VARCHAR(50) NOT NULL DEFAULT 'virement',
  -- especes, cb, cheque, virement, carte_cadeau, ota
  statut VARCHAR(20) NOT NULL DEFAULT 'valide',
  -- en_attente, valide, annule, rembourse
  reference VARCHAR(200),
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE paiements IS 'Paiements liés aux factures';

-- =============================================
-- 8. ECRITURES COMPTABLES
-- =============================================
CREATE TABLE IF NOT EXISTS ecritures_comptables (
  id BIGSERIAL PRIMARY KEY,
  journal_id BIGINT REFERENCES journaux_comptables(id) ON DELETE RESTRICT,
  hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE RESTRICT,
  date_ecriture DATE NOT NULL DEFAULT CURRENT_DATE,
  numero_ecriture VARCHAR(50),
  piece_reference VARCHAR(200),
  libelle VARCHAR(500) NOT NULL,
  compte_debit VARCHAR(20),
  compte_credit VARCHAR(20),
  montant DECIMAL(12,2) NOT NULL,
  facture_id BIGINT REFERENCES factures(id) ON DELETE SET NULL,
  paiement_id BIGINT REFERENCES paiements(id) ON DELETE SET NULL,
  statut VARCHAR(20) NOT NULL DEFAULT 'valide',
  -- brouillon, valide, cloture
  centre_analytique_id BIGINT REFERENCES centres_analytiques(id) ON DELETE SET NULL,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE ecritures_comptables IS 'Écritures comptables par journal';

-- =============================================
-- INDEXES
-- =============================================
CREATE INDEX IF NOT EXISTS idx_factures_hotel_id ON factures(hotel_id);
CREATE INDEX IF NOT EXISTS idx_factures_statut ON factures(statut);
CREATE INDEX IF NOT EXISTS idx_factures_date_emission ON factures(date_emission);
CREATE INDEX IF NOT EXISTS idx_factures_client_id ON factures(client_id);
CREATE INDEX IF NOT EXISTS idx_factures_reservation_id ON factures(reservation_id);
CREATE INDEX IF NOT EXISTS idx_lignes_facture_facture_id ON lignes_facture(facture_id);
CREATE INDEX IF NOT EXISTS idx_paiements_facture_id ON paiements(facture_id);
CREATE INDEX IF NOT EXISTS idx_paiements_hotel_id ON paiements(hotel_id);
CREATE INDEX IF NOT EXISTS idx_paiements_date ON paiements(date_paiement);
CREATE INDEX IF NOT EXISTS idx_ecritures_hotel_id ON ecritures_comptables(hotel_id);
CREATE INDEX IF NOT EXISTS idx_ecritures_date ON ecritures_comptables(date_ecriture);
CREATE INDEX IF NOT EXISTS idx_ecritures_journal_id ON ecritures_comptables(journal_id);

-- =============================================
-- FONCTION: Générer numéro de facture
-- =============================================
CREATE OR REPLACE FUNCTION generate_numero_facture(
  p_hotel_id BIGINT,
  p_prefixe VARCHAR DEFAULT 'FAC'
)
RETURNS VARCHAR AS $$
DECLARE
  v_annee VARCHAR(4);
  v_sequence INT;
  v_prefixe VARCHAR(20);
  v_numero VARCHAR(50);
BEGIN
  v_annee := TO_CHAR(CURRENT_DATE, 'YYYY');

  SELECT COALESCE(prefixe_facture, p_prefixe)
  INTO v_prefixe
  FROM parametres_comptables
  WHERE hotel_id = p_hotel_id;

  IF v_prefixe IS NULL THEN
    v_prefixe := p_prefixe;
  END IF;

  SELECT COALESCE(
    MAX(
      CAST(
        REGEXP_REPLACE(numero, '^[A-Z]+-[0-9]+-0*', '')
        AS INTEGER
      )
    ), 0
  ) + 1
  INTO v_sequence
  FROM factures
  WHERE hotel_id = p_hotel_id
    AND numero ~ ('^' || v_prefixe || '-' || v_annee || '-[0-9]+$');

  v_numero := v_prefixe || '-' || v_annee || '-' || LPAD(v_sequence::VARCHAR, 4, '0');

  RETURN v_numero;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- TRIGGER: Mettre à jour montant_paye sur facture
-- =============================================
CREATE OR REPLACE FUNCTION fn_update_montant_paye()
RETURNS TRIGGER AS $$
DECLARE
  v_facture_id BIGINT;
  v_total_paye DECIMAL(12,2);
  v_montant_ttc DECIMAL(12,2);
  v_statut_actuel VARCHAR(30);
BEGIN
  v_facture_id := COALESCE(NEW.facture_id, OLD.facture_id);

  SELECT
    COALESCE(SUM(p.montant), 0),
    f.montant_ttc,
    f.statut
  INTO v_total_paye, v_montant_ttc, v_statut_actuel
  FROM factures f
  LEFT JOIN paiements p ON p.facture_id = f.id AND p.statut = 'valide'
  WHERE f.id = v_facture_id
  GROUP BY f.montant_ttc, f.statut;

  UPDATE factures
  SET
    montant_paye = v_total_paye,
    statut = CASE
      WHEN v_statut_actuel IN ('annulee', 'brouillon') THEN v_statut_actuel
      WHEN v_total_paye = 0 THEN 'emise'
      WHEN v_total_paye >= v_montant_ttc THEN 'payee'
      ELSE 'partiellement_payee'
    END,
    updated_at = NOW()
  WHERE id = v_facture_id;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trig_update_montant_paye ON paiements;
CREATE TRIGGER trig_update_montant_paye
  AFTER INSERT OR UPDATE OR DELETE ON paiements
  FOR EACH ROW EXECUTE FUNCTION fn_update_montant_paye();

-- =============================================
-- TRIGGER: updated_at automatique
-- =============================================
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trig_factures_updated_at ON factures;
CREATE TRIGGER trig_factures_updated_at
  BEFORE UPDATE ON factures
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trig_paiements_updated_at ON paiements;
CREATE TRIGGER trig_paiements_updated_at
  BEFORE UPDATE ON paiements
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

DROP TRIGGER IF EXISTS trig_ecritures_updated_at ON ecritures_comptables;
CREATE TRIGGER trig_ecritures_updated_at
  BEFORE UPDATE ON ecritures_comptables
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- =============================================
-- RLS POLICIES pour les nouvelles tables
-- =============================================
ALTER TABLE factures ENABLE ROW LEVEL SECURITY;
ALTER TABLE lignes_facture ENABLE ROW LEVEL SECURITY;
ALTER TABLE paiements ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecritures_comptables ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'factures' AND policyname = 'auth_factures') THEN
    CREATE POLICY auth_factures ON factures FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'lignes_facture' AND policyname = 'auth_lignes_facture') THEN
    CREATE POLICY auth_lignes_facture ON lignes_facture FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'paiements' AND policyname = 'auth_paiements') THEN
    CREATE POLICY auth_paiements ON paiements FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'ecritures_comptables' AND policyname = 'auth_ecritures_comptables') THEN
    CREATE POLICY auth_ecritures_comptables ON ecritures_comptables FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

-- =============================================
-- Corriger exports_comptables si créé sans FK ecritures
-- (la table existe déjà depuis migration 063)
-- =============================================
-- Ajouter colonne manquante si besoin
ALTER TABLE exports_comptables ADD COLUMN IF NOT EXISTS nb_ecritures INT DEFAULT 0;
ALTER TABLE exports_comptables ADD COLUMN IF NOT EXISTS fichier_nom VARCHAR(200);
