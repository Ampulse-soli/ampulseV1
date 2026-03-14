-- ============================================================
-- Migration 075: Table documents (generated reservation documents)
-- Stores PDF document records linked to reservations
-- ============================================================

CREATE TABLE IF NOT EXISTS documents (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL,
  reservation_id INTEGER REFERENCES reservations(id) ON DELETE CASCADE,
  nom TEXT NOT NULL,
  type TEXT NOT NULL,              -- bon_reservation, prolongation_reservation, fin_prise_charge, facture
  contenu TEXT DEFAULT '',
  variables_remplies JSONB,
  date_generation TIMESTAMPTZ DEFAULT NOW(),
  fichier_url TEXT,
  statut TEXT DEFAULT 'genere' CHECK (statut IN ('genere', 'envoye', 'archive')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast lookup by reservation
CREATE INDEX IF NOT EXISTS idx_documents_reservation_id ON documents(reservation_id);
CREATE INDEX IF NOT EXISTS idx_documents_type ON documents(type);

-- Enable RLS
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

-- RLS Policies: authenticated users can read/insert documents
CREATE POLICY "Authenticated users can view documents"
  ON documents FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert documents"
  ON documents FOR INSERT
  TO authenticated
  WITH CHECK (true);
