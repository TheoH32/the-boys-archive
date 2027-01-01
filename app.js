const { players, seasons } = window.DATA, STORIES = window.STORIES, HALL = window.HALL;
const YEARS = Object.keys(seasons).sort().reverse();
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fix = (n, d = 1) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const name = p => esc(players[p]?.[0] ?? "Unknown player");
const team = (y, id) => seasons[y].teams.find(t => t.id === id);
const who = (y, id) => esc(team(y, id).o);
const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
const isOver = g => g.hs || g.as_;
const ROUND = { W: "Playoffs", C: "Consolation", L: "Bottom bracket", "": "" };

const OWNERS = [...new Set(YEARS.flatMap(y => seasons[y].teams.map(t => t.o)))];
// data-o lists the people a piece of the page is about, and mark() lights up the chosen one.
// ponytail: named() matches plain first names. Spell out a player called Tyler or Drew in stories.js and it would match too.
const own = (...o) => `data-o="${esc([...new Set(o)].join("|"))}"`;
const named = t => own(...OWNERS.filter(o => new RegExp(`\\b${o}\\b`).test(t)));

// Every finished game once per side: {y, w, t, me, them, pf, pa}
const LOG = YEARS.flatMap(y => seasons[y].games.filter(isOver).flatMap(g => [
  { y, w: g.w, t: g.t, me: team(y, g.h).o, them: team(y, g.a).o, pf: g.hs, pa: g.as_, cb: g.cb },
  { y, w: g.w, t: g.t, me: team(y, g.a).o, them: team(y, g.h).o, pf: g.as_, pa: g.hs, cb: g.cb }]))
  .sort((a, b) => a.y - b.y || a.w - b.w);
// Every player week: {y, w, o, p, slot, pts}
const PLAYS = YEARS.flatMap(y => Object.entries(seasons[y].box).flatMap(([w, b]) => Object.entries(b).flatMap(([t, r]) =>
  r.map(e => ({ y, w: +w, o: team(y, +t).o, p: e[0], slot: e[1], pts: e[2] })))));
const starts = PLAYS.filter(p => p.slot !== "Bench" && p.slot !== "IR");

/* ---------- the field: each team's season as a route ---------- */
function field(svg, y) {
  const s = seasons[y], st = STORIES[y], W = svg.clientWidth, H = Math.round(Math.max(330, Math.min(560, W * .46)));
  const ez = Math.max(46, W * .07), L = 16, R = W - ez, weeks = 17, top = 34, bot = H - 40;
  const routes = s.teams.map(t => {
    let v = 0, out = false; const pts = [[0, 0]];
    for (let w = 1; w <= weeks && !out; w++) {
      const g = s.games.find(g => g.w === w && (g.h === t.id || g.a === t.id));
      const playoff = w > s.reg;
      if (playoff && !(t.seed <= s.games.filter(x => x.t === "W").length + 1)) break;
      if (playoff && g && g.t !== "W") { out = true; break; }
      if (g && isOver(g)) {
        const won = (g.hs > g.as_) === (g.h === t.id);
        v += won ? 1 : -1; if (playoff && !won) out = true;
      } else if (g) break;
      pts.push([w, v]);
    }
    return { o: t.o, pts, out };
  });
  const all = routes.flatMap(r => r.pts.map(p => p[1])), lo = Math.min(...all), hi = Math.max(...all);
  const X = w => L + (R - L) * w / weeks, Y = v => bot - (bot - top) * (v - lo) / (hi - lo);
  const live = s.games.some(g => g.w === 17 && g.t === "W" && !isOver(g));
  let h = `<rect width="${W}" height="${H}" fill="#135c34"/>`;
  for (let w = 0; w < weeks; w++) h += `<rect x="${X(w)}" y="0" width="${X(1) - X(0) + .5}" height="${H}" fill="${w % 2 ? "#176b3d" : "#135c34"}"/>`;
  for (let w = 0; w <= weeks; w++) {
    h += `<line x1="${X(w)}" x2="${X(w)}" y1="0" y2="${H}" stroke="#fff" stroke-opacity="${w === s.reg ? .9 : .28}" stroke-width="${w === s.reg ? 2 : 1}"/>`;
    if (w && (W > 640 || w % 2)) h += `<text class="yard" x="${X(w) - (X(1) - X(0)) / 2}" y="${H - 10}" text-anchor="middle">${w}</text>`;
  }
  h += `<text x="${X(s.reg) + 6}" y="18">${W > 640 ? "Playoffs" : ""}</text>`;
  h += `<rect x="${R}" y="0" width="${ez}" height="${H}" fill="#ffd21f"/><text class="big" transform="translate(${R + ez / 2 + 10} ${H / 2}) rotate(-90)" text-anchor="middle">${live ? "The final" : esc(st.finalists[0]) + " wins it"}</text>`;
  const tone = o => o === st.finalists[0] ? "#ffd21f" : o === st.finalists[1] ? "#ff9a78" : "#ffffff";
  const rank = o => (o === me) * 2 + st.finalists.includes(o), order = [...routes].sort((a, b) => rank(a.o) - rank(b.o));
  order.forEach((r, i) => {
    const hot = st.finalists.includes(r.o), off = hot ? 0 : (i - 3) * 1.4;
    const d = r.pts.map(([w, v], k) => `${k ? "L" : "M"}${X(w).toFixed(1)} ${(Y(v) + off).toFixed(1)}`).join("");
    const [lw, lv] = r.pts.at(-1);
    h += `<path d="${d}" fill="none" stroke="${tone(r.o)}" stroke-width="${r.o === me ? 7 : hot ? 5 : 2}" stroke-opacity="${hot || r.o === me ? 1 : .62}" stroke-linejoin="round"/>`;
    if (live && hot) h += `<path d="M${X(lw)} ${Y(lv)}L${R + 4} ${(Y(lv) + H / 2) / 2}" stroke="${tone(r.o)}" stroke-width="5" stroke-dasharray="3 9" stroke-linecap="round"/>`;
    if (r.out) h += `<path d="M${X(lw) - 6} ${Y(lv) + off - 6}l12 12m0 -12l-12 12" stroke="${tone(r.o)}" stroke-width="3"/>`;
  });
  // Labels sit by each route's end (right of it for teams that missed the playoffs), pushed apart so none overlap.
  const labs = order.map(r => { const [w, v] = r.pts.at(-1); const early = w <= s.reg && W > 640; return { o: r.o, early, x: X(w) + (early ? 18 : 0), y: Y(v) + (early ? 5 : -10) }; }).sort((a, b) => a.y - b.y);
  labs.forEach((l, i) => { for (const m of labs.slice(0, i)) if (Math.abs(m.x - l.x) < 70 && l.y - m.y < 17) l.y = m.y + 17; });
  const spill = Math.max(0, Math.max(...labs.map(l => l.y)) - (H - 36));
  for (const l of labs) h += `<text x="${l.early ? l.x - 10 : l.x - 9}" y="${l.y - spill * (l.y / H)}" text-anchor="${l.early ? "start" : "end"}" style="fill:${l.o === me ? "#0e2417" : tone(l.o)};paint-order:stroke;stroke:${l.o === me ? "#ffd21f" : "#0f4a2a"};stroke-width:${l.o === me ? 9 : 5}px;stroke-linejoin:round;font-size:${l.o === me || st.finalists.includes(l.o) ? 17 : 13}px">${esc(l.o)}</text>`;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px"; svg.innerHTML = h;
}

/* ---------- pieces of a season page ---------- */
function boxTable(y, w, id) {
  const r = seasons[y].box[w][id], soon = !r.some(e => e[2]);
  return `<table ${own(team(y, id).o)}><caption>${who(y, id)}${soon ? ", projected" : ""}</caption><tbody>${r.map(e => `<tr class="${e[1] === "Bench" || e[1] === "IR" ? "off" : ""}"><td>${e[1]}</td><td>${name(e[0])}${e[4] ? `<small>${esc(e[4])}</small>` : ""}</td><td class="r">${fix(soon ? e[3] : e[2])}</td></tr>`).join("")}</tbody></table>`;
}
function game(y, g, prev) {
  const done = isOver(g), a = done && g.hs > g.as_, side = (id, win) => `<span class="${done ? (win ? "win" : "loss") : ""}">${who(y, id)}</span>`;
  const pts = (v, win) => `<span class="${done ? (win ? "win" : "loss") : ""}">${done ? fix(v, 2) : "–"}</span>`;
  const tag = ROUND[g.t] && prev?.t !== g.t ? `<div class="tag">${g.t === "W" && g.w === 17 ? "Championship" : ROUND[g.t]}</div>` : "";
  return `${tag}<details class="game" ${own(team(y, g.h).o, team(y, g.a).o)} data-y="${y}" data-w="${g.w}" data-h="${g.h}" data-a="${g.a}"><summary>${side(g.h, a)}${pts(g.hs, a)}${side(g.a, !a)}${pts(g.as_, !a)}</summary></details>`;
}
function weeks(y) {
  const s = seasons[y], notes = STORIES[y].weeks;
  const rows = Array.from({ length: 17 }, (_, i) => i + 1).map(w => {
    const gs = s.games.filter(g => g.w === w), note = notes?.[w] ?? (notes && !gs.some(isOver) ? "Still to play." : "");
    return `<div class="week ${notes ? "" : "plain"}"><div class="num"><small>Week</small>${w}</div>${notes ? `<p><span ${named(note)}>${esc(note)}</span></p>` : ""}<div class="games">${gs.sort((a, b) => "WCL".indexOf(a.t) - "WCL".indexOf(b.t)).map((g, i, a) => game(y, g, a[i - 1])).join("")}</div></div>`;
  }).join("");
  return `<section class="band"><div class="in"><h2>Week by week</h2><p>Open any game for the full box score, bench included.</p><br>${rows}</div></section>`;
}
function standings(y) {
  const s = seasons[y], done = s.teams.some(t => t.fin === 1), games = t => t.ap[0] + t.ap[1];
  const ts = [...s.teams].sort((a, b) => done ? a.fin - b.fin : a.seed - b.seed);
  return `<section class="band"><div class="in two"><div><h2>${done ? "Final standings" : "Regular season standings"}</h2><div class="scroll"><table class="stand"><thead><tr><th></th><th>Team</th><th class="r">Record</th><th class="r">Points</th><th class="r">Against</th></tr></thead><tbody>${ts.map((t, i) => `<tr ${own(t.o)}><td>${i + 1}</td><td><b>${esc(t.o)}</b><small>${esc(t.n)}</small></td><td class="r">${t.w}-${t.l}</td><td class="r">${fix(t.pf)}</td><td class="r">${fix(t.pa)}</td></tr>`).join("")}</tbody></table></div></div>
  <div><h2>Who got lucky</h2><p>The bar shows how many games each team would win if everyone played everyone, every week. The number shows real wins above or below that.</p><br><div class="bars">${[...s.teams].map(t => ({ t, x: t.ap[0] / games(t) * (t.w + t.l) })).sort((a, b) => (b.t.w - b.x) - (a.t.w - a.x)).map(({ t, x }) => `<div class="bar" ${own(t.o)}><span>${esc(t.o)}<small>${fix(x)} expected, ${t.w} real</small></span><i style="width:${x / (t.w + t.l) * 100}%"></i><b>${t.w - x >= 0 ? "+" : "−"}${fix(Math.abs(t.w - x))}</b></div>`).join("")}</div></div></div></section>`;
}
function trades(y) {
  const s = seasons[y]; if (!s.trades.length) return "";
  const max = Math.max(1, ...s.trades.flatMap(t => t.ab.map(id => sum(t.m.filter(m => m[0] === id), m => m[3]))));
  return `<section class="band"><div class="in"><h2>Trades</h2><p>Points each side got from its new players while they were starting, through the end of the season.</p><br><div class="trades">${s.trades.map(t => {
    const sides = t.ab.map(id => ({ id, ms: t.m.filter(m => m[0] === id) })).filter(x => x.ms.length), tot = x => sum(x.ms, m => m[3]), best = Math.max(...sides.map(tot));
    const head = sides.length > 1 ? `${who(y, t.ab[0])} and ${who(y, t.ab[1])}` : `${who(y, sides[0].id)} from ${who(y, t.ab.find(i => i !== sides[0].id))}`;
    return `<article ${own(...t.ab.map(id => team(y, id).o))}><h3>${head}</h3><small>Before Week ${t.w}</small>${sides.map(x => `<div class="bar ${sides.length > 1 && tot(x) === best ? "hi" : ""}"><span>${who(y, x.id)} got<small>${x.ms.map(m => name(m[1])).join(", ")}</small></span><i style="width:${tot(x) / max * 100}%"></i><b>${fix(tot(x), 0)}</b></div>`).join("")}</article>`;
  }).join("")}</div></div></section>`;
}
function pickups(y) {
  const a = seasons[y].adds, max = a[0].pts;
  return `<section class="band"><div class="in"><h2>Best pickups</h2><p>Points scored in the starting lineup for the team that added them.</p><br><div class="bars">${a.map((x, i) => `<div class="bar ${i ? "" : "hi"}" ${own(team(y, x.t).o)}><span>${name(x.p)}<small>${who(y, x.t)}, Week ${x.w}, ${x.k === "W" ? "waivers" : "free agent"}</small></span><i style="width:${x.pts / max * 100}%"></i><b>${fix(x.pts, 0)}</b></div>`).join("")}</div></div></section>`;
}
function draft(y) {
  const d = seasons[y].draft, rounds = Math.max(...d.map(p => p[0])), order = d.filter(p => p[0] === 1).map(p => p[2]);
  const skill = d.filter(p => !["K", "DST"].includes(players[p[3]]?.[1]));
  const avg = r => { const n = skill.filter(p => p[0] === r); return n.length ? sum(n, p => p[4]) / n.length : 0; };
  const steals = new Set(skill.filter(p => p[0] >= 5).sort((a, b) => (b[4] - avg(b[0])) - (a[4] - avg(a[0]))).slice(0, 8));
  const busts = new Set(skill.filter(p => p[0] <= 5).sort((a, b) => a[4] - b[4]).slice(0, 8));
  return `<section class="band"><div class="in"><h2>The draft</h2><p class="key"><i style="background:var(--good)"></i>Steals, Round 5 or later<i style="background:var(--miss)"></i>Busts, first five rounds</p><p>The number is the player's points for the whole season. The rank is among players who were on a roster that year.</p><br><div class="scroll"><table class="draft"><thead><tr><th>Round</th>${order.map(t => `<th ${own(team(y, t).o)}>${who(y, t)}</th>`).join("")}</tr></thead><tbody>${Array.from({ length: rounds }, (_, r) => `<tr><td>${r + 1}</td>${order.map(t => { const p = d.find(p => p[0] === r + 1 && p[2] === t); return p ? `<td ${own(team(y, t).o)} class="${steals.has(p) ? "steal" : busts.has(p) ? "bust" : ""}">${name(p[3])}<small>${p[4]}, ${p[5]}</small></td>` : "<td></td>"; }).join("")}</tr>`).join("")}</tbody></table></div></div></section>`;
}
function season(y) {
  const st = STORIES[y], f = st.finalists, fin = seasons[y].games.find(g => g.w === 17 && g.t === "W"), done = isOver(fin);
  const score = o => team(y, fin.h).o === o ? fin.hs : fin.as_;
  const tape = st.tape && !done
    ? `<div class="tape"><div class="who"><span class="num" ${own(f[0])}>${f[0]}</span><span>The final</span><span class="num" ${own(f[1])}>${f[1]}</span></div>${st.tape.rows.map(r => `<div><span class="num" ${own(f[0])}>${r[0]}</span><span>${r[1]}</span><span class="num" ${own(f[1])}>${r[2]}</span></div>`).join("")}</div><p class="cap">${st.tape.note}</p>`
    : `<div class="tape"><div class="who"><span class="num" ${own(f[0])}>${f[0]}</span><span>The final</span><span class="num" ${own(f[1])}>${f[1]}</span></div><div><span class="num" ${own(f[0])}>${fix(score(f[0]), 2)}</span><span>${f[0]} won by ${fix(score(f[0]) - score(f[1]), 2)}</span><span class="num" ${own(f[1])}>${fix(score(f[1]), 2)}</span></div></div>`;
  const lead = st.lead ? `<section class="band turf"><div class="in lead"><div><h2>${st.lead.title}</h2>${st.lead.body.map(p => `<p><span ${named(p)}>${esc(p)}</span></p>`).join("")}</div><div><ol class="steps">${st.lead.steps.map((x, i, a) => `<li class="${i >= a.length - 3 ? "hot" : ""}"><span ${named(x[1])}><b>${x[0]}</b>${esc(x[1])}</span></li>`).join("")}</ol><p class="small">${st.lead.foot}</p></div></div></section>` : "";
  return `<section class="band turf hero"><div class="in"><h1>${esc(st.title)}</h1><p>${esc(st.intro)}</p></div></section><svg class="field" role="img" aria-label="Each team's wins minus losses by week in ${y}. ${f.join(" and ")} reach the final."></svg>
  <section class="band" style="padding-top:0"><div class="in"><p class="cap">Each line goes up with a win and down with a loss. An X marks a playoff exit.</p><br><br>${tape}</div></section>${lead}
  <section class="band"><div class="in"><h2>What happened</h2><div class="stories">${st.stories.map(x => `<article ${named(x[1] + ". " + x[2])}><span class="num">${x[0]}</span><h3>${esc(x[1])}</h3><p>${esc(x[2])}</p></article>`).join("")}</div></div></section>
  ${weeks(y)}${standings(y)}${trades(y)}${pickups(y)}${draft(y)}`;
}

/* ---------- all-time pages ---------- */
const champs = YEARS.map(y => [y, seasons[y].teams.find(t => t.fin === 1)?.o]).filter(c => c[1]);
const vs = (a, b) => { const g = LOG.filter(x => x.me === a && x.them === b); const w = g.filter(x => x.pf > x.pa).length; return [w, g.length - w]; };
const career = o => { const ts = YEARS.flatMap(y => seasons[y].teams.filter(t => t.o === o).map(t => ({ ...t, y }))); return { o, ts, w: sum(ts, t => t.w), l: sum(ts, t => t.l), pf: sum(ts, t => t.pf), titles: champs.filter(c => c[1] === o).map(c => c[0]) }; };
function streak(win) {
  let best = { n: 0 };
  for (const o of OWNERS) { let run = []; for (const g of LOG.filter(x => x.me === o)) { if ((g.pf > g.pa) === win) { run.push(g); if (run.length > best.n) best = { o, n: run.length, a: run[0], b: g }; } else run = []; } }
  return best;
}
function records() {
  const top = (a, f) => a.reduce((m, x) => f(x) > f(m) ? x : m), at = g => `Week ${g.w}, ${g.y}`;
  const hi = top(LOG, g => g.pf), lo = top(LOG, g => -g.pf), W = LOG.filter(g => g.pf > g.pa), big = top(W, g => g.pf - g.pa), close = top(W, g => g.pa - g.pf);
  const sad = top(LOG.filter(g => g.pf < g.pa), g => g.pf), both = top(W, g => g.pf + g.pa), w = streak(true), l = streak(false), one = top(starts, p => p.pts), bench = top(PLAYS.filter(p => p.slot === "Bench"), p => p.pts);
  const R = [[fix(hi.pf, 2), "Highest score", `${hi.me} against ${hi.them}. ${at(hi)}`, [hi.me, hi.them]], [fix(lo.pf, 0), "Lowest score", `${lo.me} started one player. ${at(lo)}`, [lo.me]], [fix(big.pf - big.pa, 2), "Biggest win", `${big.me} beat ${big.them} ${fix(big.pf, 2)} to ${fix(big.pa, 2)}. ${at(big)}`, [big.me, big.them]],
    [fix(close.pf - close.pa, 2), "Closest game", `${close.me} beat ${close.them} ${fix(close.pf, 2)} to ${fix(close.pa, 2)}. ${at(close)}`, [close.me, close.them]], [fix(sad.pf, 2), "Most points in a loss", `${sad.me} against ${sad.them}. ${at(sad)}`, [sad.me, sad.them]], [fix(both.pf + both.pa, 1), "Most points in one game", `${both.me} and ${both.them}. ${at(both)}`, [both.me, both.them]],
    [w.n, "Longest winning streak", `${w.o}, ${at(w.a)} to ${at(w.b)}`, [w.o]], [l.n, "Longest losing streak", `${l.o}, ${at(l.a)} to ${at(l.b)}`, [l.o]], [fix(one.pts), "Best game by a starter", `${name(one.p)} for ${one.o}. ${at(one)}`, [one.o]], [fix(bench.pts), "Best game on a bench", `${name(bench.p)}, left out by ${bench.o}. ${at(bench)}`, [bench.o]]];
  const C = OWNERS.map(career).sort((a, b) => b.titles.length - a.titles.length || b.w / (b.w + b.l) - a.w / (a.w + a.l)), ord = C.map(c => c.o);
  const best = [...starts].sort((a, b) => b.pts - a.pts).slice(0, 12);
  return `<section class="band turf"><div class="in"><h1>Record book</h1><p>Every season ESPN has for The Boys, from 2022 to now. Streaks and scores count playoff and consolation games.</p></div></section>
  <section class="band"><div class="in"><h2>Champions</h2><div class="recs">${champs.slice().reverse().map(([y, o]) => { const t = seasons[y].teams.find(t => t.o === o); return `<div ${own(o)}><span class="num">${y}</span><h3>${esc(o)}</h3><p>${t.w}-${t.l}, No. ${t.seed} seed. <a href="#${y}">See the season</a></p></div>`; }).join("")}</div></div></section>
  <section class="band" style="padding-top:0"><div class="in"><h2>Records</h2><div class="recs">${R.map(r => `<div ${own(...r[3])}><span class="num">${r[0]}</span><h3>${r[1]}</h3><p>${r[2]}</p></div>`).join("")}</div></div></section>
  <section class="band" style="padding-top:0"><div class="in two"><div><h2>All-time standings</h2><div class="scroll"><table class="stand"><thead><tr><th>Name</th><th class="r">Titles</th><th class="r">Record</th><th class="r">Win rate</th><th class="r">Seasons</th></tr></thead><tbody>${C.map(c => `<tr ${own(c.o)}><td><b>${esc(c.o)}</b></td><td class="r">${c.titles.length}</td><td class="r">${c.w}-${c.l}</td><td class="r">${fix(c.w / (c.w + c.l) * 100, 0)}%</td><td class="r">${c.ts.length}</td></tr>`).join("")}</tbody></table></div><p class="cap">Regular season only.</p></div>
  <div><h2>Best player games</h2><div class="bars">${best.map((p, i) => `<div class="bar ${i ? "" : "hi"}" ${own(p.o)}><span>${name(p.p)}<small>${esc(p.o)}, ${at(p)}</small></span><i style="width:${p.pts / best[0].pts * 100}%"></i><b>${fix(p.pts)}</b></div>`).join("")}</div></div></div></section>
  <section class="band" style="padding-top:0"><div class="in"><h2>Head to head</h2><p>Read across. A green square means that person leads the series.</p><br><div class="scroll"><table class="h2h"><thead><tr><th></th>${ord.map(o => `<th>${esc(o)}</th>`).join("")}</tr></thead><tbody>${ord.map(a => `<tr ${own(a)}><th>${esc(a)}</th>${ord.map(b => { if (a === b) return "<td></td>"; const [x, z] = vs(a, b); return x + z ? `<td class="${x > z ? "up" : ""}">${x}-${z}</td>` : "<td></td>"; }).join("")}</tr>`).join("")}</tbody></table></div></div></section>`;
}
function managers() {
  const cards = OWNERS.map(career).sort((a, b) => b.titles.length - a.titles.length || b.w / (b.w + b.l) - a.w / (a.w + a.l)).map(c => {
    const mine = starts.filter(p => p.o === c.o), cnt = {}; for (const p of mine) { const k = cnt[p.p] ??= { p: p.p, n: 0, pts: 0 }; k.n++; k.pts += p.pts; }
    const fav = Object.values(cnt).filter(k => players[k.p] && !["K", "DST"].includes(players[k.p][1])).sort((a, b) => b.pts - a.pts)[0], top = mine.reduce((m, x) => x.pts > m.pts ? x : m);
    const riv = OWNERS.filter(o => o !== c.o).map(o => ({ o, r: vs(c.o, o) })).filter(x => x.r[0] + x.r[1] >= 3).map(x => ({ ...x, k: x.r[0] / (x.r[0] + x.r[1]) })).sort((a, b) => b.k - a.k || b.r[0] - a.r[0]);
    const hi = LOG.filter(g => g.me === c.o).reduce((m, x) => x.pf > m.pf ? x : m);
    return `<article class="mgr" ${own(c.o)}><div><h2>${esc(c.o)}</h2>${c.titles.map(y => `<span class="title">${y} champion</span>`).join("")}<dl><dt>Record</dt><dd>${c.w}-${c.l}</dd><dt>Best score</dt><dd>${fix(hi.pf, 2)}, Week ${hi.w}, ${hi.y}</dd><dt>Top player</dt><dd>${name(fav.p)}, ${fix(fav.pts, 0)} points in ${fav.n} starts</dd><dt>Best game</dt><dd>${name(top.p)}, ${fix(top.pts)} in Week ${top.w}, ${top.y}</dd>${riv.length > 1 ? `<dt>Owns</dt><dd>${esc(riv[0].o)}, ${riv[0].r.join("-")}</dd><dt>Struggles with</dt><dd>${esc(riv.at(-1).o)}, ${riv.at(-1).r.join("-")}</dd>` : ""}</dl></div>
    <div class="scroll"><table class="stand"><thead><tr><th>Season</th><th>Team name</th><th class="r">Record</th><th class="r">Finish</th></tr></thead><tbody>${c.ts.map(t => `<tr><td><a href="#${t.y}">${t.y}</a></td><td style="overflow-wrap:anywhere">${esc(t.n)}</td><td class="r">${t.w}-${t.l}</td><td class="r">${t.fin || "–"}</td></tr>`).join("")}</tbody></table></div></article>`;
  }).join("");
  return `<section class="band turf"><div class="in"><h1>Managers</h1><p>Everyone who has played, with the numbers from every lineup they set.</p></div></section><section class="band"><div class="in">${cards}</div></section>`;
}

/* ---------- hall of fame: each item is {o: people, y: year, when, num, head, text} ---------- */
function hall() {
  const five = (a, f) => [...a].sort((x, z) => f(z) - f(x)).slice(0, 5), at = g => `Week ${g.w}, ${g.y}`, list = a => [a.slice(0, -1).join(", "), a.at(-1)].filter(Boolean).join(" and ");
  const wins = LOG.filter(g => g.pf > g.pa), losses = LOG.filter(g => g.pf < g.pa), line = (y, o) => seasons[y].teams.find(t => t.o === o), wl = t => `${t.w}-${t.l}`;
  const got = {}; for (const p of starts) { const k = got[`${p.y} ${p.o} ${p.p}`] ??= { n: 0, pts: 0 }; k.n++; k.pts += p.pts; }
  const picks = YEARS.flatMap(y => seasons[y].draft.map(([r, n, t, p, pts]) => ({ y, r, n, o: team(y, t).o, p, pts, as: got[`${y} ${team(y, t).o} ${p}`] ?? { n: 0, pts: 0 } }))).filter(p => !["K", "DST"].includes(players[p.p]?.[1]));
  const norm = [1, 2].map(r => { const a = picks.filter(p => p.r === r); return sum(a, p => p.pts) / a.length; });
  const swaps = YEARS.flatMap(y => seasons[y].trades.map(t => ({ y, w: t.w, s: t.ab.map(id => { const m = t.m.filter(m => m[0] === id); return { o: team(y, id).o, n: m.map(m => name(m[1])), pts: sum(m, m => m[3]) }; }).sort((a, b) => b.pts - a.pts) }))).filter(t => t.s.every(s => s.n.length));
  // The one bench move worth the most points in each loss, kept only if it would have won the game.
  const calls = losses.flatMap(g => {
    const r = seasons[g.y].box[g.w][line(g.y, g.me).id], can = (b, s) => (s[1] === "FLEX" ? ["RB", "WR", "TE"] : [s[1]]).includes(players[b[0]]?.[1]);
    const best = r.filter(b => b[1] === "Bench").flatMap(b => r.filter(s => s[1] !== "Bench" && s[1] !== "IR" && can(b, s)).map(s => ({ ...g, b, s, d: b[2] - s[2] }))).sort((a, z) => z.d - a.d)[0];
    return best && best.d > g.pa - g.pf ? [best] : [];
  });
  const full = YEARS.flatMap(y => Array.from({ length: seasons[y].reg }, (_, i) => { const g = LOG.filter(g => g.y === y && g.w === i + 1); return { y, w: i + 1, avg: sum(g, x => x.pf) / (g.length || 1) }; })).sort((a, b) => b.avg - a.avg)[0];
  const ROUNDS = { 15: "First round", 16: "Semifinal", 17: "Final" };

  const fame = [
    ["Highest scores", `The most points by one team in one week. The best week for the whole league was ${at(full)}, when teams averaged ${fix(full.avg)}.`,
      five(LOG, g => g.pf).map(g => ({ o: [g.me, g.them], y: g.y, when: at(g), num: fix(g.pf, 2), head: `${g.me} over ${g.them}`, text: `${g.them} scored ${fix(g.pa, 2)}.` }))],
    ["Best late draft picks", "Round 7 or later. The number is points as a starter for the team that drafted them.",
      five(picks.filter(p => p.r >= 7), p => p.as.pts).map(p => ({ o: [p.o], y: p.y, when: `${p.y} draft`, num: fix(p.as.pts), head: `${p.o} takes ${name(p.p)}`, text: `Round ${p.r}, pick ${p.n}. Started ${p.as.n} times.` }))],
    ["Best pickups", "The number is points as a starter after the pickup.",
      five(YEARS.flatMap(y => seasons[y].adds.map(a => ({ ...a, y, o: team(y, a.t).o }))), a => a.pts).map(a => ({ o: [a.o], y: a.y, when: at(a), num: fix(a.pts), head: `${a.o} adds ${name(a.p)}`, text: `${a.k === "W" ? "A waiver claim" : "A free agent"} who started ${a.n} times.` }))],
    ["Biggest comebacks", "The number is how far behind the winner was going into Sunday night or Monday.",
      five(wins.filter(g => g.cb), g => g.cb[0]).map(g => { const r = seasons[g.y].box[g.w][line(g.y, g.me).id].filter(e => g.cb[2].includes(e[0])).sort((a, b) => b[2] - a[2]).slice(0, 2); return { o: [g.me, g.them], y: g.y, when: at(g), num: fix(g.cb[0], 2), head: `${g.me} over ${g.them}`, text: `${g.me} was behind going into ${g.cb[1]}. Then ${list(r.map(e => `${name(e[0])} scored ${fix(e[2])}`))}.` }; })],
    ["Biggest playoff upsets", "Ranked by the gap between the two regular season records.",
      five(wins.filter(g => g.t === "W").map(g => ({ g, a: line(g.y, g.me), b: line(g.y, g.them) })), x => x.b.w / (x.b.w + x.b.l) - x.a.w / (x.a.w + x.a.l)).map(({ g, a, b }) => ({ o: [g.me, g.them], y: g.y, when: `${ROUNDS[g.w]}, ${g.y}`, num: `${wl(a)} over ${wl(b)}`, head: `${g.me} over ${g.them}`, text: `${fix(g.pf, 2)} to ${fix(g.pa, 2)}.` }))]];
  const shame = [
    ["Worst trades", "The number is points each side got from its new players while they were starting. Only trades where players went both ways count.",
      five(swaps, t => t.s[0].pts - t.s[1].pts).map(t => ({ o: t.s.map(s => s.o), y: t.y, when: `Before ${at(t)}`, num: `${fix(t.s[0].pts, 0)} to ${fix(t.s[1].pts, 0)}`, head: `${t.s[0].o} fleeces ${t.s[1].o}`, text: `${t.s[1].o} gave up ${list(t.s[0].n)} for ${list(t.s[1].n)}.` }))],
    ["Worst early picks", "Rounds 1 and 2. The number is how far the player's season fell below the average pick in that round.",
      five(picks.filter(p => p.r <= 2), p => norm[p.r - 1] - p.pts).map(p => ({ o: [p.o], y: p.y, when: `${p.y} draft`, num: `−${fix(norm[p.r - 1] - p.pts, 0)}`, head: `${p.o} takes ${name(p.p)}`, text: `Pick ${p.n}. He scored ${p.pts} points all season.` }))],
    ["Worst bench calls", "Losses that one swap would have turned into a win. The number is what that swap was worth.",
      five(calls, c => c.d).map(c => ({ o: [c.me, c.them], y: c.y, when: at(c), num: fix(c.d), head: `${c.me} benches ${name(c.b[0])}`, text: `He scored ${fix(c.b[2])}. ${name(c.s[0])} started and scored ${fix(c.s[2])}. ${c.me} lost to ${c.them} by ${fix(c.pa - c.pf, 2)}.` }))],
    ["Toughest losses", "The most points that still lost.",
      five(losses, g => g.pf).map(g => ({ o: [g.me, g.them], y: g.y, when: at(g), num: fix(g.pf, 2), head: `${g.me} loses to ${g.them}`, text: `${g.them} scored ${fix(g.pa, 2)}.` }))],
    ["Lowest scores", "The fewest points by one team in one week.",
      five(LOG, g => -g.pf).map(g => ({ o: [g.me, g.them], y: g.y, when: at(g), num: fix(g.pf, 2), head: `${g.me} loses to ${g.them}`, text: `${g.them} scored ${fix(g.pa, 2)}.` }))]];

  const story = (y, t) => { const s = STORIES[y]; return s.lead?.title === t ? [s.lead.num, t, s.lead.body.slice(0, 2).join(" ")] : s.stories.find(x => x[1] === t); };
  const link = x => `<a href="#${x.y}">${x.when}</a>`;
  const block = ([title, sub, [top, ...rest]]) => {
    const n = HALL.notes[top.num], note = Array.isArray(n) ? story(...n)[2] : n;
    return `<div class="hall"><div><h2>${title}</h2><p>${sub}</p></div><article class="plaque" ${own(...top.o)}><span class="num">${top.num}</span><h3>${top.head}</h3><p>${note ? esc(note) : top.text}</p>${link(top)}</article>
    <ol start="2">${rest.map(x => `<li ${own(...x.o)}><span class="num">${x.num}</span><div><h3>${x.head}</h3><p>${x.text}</p>${link(x)}</div></li>`).join("")}</ol></div>`;
  };
  return `<section class="band turf"><div class="in"><h1>Hall of fame</h1><p>The biggest moments from every season, good and bad.</p></div></section>
  <section class="band"><div class="in"><h2>The moments</h2><div class="stories">${HALL.moments.map(([y, t]) => [y, story(y, t)]).map(([y, s]) => `<article ${named(s[1] + ". " + s[2])}><span class="num">${s[0]}</span><h3>${esc(s[1])}</h3><p>${esc(s[2])}</p><a href="#${y}">${y}</a></article>`).join("")}</div></div></section>
  <section class="band" style="padding-top:0"><div class="in">${fame.map(block).join("")}</div></section>
  <section class="band shame"><div class="in"><h2>Hall of shame</h2><p>Somebody has to be in here too.</p></div></section>
  <section class="band shamed"><div class="in">${shame.map(block).join("")}</div></section>`;
}

/* ---------- pages ---------- */
const PAGES = [...YEARS.map(y => [y, y, () => season(y)]), ["hall", "Hall of fame", hall], ["records", "Record book", records], ["managers", "Managers", managers]];
const main = document.getElementById("main"), nav = document.getElementById("nav");
nav.innerHTML = PAGES.map(p => `<a href="#${p[0]}">${p[1]}</a>`).join("");
let watch, me = "", page;
const pick = document.getElementById("pick"), gone = document.getElementById("gone");
pick.innerHTML = `<option value="">No one</option>` + [...OWNERS].sort().map(o => `<option>${esc(o)}</option>`).join("");
try { pick.value = localStorage.theboysPick ?? ""; } catch {} // storage can be blocked, the picker still works
me = pick.value ||= ""; // an unknown saved name falls back to "No one"
function mark() {
  for (const e of main.querySelectorAll("[data-o]")) e.classList.toggle("me", !!me && e.dataset.o.split("|").includes(me));
  // On small screens, bring the chosen person's draft column into view.
  for (const th of main.querySelectorAll("th[data-o].me")) th.closest(".scroll").scrollLeft = th.offsetLeft - 60;
  gone.textContent = me && seasons[page[0]] && !seasons[page[0]].teams.some(t => t.o === me) ? `${me} did not play in ${page[0]}.` : "";
}
pick.addEventListener("change", () => {
  me = pick.value; try { localStorage.theboysPick = me; } catch {}
  mark(); const svg = main.querySelector(".field"); if (svg) field(svg, page[0]);
});
function show() {
  const key = location.hash.slice(1); if (key === "main") return;
  page = PAGES.find(p => p[0] === key) ?? PAGES[0];
  main.innerHTML = page[2](); mark(); scrollTo(0, 0);
  document.title = `${page[1]} | The Boys archive`;
  for (const a of nav.children) a.hash === "#" + page[0] ? (a.setAttribute("aria-current", "page"), nav.scrollTo(a.offsetLeft - nav.offsetLeft - 20, 0)) : a.removeAttribute("aria-current");
  watch?.disconnect();
  const svg = main.querySelector(".field");
  if (svg) { let last = 0; watch = new ResizeObserver(() => { if (svg.clientWidth !== last) { last = svg.clientWidth; field(svg, page[0]); } }); watch.observe(svg); }
}
main.addEventListener("toggle", e => {
  const d = e.target; if (!d.matches?.("details.game") || !d.open || d.querySelector(".box")) return;
  const { y, w, h, a } = d.dataset; d.insertAdjacentHTML("beforeend", `<div class="box">${boxTable(y, w, +h)}${boxTable(y, w, +a)}</div>`); mark();
}, true);
addEventListener("hashchange", show);
show();
