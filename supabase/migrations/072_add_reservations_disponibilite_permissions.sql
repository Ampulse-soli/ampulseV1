-- Migration 072: Add reservations_disponibilite module permissions
-- Copies existing 'reservations' permissions to new 'reservations_disponibilite' module
-- This ensures existing users keep access to the "Réserver" tab

INSERT INTO user_permissions (profile_id, module, can_view, can_create, can_update, can_delete, can_export)
SELECT
  profile_id,
  'reservations_disponibilite',
  can_view,
  can_create,
  can_update,
  can_delete,
  can_export
FROM user_permissions
WHERE module = 'reservations';
