-- ============================================================
-- Migration 076: Table depenses_analytiques
-- Gestion des dépenses (ponctuelles et récurrentes) pour
-- la comptabilité analytique
-- ============================================================

CREATE TABLE IF NOT EXISTS depenses_analytiques (
  id SERIAL PRIMARY KEY,
  hotel_id INTEGER NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,

  -- Informations de base
  date_depense DATE NOT NULL DEFAULT CURRENT_DATE,
  montant NUMERIC(12,2) NOT NULL CHECK (montant > 0),
  categorie TEXT NOT NULL,
  libelle TEXT NOT NULL,
  notes TEXT,

  -- Rattachement analytique
  chambre_id INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
  reservation_id INTEGER REFERENCES reservations(id) ON DELETE SET NULL,
  fournisseur TEXT,

  -- Récurrence
  est_recurrente BOOLEAN DEFAULT false,
  frequence TEXT CHECK (frequence IN ('hebdomadaire', 'mensuelle', 'trimestrielle', 'annuelle')),
  date_debut_recurrence DATE,
  date_fin_recurrence DATE,  -- NULL = récurrence active sans fin

  -- Métadonnées
  statut TEXT DEFAULT 'active' CHECK (statut IN ('active', 'archivee', 'annulee')),
  justificatif_url TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_depenses_hotel ON depenses_analytiques(hotel_id);
CREATE INDEX IF NOT EXISTS idx_depenses_date ON depenses_analytiques(date_depense);
CREATE INDEX IF NOT EXISTS idx_depenses_categorie ON depenses_analytiques(categorie);
CREATE INDEX IF NOT EXISTS idx_depenses_chambre ON depenses_analytiques(chambre_id);
CREATE INDEX IF NOT EXISTS idx_depenses_reservation ON depenses_analytiques(reservation_id);

-- RLS
ALTER TABLE depenses_analytiques ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view depenses"
  ON depenses_analytiques FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert depenses"
  ON depenses_analytiques FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update depenses"
  ON depenses_analytiques FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can delete depenses"
  ON depenses_analytiques FOR DELETE TO authenticated USING (true);

-- Trigger updated_at
CREATE OR REPLACE FUNCTION fn_depenses_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trig_depenses_updated_at
  BEFORE UPDATE ON depenses_analytiques
  FOR EACH ROW EXECUTE FUNCTION fn_depenses_updated_at();
