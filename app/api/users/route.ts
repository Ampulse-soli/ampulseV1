import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Admin client that bypasses RLS
function getAdminClient() {
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

// Get current user from request
async function getCurrentUser(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const token = authHeader.split(' ')[1];
  const supabase = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } }
  });

  const { data: { user } } = await supabase.auth.getUser(token);
  return user;
}

// GET - List users in the same account
export async function GET(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const admin = getAdminClient();

    // Get current user's profile to find their account
    const { data: profile } = await admin
      .from('profiles')
      .select('account_id, is_owner')
      .eq('id', currentUser.id)
      .single();

    if (!profile) {
      return NextResponse.json({ error: 'Profil non trouvé' }, { status: 404 });
    }

    // Get all profiles in the same account
    const { data: profiles, error } = await admin
      .from('profiles')
      .select('*')
      .eq('account_id', profile.account_id)
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Get permissions for all users in the account
    const profileIds = profiles?.map(p => p.id) || [];
    const { data: permissions } = await admin
      .from('user_permissions')
      .select('*')
      .in('profile_id', profileIds);

    // Get granular permissions
    const { data: granularPerms } = await admin
      .from('user_granular_permissions')
      .select('profile_id, permission_key')
      .in('profile_id', profileIds);

    // Combine profiles with their permissions
    const usersWithPermissions = profiles?.map(p => ({
      ...p,
      permissions: permissions?.filter(perm => perm.profile_id === p.id) || [],
      granularPermissions: granularPerms
        ?.filter(gp => gp.profile_id === p.id)
        .map(gp => gp.permission_key) || []
    })) || [];

    return NextResponse.json({ data: usersWithPermissions });

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST - Create a new secondary user
export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const admin = getAdminClient();

    // Check if current user is account owner
    const { data: ownerProfile } = await admin
      .from('profiles')
      .select('account_id, is_owner')
      .eq('id', currentUser.id)
      .single();

    if (!ownerProfile?.is_owner) {
      return NextResponse.json({ error: 'Seul le propriétaire du compte peut créer des utilisateurs' }, { status: 403 });
    }

    const body = await request.json();
    const { email, password, nom, prenom, telephone, permissions, granularPermissions } = body;

    if (!email || !password || !nom || !prenom) {
      return NextResponse.json({ error: 'Champs obligatoires manquants (email, password, nom, prenom)' }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Le mot de passe doit contenir au moins 6 caractères' }, { status: 400 });
    }

    // Create auth user with admin API
    const { data: newAuthUser, error: authError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm email for admin-created users
      user_metadata: {
        nom,
        prenom,
        account_id: ownerProfile.account_id
      }
    });

    if (authError) {
      if (authError.message?.includes('already been registered')) {
        return NextResponse.json({ error: 'Cet email est déjà utilisé' }, { status: 409 });
      }
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    if (!newAuthUser.user) {
      return NextResponse.json({ error: 'Erreur lors de la création de l\'utilisateur' }, { status: 500 });
    }

    // If the trigger didn't create the profile, create it manually
    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id')
      .eq('id', newAuthUser.user.id)
      .single();

    if (!existingProfile) {
      await admin.from('profiles').insert({
        id: newAuthUser.user.id,
        account_id: ownerProfile.account_id,
        email,
        nom,
        prenom,
        telephone: telephone || null,
        is_owner: false,
        statut: 'actif'
      });
    } else if (telephone) {
      await admin.from('profiles').update({ telephone }).eq('id', newAuthUser.user.id);
    }

    // Set granular permissions if provided (new system)
    if (granularPermissions && Array.isArray(granularPermissions) && granularPermissions.length > 0) {
      const granularRows = granularPermissions.map((key: string) => ({
        profile_id: newAuthUser.user!.id,
        permission_key: key,
      }));
      await admin.from('user_granular_permissions').insert(granularRows);
    }

    // Legacy: Set old permissions if provided
    if (permissions && Array.isArray(permissions)) {
      const permissionRows = permissions.map((perm: any) => ({
        profile_id: newAuthUser.user!.id,
        module: perm.module,
        can_view: perm.can_view ?? false,
        can_create: perm.can_create ?? false,
        can_update: perm.can_update ?? false,
        can_delete: perm.can_delete ?? false,
        can_export: perm.can_export ?? false,
      }));
      await admin.from('user_permissions').insert(permissionRows);
    }

    // Return the created user with permissions
    const { data: createdProfile } = await admin
      .from('profiles')
      .select('*')
      .eq('id', newAuthUser.user.id)
      .single();

    const { data: userPerms } = await admin
      .from('user_permissions')
      .select('*')
      .eq('profile_id', newAuthUser.user.id);

    const { data: userGranular } = await admin
      .from('user_granular_permissions')
      .select('permission_key')
      .eq('profile_id', newAuthUser.user.id);

    return NextResponse.json({
      data: {
        ...createdProfile,
        permissions: userPerms || [],
        granularPermissions: userGranular?.map(g => g.permission_key) || []
      }
    }, { status: 201 });

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PUT - Update a secondary user
export async function PUT(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const admin = getAdminClient();

    // Check if current user is account owner
    const { data: ownerProfile } = await admin
      .from('profiles')
      .select('account_id, is_owner')
      .eq('id', currentUser.id)
      .single();

    if (!ownerProfile?.is_owner) {
      return NextResponse.json({ error: 'Seul le propriétaire du compte peut modifier des utilisateurs' }, { status: 403 });
    }

    const body = await request.json();
    const { userId, nom, prenom, telephone, statut, permissions, granularPermissions } = body;

    if (!userId) {
      return NextResponse.json({ error: 'userId requis' }, { status: 400 });
    }

    // Verify target user is in the same account and is not the owner
    const { data: targetProfile } = await admin
      .from('profiles')
      .select('account_id, is_owner')
      .eq('id', userId)
      .single();

    if (!targetProfile || targetProfile.account_id !== ownerProfile.account_id) {
      return NextResponse.json({ error: 'Utilisateur non trouvé' }, { status: 404 });
    }

    if (targetProfile.is_owner) {
      return NextResponse.json({ error: 'Impossible de modifier le propriétaire du compte' }, { status: 403 });
    }

    // Update profile
    const updates: Record<string, any> = {};
    if (nom !== undefined) updates.nom = nom;
    if (prenom !== undefined) updates.prenom = prenom;
    if (telephone !== undefined) updates.telephone = telephone;
    if (statut !== undefined) updates.statut = statut;

    if (Object.keys(updates).length > 0) {
      await admin.from('profiles').update(updates).eq('id', userId);
    }

    // Update granular permissions if provided (new system)
    if (granularPermissions && Array.isArray(granularPermissions)) {
      // Delete existing granular permissions
      await admin.from('user_granular_permissions').delete().eq('profile_id', userId);

      // Insert new granular permissions
      if (granularPermissions.length > 0) {
        const granularRows = granularPermissions.map((key: string) => ({
          profile_id: userId,
          permission_key: key,
        }));
        await admin.from('user_granular_permissions').insert(granularRows);
      }
    }

    // Legacy: Update old permissions if provided
    if (permissions && Array.isArray(permissions)) {
      await admin.from('user_permissions').delete().eq('profile_id', userId);
      const permissionRows = permissions.map((perm: any) => ({
        profile_id: userId,
        module: perm.module,
        can_view: perm.can_view ?? false,
        can_create: perm.can_create ?? false,
        can_update: perm.can_update ?? false,
        can_delete: perm.can_delete ?? false,
        can_export: perm.can_export ?? false,
      }));
      if (permissionRows.length > 0) {
        await admin.from('user_permissions').insert(permissionRows);
      }
    }

    // Return updated user
    const { data: updatedProfile } = await admin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    const { data: userPerms } = await admin
      .from('user_permissions')
      .select('*')
      .eq('profile_id', userId);

    const { data: userGranular } = await admin
      .from('user_granular_permissions')
      .select('permission_key')
      .eq('profile_id', userId);

    return NextResponse.json({
      data: {
        ...updatedProfile,
        permissions: userPerms || [],
        granularPermissions: userGranular?.map(g => g.permission_key) || []
      }
    });

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE - Delete a secondary user
export async function DELETE(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const admin = getAdminClient();

    // Check if current user is account owner
    const { data: ownerProfile } = await admin
      .from('profiles')
      .select('account_id, is_owner')
      .eq('id', currentUser.id)
      .single();

    if (!ownerProfile?.is_owner) {
      return NextResponse.json({ error: 'Seul le propriétaire du compte peut supprimer des utilisateurs' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'userId requis' }, { status: 400 });
    }

    // Verify target user is in the same account and is not the owner
    const { data: targetProfile } = await admin
      .from('profiles')
      .select('account_id, is_owner')
      .eq('id', userId)
      .single();

    if (!targetProfile || targetProfile.account_id !== ownerProfile.account_id) {
      return NextResponse.json({ error: 'Utilisateur non trouvé' }, { status: 404 });
    }

    if (targetProfile.is_owner) {
      return NextResponse.json({ error: 'Impossible de supprimer le propriétaire du compte' }, { status: 403 });
    }

    // Delete the auth user (cascade will delete profile and permissions)
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });

  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
