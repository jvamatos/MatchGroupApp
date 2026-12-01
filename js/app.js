/* Full House app: screens, actions and the swipe deck. */
(() => {
const S = GM.shared, CFG = window.GM_CONFIG || {};
const { esc, first, face, portrait, uniq, icon } = S;
const live = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase);
const api = live ? GM.liveBackend(CFG) : GM.demoBackend();
const $ = s => document.querySelector(s);
const root = $("#root"), layer = $("#layer");
const GBG = ["#ffd166", "#cdb4db", "#a0e7e5", "#b8e0c8", "#ffb4a2", "#bde0fe", "#ffe08a", "#ffd6e0"];
const MAXG = 10;

const st = {
  user: null, me: null, phone: "", courses: [], enroll: [], memb: [], blocked: [],
  tab: "swipe", course: null, cd: null, deck: [], inbox: null, groups: null, adminData: null,
  lastPass: null, d: null, step: 0, setupMode: null, verif: null, sentTo: null, loading: true, badge: 0
};

/* ---------- small helpers ---------- */
const uidMe = () => st.user && st.user.id;
const course = id => st.courses.find(c => c.id === id);
const myCourseIds = () => uniq([...st.enroll.map(e => e.course_id), ...st.memb.map(m => m.course_id)]).filter(id => { const c = course(id); return c && c.status === "approved"; });
const gbg = id => GBG[[...String(id)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % GBG.length];
function toast(t) { document.querySelectorAll(".toast").forEach(x => x.remove()); const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
const sheet = html => { layer.innerHTML = `<div class="sheet" data-a="backdrop"><div role="dialog" aria-modal="true">${html}</div></div>`; };
const closeLayer = () => { layer.innerHTML = ""; };
async function run(fn) { try { return await fn(); } catch (e) { console.error(e); toast(e.message || "Something went wrong"); } }
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
function dueLine(c) {
  const n = S.daysLeft(c && c.deadline);
  if (n == null) return "";
  if (n < 0) return `<p class="due">Group sign-up for this course has closed</p>`;
  if (n === 0) return `<p class="due">Groups close today!</p>`;
  return `<p class="due ${n > 7 ? "ok" : ""}">Groups close in ${plural(n, "day")}</p>`;
}
function gradesRow(p, scaleFor) {
  if (p.isGroupCard) {
    if (p.shownNorm == null) return "";
    const sc = +(scaleFor || 20);
    return `<div class="grades"><span class="gpa">Avg ${esc(S.gradeTxt(p.shownNorm * sc, sc))}</span></div>`;
  }
  const best = (p.best || []).filter(b => b && b[0]);
  if (p.show_grades === false || (p.avg_grade == null && !best.length)) return `<div class="grades"><span class="hid">Grades hidden</span></div>`;
  return `<div class="grades">${p.avg_grade != null ? `<span class="gpa">${esc(S.gradeTxt(p.avg_grade, p.grade_scale))}</span>` : ""}${best.map(([s, g]) => `<span>${esc(g)} in ${esc(s)}</span>`).join("")}${p.grades_verified ? `<span class="ver">✓ Verified</span>` : `<span class="self">self-reported</span>`}</div>`;
}
const endoLine = n => n ? `<div class="endo">${icon("thumb")}${plural(n, "teammate")} would work with them again</div>` : "";
function availGrid(mine, theirs, edit) {
  let h = `<div class="board${edit ? " editable" : ""}"><div class="grid"><span></span>` + S.TIMES.map(t => `<span class="h">${t}</span>`).join("");
  S.DAYS.forEach(d => {
    h += `<span class="dl">${d}</span>`;
    S.TIMES.forEach((t, ti) => {
      const k = d + "-" + ti, a = (mine || []).includes(k), b = theirs && theirs.includes(k);
      h += edit ? `<button class="cell ${a ? "on" : ""}" data-a="slot" data-x="${k}" aria-pressed="${a}" aria-label="${d} ${t}"></button>`
        : `<span class="cell ${theirs ? (a && b ? "both" : b ? "theirs" : "") : (a ? "on" : "")}"></span>`;
    });
  });
  return h + "</div></div>";
}
const crew = (g, big) => {
  if (big) return `<img class="dith" src="${GM.dither.group([...(g.members || []).map(m => ({ seed: m.id, label: S.initials(m.name) })), ...Array(g.offline_count || 0).fill(0).map((_, i) => ({ seed: g.id + "f" + i, label: "+" }))], 480, 360)}" alt="">`;
  const fs = [...g.members.map(m => portrait(m)), ...Array(g.offline_count || 0).fill(S.friendAv)].slice(0, 5);
  const h = `<div class="stack ${big ? "lg" : ""}">${fs.map(x => `<span class="av">${x}</span>`).join("")}</div>`;
  return big ? `<div class="stackwrap">${h}</div>` : h;
};
const waMsgMatch = (other, c) => `Hi ${first(other.name)}! It's ${first(st.me.name)} from Full House. We matched for ${c ? c.name : "our course"}. Want to set up our group?`;
const waMsgGroup = (other, c) => `Hi ${first(other.name)}! It's ${first(st.me.name)}, we're in the same ${c ? c.name : ""} group on Full House.`;
const waBtn = (phone, text, label) => phone ? `<a class="btn wa sm" href="${esc(S.waLink(phone, text))}" target="_blank" rel="noopener">${icon("wa", "wa")}${label || "WhatsApp"}</a>` : `<span class="hint">No number yet</span>`;

/* ---------- loading data ---------- */
async function loadBase() {
  const u = uidMe();
  const [p, ph, cs, en, mb, bl] = await Promise.all([
    api.q("profiles", { eq: { id: u } }), api.q("contacts", { eq: { user_id: u } }), api.q("courses", { order: "name" }),
    api.q("enrollments", { eq: { user_id: u } }), api.q("group_members", { eq: { user_id: u } }), api.rpc("blocked_ids")]);
  st.me = p[0] || { id: u, name: "", availability: [], good: [], best: [], goal: 2, pace: 1, meet: 2, grade_scale: 20, show_grades: true };
  st.phone = (ph[0] || {}).phone || "";
  st.courses = cs; st.enroll = en; st.memb = mb; st.blocked = (bl || []).map(r => r.id);
  const mine = myCourseIds();
  if (!mine.includes(st.course)) st.course = mine[0] || null;
}

async function loadCourse() {
  const cid = st.course, me = uidMe();
  if (!cid) { st.cd = null; st.deck = []; return; }
  const [en, gm, gs, sw] = await Promise.all([
    api.q("enrollments", { eq: { course_id: cid } }), api.q("group_members", { eq: { course_id: cid } }),
    api.q("groups", { eq: { course_id: cid } }), api.q("swipes", { eq: { course_id: cid } })]);
  const ids = uniq([...en.map(e => e.user_id), ...gm.map(m => m.user_id)]);
  const [ps, ends] = await Promise.all([api.q("profiles", { in: { id: ids } }), api.q("endorsements", { in: { to_user: ids } })]);
  const P = Object.fromEntries(ps.map(p => [p.id, p]));
  const endN = {}; ends.forEach(e => endN[e.to_user] = (endN[e.to_user] || 0) + 1);
  const inGroup = new Set(gm.map(m => m.user_id)), blocked = new Set(st.blocked);
  const groups = gs.map(g => {
    const ms = gm.filter(m => m.group_id === g.id);
    return { ...g, memberIds: ms.map(m => m.user_id), members: ms.map(m => P[m.user_id]).filter(p => p && !p.banned), size: ms.length + (g.offline_count || 0) };
  }).filter(g => g.memberIds.length);
  const mg = groups.find(g => g.memberIds.includes(me)) || null;
  const seen = new Set(sw.filter(s => mg ? s.as_group === mg.id : (s.from_user === me && !s.as_group)).map(s => s.target_kind + ":" + s.target_id));
  const solo = en.map(e => P[e.user_id]).filter(p => p && p.id !== me && !inGroup.has(p.id) && !p.banned && !blocked.has(p.id) && p.name);
  const pref = (st.enroll.find(e => e.course_id === cid) || {}).pref_size || (course(cid) || {}).default_size || 4;
  st.cd = { cid, groups, mg, solo, seen, endN, pref, P };
  buildDeck();
}
function buildDeck() {
  const d = st.cd, me = st.me, blocked = new Set(st.blocked);
  if (!d) { st.deck = []; return; }
  let items = d.solo.filter(p => !d.seen.has("user:" + p.id)).map(p => ({ kind: "user", id: p.id, p, ...S.score(me, p, d.mg ? d.mg.want : null) }));
  if (!d.mg) items = items.concat(d.groups
    .filter(g => !d.seen.has("group:" + g.id) && g.size < g.target_size && g.members.length && !g.memberIds.some(id => blocked.has(id)))
    .map(g => { const gp = S.groupProfile(g, g.members); return { kind: "group", id: g.id, g, gp, ...S.score(me, gp) }; }));
  st.deck = items.sort((a, b) => b.score - a.score);
}

async function loadInbox() {
  const me = uidMe(), myG = st.memb.map(m => m.group_id);
  const sw = await api.q("swipes");
  const rel = sw.filter(s => s.from_user === me || (s.target_kind === "user" && s.target_id === me) || (s.target_kind === "group" && myG.includes(s.target_id)) || (s.as_group && myG.includes(s.as_group)));
  const cids = uniq(rel.map(s => s.course_id));
  const [gm, gs] = await Promise.all([api.q("group_members", { in: { course_id: cids } }), api.q("groups", { in: { course_id: cids } })]);
  const groupOf = (u, c) => (gm.find(m => m.user_id === u && m.course_id === c) || {}).group_id;
  const G = id => gs.find(g => g.id === id);
  const size = g => gm.filter(m => m.group_id === g.id).length + (g.offline_count || 0);
  const has = f => rel.some(x => Object.entries(f).every(([k, v]) => x[k] === v));
  const incoming = [], keys = new Set();
  rel.filter(s => s.dir === 1 && s.from_user !== me).forEach(s => {
    const c = s.course_id; let it = null;
    if (s.target_kind === "user" && s.target_id === me) {
      if (groupOf(me, c)) return;
      if (!s.as_group) {
        if (groupOf(s.from_user, c) || has({ from_user: me, course_id: c, target_kind: "user", target_id: s.from_user })) return;
        it = { type: "like", c, from: s.from_user };
      } else {
        const g = G(s.as_group);
        if (!g || size(g) >= g.target_size || has({ from_user: me, course_id: c, target_kind: "group", target_id: g.id })) return;
        it = { type: "invite", c, group: g, from: s.from_user };
      }
    } else if (s.target_kind === "group" && myG.includes(s.target_id)) {
      const g = G(s.target_id);
      if (!g || groupOf(s.from_user, c) || size(g) >= g.target_size || has({ as_group: g.id, target_kind: "user", target_id: s.from_user })) return;
      it = { type: "join", c, group: g, from: s.from_user };
    }
    if (!it) return;
    const k = it.type + it.c + it.from + (it.group ? it.group.id : "");
    if (!keys.has(k)) { keys.add(k); incoming.push(it); }
  });
  const outgoing = [];
  rel.filter(s => s.from_user === me && s.dir === 1).forEach(s => {
    const c = s.course_id;
    if (s.target_kind === "user") { if (groupOf(s.target_id, c)) return; outgoing.push({ c, user: s.target_id }); }
    else { const g = G(s.target_id); if (!g || groupOf(me, c) || size(g) >= g.target_size) return; outgoing.push({ c, group: g }); }
  });
  const ids = uniq([...incoming.map(i => i.from), ...outgoing.filter(o => o.user).map(o => o.user), ...gm.filter(m => [...incoming, ...outgoing].some(i => i.group && i.group.id === m.group_id)).map(m => m.user_id)]);
  const ps = await api.q("profiles", { in: { id: ids } });
  const P = Object.fromEntries(ps.map(p => [p.id, p]));
  const withMembers = g => ({ ...g, members: gm.filter(m => m.group_id === g.id).map(m => P[m.user_id]).filter(Boolean), size: size(g) });
  st.inbox = {
    incoming: incoming.filter(i => P[i.from]).map(i => i.group ? { ...i, group: withMembers(i.group) } : i),
    outgoing: outgoing.filter(o => o.group || P[o.user]).map(o => o.group ? { ...o, group: withMembers(o.group) } : o), P
  };
  st.badge = st.inbox.incoming.length;
}

async function loadGroups() {
  const me = uidMe(), gids = st.memb.map(m => m.group_id);
  const [gs, gm, myEnd] = await Promise.all([api.q("groups", { in: { id: gids } }), api.q("group_members", { in: { group_id: gids } }), api.q("endorsements", { eq: { from_user: me } })]);
  const ids = uniq(gm.map(m => m.user_id));
  const [ps, phones] = await Promise.all([api.q("profiles", { in: { id: ids } }), api.q("contacts", { in: { user_id: ids } })]);
  const P = Object.fromEntries(ps.map(p => [p.id, p])), PH = Object.fromEntries(phones.map(c => [c.user_id, c.phone]));
  st.groups = gs.map(g => ({ ...g, members: gm.filter(m => m.group_id === g.id).sort((a, b) => a.joined_at > b.joined_at ? 1 : -1).map(m => P[m.user_id]).filter(Boolean), PH, size: gm.filter(m => m.group_id === g.id).length + (g.offline_count || 0) }))
    .sort((a, b) => ((course(a.course_id) || {}).name || "").localeCompare((course(b.course_id) || {}).name || ""));
  st.myEnd = new Set(myEnd.map(e => e.to_user + ":" + e.course_id));
}

async function loadAdmin() {
  const [cs, vs, rs, banned] = await Promise.all([api.q("courses", { eq: { status: "pending" } }), api.q("verifications", { eq: { status: "pending" } }), api.q("reports", { eq: { resolved: false } }), api.q("profiles", { eq: { banned: true } })]);
  const ids = uniq([...cs.map(c => c.created_by), ...vs.map(v => v.user_id), ...rs.flatMap(r => [r.reporter, r.reported])].filter(Boolean));
  const ps = await api.q("profiles", { in: { id: ids } });
  const P = Object.fromEntries(ps.map(p => [p.id, p]));
  for (const v of vs) { v.url = v.path ? await api.signed("transcripts", v.path).catch(() => null) : null; }
  st.adminData = { cs, vs, rs, banned, P };
}

/* ---------- navigation ---------- */
async function openTab(t) {
  st.tab = t; closeLayer(); window.scrollTo(0, 0);
  st.loading = true; render();
  await run(async () => {
    if (t === "swipe") await loadCourse();
    if (t === "requests") await loadInbox();
    if (t === "groups") await loadGroups();
    if (t === "admin") await loadAdmin();
  });
  st.loading = false; render();
  if (t !== "requests") run(async () => { await loadInbox(); renderNav(); });
}

/* ---------- screens ---------- */
const PROBS = [
  ["New here, and you know nobody", "First week at uni and everyone seems to have their people already. You have no idea who's serious, who shows up, or who does their part.", "scratch"],
  ["The groups formed without you", "By the time you look around, groups are already made: friends from school, people from the same residence. You get whoever is left.", "soldout"],
  ["Always one person short", "Your group of three needs a fourth, again. You don't know anyone in the class, so you pick a random name from the list and hope.", "short"],
  ["One weak link, one bad grade", "You did your part. Someone else didn't. The whole group gets the same grade, and there's nothing you can do about it.", "dice"]
];
const HOW = [
  ["Tell us how you work", "Your grade goal, pace, free time, grades and what you're good at. It takes two minutes.", "form"],
  ["Swipe on people and groups", "See solo classmates and groups with open spots, ranked by how well you'd work together.", "swipe"],
  ["Match, then say hi", "When it's mutual, you're a group. One tap opens WhatsApp with a message ready to send.", "match"]
];
/* the slot machine on the landing page: luck vs Full House */
const REEL_GOOD = [["Maria Santos", "Top grade goal · free Tue & Wed", "u1"], ["Lucas Moreau", "Writes the report · same goal", "u4"], ["Daniel Okafor", "Data & Excel · never late", "u6"]];
const REEL_BAD = [["Ghost", "No reply since week 1", "x1"], ["Tom", "Never free when you are", "x2"], ["Emma", "Just wants to pass", "x3"], ["Jake", "Starts the night before", "x4"], ["Rui", "Vanishes before presentations", "x5"], ["Sara", "Different goal, different pace", "x6"]];
const tile = ([n, t, id], good) => `<div class="tile"><img class="dith" src="${GM.dither.orb(id, 128, 96, 2, n === "?" ? "?" : S.initials(n), true)}" alt=""><b>${esc(n === "?" ? "Teammate" : first(n))}</b><small class="${good === undefined ? "" : good ? "ok" : "bad"}">${esc(t)}</small></div>`;
function slotMachine() {
  return `<div class="slotm" id="slotm"><div class="sm-head"><span>Statistics I · group of 3</span><span id="sm-mode">Pick how to form it</span></div>
    <div class="reels">${[0, 1, 2].map(i => `<div class="reel"><div class="strip">${tile(["?", "Who will you get?", "q" + i])}</div></div>`).join("")}</div>
    <div class="sm-res" id="sm-res" aria-live="polite"><b>Team fit <span id="sm-fit">?</span></b><small id="sm-msg">Leave it to luck, or let Full House pick.</small></div>
    <div class="sm-btns"><button class="btn ghost" data-a="spin" data-x="luck">${icon("dice")}Leave it to luck</button><button class="btn" data-a="spin" data-x="match">${icon("check")}Use Full House</button></div></div>`;
}
let spinning = false;
function spin(mode) {
  const box = $("#slotm"); if (!box || spinning) return;
  spinning = true; box.querySelectorAll(".sm-btns .btn").forEach(b => b.disabled = true);
  const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  let pick;
  if (mode === "match") pick = REEL_GOOD.map(x => [x, true]);
  else { const bad = shuffle(REEL_BAD), good = shuffle(REEL_GOOD); pick = shuffle([[bad[0], false], [bad[1], false], Math.random() < .5 ? [good[0], true] : [bad[2], false]]); }
  $("#sm-mode").textContent = mode === "match" ? "Full House" : "Luck";
  $("#sm-fit").textContent = "…"; $("#sm-msg").textContent = "Spinning…"; box.classList.remove("win", "lose");
  const reels = box.querySelectorAll(".reel"), H = reels[0].clientHeight;
  reels.forEach((r, i) => {
    const st = r.querySelector(".strip"), cur = st.lastElementChild.outerHTML;
    const filler = shuffle([...REEL_BAD, ...REEL_GOOD]).slice(0, 8).map(x => tile(x, REEL_GOOD.includes(x)));
    st.style.transition = "none"; st.style.transform = "translateY(0)";
    st.innerHTML = cur + filler.join("") + tile(pick[i][0], pick[i][1]);
    void st.offsetHeight;
    st.style.transition = `transform ${1.1 + i * .35}s cubic-bezier(.15,.8,.25,1)`;
    st.style.transform = `translateY(-${(st.children.length - 1) * H}px)`;
  });
  setTimeout(() => {
    const bad = pick.filter(p => !p[1]).length, fit = mode === "match" ? 91 + (Math.random() * 6 | 0) : 24 + (Math.random() * 22 | 0) + (bad < 2 ? 12 : 0);
    let n = 0; const el = $("#sm-fit"), t0 = performance.now();
    const step = now => { n = Math.round(fit * Math.min(1, (now - t0) / 700)); if (el) el.textContent = n + "%"; if (n < fit) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    $("#sm-msg").textContent = mode === "match" ? "Same goals, shared free time, the skills you need. No luck needed." : `${bad} red flag${bad === 1 ? "" : "s"}. That's the lottery.`;
    box.classList.add(mode === "match" ? "win" : "lose");
    if (mode === "match") { const r = box.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height * .45, 36); }
    spinning = false; box.querySelectorAll(".sm-btns .btn").forEach(b => b.disabled = false);
  }, 1100 + 2 * 350 + 150);
}
function welcome() {
  const sent = st.sentTo;
  const form = sent ? `<div class="card"><b>Check your inbox</b><p class="hint" style="margin:4px 0 12px">We sent a sign-in link to <b>${esc(sent)}</b>. Open it on this device, or enter the 6-digit code.</p>
      <form data-form="code" class="frow"><input id="code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="6-digit code" maxlength="6" aria-label="Code from the email"><button class="btn">Sign in</button></form>
      <button class="btn ghost sm" data-a="email-reset">Use a different email</button></div>`
    : `<form data-form="signin"><div class="frow"><input id="email" type="email" autocomplete="email" placeholder="you@university.edu" required aria-label="University email"><button class="btn">Get started ${icon("arrow")}</button></div></form>
      <p class="hint">${api.demo ? "Demo mode: any email works, nothing is sent, and the other students are sample data." : "Sign in with your university email. No password needed."}</p>`;
  const tiles = (list, sm) => list.map(([t, d, a]) => `<div><div class="fp"><img class="dith" src="${GM.dither.art(a)}" alt=""></div><div class="ft"><b>${t}</b><p>${d}</p></div></div>`).join("");
  return `<div class="landing"><div class="lgrid"><div>
    <span class="pill"><i></i>For university group projects</span>
    <h1 class="display">Stop leaving your grade to <em>luck.</em></h1>
    <p class="lead">Full House finds the classmates and groups who share your goals, your schedule and your standards. No luck needed.</p>
    <div class="signin">${form}</div></div>
    ${slotMachine()}</div>
    <section class="sect" aria-labelledby="why-h">
      <h2 class="big" id="why-h">Group projects shouldn't be a lottery.</h2>
      <p class="sl">Every semester it's the same story. If any of these sound familiar, Full House is for you.</p>
      <div class="feats probs">${tiles(PROBS)}</div>
    </section>
    <section class="sect" aria-labelledby="how-h">
      <h2 class="big" id="how-h">We don't gamble. We match.</h2>
      <p class="sl">No more guessing from a class list. You see who people are, how they work and what they're aiming for before you team up.</p>
      <div class="feats">${tiles(HOW)}</div>
    </section>
    <section class="closer">
      <h2>Your grade should depend on your work. Not on who you sat next to.</h2>
      <p>Free for students. Sign up with your university email.</p>
      <button class="btn light" data-a="start">Find my group ${icon("arrow")}</button>
    </section></div>`;
}

function statusCard(c) {
  const d = st.cd, mg = d && d.mg;
  const seg = `<div class="seg" role="group" aria-label="Your situation"><button class="${mg ? "" : "on"}" data-a="mode" data-x="solo">I need a group</button><button class="${mg ? "on" : ""}" data-a="mode" data-x="group">My group needs people</button></div>`;
  if (!mg) return seg + `<div class="status"><div class="grow"><b>Looking for a group</b><small>Ideal size: ${d.pref} people · swipe on groups or on people to start one</small></div><button class="edit" data-a="pref">Edit</button></div>`;
  const others = mg.members.filter(m => m.id !== uidMe());
  const fs = [...mg.members.map(m => portrait(m)), ...Array(mg.offline_count).fill(S.friendAv)];
  const dots = Array.from({ length: Math.min(mg.target_size, 6) }, (_, i) => fs[i] ? `<span class="f">${fs[i]}</span>` : "<span></span>").join("");
  const names = [...others.map(m => first(m.name)), ...(mg.offline_count ? [plural(mg.offline_count, "friend")] : [])];
  const need = mg.target_size - mg.size;
  return seg + `<div class="status"><div class="grow"><b>${esc(mg.name || "Your group")} · ${mg.size}/${mg.target_size}</b><small>${esc(names.length ? "You + " + names.join(", ") : "Just you so far")} · ${need > 0 ? "needs " + need + " more" : "full house"}${mg.want.length ? " · wants " + esc(mg.want.join(", ")) : ""}</small></div><div class="slots">${dots}</div><button class="edit" data-a="team">Edit</button></div>`;
}
const stamps = `<div class="stamp yes">Interested</div><div class="stamp no">Skip</div>`;
const whyRow = it => it.why.length ? `<div class="why">${it.why.slice(0, 2).map(([k, t]) => `<span class="${k}">${esc(t)}</span>`).join("")}</div>` : "";
function swCard(it, back) {
  const top = back ? `aria-hidden="true"` : `id="top"`;
  const d = st.cd;
  if (it.kind === "group") {
    const g = it.g, need = g.target_size - g.size;
    return `<div class="sw ${back ? "back" : ""}" ${top}><div class="pic">${crew(g, 1)}<div class="kind">Group · ${plural(need, "open spot")}</div><div class="fit">${it.score}%<i> match</i></div>${stamps}</div>
      <div class="info"><div class="nmrow"><h3>${esc(g.name || "Group of " + g.size)}<small>${esc(g.members.map(m => first(m.name)).join(", "))}${g.offline_count ? " + " + plural(g.offline_count, "friend") : ""} · ${g.size} of ${g.target_size}</small></h3><button class="ib" data-a="info" data-x="group:${g.id}" aria-label="More about this group">${icon("info")}</button></div>
      ${gradesRow({ isGroupCard: 1, shownNorm: it.gp.shownNorm }, st.me.grade_scale)}
      ${g.want.length ? `<div class="want">Looking for <b>${esc(g.want.join(", "))}</b></div>` : ""}${whyRow(it)}${g.bio ? `<p class="bio">${esc(g.bio)}</p>` : ""}</div></div>`;
  }
  const p = it.p;
  return `<div class="sw ${back ? "back" : ""}" ${top}><div class="pic">${portrait(p, { big: 1 })}<div class="kind">Looking for a group</div><div class="fit">${it.score}%<i> match</i></div>${stamps}</div>
    <div class="info"><div class="nmrow"><h3>${esc(p.name)}<small>${esc([p.degree, p.year].filter(Boolean).join(" · "))}</small></h3><button class="ib" data-a="info" data-x="user:${p.id}" aria-label="More about ${esc(first(p.name))}">${icon("info")}</button></div>
    ${gradesRow(p)}${whyRow(it)}${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ""}
    ${(p.good || []).length ? `<div class="good">Good at <b>${esc(p.good.join(", "))}</b></div>` : ""}${endoLine(d.endN[p.id])}</div></div>`;
}
function swipeScreen() {
  const ids = myCourseIds();
  if (!ids.length) return `<h1>Pick your courses</h1><p class="sub">Add the courses where you need a project group. Then you can start swiping.</p>
    <div class="empty"><b>No courses yet</b>Find your course or suggest a new one.<div class="acts" style="justify-content:center"><button class="btn" data-a="courses">Add a course</button></div></div>`;
  const c = course(st.course), d = st.cd;
  const chips = ids.map(id => `<button class="chip ${id === st.course ? "on" : ""}" data-a="course" data-x="${id}">${esc(course(id).name)}</button>`).join("") + `<button class="chip add" data-a="courses">+ Course</button>`;
  if (!d || st.loading) return `<div class="chips">${chips}</div><div class="spin" role="status" aria-label="Loading"></div>`;
  const full = d.mg && d.mg.size >= d.mg.target_size;
  let stack;
  if (full) stack = `<div class="empty" style="height:100%;display:grid;place-content:center"><b>Full house!</b>Your group is complete for ${esc(c.name)}.<div class="acts" style="justify-content:center"><button class="btn" data-a="tab" data-x="groups">Message your group</button></div></div>`;
  else if (!st.deck.length) stack = `<div class="empty" style="height:100%;display:grid;place-content:center;gap:6px"><b>That's everyone for now</b>New people join all the time. Check back later, or share the app with your class.${d.seen.size ? `<div class="acts" style="justify-content:center"><button class="btn ghost" data-a="again">See the ones I skipped</button></div>` : ""}</div>`;
  else stack = (st.deck[1] ? swCard(st.deck[1], 1) : "") + swCard(st.deck[0]);
  const off = full || !st.deck.length, canUndo = st.lastPass && st.lastPass.cid === st.course;
  return `<div class="disc"><div class="chips">${chips}</div>${statusCard(c)}${dueLine(c)}
    <div class="deck">${stack}</div>
    <div class="ctl"><button class="rb s" data-a="undo" aria-label="Undo last skip" ${canUndo ? "" : "disabled"}>${icon("undo")}</button>
      <button class="rb no" data-a="sw" data-x="-1" aria-label="Skip" ${off ? "disabled" : ""}>${icon("x")}</button>
      <button class="rb yes" data-a="sw" data-x="1" aria-label="Interested" ${off ? "disabled" : ""}>${icon("check")}</button>
      <button class="rb s" data-a="info" data-x="${off ? "" : st.deck[0].kind + ":" + st.deck[0].id}" aria-label="See full profile" ${off ? "disabled" : ""}>${icon("info")}</button></div>
    <p class="keys"><kbd>←</kbd> skip &nbsp; <kbd>→</kbd> interested</p</div></div>`;
}

function requestsScreen() {
  if (!st.inbox || st.loading) return `<h1>Requests</h1><div class="spin"></div>`;
  const { incoming, outgoing, P } = st.inbox;
  const cname = c => esc((course(c) || {}).name || "");
  const who = i => {
    if (i.type === "invite") { const g = i.group; return `${crew(g)}<div class="nm grow">${esc(g.name || "A group")}<small>Invites you to join · ${cname(i.c)} · ${g.size}/${g.target_size}</small></div>`; }
    const p = P[i.from];
    return `<div class="av">${portrait(p)}</div><div class="nm grow">${esc(p.name)}<small>${i.type === "join" ? "Wants to join your group" : "Wants to team up"} · ${cname(i.c)}</small></div>`;
  };
  const inc = incoming.map((i, n) => `<div class="card"><div class="row">${who(i)}</div>
    ${i.type === "invite" ? (i.group.want.length ? `<div class="want" style="margin-top:10px">Looking for <b>${esc(i.group.want.join(", "))}</b></div>` : "") : `<div style="margin-top:10px">${gradesRow(P[i.from])}</div>`}
    <div class="acts"><button class="btn" data-a="acc" data-x="${n}">${i.type === "invite" ? "Join group" : "Accept"}</button><button class="btn ghost" data-a="dec" data-x="${n}">Decline</button><button class="btn ghost" data-a="info" data-x="${i.type === "invite" ? "group:" + i.group.id : "user:" + i.from}" data-c="${i.c}">Profile</button></div></div>`).join("");
  const out = outgoing.map(o => `<div class="card row">${o.group ? `${crew(o.group)}<div class="nm grow">${esc(o.group.name || "A group")}<small>${cname(o.c)}</small></div>` : `<div class="av">${portrait(P[o.user])}</div><div class="nm grow">${esc(P[o.user].name)}<small>${cname(o.c)}</small></div>`}<span class="hint">Waiting…</span></div>`).join("");
  return `<h1>Requests</h1>
    <h2>Incoming</h2>${inc || '<div class="empty">No incoming requests.</div>'}
    <h2>Sent</h2>${out || '<div class="empty">Nobody you\'re waiting on.</div>'}`;
}

function groupsScreen() {
  if (!st.groups || st.loading) return `<h1>Your groups</h1><div class="spin"></div>`;
  if (!st.groups.length) return `<h1>Your groups</h1><div class="empty"><b>No groups yet</b>When you match with someone, your group shows up here with a WhatsApp button for everyone.<div class="acts" style="justify-content:center"><button class="btn" data-a="tab" data-x="swipe">Start swiping</button></div></div>`;
  const me = uidMe();
  return `<h1>Your groups</h1>` + st.groups.map(g => {
    const c = course(g.course_id) || { name: "" }, need = g.target_size - g.size;
    const mem = g.members.map(m => `<div class="mem"><div class="av">${portrait(m)}</div><div class="nm grow">${esc(m.id === me ? m.name + " (you)" : m.name)}${m.id === g.captain_id ? '<span class="tag">Captain</span>' : ""}<small>${esc([m.degree, m.year].filter(Boolean).join(" · "))}</small></div>
      ${m.id === me ? "" : `<button class="endo-btn ${st.myEnd.has(m.id + ":" + g.course_id) ? "on" : ""}" data-a="endorse" data-x="${m.id}" data-c="${g.course_id}" aria-label="Would work with ${esc(first(m.name))} again">${icon("thumb")}</button>${waBtn(g.PH[m.id], waMsgGroup(m, c))}`}</div>`).join("");
    const off = g.offline_count ? `<div class="mem"><div class="av">${S.friendAv}</div><div class="nm grow">${plural(g.offline_count, "friend")} not on the app<small>Counted in the group size</small></div></div>` : "";
    return `<div class="card"><div class="row"><div class="grow"><h3 style="font-size:16px">${esc(c.name)}</h3><span class="hint">${esc(g.name || "")}${g.name ? " · " : ""}${g.size}/${g.target_size} people${need > 0 ? " · needs " + need + " more" : " · full house"}</span></div><button class="btn ghost sm" data-a="team" data-c="${g.course_id}">Edit</button></div>
      ${dueLine(c)}
      ${g.whatsapp_link ? `<div class="acts"><a class="btn wa full" href="${esc(g.whatsapp_link)}" target="_blank" rel="noopener">${icon("wa", "wa")}Open group chat on WhatsApp</a></div>` : ""}
      <div style="margin-top:8px">${mem}${off}</div>
      <p class="hint" style="margin:8px 0 0">Use ${"the thumbs-up"} to mark teammates you'd work with again. It shows on their profile.</p>
      ${need > 0 ? `<div class="acts"><button class="btn ghost full" data-a="find" data-c="${g.course_id}">Find ${need} more</button></div>` : ""}</div>`;
  }).join("");
}

function meScreen() {
  const m = st.me;
  return `<div class="me-pic" style="margin-top:8px"><span class="av xl">${portrait(m, { big: 1, w: 152, h: 152, px: 2 })}</span><div class="grow"><h1 style="margin:0">${esc(m.name)}</h1><span class="hint">${esc([m.degree, m.year].filter(Boolean).join(" · "))}</span></div></div>
    ${m.bio ? `<p class="bio" style="margin-top:14px">${esc(m.bio)}</p>` : ""}
    <h2>Grades</h2>${gradesRow(m)}${m.show_grades === false ? `<p class="hint">Hidden from your card. Only you see them.</p>` : ""}
    <h2>Good at</h2><p style="margin:0">${esc((m.good || []).join(", ") || "Nothing added yet")}</p>
    <h2>How I work</h2><dl class="kv"><dt>Goal</dt><dd>${S.GOALS[m.goal][0]}</dd><dt>Pace</dt><dd>${S.PACE[m.pace][0]}</dd><dt>Meet</dt><dd>${S.MEET[m.meet]}</dd><dt>WhatsApp</dt><dd>${esc(st.phone)} <span class="hint">(only your group sees it)</span></dd></dl>
    <h2>When I'm free</h2>${availGrid(m.availability)}
    <div class="acts" style="margin-top:22px"><button class="btn" data-a="edit">Edit profile</button><button class="btn ghost" data-a="courses">My courses</button>${m.is_admin ? `<button class="btn ghost" data-a="tab" data-x="admin">Admin</button>` : ""}</div>
    ${st.blocked.length ? `<div class="acts"><button class="btn ghost sm" data-a="blocked">Blocked people (${st.blocked.length})</button></div>` : ""}
    <div class="acts" style="margin-top:28px"><button class="btn ghost" data-a="signout">Sign out</button><button class="btn danger" data-a="delete">Delete my account</button></div>
    <p class="note">${api.demo ? "Demo mode: the other students are made up and everything stays on this device." : "Signed in as " + esc(st.user.email)}</p>`;
}

function adminScreen() {
  const a = st.adminData;
  if (!a || st.loading) return `<h1>Admin</h1><div class="spin"></div>`;
  const P = a.P, nm = id => esc((P[id] || {}).name || "Someone");
  const cs = a.cs.map(c => `<div class="card"><b>${esc(c.name)}</b>${c.code ? ` <span class="hint">${esc(c.code)}</span>` : ""}<div class="hint">Groups of ${c.default_size}${c.deadline ? " · closes " + esc(c.deadline) : ""} · suggested by ${nm(c.created_by)}</div>
    <div class="acts"><button class="btn sm" data-a="adm-course" data-x="${c.id}" data-v="approved">Approve</button><button class="btn ghost sm" data-a="adm-course" data-x="${c.id}" data-v="rejected">Reject</button></div></div>`).join("");
  const vs = a.vs.map(v => { const p = P[v.user_id] || {}; return `<div class="card"><div class="row"><div class="av">${portrait(p)}</div><div class="nm grow">${esc(p.name)}<small>Claims: ${p.avg_grade != null ? esc(S.gradeTxt(p.avg_grade, p.grade_scale)) : "no average"}${(p.best || []).filter(b => b[0]).map(b => " · " + esc(b[1]) + " in " + esc(b[0])).join("")}</small></div></div>
    ${v.url ? `<img class="proof" src="${esc(v.url)}" alt="Grade screenshot from ${esc(p.name)}">` : `<p class="hint">Screenshot not available.</p>`}
    <p class="hint">Check the name and grades match. The screenshot is deleted after you decide.</p>
    <div class="acts"><button class="btn sm" data-a="adm-verify" data-x="${v.user_id}" data-v="1">✓ Grades match</button><button class="btn ghost sm" data-a="adm-verify" data-x="${v.user_id}" data-v="0">Reject</button></div></div>`; }).join("");
  const rs = a.rs.map(r => { const p = P[r.reported] || {}; return `<div class="card"><div class="row"><div class="av">${portrait(p)}</div><div class="nm grow">${esc(p.name || "Deleted user")}<small>Reported by ${nm(r.reporter)}</small></div></div>
    <p style="margin:10px 0 0">"${esc(r.reason)}"</p>${p.bio ? `<p class="hint">Their bio: ${esc(p.bio)}</p>` : ""}
    <div class="acts"><button class="btn sm" data-a="adm-ban" data-x="${r.reported}" data-v="1" data-r="${r.id}">Ban user</button><button class="btn ghost sm" data-a="adm-dismiss" data-x="${r.id}">Dismiss</button></div></div>`; }).join("");
  const bn = a.banned.map(p => `<div class="card row"><div class="av">${portrait(p)}</div><div class="nm grow">${esc(p.name)}</div><button class="btn ghost sm" data-a="adm-ban" data-x="${p.id}" data-v="0">Unban</button></div>`).join("");
  return `<div class="row"><h1 class="grow">Admin</h1><button class="btn ghost sm" data-a="tab" data-x="me">Done</button></div>
    <h2>Courses to approve <span class="badge">${a.cs.length}</span></h2>${cs || '<div class="empty">Nothing waiting.</div>'}
    <div class="acts"><button class="btn ghost sm" data-a="courses">Add a course yourself</button></div>
    <h2>Grade checks <span class="badge">${a.vs.length}</span></h2>${vs || '<div class="empty">Nothing waiting.</div>'}
    <h2>Reports <span class="badge">${a.rs.length}</span></h2>${rs || '<div class="empty">No open reports.</div>'}
    ${bn ? `<h2>Banned</h2>${bn}` : ""}`;
}

/* ---------- profile setup (first time and edit) ---------- */
const STEPS = ["Deal yourself in", "Where do we reach you?", "What are you playing for?", "How do you play?", "When are you at the table?", "Show your hand"];
const SHORT = ["You", "WhatsApp", "Goal", "Style", "Free time", "Hand"];
const SUITS = ["♣", "♦", "♥", "♠"];
const GOALCHIP = [["Pass", "#e9e5da", "#5b5f5a"], ["Solid", "#c8283c", "#fff"], ["High", "#0d7a4c", "#fff"], ["Top", "#1d1f1c", "#e6bf4a"]];
function beginSetup(firstTime) {
  const m = st.me;
  st.d = {
    name: m.name || "", degree: m.degree || "", year: m.year || "1st year", bio: m.bio || "", goal: m.goal ?? 2, pace: m.pace ?? 1, meet: m.meet ?? 2,
    availability: [...(m.availability || [])], good: [...(m.good || [])], avg_grade: m.avg_grade ?? "", grade_scale: m.grade_scale || 20,
    best: [0, 1, 2].map(i => (m.best || [])[i] || ["", ""]), show_grades: m.show_grades !== false, avatar: m.avatar || S.randomAvatar(), photo_url: m.photo_url || null, phone: st.phone || ""
  };
  st.step = 0; st.setupMode = firstTime ? "first" : "edit"; st.tab = "setup";
  run(async () => { st.verif = (await api.q("verifications", { eq: { user_id: uidMe() } }))[0] || null; if (st.step === 5) render(); });
  render();
}
/* the live "player card" that fills in while you answer */
function playerCard() {
  const d = st.d, ini = S.initials(d.name || "?"), suit = SUITS[d.goal] || "♠";
  const a = String(d.avg_grade).trim();
  const rows = [["Playing for", S.GOALS[d.goal][0]], ["Style", S.PACE[d.pace][0] + " · " + S.MEET[d.meet].toLowerCase()],
    ["Hand", d.good.slice(0, 3).join(", ") || "—"], ["Grades", a && !isNaN(+a.replace(",", ".")) ? S.gradeTxt(+a.replace(",", "."), d.grade_scale) : "—"]];
  const free = S.DAYS.map(dd => `<i class="${S.TIMES.some((_, ti) => d.availability.includes(dd + "-" + ti)) ? "on" : ""}" title="${dd}">${dd === "Weekend" ? "S" : dd[0]}</i>`).join("");
  return `<div class="pcard ${d.goal >= 2 ? "red" : ""}" id="pcard" aria-label="Preview of your card">
    <div class="pc-c tl"><b>${esc(ini)}</b><span>${suit}</span></div><div class="pc-c br"><b>${esc(ini)}</b><span>${suit}</span></div>
    <div class="pc-pic">${portrait({ id: uidMe(), name: d.name, photo_url: d.photo_url }, { big: 1, w: 240, h: 170, px: 2 })}</div>
    <div class="pc-name">${esc(d.name || "Your name")}</div>
    <div class="pc-sub">${esc([d.degree || "Your degree", d.year].join(" · "))}</div>
    <dl class="pc-rows">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    <div class="pc-free">${free}</div></div>`;
}
const refreshCard = () => { const el = $("#pcard"); if (el) el.outerHTML = playerCard(); };
function setupScreen() {
  const d = st.d, s = st.step;
  let body = "", sub = "";
  if (s === 0) {
    sub = "This is the card classmates see when they swipe. Make it look like you.";
    body = `<div class="upl"><span class="av xl">${portrait({ id: uidMe(), name: d.name, photo_url: d.photo_url }, { big: 1, w: 152, h: 152, px: 2 })}</span>
      <div class="grow"><b>${d.photo_url ? "Looking good" : "Add a photo"}</b><p class="hint" style="margin:2px 0 10px">Optional. Photos get the same green pixel look. Without one, you're your own lottery ball.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn ghost sm filebtn">${d.photo_url ? "Change photo" : "Upload photo"}<input type="file" accept="image/*" id="photo-in" aria-label="Upload a photo"></label>
      ${d.photo_url ? `<button class="btn ghost sm" data-a="photo-remove">Remove</button>` : ""}</div></div></div>
      <label class="f" for="f-name">Full name</label><input id="f-name" type="text" data-f="name" value="${esc(d.name)}" autocomplete="name" maxlength="40" placeholder="e.g. Maria Santos">
      <div class="two"><div><label class="f" for="f-degree">Degree</label><input id="f-degree" type="text" data-f="degree" value="${esc(d.degree)}" placeholder="e.g. Economics" maxlength="50"></div>
      <div><label class="f" for="f-year">Year</label><select id="f-year" data-f="year">${S.YEARS.map(y => `<option ${y === d.year ? "selected" : ""}>${y}</option>`).join("")}</select></div></div>`;
  }
  if (s === 1) {
    sub = "When you match, your teammate taps one button and WhatsApp opens with this, ready to send:";
    body = `<div class="wa-prev" aria-hidden="true"><div class="wa-top">${icon("wa", "wa")}<b>Maria Santos</b><span>online</span></div>
      <div class="bubble">Hi ${esc(first(d.name) === "Someone" ? "there" : first(d.name))}! It's Maria from Full House. We matched for Statistics I. Want to set up our group?<span class="t">14:02</span></div></div>
      <label class="f" for="f-phone">Your WhatsApp number, with country code</label><input id="f-phone" type="tel" data-f="phone" value="${esc(d.phone)}" placeholder="+351 912 345 678" autocomplete="tel">
      <p class="hint lockline">${icon("lock")}Only people in a group with you can see it. Never shown on your card.</p>`;
  }
  if (s === 2) {
    sub = "Be honest. You get matched with people who want the same thing.";
    body = `<div class="gchips" role="radiogroup" aria-label="Grade goal">${S.GOALS.map((g, i) => { const [lab, bg, fg] = GOALCHIP[i]; return `<button class="gchip ${d.goal === i ? "on" : ""}" role="radio" aria-checked="${d.goal === i}" data-a="set" data-k="goal" data-x="${i}">
      <span class="coin" style="--c:${bg};--f:${fg}"><span>${lab}</span></span><b>${g[0]}</b><small>${g[1]}</small></button>`; }).join("")}</div>`;
  }
  if (s === 3) {
    sub = "Your rhythm, and how you like to meet.";
    const PC = [["E", "♠"], ["S", "♦"], ["L", "♣"]];
    body = `<div class="pcards" role="radiogroup" aria-label="Work pace">${S.PACE.map((g, i) => `<button class="pc ${d.pace === i ? "on" : ""} ${i === 1 ? "red" : ""}" role="radio" aria-checked="${d.pace === i}" data-a="set" data-k="pace" data-x="${i}">
      <span class="k tl">${PC[i][0]}<i>${PC[i][1]}</i></span><span class="big">${PC[i][1]}</span><b>${g[0]}</b><small>${g[1]}</small><span class="k br">${PC[i][0]}<i>${PC[i][1]}</i></span></button>`).join("")}</div>
      <label class="f">Meetings</label><div class="seg three">${S.MEET.map((g, i) => `<button class="${d.meet === i ? "on" : ""}" data-a="set" data-k="meet" data-x="${i}">${g}</button>`).join("")}</div>
      <label class="f" for="f-bio">One line about you <span class="hint">(on your card)</span></label><textarea id="f-bio" data-f="bio" maxlength="160" placeholder="e.g. I make the slides look good and I'm never late">${esc(d.bio)}</textarea>`;
  }
  if (s === 4) {
    sub = "Tap the slots where you could usually meet. Each one gets a chip.";
    body = availGrid(d.availability, null, true) + `<p class="hint" style="margin-top:10px">${plural(d.availability.length, "slot")} picked. More slots, more matches.</p>`;
  }
  if (s === 5) {
    sub = "Optional, but it helps. Verified grades get a badge.";
    const v = st.verif, verified = st.me.grades_verified;
    body = `<div class="score-card"><label class="f" for="f-avg" style="margin-top:0">Average grade</label>
      <div class="frow"><input id="f-avg" type="text" inputmode="decimal" data-f="avg_grade" placeholder="e.g. 15.5" value="${esc(d.avg_grade)}"><select class="narrow" data-f="grade_scale" aria-label="Grading scale">${S.SCALES.map(x => `<option value="${x}" ${+d.grade_scale === x ? "selected" : ""}>${x === 4 ? "/ 4 GPA" : "/ " + x}</option>`).join("")}</select></div>
      <label class="f">Best subjects</label>
      ${d.best.map((b, i) => `<div class="frow"><input type="text" data-bi="${i}" data-bk="0" placeholder="Subject" value="${esc(b[0])}" aria-label="Subject ${i + 1}" maxlength="40"><input type="text" class="narrow" data-bi="${i}" data-bk="1" placeholder="Grade" value="${esc(b[1])}" aria-label="Grade ${i + 1}" maxlength="8"></div>`).join("")}
      <label class="check"><input type="checkbox" data-f="show_grades" ${d.show_grades ? "checked" : ""}> Show my grades on my card</label></div>
      <div class="verify"><div class="seal">${icon("shield")}</div><div class="grow"><b>${verified ? "Your grades are verified" : "Get the Verified badge"}</b>
        <p class="hint" style="margin:2px 0 10px">${verified ? "Changing your grades removes the badge until you're checked again." : v && v.status === "pending" ? "Thanks! Your screenshot is waiting to be checked." : v && v.status === "rejected" ? "Your last screenshot didn't match. You can try again." : "Upload a screenshot of your official grades. We check it, give you the badge, then delete the screenshot."}</p>
        ${verified || (v && v.status === "pending") ? "" : `<label class="btn ghost sm filebtn">Upload screenshot<input type="file" accept="image/*" id="ver-in" aria-label="Upload grade screenshot"></label>`}</div></div>
      <label class="f" for="f-good">What are you good at?</label>
      <form data-form="good" class="frow"><input id="f-good" type="text" placeholder="e.g. Excel, public speaking" maxlength="30"><button class="btn narrow">Add</button></form>
      <div class="chips wrap">${d.good.map(g => `<button class="chip on" data-a="good-rm" data-x="${esc(g)}">${esc(g)} ✕</button>`).join("")}${S.SKILLS.filter(x => !S.lc(d.good).includes(x.toLowerCase())).map(x => `<button class="chip" data-a="good-add" data-x="${esc(x)}">+ ${esc(x)}</button>`).join("")}</div>`;
  }
  const steps = `<div class="csteps" role="list">${STEPS.map((t, i) => `<button role="listitem" class="cs ${i < s ? "done" : i === s ? "cur" : ""}" ${i < s ? `data-a="goto" data-x="${i}"` : "disabled"} aria-label="Step ${i + 1}: ${SHORT[i]}${i < s ? ", done" : ""}"><span class="coin"><span>${i < s ? "✓" : i + 1}</span></span><small>${SHORT[i]}</small></button>`).join("")}</div>`;
  const last = s === STEPS.length - 1;
  return `<div class="setup"><aside class="setup-card">${playerCard()}<p class="hint" style="text-align:center;margin-top:12px">Your card, live</p></aside>
    <div class="setup-main">${steps}<h1 class="st-title">${STEPS[s]}</h1><p class="sub">${sub}</p>${body}
    <div class="foot">${s ? `<button class="btn ghost" data-a="back">Back</button>` : st.setupMode === "edit" ? `<button class="btn ghost" data-a="tab" data-x="me">Cancel</button>` : ""}<button class="btn wide" data-a="next">${last ? (st.setupMode === "edit" ? "Save my card" : "Shuffle up & deal") : "Next"} ${icon("arrow")}</button></div></div></div>`;
}
function addGood(v) { v = String(v || "").trim().slice(0, 30); if (v && !S.lc(st.d.good).includes(v.toLowerCase()) && st.d.good.length < 10) st.d.good.push(v); }
async function setupNext() {
  const d = st.d, s = st.step;
  if (s === 0 && d.name.trim().length < 2) return toast("Add your name");
  if (s === 1) { const n = S.phoneDigits(d.phone); if (n.length < 8 || n.length > 15) return toast("Add your WhatsApp number with country code, e.g. +351 912 345 678"); }
  if (s === 4 && !d.availability.length) return toast("Pick at least one time you're free");
  if (s < STEPS.length - 1) { st.step++; window.scrollTo(0, 0); return render(); }
  const a = String(d.avg_grade).trim().replace(",", ".");
  if (a && (isNaN(+a) || +a < 0 || +a > +d.grade_scale)) return toast("That average doesn't fit a /" + d.grade_scale + " scale");
  await run(async () => {
    const vals = { name: d.name.trim(), degree: d.degree.trim(), year: d.year, bio: d.bio.trim(), goal: d.goal, pace: d.pace, meet: d.meet, availability: d.availability, good: d.good,
      avg_grade: a === "" ? null : +a, grade_scale: +d.grade_scale, best: d.best.filter(b => b[0].trim()).map(b => [b[0].trim(), b[1].trim()]), show_grades: d.show_grades, avatar: d.avatar, photo_url: d.photo_url };
    await api.upd("profiles", { id: uidMe() }, vals);
    await api.ups("contacts", [{ user_id: uidMe(), phone: d.phone.trim() }], "user_id");
    const wasFirst = st.setupMode === "first";
    await loadBase();
    toast(wasFirst ? "You're all set!" : "Profile saved");
    await openTab(wasFirst ? "swipe" : "me");
    if (wasFirst && !myCourseIds().length) coursesSheet();
  });
}

/* ---------- sheets ---------- */
function coursesSheet(q = "") {
  const mine = new Set(myCourseIds()), inGroup = new Set(st.memb.map(m => m.course_id));
  const ql = q.trim().toLowerCase();
  const avail = st.courses.filter(c => c.status === "approved" && !mine.has(c.id) && (!ql || (c.name + " " + (c.code || "")).toLowerCase().includes(ql)));
  const pending = st.courses.filter(c => c.status === "pending" && c.created_by === uidMe());
  const due = c => { const n = S.daysLeft(c.deadline); return n == null ? "" : n < 0 ? " · closed" : " · closes in " + plural(n, "day"); };
  sheet(`<h1 style="font-size:26px">Courses</h1>
    ${mine.size ? `<h2 style="margin-top:8px">Yours</h2>${[...mine].map(id => { const c = course(id); return `<div class="mem"><div class="nm grow">${esc(c.name)}<small>${esc(c.code || "")}${due(c)}</small></div>${inGroup.has(id) ? `<span class="hint">In a group</span>` : `<button class="btn ghost sm" data-a="leave-course" data-x="${id}">Leave</button>`}</div>`; }).join("")}` : ""}
    <h2>Join a course</h2>
    <input type="text" id="course-q" placeholder="Search by name or code" value="${esc(q)}" aria-label="Search courses">
    <div style="margin-top:6px">${avail.map(c => `<div class="mem"><div class="nm grow">${esc(c.name)}<small>${esc(c.code || "")}${c.code ? " · " : ""}groups of ${c.default_size}${due(c)}</small></div><button class="btn sm" data-a="join-course" data-x="${c.id}">Join</button></div>`).join("") || `<p class="hint">${ql ? "No course matches that." : "You've joined every course here."}</p>`}</div>
    ${pending.map(c => `<div class="mem"><div class="nm grow">${esc(c.name)}<small>Waiting for approval</small></div></div>`).join("")}
    <h2>Can't find it? Suggest a course</h2>
    <form data-form="suggest">
      <label class="f" for="s-name">Course name</label><input id="s-name" type="text" required maxlength="80" placeholder="e.g. Linear Algebra">
      <div class="frow" style="margin-top:12px"><div><label class="f" style="margin-top:0" for="s-code">Code <span class="hint">(optional)</span></label><input id="s-code" type="text" maxlength="20" placeholder="MAT104"></div>
      <div class="narrow" style="flex-basis:120px"><label class="f" style="margin-top:0" for="s-size">Group size</label><select id="s-size">${[2, 3, 4, 5, 6, 7, 8].map(n => `<option ${n === 4 ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>
      <label class="f" for="s-dead">When do groups need to be formed? <span class="hint">(optional)</span></label><input id="s-dead" type="date">
      <div class="acts"><button class="btn full">${st.me.is_admin ? "Add course" : "Send for approval"}</button></div></form>
    <div class="acts"><button class="btn ghost full" data-a="close">Close</button></div>`);
}
function prefSheet() {
  const d = st.cd;
  sheet(`<h1 style="font-size:26px">Ideal group size</h1><p class="sub">How many people (counting you) should your group have in ${esc(course(st.course).name)}?</p>
    <div class="chips wrap">${[2, 3, 4, 5, 6, 7, 8].map(n => `<button class="chip ${d.pref === n ? "on" : ""}" data-a="pref-set" data-x="${n}">${n} people</button>`).join("")}</div>
    <p class="hint">If you match with another solo student, this is the size of the group you start.</p>
    <div class="acts"><button class="btn ghost full" data-a="close">Done</button></div>`);
}
/* create or edit "my group" for a course */
function teamSheet(cid) {
  cid = cid || st.course;
  const c = course(cid);
  const mg = (st.cd && st.cd.cid === cid && st.cd.mg) || (st.groups || []).find(g => g.course_id === cid) || null;
  if (!st.t || st.t.cid !== cid) st.t = mg ? { cid, gid: mg.id, size: mg.target_size, offline: mg.offline_count, want: [...mg.want], name: mg.name || "", bio: mg.bio || "", link: mg.whatsapp_link || "", members: mg.members.length }
    : { cid, gid: null, size: Math.max(3, (st.cd && st.cd.pref) || c.default_size || 4), offline: 1, want: [], name: "", bio: "", link: "", members: 1 };
  const t = st.t, have = t.members + t.offline;
  sheet(`<h1 style="font-size:26px">${mg ? "Your group" : "Set up your group"}</h1><p class="sub">${esc(c.name)}</p>
    <label class="f">How many of you are there already, counting you?</label>
    <div class="chips wrap">${[0, 1, 2, 3, 4, 5].map(o => { const n = t.members + o; return `<button class="chip ${t.offline === o ? "on" : ""}" data-a="t-off" data-x="${o}">${n === 1 ? "Just me" : n + " of us"}</button>`; }).join("")}</div>
    <p class="hint">${mg ? t.members + " on the app. " : ""}Friends who aren't on the app count too.</p>
    <label class="f">How many people should the group have in total?</label>
    <div class="chips wrap">${[2, 3, 4, 5, 6, 7, 8].map(n => `<button class="chip ${t.size === n ? "on" : ""}" data-a="t-size" data-x="${n}" ${n <= have && !(mg && n === have) ? "disabled" : ""}>${n}</button>`).join("")}</div>
    <p class="hint">${t.size > have ? "You're looking for " + plural(t.size - have, "more person").replace("persons", "people") + "." : "Your group is complete."}</p>
    <label class="f">What is your group missing?</label>
    <div class="chips wrap">${S.SKILLS.map(s => `<button class="chip ${t.want.includes(s) ? "on" : ""}" data-a="t-want" data-x="${esc(s)}">${esc(s)}</button>`).join("")}</div>
    <p class="hint">People who are good at these get pushed to the top of your swipes.</p>
    <label class="f" for="t-name">Group name <span class="hint">(optional)</span></label><input id="t-name" type="text" data-t="name" maxlength="40" value="${esc(t.name)}" placeholder="e.g. Stats Study Crew">
    <label class="f" for="t-bio">Tell people about your group <span class="hint">(optional)</span></label><textarea id="t-bio" data-t="bio" maxlength="160" placeholder="e.g. we have the ideas, we need someone to write the report">${esc(t.bio)}</textarea>
    ${mg ? `<label class="f" for="t-link">WhatsApp group invite link <span class="hint">(optional)</span></label><input id="t-link" type="url" data-t="link" value="${esc(t.link)}" placeholder="https://chat.whatsapp.com/…"><p class="hint">In WhatsApp: group info → Invite via link → copy. Members see a button to join.</p>` : ""}
    <div class="acts"><button class="btn wide" data-a="${mg ? "t-save" : "t-create"}">${mg ? "Save" : "Create group & find people"}</button><button class="btn ghost" data-a="close">Cancel</button></div>
    ${mg ? `<div class="acts"><button class="btn danger full" data-a="leave" data-c="${cid}">Leave this group</button></div>` : ""}`);
}
function confirmSheet(title, text, action, label, extra = "") {
  sheet(`<h1 style="font-size:26px">${title}</h1><p class="sub">${text}</p><div class="acts"><button class="btn danger wide" data-a="${action}" ${extra}>${label}</button><button class="btn ghost wide" data-a="close">Cancel</button></div>`);
}
async function infoSheet(ref, cidOverride) {
  const [kind, id] = ref.split(":"); if (!id) return;
  const cid = cidOverride || st.course;
  let p = st.cd && st.cd.P && st.cd.P[id], g = kind === "group" && st.cd && st.cd.groups.find(x => x.id === id);
  if (kind === "user" && !p) p = (await api.q("profiles", { eq: { id } }))[0];
  if (kind === "group" && !g) {
    const gg = (await api.q("groups", { eq: { id } }))[0]; if (!gg) return toast("This group no longer exists");
    const gm = await api.q("group_members", { eq: { group_id: id } });
    const ms = await api.q("profiles", { in: { id: gm.map(m => m.user_id) } });
    g = { ...gg, members: ms, size: gm.length + (gg.offline_count || 0) };
  }
  if (kind === "group") {
    const gp = S.groupProfile(g, g.members), sc = S.score(st.me, gp);
    return sheet(`<div class="bigpic">${crew(g, 1)}</div>
      <div class="nmrow" style="margin-top:14px"><h3>${esc(g.name || "Group")}<small>${esc((course(g.course_id) || {}).name || "")} · ${g.size} of ${g.target_size} · needs ${g.target_size - g.size} more</small></h3><div class="score">${sc.score}%<small>match</small></div></div>
      ${g.bio ? `<p class="bio" style="margin:12px 0">${esc(g.bio)}</p>` : ""}${g.want.length ? `<div class="want" style="display:inline-block;margin:6px 0">Looking for <b>${esc(g.want.join(", "))}</b></div>` : ""}
      <div class="why" style="margin-top:8px">${sc.why.map(([k, t]) => `<span class="${k}">${esc(t)}</span>`).join("")}</div>
      <h2>Members</h2>${g.members.map(m => `<div class="mem"><div class="av">${portrait(m)}</div><div class="nm grow">${esc(m.name)}<small>${esc([m.degree, m.year].filter(Boolean).join(" · "))}</small></div></div>`).join("")}
      ${g.members.map(m => `<div style="margin:6px 0">${esc(first(m.name))}: ${gradesRow(m)}</div>`).join("")}
      <h2>Free time</h2><p class="hint" style="margin-top:-4px">Gold chip: you're all free.</p>${availGrid(st.me.availability, gp.availability)}
      <div class="acts"><button class="btn ghost full" data-a="close">Close</button></div>`);
  }
  if (!p) return;
  const sc = S.score(st.me, p, st.cd && st.cd.mg ? st.cd.mg.want : null), n = st.cd && st.cd.endN[p.id];
  sheet(`<div class="bigpic">${portrait(p, { big: 1 })}</div>
    <div class="nmrow" style="margin-top:14px"><h3>${esc(p.name)}<small>${esc([p.degree, p.year].filter(Boolean).join(" · "))}</small></h3><div class="score">${sc.score}%<small>match</small></div></div>
    ${p.bio ? `<p class="bio" style="margin:12px 0">${esc(p.bio)}</p>` : ""}${endoLine(n)}
    <h2>Grades</h2>${gradesRow(p)}
    <h2>Good at</h2><p style="margin:0">${esc((p.good || []).join(", ") || "—")}</p>
    <h2>How they work</h2><dl class="kv"><dt>Goal</dt><dd>${S.GOALS[p.goal][0]}</dd><dt>Pace</dt><dd>${S.PACE[p.pace][0]}</dd><dt>Meet</dt><dd>${S.MEET[p.meet]}</dd></dl>
    <div class="why" style="margin-top:12px">${sc.why.map(([k, t]) => `<span class="${k}">${esc(t)}</span>`).join("")}</div>
    <h2>Free time</h2><p class="hint" style="margin-top:-4px">Gold chip: you're both free. Outline: only ${esc(first(p.name))}.</p>${availGrid(st.me.availability, p.availability)}
    <div class="acts" style="margin-top:20px"><button class="btn ghost wide" data-a="close">Close</button><button class="btn danger" data-a="report" data-x="${p.id}">Report</button><button class="btn danger" data-a="block" data-x="${p.id}">Block</button></div>`);
}
function reportSheet(id) {
  sheet(`<h1 style="font-size:26px">Report this person</h1><p class="sub">Only the admin sees reports. They won't know it was you.</p>
    <form data-form="report" data-x="${id}">${["Fake profile / not a student", "Selling stuff or spam", "Rude or inappropriate", "Lying about grades", "Something else"].map((r, i) => `<label class="check"><input type="radio" name="why" value="${esc(r)}" ${i ? "" : "checked"}> ${esc(r)}</label>`).join("")}
    <label class="f" for="r-more">Anything else? <span class="hint">(optional)</span></label><textarea id="r-more" maxlength="300"></textarea>
    <div class="acts"><button class="btn wide">Send report</button><button class="btn ghost" type="button" data-a="close">Cancel</button></div></form>`);
}
async function blockedSheet() {
  const ps = await api.q("profiles", { in: { id: st.blocked } });
  sheet(`<h1 style="font-size:26px">Blocked</h1><p class="sub">You don't see each other anywhere.</p>${ps.map(p => `<div class="mem"><div class="av">${portrait(p)}</div><div class="nm grow">${esc(p.name)}</div><button class="btn ghost sm" data-a="unblock" data-x="${p.id}">Unblock</button></div>`).join("") || "<p class='hint'>Nobody.</p>"}<div class="acts"><button class="btn ghost full" data-a="close">Close</button></div>`);
}
async function celebrate(r, it, cid) {
  const c = course(cid);
  await loadBase();
  const gid = r.group_id;
  const gm = await api.q("group_members", { eq: { group_id: gid } });
  const ids = gm.map(m => m.user_id).filter(id => id !== uidMe());
  const [ps, phones, gg] = await Promise.all([api.q("profiles", { in: { id: ids } }), api.q("contacts", { in: { user_id: ids } }), api.q("groups", { eq: { id: gid } })]);
  const g = gg[0] || {}, PH = Object.fromEntries(phones.map(x => [x.user_id, x.phone]));
  const newbie = it && it.kind === "user" ? ps.find(p => p.id === it.id) : null;
  const joined = it && it.kind === "group" || (!it && ps.length > 1 && !newbie);
  const title = joined ? "You joined " + (g.name || "the group") : "It's a match";
  const msg = joined ? `${g.name || "The group"} accepted you for ${c.name}.` : r.new_group ? `You and ${first(newbie.name)} are now a group for ${c.name}.` : `${first(newbie.name)} is joining your ${c.name} group.`;
  const show = (newbie ? [newbie] : ps).slice(0, 3);
  const wa = newbie ? (PH[newbie.id] ? `<a class="btn" href="${esc(S.waLink(PH[newbie.id], r.new_group ? waMsgMatch(newbie, c) : waMsgGroup(newbie, c)))}" target="_blank" rel="noopener">${icon("wa", "wa")}Message ${esc(first(newbie.name))} on WhatsApp</a>` : "")
    : g.whatsapp_link ? `<a class="btn" href="${esc(g.whatsapp_link)}" target="_blank" rel="noopener">${icon("wa", "wa")}Join the group chat</a>` : "";
  layer.innerHTML = `<div class="match" role="dialog" aria-modal="true"><div>
    <div class="mpic"><img class="dith" src="${GM.dither.group([st.me, ...show].map(p => ({ seed: p.id, label: S.initials(p.name) })), 480, 240)}" alt=""></div>
    <h1>${esc(title)}</h1><p>${esc(msg)}</p>
    ${wa}<button class="btn ${wa ? "ghost" : ""}" data-a="tab" data-x="groups">Open group</button><button class="btn ghost" data-a="close-match">Keep browsing</button></div></div>`;
  burst(innerWidth / 2, innerHeight / 2 - 80, 46);
}

/* ---------- render ---------- */
const NAV = [["swipe", "Discover", "layers"], ["requests", "Requests", "inbox"], ["groups", "Groups", "users"], ["me", "Profile", "user"]];
const LOGO = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="3.5" fill="currentColor" transform="rotate(-8 12 12)"/><path d="M8.2 13.2 12 9.6l3.8 3.6v4.3H8.2z" fill="#f2f0e9" transform="rotate(-8 12 12)"/><rect x="11" y="14.6" width="2" height="2.9" fill="currentColor" transform="rotate(-8 12 12)"/></svg>`;
function renderNav() {
  const badge = k => k === "requests" && st.badge;
  const tabs = $("nav.tabs");
  if (tabs) tabs.innerHTML = NAV.map(([k, l, ic]) => `<button class="${st.tab === k || (k === "me" && st.tab === "admin") ? "on" : ""}" data-a="tab" data-x="${k}" aria-label="${l}${badge(k) ? ", " + st.badge + " new" : ""}">${icon(ic)}${l}${badge(k) ? `<span class="dot">${st.badge}</span>` : ""}</button>`).join("");
  const side = $("#sidenav");
  if (side) side.innerHTML = NAV.map(([k, l, ic]) => `<button class="${st.tab === k ? "on" : ""}" data-a="tab" data-x="${k}">${icon(ic)}${l}${badge(k) ? `<span class="count">${st.badge}</span>` : ""}</button>`).join("")
    + (st.me && st.me.is_admin ? `<button class="${st.tab === "admin" ? "on" : ""}" data-a="tab" data-x="admin">${icon("shield")}Admin</button>` : "")
    + (myCourseIds().length ? `<div class="sep">Your courses</div>` + myCourseIds().map(id => `<button data-a="course" data-x="${id}" style="${st.tab === "swipe" && st.course === id ? "color:var(--ink)" : ""}">${icon("target")}${esc(course(id).name)}</button>`).join("") + `<button data-a="courses" style="color:var(--mute)">${icon("layers")}Add course</button>` : "");
}
function render() {
  const signedIn = !!st.user && !!st.me;
  let body;
  if (!st.user) body = welcome();
  else if (!st.me) body = `<div class="spin"></div>`;
  else body = { swipe: swipeScreen, requests: requestsScreen, groups: groupsScreen, me: meScreen, admin: adminScreen, setup: setupScreen }[st.tab]();
  const inApp = signedIn && st.tab !== "setup", name = esc(CFG.APP_NAME || "Full House");
  root.innerHTML = `<div class="shell ${inApp ? "in" : ""}">
    ${inApp ? `<aside class="side"><div class="logo">${LOGO}${name}</div><div id="sidenav"></div><div class="foot-note">${api.demo ? `<button class="demo" data-a="demo">Demo mode</button>` : esc(st.user.email)}</div></aside>` : ""}
    <div class="mainwrap"><header class="top"><div class="logo">${LOGO}${name}</div>${api.demo ? `<button class="demo" data-a="demo">Demo</button>` : ""}</header>
    <main id="view" class="${!st.user ? "wide" : st.tab === "setup" ? "mid" : ""}">${body}</main></div></div>${inApp ? `<nav class="tabs"></nav>` : ""}`;
  renderNav();
}

/* ---------- little effects ---------- */
function burst(x, y, n = 18) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < n; i++) {
    const d = document.createElement("i"); d.className = "px"; d.style.left = x + "px"; d.style.top = y + "px";
    d.style.background = ["#0d7a4c", "#c8283c", "#c99a1e", "#16925c"][i % 4];
    if (i % 2) d.style.borderRadius = "50%";
    document.body.appendChild(d);
    const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 160;
    d.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(.4)`, opacity: 0 }], { duration: 600 + Math.random() * 500, easing: "cubic-bezier(.2,.8,.2,1)" }).onfinish = () => d.remove();
  }
}
/* tilt the top card and the landing cards toward the pointer */
document.addEventListener("pointermove", e => {
  if (drag || e.pointerType === "touch") return;
  const top = $("#top");
  if (top) {
    const r = top.getBoundingClientRect(), inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    top.classList.add("tilt");
    top.style.transform = inside ? `rotateY(${((e.clientX - r.left) / r.width - .5) * 8}deg) rotateX(${-((e.clientY - r.top) / r.height - .5) * 6}deg)` : "";
  }
  const h = $("#hero3d");
  if (h) {
    const r = h.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / innerWidth, dy = (e.clientY - (r.top + r.height / 2)) / innerHeight;
    h.querySelectorAll(".hcard").forEach((c, i) => { const k = [1.4, 1, 2][i]; c.style.translate = `${dx * 30 * k}px ${dy * 24 * k}px`; c.style.rotate = `${dx * 4 * k}deg`; });
  }
});
/* swap placeholder planets for dithered photos once they're ready */
new MutationObserver(() => document.querySelectorAll("img[data-photo]").forEach(img => {
  const u = img.dataset.photo; img.removeAttribute("data-photo");
  GM.dither.photo(u, +img.dataset.w, +img.dataset.h, +img.dataset.px).then(d => { img.src = d || u; if (!d) img.classList.remove("dith"); });
})).observe(document.body, { childList: true, subtree: true });

/* ---------- swiping ---------- */
let swiping = false;
async function doSwipe(dir) {
  const it = st.deck[0], el = $("#top"), cid = st.course;
  if (!it || swiping) return;
  swiping = true;
  if (el) { el.classList.remove("tilt"); el.style.transform = `translateX(${dir * 140}%) rotate(${dir * 24}deg)`; el.style.opacity = 0; }
  if (dir > 0) { const yb = $(".rb.yes"); if (yb) { const r = yb.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2); } }
  const wait = new Promise(r => setTimeout(r, 250));
  try {
    const [r] = await Promise.all([api.rpc("swipe", { p_course: cid, p_kind: it.kind, p_target: it.id, p_dir: dir }), wait]);
    st.cd.seen.add(it.kind + ":" + it.id);
    st.deck = st.deck.filter(x => x !== it);
    if (dir < 0) st.lastPass = { cid, kind: it.kind, id: it.id };
    if (r && r.matched) { await celebrate(r, it, cid); await loadCourse(); }
    else if (dir > 0) toast(r && r.reason === "full" ? "That group just filled up" : it.kind === "group" ? "Request sent to " + (it.g.name || "the group") : st.cd.mg ? "Invite sent to " + first(it.p.name) : "Request sent. If " + first(it.p.name) + " is interested too, you're matched");
  } catch (e) { toast(e.message); }
  swiping = false;
  render();
}
let drag = null;
document.addEventListener("pointerdown", e => { const el = e.target.closest("#top"); if (!el || e.target.closest("button,a")) return; drag = { el, x: e.clientX, y: e.clientY, dx: 0 }; el.classList.remove("tilt"); el.classList.add("drag"); el.setPointerCapture(e.pointerId); });
document.addEventListener("pointermove", e => {
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.dx = dx;
  drag.el.style.transform = `translate(${dx}px,${dy * .25}px) rotate(${dx / 18}deg)`;
  const sy = drag.el.querySelector(".yes"), sn = drag.el.querySelector(".no"), ky = Math.min(1, Math.max(0, dx / 90)), kn = Math.min(1, Math.max(0, -dx / 90));
  sy.style.opacity = ky; sy.style.transform = `translate(-50%,-50%) scale(${.85 + ky * .15}) rotate(-4deg)`; sn.style.opacity = kn; sn.style.transform = `translate(-50%,-50%) scale(${.85 + kn * .15}) rotate(4deg)`;
});
const endDrag = () => {
  if (!drag) return; const { el, dx } = drag; drag = null; el.classList.remove("drag");
  if (Math.abs(dx) > 100) doSwipe(Math.sign(dx)); else { el.style.transform = ""; el.querySelectorAll(".stamp").forEach(s => s.style.opacity = 0); }
};
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);
document.addEventListener("keydown", e => {
  if (st.tab !== "swipe" || layer.innerHTML || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === "ArrowRight") doSwipe(1); if (e.key === "ArrowLeft") doSwipe(-1);
});

/* ---------- actions ---------- */
const A = {
  backdrop: (_, e) => { if (e.target.classList.contains("sheet")) closeLayer(); },
  close: () => closeLayer(),
  "close-match": () => { closeLayer(); render(); },
  tab: b => openTab(b.dataset.x),
  "email-reset": () => { st.sentTo = null; render(); },
  spin: b => spin(b.dataset.x),
  start: () => { window.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => { const e = $("#email") || $("#code"); if (e) e.focus({ preventScroll: true }); }, 450); },
  demo: () => sheet(`<h1 style="font-size:26px">Demo mode</h1><p>The app isn't connected to its database yet, so the other students and groups are made up and everything stays on this device. In the demo you're also the admin, so you can try that screen.</p><p class="hint">Made-up classmates swipe back when you're a good fit (70%+).</p><div class="acts"><button class="btn danger wide" data-a="demo-reset">Restart the demo</button><button class="btn ghost wide" data-a="close">Close</button></div>`),
  "demo-reset": async () => { api.reset(); await api.signOut(); st.user = null; st.me = null; st.sentTo = null; closeLayer(); render(); },
  course: async b => { st.course = b.dataset.x; st.lastPass = null; await openTab("swipe"); },
  courses: () => coursesSheet(),
  "join-course": b => run(async () => { await api.ups("enrollments", [{ user_id: uidMe(), course_id: b.dataset.x, pref_size: (course(b.dataset.x) || {}).default_size || 4 }], "user_id,course_id"); await loadBase(); st.course = b.dataset.x; closeLayer(); toast("Joined " + course(b.dataset.x).name); await openTab("swipe"); }),
  "leave-course": b => run(async () => { await api.del("enrollments", { user_id: uidMe(), course_id: b.dataset.x }); await loadBase(); coursesSheet(); if (st.tab === "swipe") { await loadCourse(); render(); } }),
  mode: b => {
    const want = b.dataset.x, mg = st.cd && st.cd.mg;
    if (want === "group" && !mg) { st.t = null; teamSheet(); }
    if (want === "solo" && mg) confirmSheet("Leave your group?", `You'll be solo again in ${esc(course(st.course).name)}. Your group keeps going without you.`, "leave-yes", "Leave group", `data-c="${st.course}"`);
  },
  pref: () => prefSheet(),
  "pref-set": b => run(async () => { await api.upd("enrollments", { user_id: uidMe(), course_id: st.course }, { pref_size: +b.dataset.x }); await loadBase(); st.cd.pref = +b.dataset.x; prefSheet(); render(); }),
  team: b => { st.t = null; teamSheet(b.dataset.c); },
  "t-off": b => { st.t.offline = +b.dataset.x; const have = st.t.members + st.t.offline; if (st.t.size <= have) st.t.size = Math.min(MAXG, have + 1); teamSheet(st.t.cid); },
  "t-size": b => { st.t.size = +b.dataset.x; teamSheet(st.t.cid); },
  "t-want": b => { const a = st.t.want, v = b.dataset.x; a.includes(v) ? a.splice(a.indexOf(v), 1) : a.push(v); teamSheet(st.t.cid); },
  "t-create": () => run(async () => {
    const t = st.t;
    const gid = await api.rpc("start_group", { p_course: t.cid, p_size: t.size, p_offline: t.offline, p_want: t.want, p_name: t.name });
    if (t.bio.trim()) await api.upd("groups", { id: gid }, { bio: t.bio.trim() });
    st.t = null; closeLayer(); await loadBase(); toast("Group created. Now swipe on people to fill it"); await openTab("swipe");
  }),
  "t-save": () => run(async () => {
    const t = st.t, link = t.link.trim();
    if (link && !/^https:\/\/chat\.whatsapp\.com\/\S+$/.test(link)) return toast("That doesn't look like a WhatsApp group link");
    await api.upd("groups", { id: t.gid }, { target_size: t.size, offline_count: t.offline, want: t.want, name: t.name.trim() || null, bio: t.bio.trim(), whatsapp_link: link || null });
    st.t = null; closeLayer(); toast("Group saved"); await openTab(st.tab === "groups" ? "groups" : "swipe");
  }),
  leave: b => confirmSheet("Leave this group?", "You'll be solo again in this course. The rest of the group keeps going.", "leave-yes", "Leave group", `data-c="${b.dataset.c}"`),
  "leave-yes": b => run(async () => { await api.rpc("leave_group", { p_course: b.dataset.c }); closeLayer(); await loadBase(); toast("You left the group"); await openTab(st.tab === "groups" ? "groups" : "swipe"); }),
  find: b => { st.course = b.dataset.c; openTab("swipe"); },
  sw: b => doSwipe(+b.dataset.x),
  undo: () => run(async () => {
    const l = st.lastPass; if (!l) return;
    await api.del("swipes", { from_user: uidMe(), course_id: l.cid, target_kind: l.kind, target_id: l.id });
    st.lastPass = null; await loadCourse(); render();
  }),
  again: () => run(async () => {
    const mg = st.cd.mg;
    const mine = await api.q("swipes", { eq: { from_user: uidMe(), course_id: st.course, dir: -1 } });
    await Promise.all(mine.filter(s => mg ? s.as_group === mg.id : !s.as_group).map(s => api.del("swipes", { from_user: uidMe(), course_id: s.course_id, target_kind: s.target_kind, target_id: s.target_id })));
    await loadCourse(); render();
  }),
  info: b => b.dataset.x && run(() => infoSheet(b.dataset.x, b.dataset.c)),
  report: b => reportSheet(b.dataset.x),
  block: b => confirmSheet("Block this person?", "You won't see each other anywhere in the app. They aren't told.", "block-yes", "Block", `data-x="${b.dataset.x}"`),
  "block-yes": b => run(async () => { await api.ins("blocks", [{ blocker: uidMe(), blocked: b.dataset.x }]); st.blocked.push(b.dataset.x); closeLayer(); buildDeck(); render(); toast("Blocked"); }),
  blocked: () => run(blockedSheet),
  unblock: b => run(async () => { await api.del("blocks", { blocker: uidMe(), blocked: b.dataset.x }); st.blocked = st.blocked.filter(x => x !== b.dataset.x); await blockedSheet(); render(); }),
  acc: b => run(async () => {
    const i = st.inbox.incoming[+b.dataset.x];
    const kind = i.type === "invite" ? "group" : "user", target = i.type === "invite" ? i.group.id : i.from;
    const r = await api.rpc("swipe", { p_course: i.c, p_kind: kind, p_target: target, p_dir: 1 });
    if (r && r.matched) { await celebrate(r, i.type === "invite" ? { kind: "group", id: i.group.id } : { kind: "user", id: i.from }, i.c); }
    else toast(r && r.reason === "full" ? "That group is already full" : "Couldn't team up, they may have found a group");
    await loadBase(); await loadInbox(); render();
  }),
  dec: b => run(async () => {
    const i = st.inbox.incoming[+b.dataset.x];
    await api.rpc("swipe", { p_course: i.c, p_kind: i.type === "invite" ? "group" : "user", p_target: i.type === "invite" ? i.group.id : i.from, p_dir: -1 });
    await loadInbox(); render();
  }),
  endorse: b => run(async () => {
    const k = b.dataset.x + ":" + b.dataset.c;
    if (st.myEnd.has(k)) { await api.del("endorsements", { from_user: uidMe(), to_user: b.dataset.x, course_id: b.dataset.c }); st.myEnd.delete(k); }
    else { await api.ins("endorsements", [{ from_user: uidMe(), to_user: b.dataset.x, course_id: b.dataset.c }]); st.myEnd.add(k); toast("Thanks! It shows on their profile"); }
    render();
  }),
  edit: () => beginSetup(false),
  next: () => setupNext(),
  back: () => { st.step--; window.scrollTo(0, 0); render(); },
  goto: b => { st.step = +b.dataset.x; window.scrollTo(0, 0); render(); },
  set: b => { st.d[b.dataset.k] = +b.dataset.x; render(); },
  slot: b => { const a = st.d.availability, v = b.dataset.x; a.includes(v) ? a.splice(a.indexOf(v), 1) : a.push(v); render(); },
  "good-add": b => { addGood(b.dataset.x); render(); },
  "good-rm": b => { st.d.good = st.d.good.filter(g => g !== b.dataset.x); render(); },
  shuffle: () => { st.d.avatar = S.randomAvatar(st.d.avatar.skin); render(); },
  skin: b => { st.d.avatar = { ...st.d.avatar, skin: b.dataset.x }; render(); },
  "photo-remove": () => { st.d.photo_url = null; render(); },
  signout: () => run(async () => { await api.signOut(); st.user = null; st.me = null; st.sentTo = null; render(); }),
  delete: () => confirmSheet("Delete your account?", "Your profile, groups and swipes are removed for good. This can't be undone.", "delete-yes", "Delete everything"),
  "delete-yes": () => run(async () => { await api.rpc("delete_me"); await api.signOut(); st.user = null; st.me = null; closeLayer(); render(); toast("Your account was deleted"); }),
  "adm-course": b => run(async () => { await api.rpc("admin_set_course", { p_id: b.dataset.x, p_status: b.dataset.v }); toast(b.dataset.v === "approved" ? "Course approved" : "Course rejected"); await loadBase(); await loadAdmin(); render(); }),
  "adm-verify": b => run(async () => { const path = await api.rpc("admin_verify", { p_user: b.dataset.x, p_ok: b.dataset.v === "1" }); if (path) await api.remove("transcripts", [path]).catch(() => { }); toast(b.dataset.v === "1" ? "Verified. Screenshot deleted" : "Rejected. Screenshot deleted"); await loadAdmin(); render(); }),
  "adm-ban": b => run(async () => { await api.rpc("admin_ban", { p_user: b.dataset.x, p_ban: b.dataset.v === "1" }); if (b.dataset.r) await api.rpc("admin_resolve_report", { p_id: +b.dataset.r }); toast(b.dataset.v === "1" ? "User banned" : "User unbanned"); await loadAdmin(); render(); }),
  "adm-dismiss": b => run(async () => { await api.rpc("admin_resolve_report", { p_id: +b.dataset.x }); await loadAdmin(); render(); })
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
  const f = A[b.dataset.a]; if (f) f(b, e);
});

const FORMS = {
  signin: () => run(async () => {
    const email = $("#email").value.trim().toLowerCase(), dom = email.split("@")[1] || "";
    const allowed = CFG.ALLOWED_EMAIL_DOMAINS || [];
    if (allowed.length && !allowed.includes(dom)) return toast("Use your university email (" + allowed.map(x => "@" + x).join(", ") + ")");
    const r = await api.signIn(email);
    if (r && r.sent) { st.sentTo = email; render(); }
  }),
  code: () => run(async () => { const c = $("#code").value.trim(); if (c.length < 6) return toast("Type the 6-digit code"); await api.verify(st.sentTo, c); }),
  good: () => { addGood($("#f-good").value); render(); setTimeout(() => $("#f-good") && $("#f-good").focus()); },
  suggest: () => run(async () => {
    const name = $("#s-name").value.trim(); if (name.length < 2) return toast("Add the course name");
    const row = { name, code: $("#s-code").value.trim() || null, default_size: +$("#s-size").value, deadline: $("#s-dead").value || null, created_by: uidMe(), status: st.me.is_admin ? "approved" : "pending" };
    const [c] = await api.ins("courses", [row]);
    if (row.status === "approved") await api.ups("enrollments", [{ user_id: uidMe(), course_id: c.id, pref_size: row.default_size }], "user_id,course_id");
    await loadBase();
    toast(row.status === "approved" ? "Course added" : "Sent! It shows up once it's approved");
    if (row.status === "approved") { st.course = c.id; closeLayer(); await openTab(st.tab === "admin" ? "admin" : "swipe"); } else coursesSheet();
  }),
  report: f => run(async () => {
    const why = (f.querySelector("input[name=why]:checked") || {}).value || "Other", more = $("#r-more").value.trim();
    await api.ins("reports", [{ reporter: uidMe(), reported: f.dataset.x, reason: why + (more ? ": " + more : "") }]);
    closeLayer(); toast("Thanks, the admin will look at it");
  })
};
document.addEventListener("submit", e => { const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault(); FORMS[f.dataset.form] && FORMS[f.dataset.form](f); });

document.addEventListener("input", e => {
  const t = e.target, d = t.dataset;
  if (t.id === "course-q") { const pos = t.selectionStart; coursesSheet(t.value); const n = $("#course-q"); n.focus(); n.setSelectionRange(pos, pos); return; }
  if (d.f && st.d) { st.d[d.f] = t.type === "checkbox" ? t.checked : t.value; refreshCard(); }
  if (d.bi !== undefined && st.d) st.d.best[+d.bi][+d.bk] = t.value;
  if (d.t && st.t) st.t[d.t] = t.value;
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.f && st.d) { st.d[t.dataset.f] = t.type === "checkbox" ? t.checked : t.value; refreshCard(); }
  if (t.id === "photo-in" && t.files[0]) run(async () => {
    toast("Uploading…");
    const blob = await S.shrinkImage(t.files[0], 700);
    const r = await api.upload("photos", uidMe() + "/" + Date.now() + ".jpg", blob);
    st.d.photo_url = r.url; render();
  });
  if (t.id === "ver-in" && t.files[0]) run(async () => {
    toast("Uploading…");
    const blob = await S.shrinkImage(t.files[0], 1600, .9);
    const r = await api.upload("transcripts", uidMe() + "/" + Date.now() + ".jpg", blob);
    await api.ups("verifications", [{ user_id: uidMe(), path: r.path, status: "pending", created_at: new Date().toISOString() }], "user_id");
    st.verif = { status: "pending" }; toast("Sent! You'll get the badge once it's checked"); render();
  });
});

/* ---------- start ---------- */
async function start() {
  if (!st.user) { st.me = null; return render(); }
  render();
  await run(loadBase);
  if (!st.me.name || !st.phone) return beginSetup(true);
  await openTab(st.tab === "setup" ? "swipe" : st.tab);
}
let booted = false;
api.onAuth(u => { const was = st.user && st.user.id; st.user = u; if (booted && (u && u.id) !== was) start(); });
(async () => { st.user = await api.session(); booted = true; start(); })();
})();
