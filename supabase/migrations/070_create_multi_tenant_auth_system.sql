-- ============================================
-- MIGRATION 070: Multi-tenant Authentication & User Management System
-- ============================================
-- Creates the complete multi-tenant architecture:
-- - accounts (tenant/organization)
-- - profiles (user profiles linked to auth.users)
-- - user_permissions (fine-grained per-user permissions)
-- - Updates hotels to support account-based access
-- - Trigger for auto-provisioning on signup

-- ============================================
-- 1. ACCOUNTS TABLE (TENANT)
-- ============================================
CREATE TABLE IF NOT EXISTS public.accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nom TEXT NOT NULL,
    plan TEXT DEFAULT 'standard',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.accounts IS 'Tenant/organization table - groups users under one account';

-- ============================================
-- 2. PROFILES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    nom TEXT NOT NULL DEFAULT '',
    prenom TEXT NOT NULL DEFAULT '',
    telephone TEXT,
    is_owner BOOLEAN DEFAULT FALSE,
    statut TEXT DEFAULT 'actif' CHECK (statut IN ('actif', 'inactif')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    derniere_connexion TIMESTAMPTZ
);

COMMENT ON TABLE public.profiles IS 'User profiles - each user belongs to exactly one account';
COMMENT ON COLUMN public.profiles.is_owner IS 'TRUE for the account owner (primary user)';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profiles_account_id ON public.profiles(account_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- ============================================
-- 3. USER PERMISSIONS TABLE
-- ============================================
-- Modules: tableau_de_bord, etablissements, chambres, reservations,
--          clients, prescripteurs, conventions_prix, maintenance,
--          comptabilite, documents, parametres, utilisateurs
CREATE TABLE IF NOT EXISTS public.user_permissions (
    id SERIAL PRIMARY KEY,
    profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    module TEXT NOT NULL,
    can_view BOOLEAN DEFAULT FALSE,
    can_create BOOLEAN DEFAULT FALSE,
    can_update BOOLEAN DEFAULT FALSE,
    can_delete BOOLEAN DEFAULT FALSE,
    can_export BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(profile_id, module)
);

COMMENT ON TABLE public.user_permissions IS 'Fine-grained permissions per user per module';

CREATE INDEX IF NOT EXISTS idx_user_permissions_profile ON public.user_permissions(profile_id);

-- ============================================
-- 4. ADD account_id TO HOTELS
-- ============================================
ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.accounts(id);
CREATE INDEX IF NOT EXISTS idx_hotels_account_id ON public.hotels(account_id);

-- ============================================
-- 5. ADD account_id TO OTHER STANDALONE TABLES
-- ============================================
-- clients table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'clients' AND table_schema = 'public') THEN
        ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.accounts(id);
        CREATE INDEX IF NOT EXISTS idx_clients_account_id ON public.clients(account_id);
    END IF;
END $$;

-- usagers table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'usagers' AND table_schema = 'public') THEN
        ALTER TABLE public.usagers ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.accounts(id);
        CREATE INDEX IF NOT EXISTS idx_usagers_account_id ON public.usagers(account_id);
    END IF;
END $$;

-- individus table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'individus' AND table_schema = 'public') THEN
        ALTER TABLE public.individus ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.accounts(id);
        CREATE INDEX IF NOT EXISTS idx_individus_account_id ON public.individus(account_id);
    END IF;
END $$;

-- maintenance_tasks table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'maintenance_tasks' AND table_schema = 'public') THEN
        ALTER TABLE public.maintenance_tasks ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.accounts(id);
        CREATE INDEX IF NOT EXISTS idx_maintenance_tasks_account_id ON public.maintenance_tasks(account_id);
    END IF;
END $$;

-- conventions_tarifaires table
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'conventions_tarifaires' AND table_schema = 'public') THEN
        ALTER TABLE public.conventions_tarifaires ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES public.accounts(id);
        CREATE INDEX IF NOT EXISTS idx_conventions_account_id ON public.conventions_tarifaires(account_id);
    END IF;
END $$;

-- ============================================
-- 6. HELPER FUNCTION: get current user's account_id
-- ============================================
CREATE OR REPLACE FUNCTION public.get_current_account_id()
RETURNS UUID AS $$
    SELECT account_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================
-- 7. HELPER FUNCTION: check if current user is account owner
-- ============================================
CREATE OR REPLACE FUNCTION public.is_account_owner()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT is_owner FROM public.profiles WHERE id = auth.uid()),
        FALSE
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================
-- 8. HELPER FUNCTION: check user permission
-- ============================================
CREATE OR REPLACE FUNCTION public.check_user_permission(
    p_module TEXT,
    p_action TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    v_is_owner BOOLEAN;
    v_has_perm BOOLEAN;
BEGIN
    -- Account owner always has all permissions
    SELECT is_owner INTO v_is_owner FROM public.profiles WHERE id = auth.uid();
    IF v_is_owner THEN
        RETURN TRUE;
    END IF;

    -- Check specific permission
    EXECUTE format(
        'SELECT COALESCE((SELECT %I FROM public.user_permissions WHERE profile_id = auth.uid() AND module = $1), FALSE)',
        'can_' || p_action
    ) INTO v_has_perm USING p_module;

    RETURN COALESCE(v_has_perm, FALSE);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================
-- 9. TRIGGER: Auto-create account + profile on signup
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    new_account_id UUID;
    user_nom TEXT;
    user_prenom TEXT;
    provided_account_id UUID;
BEGIN
    -- Extract metadata
    user_nom := COALESCE(NEW.raw_user_meta_data->>'nom', '');
    user_prenom := COALESCE(NEW.raw_user_meta_data->>'prenom', '');
    provided_account_id := (NEW.raw_user_meta_data->>'account_id')::UUID;

    IF provided_account_id IS NOT NULL THEN
        -- Secondary user: join existing account
        INSERT INTO public.profiles (id, account_id, email, nom, prenom, is_owner, statut)
        VALUES (
            NEW.id,
            provided_account_id,
            NEW.email,
            user_nom,
            user_prenom,
            FALSE,
            'actif'
        );
    ELSE
        -- Primary user: create new account
        INSERT INTO public.accounts (nom)
        VALUES (
            CASE
                WHEN user_nom != '' OR user_prenom != '' THEN TRIM(user_prenom || ' ' || user_nom)
                ELSE NEW.email
            END
        )
        RETURNING id INTO new_account_id;

        -- Create profile as owner
        INSERT INTO public.profiles (id, account_id, email, nom, prenom, is_owner, statut)
        VALUES (
            NEW.id,
            new_account_id,
            NEW.email,
            user_nom,
            user_prenom,
            TRUE,
            'actif'
        );

        -- Grant all permissions to owner for all modules
        INSERT INTO public.user_permissions (profile_id, module, can_view, can_create, can_update, can_delete, can_export)
        SELECT
            NEW.id,
            m.module,
            TRUE, TRUE, TRUE, TRUE, TRUE
        FROM (VALUES
            ('tableau_de_bord'),
            ('etablissements'),
            ('chambres'),
            ('reservations'),
            ('clients'),
            ('prescripteurs'),
            ('conventions_prix'),
            ('maintenance'),
            ('comptabilite'),
            ('documents'),
            ('parametres'),
            ('utilisateurs')
        ) AS m(module);
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if any
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- 10. TRIGGER: Update derniere_connexion on sign in
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_user_sign_in()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.profiles
    SET derniere_connexion = NOW()
    WHERE id = NEW.id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 11. RLS POLICIES - ACCOUNTS
-- ============================================
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "accounts_select_own"
    ON public.accounts FOR SELECT
    USING (id = public.get_current_account_id());

CREATE POLICY "accounts_update_owner"
    ON public.accounts FOR UPDATE
    USING (
        id IN (
            SELECT account_id FROM public.profiles
            WHERE profiles.id = auth.uid() AND profiles.is_owner = TRUE
        )
    );

-- ============================================
-- 12. RLS POLICIES - PROFILES
-- ============================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Users can always read their own profile (bootstrap case)
CREATE POLICY "profiles_select_own"
    ON public.profiles FOR SELECT
    USING (id = auth.uid());

-- All users in the same account can see each other's profiles
CREATE POLICY "profiles_select_same_account"
    ON public.profiles FOR SELECT
    USING (account_id = public.get_current_account_id());

-- Users can update their own profile (name, phone, etc.)
CREATE POLICY "profiles_update_own"
    ON public.profiles FOR UPDATE
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- Owner can insert new profiles (for secondary users created via admin API)
CREATE POLICY "profiles_insert_owner"
    ON public.profiles FOR INSERT
    WITH CHECK (
        account_id IN (
            SELECT account_id FROM public.profiles AS p
            WHERE p.id = auth.uid() AND p.is_owner = TRUE
        )
    );

-- Owner can update any profile in their account
CREATE POLICY "profiles_update_owner"
    ON public.profiles FOR UPDATE
    USING (
        account_id IN (
            SELECT account_id FROM public.profiles AS p
            WHERE p.id = auth.uid() AND p.is_owner = TRUE
        )
    );

-- Owner can delete secondary profiles
CREATE POLICY "profiles_delete_owner"
    ON public.profiles FOR DELETE
    USING (
        is_owner = FALSE
        AND account_id IN (
            SELECT account_id FROM public.profiles AS p
            WHERE p.id = auth.uid() AND p.is_owner = TRUE
        )
    );

-- ============================================
-- 13. RLS POLICIES - USER_PERMISSIONS
-- ============================================
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;

-- Users can view permissions for users in their account
CREATE POLICY "user_permissions_select"
    ON public.user_permissions FOR SELECT
    USING (
        profile_id = auth.uid()
        OR profile_id IN (
            SELECT p.id FROM public.profiles p
            WHERE p.account_id = public.get_current_account_id()
        )
    );

-- Owners can manage permissions for their account members
CREATE POLICY "user_permissions_insert_owner"
    ON public.user_permissions FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_owner = TRUE
        )
    );

CREATE POLICY "user_permissions_update_owner"
    ON public.user_permissions FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_owner = TRUE
        )
    );

CREATE POLICY "user_permissions_delete_owner"
    ON public.user_permissions FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND is_owner = TRUE
        )
    );

-- ============================================
-- 14. UPDATE HOTELS RLS FOR MULTI-TENANT
-- ============================================
-- Drop existing hotel policies
DROP POLICY IF EXISTS "Users can view their own hotels" ON public.hotels;
DROP POLICY IF EXISTS "Users can insert their own hotels" ON public.hotels;
DROP POLICY IF EXISTS "Users can update their own hotels" ON public.hotels;
DROP POLICY IF EXISTS "Users can delete their own hotels" ON public.hotels;

-- New account-based policies (with backwards compat for user_owner_id)
CREATE POLICY "hotels_select_account"
    ON public.hotels FOR SELECT
    USING (
        account_id IS NOT NULL AND account_id = public.get_current_account_id()
        OR user_owner_id = auth.uid()
    );

CREATE POLICY "hotels_insert_account"
    ON public.hotels FOR INSERT
    WITH CHECK (
        account_id IS NOT NULL AND account_id = public.get_current_account_id()
        OR user_owner_id = auth.uid()
    );

CREATE POLICY "hotels_update_account"
    ON public.hotels FOR UPDATE
    USING (
        account_id IS NOT NULL AND account_id = public.get_current_account_id()
        OR user_owner_id = auth.uid()
    );

CREATE POLICY "hotels_delete_account"
    ON public.hotels FOR DELETE
    USING (
        account_id IS NOT NULL AND account_id = public.get_current_account_id()
        OR user_owner_id = auth.uid()
    );

-- ============================================
-- 15. GRANT PERMISSIONS
-- ============================================
GRANT ALL ON public.accounts TO authenticated;
GRANT ALL ON public.profiles TO authenticated;
GRANT ALL ON public.user_permissions TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Service role needs full access (for admin API operations)
GRANT ALL ON public.accounts TO service_role;
GRANT ALL ON public.profiles TO service_role;
GRANT ALL ON public.user_permissions TO service_role;

-- ============================================
-- 16. UPDATED_AT TRIGGERS
-- ============================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS accounts_updated_at ON public.accounts;
CREATE TRIGGER accounts_updated_at
    BEFORE UPDATE ON public.accounts
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS user_permissions_updated_at ON public.user_permissions;
CREATE TRIGGER user_permissions_updated_at
    BEFORE UPDATE ON public.user_permissions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
