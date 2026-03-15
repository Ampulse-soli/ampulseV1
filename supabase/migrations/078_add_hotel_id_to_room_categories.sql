-- Migration 078: Ajouter hotel_id à room_categories
-- Rend les catégories de chambres spécifiques à chaque établissement

-- Ajouter hotel_id à room_categories (nullable pour compatibilité avec l'existant)
ALTER TABLE room_categories ADD COLUMN IF NOT EXISTS hotel_id INTEGER REFERENCES hotels(id) ON DELETE CASCADE;

-- Mettre à jour les catégories existantes sans hotel_id avec le premier hotel trouvé
UPDATE room_categories
SET hotel_id = (SELECT id FROM hotels ORDER BY id LIMIT 1)
WHERE hotel_id IS NULL;

-- Index pour les performances des requêtes filtrées par établissement
CREATE INDEX IF NOT EXISTS idx_room_categories_hotel_id ON room_categories(hotel_id);
