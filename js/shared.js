/* Shared helpers: constants, avatar drawing, match score. Used by the app and the demo backend. */
window.GM = window.GM || {};
(() => {
const GOALS = [["Just pass", "Pass it and move on"], ["Solid grade", "A decent grade, balanced effort"], ["High grade", "Happy to put in real work"], ["Top of class", "Going for the best grade possible"]];
const GOALTXT = ["just wants to pass", "wants a solid grade", "wants a high grade", "is going for top marks"];
const PACE = [["Early bird", "Start right away, finish ahead"], ["Steady", "A bit every week"], ["Last minute", "Best under deadline pressure"]];
const MEET = ["In person", "Online", "Either"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Weekend"], TIMES = ["Morning", "Afternoon", "Evening"];
const SKILLS = ["Coding", "Writing", "Slides & design", "Presenting", "Research", "Excel", "Statistics", "Organizing", "Editing", "Video"];
const SCALES = [4, 10, 20, 100];
const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "5th year", "Master's"];

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const first = n => String(n || "").trim().split(/\s+/)[0] || "Someone";
const lc = a => (a || []).map(x => String(x).toLowerCase());
const uniq = a => [...new Set(a)];

/* ---------- illustrated avatars ---------- */
const SKIN = ["#f6dcc8", "#f1c7a5", "#e0ac85", "#c68a62", "#a86b45", "#8d5a3b", "#5c3a24"];
const HAIRC = ["#141414", "#2b1a12", "#4a3020", "#6b3e26", "#c98a3d", "#e9c46a", "#8c2f39", "#a39b8f"];
const STYLES = ["short", "long", "bun", "curly", "buzz"];
const BGS = ["#ffd166", "#9bd3f0", "#c3b6f4", "#ffb4a2", "#b8e0c8", "#ffe08a", "#cdb4db", "#a0e7e5", "#ffd6e0", "#bde0fe"];
const SHIRTS = ["#ef476f", "#2f6f4f", "#1c2340", "#3a86ff", "#ff7f50", "#e63946", "#264653", "#6a4c93", "#2a9d8f", "#fb8500"];
const pick = a => a[Math.floor(Math.random() * a.length)];
const randomAvatar = skin => ({ skin: skin || pick(SKIN), hc: pick(HAIRC), st: pick(STYLES), bg: pick(BGS), sh: pick(SHIRTS), gl: Math.random() < .25 ? 1 : 0 });
const FRIEND = { skin: "#d6cfc4", hc: "#a39b8f", st: "short", bg: "#e7e3dc", sh: "#b8b0a4", gl: 0 };

function face(a, opt = {}) {
  a = a || FRIEND;
  const { skin, hc, st, bg, sh, gl } = a;
  const back = st === "long" ? `<path d="M26 52Q24 18 50 18Q76 18 74 52L78 96H22Z" fill="${hc}"/>` : "";
  const front = {
    short: `<path d="M29 44Q29 19 50 19Q72 19 71 44Q64 30 51 30Q38 31 29 44Z" fill="${hc}"/>`,
    long: `<path d="M29 48Q27 19 50 19Q73 19 71 48Q66 30 53 28Q40 34 29 48Z" fill="${hc}"/>`,
    bun: `<circle cx="50" cy="15" r="9" fill="${hc}"/><path d="M29 44Q29 20 50 20Q71 20 71 44Q62 29 50 29Q38 29 29 44Z" fill="${hc}"/>`,
    curly: [[32, 36], [36, 27], [44, 22], [53, 21], [62, 24], [68, 32], [70, 40], [30, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${hc}"/>`).join(""),
    buzz: `<path d="M31 40Q32 22 50 22Q68 22 69 40Q60 31 50 31Q40 31 31 40Z" fill="${hc}" opacity=".9"/>`
  }[st] || "";
  return `<svg class="face" viewBox="0 0 100 100" preserveAspectRatio="${opt.crop ? "xMidYMax meet" : "xMidYMid meet"}" aria-hidden="true">
    ${opt.nobg ? "" : `<rect x="-100" y="-100" width="300" height="300" fill="${bg}"/>`}${back}
    <path d="M16 104Q18 76 50 74Q82 76 84 104Z" fill="${sh}"/><path d="M42 74Q50 82 58 74" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="2"/>
    <rect x="43" y="60" width="14" height="16" rx="6" fill="${skin}"/>
    <ellipse cx="50" cy="46" rx="20" ry="23" fill="${skin}"/>${front}
    <circle cx="42" cy="49" r="2.3" fill="#1a1a1a"/><circle cx="58" cy="49" r="2.3" fill="#1a1a1a"/>
    <circle cx="37" cy="56" r="3.2" fill="#ff7b6b" opacity=".3"/><circle cx="63" cy="56" r="3.2" fill="#ff7b6b" opacity=".3"/>
    <path d="M44 58Q50 63 56 58" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/>
    ${gl ? '<g fill="none" stroke="#1a1a1a" stroke-width="1.6"><circle cx="42" cy="49" r="6.5"/><circle cx="58" cy="49" r="6.5"/><path d="M48.5 49h3"/></g>' : ""}</svg>`;
}
/* photo if they uploaded one, otherwise initials on a tinted field */
const hue = s => [...String(s || "")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const initials = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0] || "").join("").toUpperCase() || "?";
const mono = (name, seed) => `<div class="mono" style="--h:${hue(seed || name)}"><span>${esc(initials(name))}</span></div>`;
const friendAv = `<div class="mono friend"><span>+</span></div>`;
/* big: blue pixel planet (or their photo, dithered once loaded). small: initials, or the dithered photo */
const portrait = (p, o = {}) => {
  const seed = (p && (p.id || p.name)) || "x", ph = p && p.photo_url;
  const W = o.w || (o.big ? 480 : 96), H = o.h || (o.big ? 360 : 96), px = o.px || (o.big ? 3 : 2);
  const attrs = ph ? ` data-photo="${esc(ph)}" data-w="${W}" data-h="${H}" data-px="${px}"` : "";
  if (o.big || ph) return `<img class="dith" src="${GM.dither.orb(seed, W, H, px, initials(p && p.name))}"${attrs} alt="">`;
  return mono(p && p.name, seed);
};
/* line icons */
const ICON = {
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="M5 12.5 10 17.5 19 7"/>', undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  thumb: '<path d="M7 10v10H4V10zM7 10l4-7a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.3 20H7"/>',
  wa: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1-1 1.8.8-.3 1.4c-3.3.4-7.6-3.9-7.2-7.2l1.4-.3.8 1.8z"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 13l9 5 9-5"/>', inbox: '<path d="M4 13h4l1.5 3h5L16 13h4"/><path d="M4 13 6.5 5h11L20 13v6H4z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', shield: '<path d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r=".8" fill="currentColor"/><circle cx="15" cy="15" r=".8" fill="currentColor"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const icon = (n, cls = "") => `<svg class="${cls}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------- grades ---------- */
const norm = (a, sc) => a == null || a === "" || isNaN(+a) || !sc ? null : +a / +sc;
const gradeTxt = (a, sc) => +sc === 4 ? "GPA " + (+a).toFixed(1).replace(/\.0$/, ".0") : (Math.round(+a * 10) / 10) + "/" + sc;

/* a group seen as one "person" for matching */
function groupProfile(g, members) {
  const ms = members.filter(Boolean);
  const avgOf = k => ms.length ? Math.round(ms.reduce((s, m) => s + (+m[k] || 0), 0) / ms.length) : 1;
  const counts = {};
  ms.forEach(m => (m.availability || []).forEach(k => counts[k] = (counts[k] || 0) + 1));
  const need = Math.max(1, Math.ceil(ms.length / 2));
  const ns = ms.map(m => norm(m.avg_grade, m.grade_scale)).filter(x => x != null && true);
  const shown = ms.filter(m => m.show_grades !== false);
  const nshown = shown.map(m => norm(m.avg_grade, m.grade_scale)).filter(x => x != null);
  const cap = ms.find(m => m.id === g.captain_id) || ms[0] || {};
  return {
    isGroup: true, goal: avgOf("goal"), pace: avgOf("pace"), meet: cap.meet ?? 2,
    availability: Object.keys(counts).filter(k => counts[k] >= need),
    good: uniq(ms.flatMap(m => m.good || [])), want: g.want || [],
    avgNorm: ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : null,
    shownNorm: nshown.length ? nshown.reduce((a, b) => a + b, 0) / nshown.length : null
  };
}

/* ---------- match score ----------
   me: my profile. other: a person profile or groupProfile(). myWant: skills my group is missing (if I'm in a group). */
function score(me, other, myWant) {
  const isG = !!other.isGroup;
  const gd = Math.abs((me.goal ?? 2) - (other.goal ?? 2)), pd = Math.abs((me.pace ?? 1) - (other.pace ?? 1));
  const mav = me.availability || [], oav = other.availability || [];
  const shared = oav.filter(x => mav.includes(x));
  const days = uniq(shared.map(k => k.split("-")[0]));
  const brings = (other.good || []).filter(x => !lc(me.good).includes(String(x).toLowerCase()));
  const meetOk = me.meet === 2 || other.meet === 2 || me.meet === other.meet;
  const a = norm(me.avg_grade, me.grade_scale), b = isG ? other.avgNorm : norm(other.avg_grade, other.grade_scale);
  const gp = a == null || b == null ? .6 : Math.max(0, 1 - Math.abs(a - b) * 4);
  let s = Math.round(30 * (1 - gd / 3) + 15 * (1 - pd / 2) + (meetOk ? 10 : 3) + 25 * Math.min(1, shared.length / 4) + 10 * Math.min(1, brings.length / 2) + 10 * gp);
  const why = [];
  const fill = isG ? (other.want || []).filter(w => lc(me.good).includes(w.toLowerCase())) : (myWant || []).filter(w => lc(other.good).includes(w.toLowerCase()));
  if (fill.length) { s = Math.min(99, s + 12); why.push(["g", isG ? "They need your " + fill.join(" & ") + "!" : "Has the " + fill.join(" & ") + " your group needs"]); }
  const n = isG ? "They" : first(other.name);
  if (gd === 0) why.push(["g", isG ? "Same grade goal as you" : "You both want the same grade"]);
  else if (gd >= 2) why.push(["w", isG ? "Their goal: " + GOALS[other.goal][0].toLowerCase() : n + " " + GOALTXT[other.goal]]);
  if (days.length >= 2) why.push(["g", "Free when you are (" + days.slice(0, 3).join(", ") + ")"]);
  else if (!days.length) why.push(["w", "Never free when you are"]);
  if (pd === 2) why.push(["w", other.pace === 2 ? (isG ? "Leave" : "Leaves") + " things to the last minute" : (isG ? "Like" : "Likes") + " to start super early"]);
  if (!meetOk) why.push(["w", (isG ? "Only meet " : "Only meets ") + MEET[other.meet].toLowerCase()]);
  return { score: Math.max(1, Math.min(99, s)), why };
}

/* ---------- images: shrink before upload ---------- */
function shrinkImage(file, max = 800, q = .85) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error("Could not read that image")), "image/jpeg", q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("That file isn't an image")); };
    img.src = url;
  });
}

/* ---------- WhatsApp ---------- */
const phoneDigits = p => String(p || "").replace(/[^\d]/g, "").replace(/^00/, "");
const waLink = (phone, text) => "https://wa.me/" + phoneDigits(phone) + "?text=" + encodeURIComponent(text);

const daysLeft = d => d ? Math.ceil((new Date(d + "T23:59:59") - new Date()) / 864e5) : null;

GM.shared = { mono, friendAv, icon, initials, GOALS, PACE, MEET, DAYS, TIMES, SKILLS, SCALES, YEARS, SKIN, esc, first, lc, uniq, face, portrait, randomAvatar, FRIEND, norm, gradeTxt, groupProfile, score, shrinkImage, phoneDigits, waLink, daysLeft };
})();
