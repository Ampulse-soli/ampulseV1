-- ============================================================================
-- Migration 077: Facturation par périodes de séjour
-- Lie les factures aux périodes spécifiques d'une réservation
-- pour empêcher la double facturation et permettre le suivi détaillé
-- ============================================================================

-- Table de liaison facture ↔ période facturable
CREATE TABLE IF NOT EXISTS factures_periodes (
  id              SERIAL PRIMARY KEY,
  facture_id      INTEGER NOT NULL REFERENCES factures(id) ON DELETE CASCADE,
  reservation_id  INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  prolongation_id INTEGER REFERENCES reservation_prolongations(id) ON DELETE SET NULL,

  -- Type de période facturée
  type_periode    VARCHAR(30) NOT NULL CHECK (type_periode IN (
    'periode_initiale',   -- période d'arrivée à la 1ère prolongation (ou départ)
    'prolongation',       -- une prolongation spécifique
    'bon_commande',       -- facturation sur bon de commande / prise en charge
    'personnalise'        -- période libre date→date
  )),

  -- Bornes de la période facturée
  date_debut      DATE NOT NULL,
  date_fin        DATE NOT NULL,
  nuits           INTEGER NOT NULL CHECK (nuits > 0),
  prix_nuit       NUMERIC(10,2) NOT NULL DEFAULT 0,

  -- Montants
  montant_ht      NUMERIC(12,2) NOT NULL DEFAULT 0,
  montant_tva     NUMERIC(12,2) NOT NULL DEFAULT 0,
  montant_ttc     NUMERIC(12,2) NOT NULL DEFAULT 0,

  -- Statut de cette ligne de facturation
  statut          VARCHAR(20) NOT NULL DEFAULT 'facturee' CHECK (statut IN (
    'facturee',    -- facturée normalement
    'avoir',       -- annulée par un avoir
    'annulee'      -- annulée sans avoir
  )),

  -- Référence à l'avoir si annulée
  avoir_facture_id INTEGER REFERENCES factures(id) ON DELETE SET NULL,

  -- Référence bon de commande (texte libre ou ID)
  bon_commande_ref VARCHAR(100),

  -- Audit
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Contraintes
  CONSTRAINT chk_dates CHECK (date_fin > date_debut),
  CONSTRAINT chk_prolongation_type CHECK (
    (type_periode = 'prolongation' AND prolongation_id IS NOT NULL)
    OR (type_periode != 'prolongation')
  )
);

-- Index pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_factures_periodes_reservation ON factures_periodes(reservation_id);
CREATE INDEX IF NOT EXISTS idx_factures_periodes_facture ON factures_periodes(facture_id);
CREATE INDEX IF NOT EXISTS idx_factures_periodes_dates ON factures_periodes(date_debut, date_fin);
CREATE INDEX IF NOT EXISTS idx_factures_periodes_statut ON factures_periodes(statut);
CREATE INDEX IF NOT EXISTS idx_factures_periodes_prolongation ON factures_periodes(prolongation_id) WHERE prolongation_id IS NOT NULL;

-- Trigger updated_at
CREATE OR REPLACE FUNCTION fn_factures_periodes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_factures_periodes_updated_at ON factures_periodes;
CREATE TRIGGER trg_factures_periodes_updated_at
  BEFORE UPDATE ON factures_periodes
  FOR EACH ROW
  EXECUTE FUNCTION fn_factures_periodes_updated_at();

-- Fonction pour vérifier le chevauchement de périodes facturées
-- Empêche la double facturation sur une même réservation
CREATE OR REPLACE FUNCTION fn_check_facturation_overlap()
RETURNS TRIGGER AS $$
BEGIN
  -- Ne vérifier que les périodes actives (pas annulées/avoir)
  IF NEW.statut != 'facturee' THEN
    RETURN NEW;
  END IF;

  -- Vérifier s'il existe un chevauchement avec une période déjà facturée
  IF EXISTS (
    SELECT 1 FROM factures_periodes
    WHERE reservation_id = NEW.reservation_id
      AND statut = 'facturee'
      AND id != COALESCE(NEW.id, 0)
      AND date_debut < NEW.date_fin
      AND date_fin > NEW.date_debut
  ) THEN
    RAISE EXCEPTION 'Chevauchement détecté : cette période est déjà facturée pour cette réservation';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_facturation_overlap ON factures_periodes;
CREATE TRIGGER trg_check_facturation_overlap
  BEFORE INSERT OR UPDATE ON factures_periodes
  FOR EACH ROW
  EXECUTE FUNCTION fn_check_facturation_overlap();

-- RLS (désactivé pour l'instant, cohérent avec le reste du projet)
ALTER TABLE factures_periodes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "factures_periodes_all" ON factures_periodes FOR ALL USING (true) WITH CHECK (true);
