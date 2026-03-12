-- ============================================
-- Migration 062: Fix Maintenance Room Statuses
-- ============================================
-- This migration fixes the room status constraint to match the application code.
-- Corrects the naming convention to use maintenance_* instead of en_maintenance_*
-- Also adds the missing maintenance_occupee status

-- Drop the existing constraint
ALTER TABLE public.rooms
DROP CONSTRAINT IF EXISTS rooms_statut_check;

-- Add the corrected constraint with all valid statuses
ALTER TABLE public.rooms
ADD CONSTRAINT rooms_statut_check
CHECK (statut IN (
    'disponible',
    'occupee',
    'maintenance',
    'maintenance_disponible',
    'maintenance_occupee',
    'maintenance_hors_usage'
));

-- Update comment to document all statuses
COMMENT ON COLUMN public.rooms.statut IS 'Room status: disponible, occupee, maintenance, maintenance_disponible (maintenance but bookable), maintenance_occupee (maintenance while occupied), maintenance_hors_usage (maintenance and out of service)';

-- Drop old index if exists and create new one
DROP INDEX IF EXISTS idx_rooms_maintenance_statuses;

CREATE INDEX IF NOT EXISTS idx_rooms_maintenance_statuses
ON public.rooms(statut)
WHERE statut IN ('maintenance', 'maintenance_disponible', 'maintenance_occupee', 'maintenance_hors_usage');
