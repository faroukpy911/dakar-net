import { createClient } from 'npm:@supabase/supabase-js@2';

// إدارة المشرفين — يستدعيها Super Admin فقط.
// SUPABASE_SERVICE_ROLE_KEY يأتي من بيئة Supabase ولا يظهر في أي ملف.
// ملاحظة: كتابة جدول dk_admins تتم بعميل المستدعي (يخضع لـ RLS) كي يُسجَّل اسمه في سجل النشاط؛
// عميل service يُستعمل فقط لعمليات Auth (إنشاء مستخدم / تغيير كلمة مرور).
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const ROLES = ['super_admin', 'admin', 'editor'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: 'unauthorized' }, 401);
  const { data: me } = await userClient.from('dk_admins').select('role,active').eq('user_id', u.user.id).maybeSingle();
  if (!me || !me.active || me.role !== 'super_admin') return json({ error: 'forbidden' }, 403);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  try {
    if (body.action === 'create') {
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');
      if (!EMAIL.test(email)) return json({ error: 'البريد غير صالح' }, 400);
      if (password.length < 10) return json({ error: 'كلمة المرور يجب ألا تقل عن 10 أحرف' }, 400);
      if (!ROLES.includes(body.role)) return json({ error: 'دور غير صالح' }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) return json({ error: error.message }, 400);
      const { error: e2 } = await userClient.from('dk_admins').insert({ user_id: data.user.id, email, display_name: body.display_name || null, role: body.role, created_by: u.user.id });
      if (e2) { await admin.auth.admin.deleteUser(data.user.id); return json({ error: e2.message }, 400); }
      return json({ ok: true, user_id: data.user.id });
    }
    if (body.action === 'update') {
      const patch: Record<string, unknown> = {};
      if (body.role !== undefined) { if (!ROLES.includes(body.role)) return json({ error: 'دور غير صالح' }, 400); patch.role = body.role; }
      if (body.active !== undefined) patch.active = !!body.active;
      if (body.display_name !== undefined) patch.display_name = body.display_name || null;
      const { error } = await userClient.from('dk_admins').update(patch).eq('user_id', body.user_id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    if (body.action === 'set_password') {
      const password = String(body.password ?? '');
      if (password.length < 10) return json({ error: 'كلمة المرور يجب ألا تقل عن 10 أحرف' }, 400);
      const { error } = await admin.auth.admin.updateUserById(body.user_id, { password });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    if (body.action === 'delete') {
      if (body.user_id === u.user.id) return json({ error: 'لا يمكنك حذف حسابك' }, 400);
      const { error } = await userClient.from('dk_admins').delete().eq('user_id', body.user_id);
      if (error) return json({ error: error.message }, 400);
      // نسحب الصلاحية فقط ولا نحذف حساب الدخول (المشروع مشترك مع تطبيق آخر).
      return json({ ok: true });
    }
    return json({ error: 'unknown action' }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
