import { createClient } from '@supabase/supabase-js';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export default async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: 'Server Supabase environment variables are missing.' }, 500);
  }

  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return json({ error: 'Authentication required.' }, 401);

  try {
    const payload = await request.json() as {
      name?: string; email?: string; phone?: string; role?: string; status?: string; password?: string;
    };
    const name = String(payload.name || '').trim();
    const email = String(payload.email || '').trim().toLowerCase();
    const phone = String(payload.phone || '').trim();
    const role = String(payload.role || 'Supervisor');
    const status = String(payload.status || 'Active');
    const password = String(payload.password || '');
    if (!name || !email || !password) return json({ error: 'Name, email and initial password are required.' }, 400);
    if (!['Engineer', 'Supervisor'].includes(role)) return json({ error: 'Only Engineer or Supervisor accounts can be created here.' }, 400);
    if (!['Active', 'Inactive'].includes(status)) return json({ error: 'Invalid account status.' }, 400);
    if (password.length < 8) return json({ error: 'Initial password must contain at least 8 characters.' }, 400);

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: caller, error: callerError } = await callerClient.auth.getUser(token);
    if (callerError || !caller.user) return json({ error: 'Your session is invalid. Sign in again.' }, 401);

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: adminProfile, error: profileError } = await adminClient
      .from('app_users').select('id,role,status').eq('auth_user_id', caller.user.id).maybeSingle();
    if (profileError || !adminProfile || String(adminProfile.role).toLowerCase() !== 'admin' || !['Active', 'active'].includes(adminProfile.status)) {
      return json({ error: 'Administrator permission is required.' }, 403);
    }

    const username = email.split('@')[0];
    const { data: createdAuth, error: createAuthError } = await adminClient.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { name, role },
    });
    if (createAuthError || !createdAuth.user) return json({ error: createAuthError?.message || 'Could not create Authentication account.' }, 400);

    const profileId = `U-${crypto.randomUUID()}`;
    const { data: profile, error: insertError } = await adminClient.from('app_users').insert({
      id: profileId,
      auth_user_id: createdAuth.user.id,
      name, email, username, phone, role, status,
      created_at: new Date().toISOString(),
    }).select('id,auth_user_id,name,email,username,phone,role,status,created_at').single();

    if (insertError || !profile) {
      await adminClient.auth.admin.deleteUser(createdAuth.user.id);
      return json({ error: insertError?.message || 'Could not save the staff profile.' }, 400);
    }
    return json({ profile }, 201);
  } catch (error: any) {
    return json({ error: error?.message || 'Unexpected server error.' }, 500);
  }
};
