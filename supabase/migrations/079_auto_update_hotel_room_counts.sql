-- Migration 079: Trigger automatique pour chambres_total
-- Met à jour chambres_total/chambres_occupees/taux_occupation à chaque INSERT/UPDATE/DELETE sur rooms

CREATE OR REPLACE FUNCTION sync_hotel_room_counts()
RETURNS TRIGGER AS $$
DECLARE
  target_hotel_id INTEGER;
BEGIN
  -- Déterminer l'hotel_id concerné
  IF TG_OP = 'DELETE' THEN
    target_hotel_id := OLD.hotel_id;
  ELSE
    target_hotel_id := NEW.hotel_id;
  END IF;

  -- Si hotel_id change (UPDATE), recalculer aussi l'ancien hôtel
  IF TG_OP = 'UPDATE' AND OLD.hotel_id != NEW.hotel_id THEN
    UPDATE hotels SET
      chambres_total = (SELECT COUNT(*) FROM rooms WHERE hotel_id = OLD.hotel_id),
      chambres_occupees = (SELECT COUNT(*) FROM rooms WHERE hotel_id = OLD.hotel_id AND statut = 'occupee'),
      taux_occupation = CASE
        WHEN (SELECT COUNT(*) FROM rooms WHERE hotel_id = OLD.hotel_id) > 0
        THEN ROUND((SELECT COUNT(*) FROM rooms WHERE hotel_id = OLD.hotel_id AND statut = 'occupee')::DECIMAL
                  / (SELECT COUNT(*) FROM rooms WHERE hotel_id = OLD.hotel_id) * 100)
        ELSE 0
      END
    WHERE id = OLD.hotel_id;
  END IF;

  -- Recalculer pour l'hôtel cible
  UPDATE hotels SET
    chambres_total    = (SELECT COUNT(*) FROM rooms WHERE hotel_id = target_hotel_id),
    chambres_occupees = (SELECT COUNT(*) FROM rooms WHERE hotel_id = target_hotel_id AND statut = 'occupee'),
    taux_occupation   = CASE
      WHEN (SELECT COUNT(*) FROM rooms WHERE hotel_id = target_hotel_id) > 0
      THEN ROUND((SELECT COUNT(*) FROM rooms WHERE hotel_id = target_hotel_id AND statut = 'occupee')::DECIMAL
                / (SELECT COUNT(*) FROM rooms WHERE hotel_id = target_hotel_id) * 100)
      ELSE 0
    END
  WHERE id = target_hotel_id;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Supprimer si déjà existant puis recréer
DROP TRIGGER IF EXISTS trg_sync_hotel_room_counts ON rooms;

CREATE TRIGGER trg_sync_hotel_room_counts
AFTER INSERT OR UPDATE OR DELETE ON rooms
FOR EACH ROW EXECUTE FUNCTION sync_hotel_room_counts();

-- Sync immédiate de tous les hôtels existants
UPDATE hotels h SET
  chambres_total    = (SELECT COUNT(*) FROM rooms r WHERE r.hotel_id = h.id),
  chambres_occupees = (SELECT COUNT(*) FROM rooms r WHERE r.hotel_id = h.id AND r.statut = 'occupee'),
  taux_occupation   = CASE
    WHEN (SELECT COUNT(*) FROM rooms r WHERE r.hotel_id = h.id) > 0
    THEN ROUND((SELECT COUNT(*) FROM rooms r WHERE r.hotel_id = h.id AND r.statut = 'occupee')::DECIMAL
              / (SELECT COUNT(*) FROM rooms r WHERE r.hotel_id = h.id) * 100)
    ELSE 0
  END;
