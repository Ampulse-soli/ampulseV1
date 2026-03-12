-- =============================================
-- MIGRATION 063: Module Comptabilité Complet
-- Migration non-destructive - n'altère pas les tables existantes
-- Date: 2026-03-12
-- =============================================

-- =============================================
-- 1. TAUX DE TVA
-- =============================================
CREATE TABLE IF NOT EXISTS taux_tva (
  id BIGSERIAL PRIMARY KEY,
  hotel_id BIGINT REFERENCES hotels(id) ON DELETE CASCADE,
  nom VARCHAR(100) NOT NULL,
  taux DECIMAL(5,2) NOT NULL DEFAULT 0,
  type VARCHAR(50) NOT NULL DEFAULT 'normal',
  -- normal, reduit, super_reduit, zero, exonere
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE taux_tva IS 'Taux de TVA applicables (null hotel_id = global)';

-- =============================================
-- 2. COMPTES COMPTABLES
-- =============================================
CREATE TABLE IF NOT EXISTS comptes_comptables (
  id BIGSERIAL PRIMARY KEY,
  hotel_id BIGINT REFERENCES hotels(id) ON DELETE CASCADE,
  numero VARCHAR(20) NOT NULL,
  nom VARCHAR(200) NOT NULL,
  type VARCHAR(50) NOT NULL DEFAULT 'produit',
  -- actif, passif, charge, produit
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(hotel_id, numero)
);
COMMENT ON TABLE comptes_comptables IS 'Plan comptable par établissement';

-- =============================================
-- 3. CENTRES ANALYTIQUES
-- =============================================
CREATE TABLE IF NOT EXISTS centres_analytiques (
  id BIGSERIAL PRIMARY KEY,
  hotel_id BIGINT REFERENCES hotels(id) ON DELETE CASCADE,
  code VARCHAR(50) NOT NULL,
  nom VARCHAR(200) NOT NULL,
  type VARCHAR(50) DEFAULT 'etablissement',
  -- etablissement, service, projet
  budget DECIMAL(12,2) DEFAULT 0,
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(hotel_id, code)
);
COMMENT ON TABLE centres_analytiques IS 'Centres de coûts et axes analytiques';

-- =============================================
-- 4. JOURNAUX COMPTABLES
-- =============================================
CREATE TABLE IF NOT EXISTS journaux_comptables (
  id BIGSERIAL PRIMARY KEY,
  hotel_id BIGINT REFERENCES hotels(id) ON DELETE CASCADE,
  code VARCHAR(10) NOT NULL,
  nom VARCHAR(200) NOT NULL,
  type VARCHAR(10) NOT NULL DEFAULT 'VTE',
  -- VTE (ventes), RGL (règlements), OD (opérations diverses), CAI (caisse)
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(hotel_id, code)
);
COMMENT ON TABLE journaux_comptables IS 'Journaux comptables (VTE, RGL, OD, CAI)';

-- =============================================
-- 5. FACTURES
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

  -- Liens optionnels
  reservation_id BIGINT REFERENCES reservations(id) ON DELETE SET NULL,
  operateur_id BIGINT REFERENCES operateurs_sociaux(id) ON DELETE SET NULL,
  facture_originale_id BIGINT REFERENCES factures(id) ON DELETE SET NULL,
  -- Pour avoirs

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
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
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
  -- Valeur copiée au moment de la facturation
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
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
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
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE ecritures_comptables IS 'Écritures comptables par journal';

-- =============================================
-- 9. EXPORTS COMPTABLES
-- =============================================
CREATE TABLE IF NOT EXISTS exports_comptables (
  id BIGSERIAL PRIMARY KEY,
  hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE RESTRICT,
  type_export VARCHAR(20) NOT NULL,
  -- fec, csv, sage, ebp, xml
  periode_debut DATE NOT NULL,
  periode_fin DATE NOT NULL,
  nb_ecritures INT DEFAULT 0,
  fichier_nom VARCHAR(200),
  fichier_url TEXT,
  statut VARCHAR(20) DEFAULT 'genere',
  -- genere, telecharge, archive
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE exports_comptables IS 'Journal des exports comptables générés';

-- =============================================
-- 10. PARAMETRES COMPTABLES PAR ETABLISSEMENT
-- =============================================
CREATE TABLE IF NOT EXISTS parametres_comptables (
  id BIGSERIAL PRIMARY KEY,
  hotel_id BIGINT NOT NULL UNIQUE REFERENCES hotels(id) ON DELETE CASCADE,
  prefixe_facture VARCHAR(20) DEFAULT 'FAC',
  sequence_facture INT DEFAULT 1,
  taux_tva_defaut DECIMAL(5,2) DEFAULT 10.00,
  compte_ventes VARCHAR(20) DEFAULT '706000',
  compte_tva_collectee VARCHAR(20) DEFAULT '445710',
  compte_clients VARCHAR(20) DEFAULT '411000',
  devise VARCHAR(10) DEFAULT 'EUR',
  pied_page_facture TEXT,
  conditions_paiement_defaut TEXT DEFAULT '30 jours net',
  logo_facture_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE parametres_comptables IS 'Paramètres comptables par établissement';

-- =============================================
-- 11. TAXE DE SEJOUR
-- =============================================
CREATE TABLE IF NOT EXISTS taxe_sejour (
  id BIGSERIAL PRIMARY KEY,
  hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  periode_debut DATE NOT NULL,
  periode_fin DATE NOT NULL,
  montant_par_nuit DECIMAL(8,2) NOT NULL DEFAULT 0,
  nombre_nuitees INT DEFAULT 0,
  montant_total DECIMAL(12,2) DEFAULT 0,
  statut VARCHAR(20) DEFAULT 'calcule',
  -- calcule, declare, paye
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
COMMENT ON TABLE taxe_sejour IS 'Suivi de la taxe de séjour par établissement';

-- =============================================
-- INDEXES DE PERFORMANCE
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
CREATE INDEX IF NOT EXISTS idx_centres_analytiques_hotel_id ON centres_analytiques(hotel_id);
CREATE INDEX IF NOT EXISTS idx_taux_tva_actif ON taux_tva(actif);

-- =============================================
-- FONCTION: Générer un numéro de facture unique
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

  -- Récupérer le préfixe depuis les paramètres comptables
  SELECT COALESCE(prefixe_facture, p_prefixe)
  INTO v_prefixe
  FROM parametres_comptables
  WHERE hotel_id = p_hotel_id;

  IF v_prefixe IS NULL THEN
    v_prefixe := p_prefixe;
  END IF;

  -- Prochain numéro de séquence pour cet hôtel et cette année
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
      WHEN v_statut_actuel = 'annulee' THEN 'annulee'
      WHEN v_statut_actuel = 'brouillon' THEN 'brouillon'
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
-- TRIGGER: Mettre à jour updated_at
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

DROP TRIGGER IF EXISTS trig_parametres_comptables_updated_at ON parametres_comptables;
CREATE TRIGGER trig_parametres_comptables_updated_at
  BEFORE UPDATE ON parametres_comptables
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- =============================================
-- DONNEES INITIALES: TAUX TVA STANDARDS FRANCE
-- Idempotent - n'insère que si absent
-- =============================================
INSERT INTO taux_tva (hotel_id, nom, taux, type, actif)
SELECT NULL, 'TVA 20% (Taux normal)', 20.00, 'normal', TRUE
WHERE NOT EXISTS (SELECT 1 FROM taux_tva WHERE taux = 20.00 AND hotel_id IS NULL);

INSERT INTO taux_tva (hotel_id, nom, taux, type, actif)
SELECT NULL, 'TVA 10% (Taux intermédiaire)', 10.00, 'reduit', TRUE
WHERE NOT EXISTS (SELECT 1 FROM taux_tva WHERE taux = 10.00 AND hotel_id IS NULL);

INSERT INTO taux_tva (hotel_id, nom, taux, type, actif)
SELECT NULL, 'TVA 5.5% (Taux réduit)', 5.50, 'super_reduit', TRUE
WHERE NOT EXISTS (SELECT 1 FROM taux_tva WHERE taux = 5.50 AND hotel_id IS NULL);

INSERT INTO taux_tva (hotel_id, nom, taux, type, actif)
SELECT NULL, 'TVA 2.1% (Taux particulier)', 2.10, 'super_reduit', TRUE
WHERE NOT EXISTS (SELECT 1 FROM taux_tva WHERE taux = 2.10 AND hotel_id IS NULL);

INSERT INTO taux_tva (hotel_id, nom, taux, type, actif)
SELECT NULL, 'Exonéré / Non assujetti', 0.00, 'exonere', TRUE
WHERE NOT EXISTS (SELECT 1 FROM taux_tva WHERE taux = 0.00 AND hotel_id IS NULL);

-- =============================================
-- DONNEES INITIALES: JOURNAUX PAR ETABLISSEMENT
-- Idempotent
-- =============================================
INSERT INTO journaux_comptables (hotel_id, code, nom, type, actif)
SELECT h.id, 'VTE', 'Journal des Ventes', 'VTE', TRUE
FROM hotels h
WHERE NOT EXISTS (
  SELECT 1 FROM journaux_comptables j
  WHERE j.hotel_id = h.id AND j.code = 'VTE'
);

INSERT INTO journaux_comptables (hotel_id, code, nom, type, actif)
SELECT h.id, 'RGL', 'Journal des Règlements', 'RGL', TRUE
FROM hotels h
WHERE NOT EXISTS (
  SELECT 1 FROM journaux_comptables j
  WHERE j.hotel_id = h.id AND j.code = 'RGL'
);

INSERT INTO journaux_comptables (hotel_id, code, nom, type, actif)
SELECT h.id, 'OD', 'Journal des Opérations Diverses', 'OD', TRUE
FROM hotels h
WHERE NOT EXISTS (
  SELECT 1 FROM journaux_comptables j
  WHERE j.hotel_id = h.id AND j.code = 'OD'
);

-- =============================================
-- DONNEES INITIALES: PARAMETRES COMPTABLES
-- Idempotent
-- =============================================
INSERT INTO parametres_comptables (hotel_id, prefixe_facture, taux_tva_defaut)
SELECT h.id, 'FAC', 10.00
FROM hotels h
WHERE NOT EXISTS (
  SELECT 1 FROM parametres_comptables pc
  WHERE pc.hotel_id = h.id
);

-- =============================================
-- RLS POLICIES
-- =============================================
ALTER TABLE taux_tva ENABLE ROW LEVEL SECURITY;
ALTER TABLE comptes_comptables ENABLE ROW LEVEL SECURITY;
ALTER TABLE centres_analytiques ENABLE ROW LEVEL SECURITY;
ALTER TABLE journaux_comptables ENABLE ROW LEVEL SECURITY;
ALTER TABLE factures ENABLE ROW LEVEL SECURITY;
ALTER TABLE lignes_facture ENABLE ROW LEVEL SECURITY;
ALTER TABLE paiements ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecritures_comptables ENABLE ROW LEVEL SECURITY;
ALTER TABLE exports_comptables ENABLE ROW LEVEL SECURITY;
ALTER TABLE parametres_comptables ENABLE ROW LEVEL SECURITY;
ALTER TABLE taxe_sejour ENABLE ROW LEVEL SECURITY;

-- Policies: accès complet pour les utilisateurs authentifiés
-- (À affiner selon les rôles métier si nécessaire)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'taux_tva' AND policyname = 'auth_taux_tva') THEN
    CREATE POLICY auth_taux_tva ON taux_tva FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'comptes_comptables' AND policyname = 'auth_comptes_comptables') THEN
    CREATE POLICY auth_comptes_comptables ON comptes_comptables FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'centres_analytiques' AND policyname = 'auth_centres_analytiques') THEN
    CREATE POLICY auth_centres_analytiques ON centres_analytiques FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'journaux_comptables' AND policyname = 'auth_journaux_comptables') THEN
    CREATE POLICY auth_journaux_comptables ON journaux_comptables FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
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
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'exports_comptables' AND policyname = 'auth_exports_comptables') THEN
    CREATE POLICY auth_exports_comptables ON exports_comptables FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'parametres_comptables' AND policyname = 'auth_parametres_comptables') THEN
    CREATE POLICY auth_parametres_comptables ON parametres_comptables FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'taxe_sejour' AND policyname = 'auth_taxe_sejour') THEN
    CREATE POLICY auth_taxe_sejour ON taxe_sejour FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
