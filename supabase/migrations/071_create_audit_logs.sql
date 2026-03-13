-- ============================================
-- MIGRATION 071: Audit Logs / Historique des modifications
-- ============================================
-- Tracks all user actions in the platform for the
-- "Historique de modifications" feature in Paramètres.

-- ============================================
-- 1. AUDIT_LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id BIGSERIAL PRIMARY KEY,

    -- Who performed the action
    user_id UUID,
    user_nom TEXT NOT NULL DEFAULT '',
    user_prenom TEXT NOT NULL DEFAULT '',
    user_role TEXT NOT NULL DEFAULT '',

    -- What action was performed
    action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),

    -- Which module / entity type
    module TEXT NOT NULL CHECK (module IN (
        'reservation', 'client', 'hotel', 'chambre',
        'usager', 'prescripteur', 'convention_prix',
        'maintenance', 'comptabilite', 'document',
        'utilisateur', 'system'
    )),

    -- Human-readable description
    description TEXT NOT NULL,

    -- Optional details (what changed, old/new values, etc.)
    details TEXT,

    -- Reference to the entity that was modified
    entity_id TEXT,          -- ID of the modified record
    entity_label TEXT,       -- Human-readable label (e.g. reservation number, client name)

    -- Optional reservation link (for cross-referencing)
    reservation_id INTEGER,
    reservation_numero TEXT,

    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.audit_logs IS 'Audit trail - tracks all user actions for the modification history feature';

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON public.audit_logs(module);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(module, entity_id);

-- ============================================
-- 2. DISABLE RLS (local dev, consistent with other tables)
-- ============================================
ALTER TABLE public.audit_logs DISABLE ROW LEVEL SECURITY;

-- ============================================
-- 3. GRANT PERMISSIONS
-- ============================================
GRANT SELECT, INSERT ON public.audit_logs TO anon;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
GRANT USAGE, SELECT ON SEQUENCE audit_logs_id_seq TO anon;
GRANT USAGE, SELECT ON SEQUENCE audit_logs_id_seq TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE audit_logs_id_seq TO service_role;
