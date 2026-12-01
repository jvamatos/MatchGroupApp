/* Demo backend: a pretend database saved on this device, with made-up classmates.
   It follows the same rules as supabase/schema.sql so the app behaves the same way. */
window.GM = window.GM || {};
GM.demoBackend = function () {
  const S = GM.shared, KEY = "gm-demo-db-v2", SKEY = "gm-demo-session";
  const ME = "me";
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const now = () => new Date().toISOString();
  const sl = s => s.split(" ");
  let seq = 1000;
  const uid = p => p + "-" + Date.now().toString(36) + "-" + (seq++);
  const clone = x => JSON.parse(JSON.stringify(x));

  function seed() {
    const P = (id, name, degree, goal, pace, meet, good, av, avg, best, bio, avatar, extra = {}) => ({
      id, name, degree, year: extra.year || "1st year", bio, goal, pace, meet, availability: sl(av), good,
      avg_grade: avg, grade_scale: 4, best, show_grades: avg != null, grades_verified: !!extra.verified,
      photo_url: null, avatar, is_admin: false, banned: false, created_at: now()
    });
    const A = (skin, hc, st, bg, sh, gl = 0) => ({ skin, hc, st, bg, sh, gl });
    const profiles = [
      P("u1", "Maria Santos", "Economics", 3, 0, 2, ["Excel", "Organizing", "Statistics"], "Mon-0 Mon-1 Tue-1 Wed-0 Wed-1 Thu-1 Fri-0", 3.8, [["Calculus", "A"], ["Statistics", "A-"]], "I set up a shared doc and a timeline in week one, and I keep us to it.", A("#c68a62", "#2b1a12", "long", "#ffd166", "#ef476f")),
      P("u2", "Tom Becker", "Management", 1, 2, 1, ["Presenting"], "Tue-2 Wed-2 Thu-2 Weekend-1 Weekend-2", 2.9, [["Marketing", "B+"]], "I work weekends, so evenings and online calls suit me best. Happy to lead the presentation.", A("#f1c7a5", "#c98a3d", "short", "#9bd3f0", "#2f6f4f")),
      P("u3", "Aisha Khan", "Computer Science", 3, 1, 0, ["Coding", "Research"], "Mon-1 Tue-0 Tue-1 Wed-1 Thu-0 Thu-1", 3.9, [["Programming", "A"], ["Linear Algebra", "A"]], "Comfortable owning the technical parts. Looking for someone strong on slides and writing.", A("#8d5a3b", "#141414", "bun", "#c3b6f4", "#1c2340", 1), { verified: true }),
      P("u4", "Lucas Moreau", "Economics", 2, 1, 2, ["Writing", "Editing", "Research"], "Mon-1 Tue-1 Wed-1 Fri-1 Fri-2", 3.4, [["Academic Writing", "A-"], ["Microeconomics", "B+"]], "I turn rough notes into a clean, well-structured report. Happy to own the final edit.", A("#f3d2b8", "#6b3e26", "curly", "#ffb4a2", "#3a86ff")),
      P("u5", "Sofia Rossi", "Marketing", 2, 0, 0, ["Slides & design", "Presenting"], "Mon-0 Tue-0 Wed-0 Thu-0 Fri-0", 3.3, [["Design Basics", "A"], ["Marketing", "A-"]], "I design clear slides and enjoy presenting.", A("#e8b896", "#1f1410", "long", "#b8e0c8", "#ff7f50")),
      P("u6", "Daniel Okafor", "Computer Science", 2, 1, 2, ["Coding", "Excel", "Statistics"], "Mon-1 Wed-1 Thu-1 Thu-2 Weekend-1", 3.5, [["Programming", "A"], ["Calculus", "B+"]], "Python and spreadsheets. Reliable with deadlines.", A("#5c3a24", "#141414", "buzz", "#ffe08a", "#e63946")),
      P("u7", "Emma Lindqvist", "Management", 0, 2, 1, ["Writing"], "Weekend-0 Weekend-1 Fri-2", null, [], "Busy semester with a part-time job. Looking for an efficient group with clear tasks.", A("#f6dcc8", "#e9c46a", "long", "#cdb4db", "#264653")),
      P("u8", "Ravi Patel", "Economics", 3, 0, 0, ["Statistics", "Research", "Writing"], "Mon-0 Mon-1 Tue-1 Wed-0 Thu-1 Fri-1", 3.9, [["Statistics", "A"], ["Microeconomics", "A"]], "Aiming for top marks this year. I like a plan in week one and regular check-ins.", A("#a86b45", "#1a1a1a", "short", "#a0e7e5", "#6a4c93", 1), { verified: true }),
      P("u9", "Chloé Martin", "Computer Science", 1, 1, 1, ["Coding", "Slides & design"], "Tue-2 Wed-2 Thu-2 Mon-2", 3.1, [["Web Development", "A-"]], "Front-end and UI. I prefer online calls to in-person meetings.", A("#f3d2b8", "#8c2f39", "bun", "#ffd6e0", "#2a9d8f")),
      P("u10", "Jonas Weber", "Management", 2, 2, 2, ["Presenting", "Organizing"], "Tue-1 Wed-1 Thu-1 Fri-1", 3.2, [["Public Speaking", "A"], ["Management", "B+"]], "Good at keeping a group organised and on track.", A("#eac4a4", "#4a3020", "curly", "#bde0fe", "#fb8500")),
      P("u99", "EssayHelp Pro", "Business", 1, 1, 1, ["Writing"], "Mon-0 Tue-0 Wed-0", null, [], "Need essays written fast? Message me, good prices.", A("#e0ac85", "#141414", "short", "#e7e3dc", "#141414")),
      // members of existing groups
      P("m1", "Inês Costa", "Mathematics", 3, 0, 2, ["Statistics", "Excel"], "Mon-1 Tue-1 Wed-1 Thu-0 Thu-1", 3.8, [["Statistics", "A"]], "Statistics and data analysis.", A("#e0ac85", "#2b1a12", "long", "#ffd166", "#118ab2")),
      P("m2", "Marco Bianchi", "Mathematics", 3, 0, 2, ["Statistics", "Coding"], "Mon-1 Tue-1 Wed-1 Thu-1", 3.6, [], "", A("#c99470", "#1a1a1a", "short", "#ffd166", "#073b4c", 1)),
      P("m3", "Jake Wilson", "Management", 1, 2, 1, ["Presenting"], "Tue-2 Wed-2 Thu-2 Weekend-1", 2.8, [], "", A("#f1c7a5", "#c98a3d", "buzz", "#cdb4db", "#e76f51")),
      P("m4", "Priya Sharma", "Economics", 1, 2, 1, ["Coding"], "Tue-2 Wed-2 Thu-2", 3.2, [], "", A("#9c6644", "#141414", "long", "#cdb4db", "#2a9d8f")),
      P("m5", "Leo Schmidt", "Management", 1, 2, 1, ["Video"], "Wed-2 Thu-2 Weekend-1", 3.0, [], "", A("#eac4a4", "#4a3020", "curly", "#cdb4db", "#264653")),
      P("m6", "Omar Haddad", "Computer Science", 2, 1, 0, ["Coding"], "Mon-1 Wed-1 Thu-1 Fri-0", 3.6, [], "", A("#8d5a3b", "#141414", "short", "#a0e7e5", "#ef476f", 1)),
      P("m7", "Lena Novak", "Computer Science", 2, 1, 0, ["Coding", "Research"], "Mon-1 Wed-1 Thu-1", 3.4, [], "", A("#f6dcc8", "#8c2f39", "bun", "#a0e7e5", "#3a86ff")),
      P("m8", "Bea Lopes", "Marketing", 2, 0, 2, ["Slides & design"], "Mon-0 Tue-0 Wed-0 Wed-1", 3.3, [], "", A("#f3d2b8", "#e9c46a", "long", "#b8e0c8", "#ff7f50")),
      P("m9", "Kofi Mensah", "Marketing", 2, 0, 2, ["Research", "Presenting"], "Mon-0 Tue-0 Wed-0", 3.1, [], "", A("#5c3a24", "#141414", "buzz", "#b8e0c8", "#6a4c93")),
      P("m10", "Yuki Tanaka", "Marketing", 2, 0, 2, ["Slides & design", "Video"], "Mon-0 Wed-0 Wed-1", 3.5, [], "", A("#f1d3b3", "#141414", "bun", "#b8e0c8", "#1c2340", 1))
    ];
    const courses = [
      { id: "c-stats", name: "Statistics I", code: "STAT101", default_size: 4, deadline: day(5), status: "approved", created_by: "u1" },
      { id: "c-prog", name: "Intro to Programming", code: "CS101", default_size: 3, deadline: day(12), status: "approved", created_by: "u3" },
      { id: "c-micro", name: "Microeconomics", code: "ECO102", default_size: 4, deadline: null, status: "approved", created_by: "u4" },
      { id: "c-mkt", name: "Marketing Fundamentals", code: "MKT110", default_size: 4, deadline: day(3), status: "approved", created_by: "u5" },
      { id: "c-linalg", name: "Linear Algebra", code: "MAT104", default_size: 3, deadline: day(20), status: "pending", created_by: "u2" }
    ].map(c => ({ ...c, created_at: now() }));
    const E = (u, cs) => cs.map(c => ({ user_id: u, course_id: c, pref_size: 4, created_at: now() }));
    const enrollments = [
      ...E("u1", ["c-stats", "c-micro", "c-mkt"]), ...E("u2", ["c-stats", "c-mkt"]), ...E("u3", ["c-stats", "c-prog"]),
      ...E("u4", ["c-stats", "c-micro"]), ...E("u5", ["c-mkt", "c-micro"]), ...E("u6", ["c-prog", "c-stats"]),
      ...E("u7", ["c-mkt", "c-micro", "c-stats"]), ...E("u8", ["c-stats", "c-micro"]), ...E("u9", ["c-prog", "c-mkt"]),
      ...E("u10", ["c-mkt", "c-stats", "c-prog"]), ...E("u99", ["c-stats", "c-mkt"])
    ];
    const G = (id, course_id, name, captain_id, want, members) => ({ g: { id, course_id, name, captain_id, target_size: 4, offline_count: 0, want, whatsapp_link: null, created_at: now() }, members });
    const gs = [
      G("g1", "c-stats", "Stats Study Crew", "m1", ["Writing", "Presenting"], ["m1", "m2"]),
      G("g2", "c-stats", "Last Minute Legends", "m3", ["Organizing"], ["m3", "m4", "m5"]),
      G("g3", "c-prog", "Team Semicolon", "m6", ["Slides & design", "Writing"], ["m6", "m7"]),
      G("g4", "c-mkt", "Green Thread", "m8", ["Writing"], ["m8", "m9", "m10"])
    ];
    gs[0].g.bio = "Two maths students. We need someone to write the report and present it.";
    gs[1].g.bio = "Strong on content, weaker on planning. Looking for someone to keep us on schedule.";
    gs[2].g.bio = "Two developers. We need someone for slides and the written report.";
    gs[3].g.bio = "Marketing project on sustainable fashion. We have the research, we need a writer.";
    const groups = gs.map(x => x.g);
    const group_members = gs.flatMap(x => x.members.map(u => ({ group_id: x.g.id, user_id: u, course_id: x.g.course_id, joined_at: now() })));
    const contacts = profiles.map((p, i) => ({ user_id: p.id, phone: "+35191000" + String(1000 + i).slice(1) }));
    const en = [];
    [["u1", 3], ["u8", 5], ["u4", 2], ["u3", 4], ["u6", 1], ["u10", 2], ["m1", 3], ["m8", 2]].forEach(([u, n]) => {
      for (let i = 0; i < n; i++) en.push({ from_user: "x" + i, to_user: u, course_id: "c-stats", created_at: now() });
    });
    const swipes = [
      { id: seq++, from_user: "u8", course_id: "c-stats", target_kind: "user", target_id: ME, as_group: null, dir: 1, created_at: now() },
      { id: seq++, from_user: "m8", course_id: "c-mkt", target_kind: "user", target_id: ME, as_group: "g4", dir: 1, created_at: now() }
    ];
    const transcript = "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800"><rect width="600" height="800" fill="#fff"/><rect x="0" y="0" width="600" height="90" fill="#1c2340"/><text x="40" y="56" font-family="Arial" font-size="26" fill="#fff" font-weight="700">Transcript of Records</text><text x="40" y="140" font-family="Arial" font-size="18" fill="#333">Student: Lucas Moreau · Economics · 1st year</text>${[["Academic Writing", "A-"], ["Microeconomics", "B+"], ["Calculus I", "B"], ["Intro to Economics", "A-"], ["Statistics I", "B+"]].map(([s, g], i) => `<text x="40" y="${210 + i * 48}" font-family="Arial" font-size="18" fill="#222">${s}</text><text x="500" y="${210 + i * 48}" font-family="Arial" font-size="18" fill="#222" font-weight="700">${g}</text><line x1="40" x2="560" y1="${224 + i * 48}" y2="${224 + i * 48}" stroke="#ddd"/>`).join("")}<text x="40" y="520" font-family="Arial" font-size="20" fill="#222" font-weight="700">Average: 3.4 / 4.0</text><text x="300" y="700" font-family="Arial" font-size="70" fill="#ff5a36" opacity=".18" text-anchor="middle" transform="rotate(-20 300 700)">SAMPLE</text></svg>`);
    return {
      profiles, contacts, courses, groups, group_members, enrollments, swipes,
      endorsements: en, blocks: [],
      reports: [{ id: seq++, reporter: "u3", reported: "u99", reason: "Selling essays, not a real student", resolved: false, created_at: now() }],
      verifications: [{ user_id: "u4", path: transcript, status: "pending", created_at: now() }]
    };
  }

  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  if (!db || !db.profiles) db = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { } };
  let session = null;
  try { session = JSON.parse(localStorage.getItem(SKEY)); } catch (e) { }
  let authCb = () => { };

  const match = (r, f = {}) =>
    Object.entries(f.eq || {}).every(([k, v]) => r[k] === v) &&
    Object.entries(f.in || {}).every(([k, v]) => v.includes(r[k]));
  const me = () => session && session.id;
  const prof = id => db.profiles.find(p => p.id === id);
  const isAdmin = () => !!(prof(me()) || {}).is_admin;
  const groupOf = (u, c) => (db.group_members.find(m => m.user_id === u && m.course_id === c) || {}).group_id || null;
  const shares = (a, b) => db.group_members.some(x => x.user_id === a && db.group_members.some(y => y.group_id === x.group_id && y.user_id === b));
  const blocked = () => db.blocks.filter(b => b.blocker === me()).map(b => b.blocked).concat(db.blocks.filter(b => b.blocked === me()).map(b => b.blocker));

  /* what each table lets the signed-in person see (mirrors the database rules) */
  const visible = {
    profiles: r => !r.banned || r.id === me() || isAdmin(),
    contacts: r => r.user_id === me() || shares(me(), r.user_id),
    courses: r => r.status === "approved" || r.created_by === me() || isAdmin(),
    reports: () => isAdmin(),
    blocks: r => r.blocker === me(),
    verifications: r => r.user_id === me() || isAdmin()
  };
  const DEF = {
    profiles: () => ({}), contacts: () => ({}),
    courses: () => ({ id: uid("c"), status: "pending", default_size: 4, created_at: now() }),
    groups: () => ({ id: uid("g"), created_at: now(), offline_count: 0, want: [] }),
    enrollments: () => ({ pref_size: 4, created_at: now() }),
    endorsements: () => ({ created_at: now() }), reports: () => ({ id: seq++, resolved: false, created_at: now() }),
    blocks: () => ({}), verifications: () => ({ status: "pending", created_at: now() }), swipes: () => ({ id: seq++, created_at: now() })
  };
  const KEYS = { enrollments: ["user_id", "course_id"], contacts: ["user_id"], verifications: ["user_id"], endorsements: ["from_user", "to_user", "course_id"], blocks: ["blocker", "blocked"] };
  const fail = m => { throw new Error(m); };

  function joinGroup(u, g, c) {
    const grp = db.groups.find(x => x.id === g);
    if (!grp) return { matched: false, reason: "gone" };
    if (groupOf(u, c)) return { matched: false, reason: "already" };
    const n = db.group_members.filter(m => m.group_id === g).length;
    if (n + grp.offline_count >= grp.target_size) return { matched: false, reason: "full" };
    db.group_members.push({ group_id: g, user_id: u, course_id: c, joined_at: now() });
    if (!db.enrollments.some(e => e.user_id === u && e.course_id === c)) db.enrollments.push({ user_id: u, course_id: c, pref_size: 4, created_at: now() });
    return { matched: true, group_id: g };
  }
  const putSwipe = (from, c, kind, target, asg, dir) => {
    const old = db.swipes.find(s => s.from_user === from && s.course_id === c && s.target_kind === kind && s.target_id === target);
    if (old) Object.assign(old, { dir, as_group: asg, created_at: now() });
    else db.swipes.push({ id: seq++, from_user: from, course_id: c, target_kind: kind, target_id: target, as_group: asg, dir, created_at: now() });
  };
  const liked = f => db.swipes.some(s => s.dir === 1 && Object.entries(f).every(([k, v]) => s[k] === v));

  /* the made-up classmates answer: they swipe back if they'd be a good fit */
  function fakeReply(c, kind, target, mg) {
    const mine = prof(me());
    if (kind === "group") {
      const g = db.groups.find(x => x.id === target); if (!g) return;
      const members = db.group_members.filter(m => m.group_id === g.id).map(m => prof(m.user_id));
      if (members.some(m => m && m.id === me())) return;
      const fit = S.score(mine, S.groupProfile(g, members)).score;
      if (fit >= 70 && !liked({ course_id: c, target_kind: "user", target_id: me(), as_group: g.id })) putSwipe(g.captain_id || members[0].id, c, "user", me(), g.id, 1);
      return;
    }
    const t = prof(target); if (!t || target === me()) return;
    const fit = S.score(t, mine).score;
    if (fit < 70) return;
    if (mg) { if (!liked({ from_user: target, course_id: c, target_kind: "group", target_id: mg })) putSwipe(target, c, "group", mg, null, 1); }
    else if (!liked({ from_user: target, course_id: c, target_kind: "user", target_id: me(), as_group: null })) putSwipe(target, c, "user", me(), null, 1);
  }

  const RPC = {
    blocked_ids: () => blocked().map(id => ({ id })),
    swipe({ p_course: c, p_kind: kind, p_target: target, p_dir: dir }) {
      const u = me(), mg = groupOf(u, c);
      putSwipe(u, c, kind, target, mg, dir);
      if (dir < 0) return { matched: false };
      fakeReply(c, kind, target, mg);
      if (kind === "group") {
        if (mg) return { matched: false, reason: "already" };
        return liked({ course_id: c, target_kind: "user", target_id: u, as_group: target }) ? joinGroup(u, target, c) : { matched: false };
      }
      if (blocked().includes(target)) return { matched: false };
      if (groupOf(target, c)) return { matched: false, reason: "taken" };
      if (mg) return liked({ from_user: target, course_id: c, target_kind: "group", target_id: mg }) ? joinGroup(target, mg, c) : { matched: false };
      if (liked({ from_user: target, course_id: c, target_kind: "user", target_id: u, as_group: null })) {
        const e = db.enrollments.find(x => x.user_id === target && x.course_id === c), course = db.courses.find(x => x.id === c);
        const g = { id: uid("g"), course_id: c, captain_id: target, name: null, target_size: Math.max(2, (e && e.pref_size) || (course && course.default_size) || 4), offline_count: 0, want: [], whatsapp_link: null, created_at: now() };
        db.groups.push(g);
        [target, u].forEach(x => {
          db.group_members.push({ group_id: g.id, user_id: x, course_id: c, joined_at: now() });
          if (!db.enrollments.some(y => y.user_id === x && y.course_id === c)) db.enrollments.push({ user_id: x, course_id: c, pref_size: 4, created_at: now() });
        });
        return { matched: true, group_id: g.id, new_group: true };
      }
      return { matched: false };
    },
    start_group({ p_course: c, p_size, p_offline, p_want, p_name }) {
      if (groupOf(me(), c)) fail("You are already in a group for this course");
      if (p_size < 2 || p_size > 10 || p_offline < 0 || p_offline + 1 > p_size) fail("Check the group size");
      if (!db.enrollments.some(e => e.user_id === me() && e.course_id === c)) db.enrollments.push({ user_id: me(), course_id: c, pref_size: 4, created_at: now() });
      const g = { id: uid("g"), course_id: c, captain_id: me(), target_size: p_size, offline_count: p_offline, want: p_want || [], name: (p_name || "").trim() || null, whatsapp_link: null, created_at: now() };
      db.groups.push(g);
      db.group_members.push({ group_id: g.id, user_id: me(), course_id: c, joined_at: now() });
      return g.id;
    },
    leave_group({ p_course: c }) {
      const m = db.group_members.find(x => x.user_id === me() && x.course_id === c); if (!m) return;
      db.group_members = db.group_members.filter(x => x !== m);
      const rest = db.group_members.filter(x => x.group_id === m.group_id);
      const g = db.groups.find(x => x.id === m.group_id);
      if (!rest.length) db.groups = db.groups.filter(x => x !== g);
      else if (g && g.captain_id === me()) g.captain_id = rest[0].user_id;
    },
    delete_me() { db = seed(); },
    admin_set_course({ p_id, p_status }) { if (!isAdmin()) fail("Admins only"); const c = db.courses.find(x => x.id === p_id); if (c) c.status = p_status; },
    admin_verify({ p_user, p_ok }) {
      if (!isAdmin()) fail("Admins only");
      const v = db.verifications.find(x => x.user_id === p_user), path = v && v.path;
      if (v) Object.assign(v, { status: p_ok ? "approved" : "rejected", path: null });
      const p = prof(p_user); if (p) p.grades_verified = !!p_ok;
      return path;
    },
    admin_ban({ p_user, p_ban }) { if (!isAdmin()) fail("Admins only"); const p = prof(p_user); if (p) p.banned = !!p_ban; },
    admin_resolve_report({ p_id }) { if (!isAdmin()) fail("Admins only"); const r = db.reports.find(x => x.id === p_id); if (r) r.resolved = true; }
  };

  const blobToData = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  const tick = () => new Promise(r => setTimeout(r, 60));

  return {
    demo: true,
    async session() { return session; },
    onAuth(cb) { authCb = cb; },
    async signIn(email) {
      session = { id: ME, email };
      if (!prof(ME)) {
        db.profiles.push({ id: ME, name: "", degree: "", year: "1st year", bio: "", goal: 2, pace: 1, meet: 2, availability: [], good: [], avg_grade: null, grade_scale: 20, best: [], show_grades: true, grades_verified: false, photo_url: null, avatar: null, is_admin: true, banned: false, created_at: now() });
        ["c-stats", "c-prog", "c-mkt"].forEach(c => db.enrollments.push({ user_id: ME, course_id: c, pref_size: 4, created_at: now() }));
        save();
      }
      try { localStorage.setItem(SKEY, JSON.stringify(session)); } catch (e) { }
      authCb(session);
      return { user: session };
    },
    async verify() { },
    async signOut() { session = null; try { localStorage.removeItem(SKEY); } catch (e) { } authCb(null); },
    async q(t, f = {}) {
      await tick();
      let rows = (db[t] || []).filter(r => match(r, f) && (!visible[t] || visible[t](r)));
      if (f.order) rows = rows.slice().sort((a, b) => (a[f.order] > b[f.order] ? 1 : -1) * (f.desc ? -1 : 1));
      return clone(rows);
    },
    async ins(t, rows) {
      await tick();
      rows = [].concat(rows).map(r => ({ ...DEF[t](), ...clone(r) }));
      const k = KEYS[t];
      if (k) rows.forEach(r => { if (db[t].some(x => k.every(c => x[c] === r[c]))) fail("Already done"); });
      if (t === "endorsements") rows.forEach(r => { if (r.to_user === me() || !shares(me(), r.to_user)) fail("You can only endorse people from your groups"); });
      db[t].push(...rows); save(); return clone(rows);
    },
    async upd(t, eq, vals) {
      await tick();
      const rows = db[t].filter(r => match(r, { eq }));
      rows.forEach(r => {
        if (t === "profiles" && !isAdmin()) { delete vals.is_admin; delete vals.banned; }
        if (t === "profiles" && ("avg_grade" in vals || "best" in vals || "grade_scale" in vals) &&
          (String(vals.avg_grade ?? r.avg_grade) !== String(r.avg_grade) || JSON.stringify(vals.best ?? r.best) !== JSON.stringify(r.best) || +(vals.grade_scale ?? r.grade_scale) !== +r.grade_scale)) vals.grades_verified = false;
        Object.assign(r, clone(vals));
      });
      save(); return clone(rows);
    },
    async del(t, eq) { await tick(); db[t] = db[t].filter(r => !match(r, { eq })); save(); },
    async ups(t, rows, onConflict) {
      await tick();
      const k = onConflict ? onConflict.split(",") : KEYS[t];
      [].concat(rows).forEach(r => {
        const old = db[t].find(x => k.every(c => x[c] === r[c]));
        if (old) Object.assign(old, clone(r)); else db[t].push({ ...DEF[t](), ...clone(r) });
      });
      save(); return clone(rows);
    },
    async rpc(name, args = {}) { await tick(); const r = RPC[name](args); save(); return clone(r ?? null); },
    async upload(bucket, path, blob) { const url = await blobToData(blob); return { path: url, url: bucket === "photos" ? url : null }; },
    async signed(_b, path) { return path; },
    async remove() { },
    reset() { db = seed(); save(); }
  };
};
