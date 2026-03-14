-- ============================================================
-- Migration 074: Table reservation_prolongations
-- Historique des prolongations successives par réservation
-- ============================================================

CREATE TABLE IF NOT EXISTS reservation_prolongations (
  id SERIAL PRIMARY KEY,
  reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,

  -- Période de cette prolongation
  date_debut DATE NOT NULL,
  date_fin DATE NOT NULL,
  nuits INTEGER NOT NULL,

  -- Chambre pour cette période
  chambre_id INTEGER REFERENCES rooms(id),
  chambre_numero VARCHAR(50),

  -- Changement de chambre
  changement_chambre BOOLEAN DEFAULT false,
  ancienne_chambre_id INTEGER REFERENCES rooms(id),
  ancienne_chambre_numero VARCHAR(50),

  -- Tarification
  prix_nuit DECIMAL(10,2) NOT NULL,
  total DECIMAL(10,2) NOT NULL,

  -- Détails
  motif TEXT,
  numero_prolongation VARCHAR(50),

  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT prolongation_dates_valid CHECK (date_fin > date_debut),
  CONSTRAINT prolongation_nuits_positive CHECK (nuits > 0)
);

-- Index pour les requêtes fréquentes
CREATE INDEX IF NOT EXISTS idx_prolongations_reservation_id ON reservation_prolongations(reservation_id);
CREATE INDEX IF NOT EXISTS idx_prolongations_dates ON reservation_prolongations(date_debut, date_fin);

-- Trigger pour updated_at
CREATE OR REPLACE FUNCTION update_prolongation_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_prolongation_timestamp ON reservation_prolongations;
CREATE TRIGGER update_prolongation_timestamp
  BEFORE UPDATE ON reservation_prolongations
  FOR EACH ROW EXECUTE FUNCTION update_prolongation_updated_at();

-- Auto-numérotation PROL-YYYY-NNNNNN
CREATE OR REPLACE FUNCTION set_prolongation_number()
RETURNS TRIGGER AS $$
DECLARE
  next_num INTEGER;
BEGIN
  SELECT COALESCE(MAX(id), 0) + 1 INTO next_num FROM reservation_prolongations;
  NEW.numero_prolongation := 'PROL-' || EXTRACT(YEAR FROM NOW()) || '-' || LPAD(next_num::TEXT, 6, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_prolongation_number_trigger ON reservation_prolongations;
CREATE TRIGGER set_prolongation_number_trigger
  BEFORE INSERT ON reservation_prolongations
  FOR EACH ROW
  WHEN (NEW.numero_prolongation IS NULL)
  EXECUTE FUNCTION set_prolongation_number();

-- Disable RLS for now (same as other tables)
ALTER TABLE reservation_prolongations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all for reservation_prolongations" ON reservation_prolongations FOR ALL USING (true) WITH CHECK (true);
