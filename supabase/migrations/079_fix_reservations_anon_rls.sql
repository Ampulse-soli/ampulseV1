-- Fix RLS policy for reservations table to allow anon role full access
-- The app uses supabaseAdmin client-side which falls back to anon key
-- Since this is an internal management app, anon needs INSERT/UPDATE/DELETE access

-- Drop the existing read-only policy for anon
DROP POLICY IF EXISTS "Anonymous users can view reservations" ON reservations;

-- Create a full access policy for anon (matching authenticated policy)
CREATE POLICY "Anonymous users can manage reservations"
  ON reservations
  FOR ALL
  TO anon
  USING (true)
  WITH CHECK (true);

-- Also grant necessary permissions on sequences for anon
GRANT ALL ON reservations TO anon;
GRANT USAGE, SELECT ON SEQUENCE reservations_id_seq TO anon;
GRANT USAGE, SELECT ON SEQUENCE reservation_number_seq TO anon;
