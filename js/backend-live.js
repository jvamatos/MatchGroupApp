/* Real backend: talks to Supabase. Same small interface as the demo backend. */
window.GM = window.GM || {};
GM.liveBackend = function (cfg) {
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    /* implicit flow: the email link works even if opened in a different browser than the app */
    auth: { persistSession: true, detectSessionInUrl: true, flowType: "implicit" }
  });
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const filt = (r, f = {}) => {
    for (const [k, v] of Object.entries(f.eq || {})) r = r.eq(k, v);
    for (const [k, v] of Object.entries(f.in || {})) r = r.in(k, v.length ? v : ["00000000-0000-0000-0000-000000000000"]);
    if (f.order) r = r.order(f.order, { ascending: !f.desc });
    return r;
  };
  return {
    demo: false,
    async session() { const { data } = await sb.auth.getSession(); return data.session ? { id: data.session.user.id, email: data.session.user.email } : null; },
    onAuth(cb) { sb.auth.onAuthStateChange((_e, s) => cb(s ? { id: s.user.id, email: s.user.email } : null)); },
    async signIn(email) {
      ok(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }));
      return { sent: true };
    },
    /* the 6-digit code from the same email (see SETUP.md, step about the email template) */
    async verify(email, code) { ok(await sb.auth.verifyOtp({ email, token: code, type: "email" })); },
    async signOut() { await sb.auth.signOut(); },
    async q(t, f) { return ok(await filt(sb.from(t).select(f && f.select || "*"), f)); },
    async ins(t, rows) { return ok(await sb.from(t).insert(rows).select()); },
    async upd(t, eq, vals) { return ok(await filt(sb.from(t).update(vals), { eq }).select()); },
    async del(t, eq) { return ok(await filt(sb.from(t).delete(), { eq })); },
    async ups(t, rows, onConflict) { return ok(await sb.from(t).upsert(rows, { onConflict }).select()); },
    async rpc(name, args) { return ok(await sb.rpc(name, args)); },
    async upload(bucket, path, blob) {
      ok(await sb.storage.from(bucket).upload(path, blob, { contentType: "image/jpeg", upsert: false }));
      return { path, url: bucket === "photos" ? sb.storage.from(bucket).getPublicUrl(path).data.publicUrl : null };
    },
    async signed(bucket, path) { return ok(await sb.storage.from(bucket).createSignedUrl(path, 600)).signedUrl; },
    async remove(bucket, paths) { if (paths.length) ok(await sb.storage.from(bucket).remove(paths)); }
  };
};
