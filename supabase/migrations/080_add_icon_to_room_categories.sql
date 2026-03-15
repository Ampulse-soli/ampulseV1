-- Migration 080: Ajouter le champ icon à room_categories
ALTER TABLE room_categories ADD COLUMN IF NOT EXISTS icon VARCHAR(50) DEFAULT NULL;
