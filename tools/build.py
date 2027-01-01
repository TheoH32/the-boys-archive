"""Turns tools/raw.json (pulled from ESPN) into data.js. Run: python3 tools/build.py"""
import datetime, json, pathlib, zoneinfo

HERE = pathlib.Path(__file__).parent
raw = json.loads((HERE / "raw.json").read_text())
N, D, S = raw["N"], raw["D"], raw["S"]
POS = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "DST"}
SLOT = {0: "QB", 2: "RB", 4: "WR", 6: "TE", 23: "FLEX", 16: "DST", 17: "K", 20: "Bench", 21: "IR"}
ORDER = [0, 2, 4, 6, 23, 16, 17, 20, 21]
ELIG = {0: ["QB"], 2: ["RB"], 4: ["WR"], 6: ["TE"], 16: ["DST"], 17: ["K"], 23: ["RB", "WR", "TE"]}
BENCH = (20, 21)
ET = zoneinfo.ZoneInfo("America/New_York")
pos = lambda p: POS.get(N.get(str(p), ["", 0])[1], "?")


def line(y, p, w):
    """Short stat line, e.g. '7 rec 96 yd 1 TD'."""
    row = S[y].get(str(p), {}).get(str(w))
    if not row:
        return ""
    g = lambda k: int(round(row[1].get(str(k), 0)))
    td = lambda k: f" {g(k)} TD" if g(k) else ""
    out = []
    if g(0) and pos(p) == "QB":
        out.append(f"{g(3)} pass yd{td(4)}" + (f" {g(20)} INT" if g(20) else ""))
    if g(23) or g(24):
        out.append(f"{g(24)} rush yd{td(25)}")
    if g(53):
        out.append(f"{g(53)} rec {g(42)} yd{td(43)}")
    if pos(p) == "K":
        out.append(f"{g(83)} FG {g(86)} XP")
    if pos(p) == "DST":
        out.append(f"{g(99)} sacks, {g(95)} INT, {g(120)} allowed")
    return ", ".join(out)


def best_lineup(slots, roster):
    """Best legal score. Greedy works: fixed slots first, flex last."""
    pool, total = sorted(roster, key=lambda e: -(e[2] or 0)), 0
    for s in (0, 2, 4, 6, 16, 17, 23):
        for _ in range(slots[str(s)]):
            pick = next((e for e in pool if pos(e[0]) in ELIG[s]), None)
            if pick:
                pool.remove(pick)
                total += pick[2] or 0
    return total


def season(y):
    d = D[y]
    box = {int(w): {int(t): r for t, r in b.items()} for w, b in d["box"].items()}
    games = [dict(w=g["w"], t={"NONE": "", "WINNERS_BRACKET": "W", "WINNERS_CONSOLATION_LADDER": "C", "LOSERS_CONSOLATION_LADDER": "L"}[g["t"]],
                  h=g["h"][0], hs=g["h"][1], a=g["a"][0], as_=g["a"][1]) for g in d["games"] if g.get("a") and g.get("h")]
    played = [g for g in games if g["hs"] or g["as_"]]

    def comeback(g):
        """The winner's biggest deficit going into Sunday night or Monday, and who was still to play."""
        win, lose = (g["h"], g["a"]) if g["hs"] > g["as_"] else (g["a"], g["h"])
        ev = [(d["pro"][str(e[5])][2][str(g["w"])][0] if e[2] else 0, t, e[2] or 0, e[0]) for t in (win, lose) for e in box[g["w"]][t] if e[1] not in BENCH]
        best = [0]
        for k in {e[0] for e in ev if e[0]}:
            at = datetime.datetime.fromtimestamp(k / 1000, ET)
            if at.weekday() == 0 or at.weekday() == 6 and at.hour >= 19:
                down = round(sum(p if t == lose else -p for s, t, p, _ in ev if s < k), 2)
                if down > best[0]:
                    best = [down, "Monday" if at.weekday() == 0 else "Sunday night", [p for s, t, _, p in ev if s >= k and t == win]]
        return best

    for g in played:
        c = comeback(g)
        if c[0]:
            g["cb"] = c
    reg = d["sched"]["reg"]

    def where(w, p):
        return next(((t, e[1], e[2] or 0) for t, r in box[w].items() for e in r if e[0] == p), None)

    def stint(t, p, w0):
        """Weeks in a row that team t had player p, starting near week w0."""
        out = []
        for w in range(w0, 18):
            at = where(w, p)
            if at and at[0] == t:
                out.append((w, at[1], at[2]))
            elif out or w > w0 + 1:
                break
        return [x for x in out if x[1] not in BENCH]

    teams = []
    for t in d["teams"]:
        i, ap, act, opt, bench = t["id"], [0, 0], 0, 0, 0
        for w in range(1, 18):
            sc = {g[k]: g[s] for g in played if g["w"] == w for k, s in (("h", "hs"), ("a", "as_"))}
            if i not in sc:
                continue
            r = box[w][i]
            got = sum(e[2] or 0 for e in r if e[1] not in BENCH)
            assert abs(got - sc[i]) < .06, (y, w, i, got, sc[i])  # every box score must match ESPN's final
            act, opt = act + got, opt + best_lineup(d["slots"], r)
            bench += sum(e[2] or 0 for e in r if e[1] == 20)
            if w <= reg:
                ap[0] += sum(sc[i] > v for v in sc.values())
                ap[1] += sum(sc[i] < v for v in sc.values())
        wl = [0, 0]
        for g in played:
            if g["w"] <= reg and i in (g["h"], g["a"]):
                wl[(g["hs"] > g["as_"]) != (g["h"] == i)] += 1
        assert wl == t["rec"][:2], (y, i, wl, t["rec"])  # and so must every record
        teams.append(dict(id=i, o=t["own"][0], n=t["name"].strip(), w=wl[0], l=wl[1], pf=round(t["rec"][3], 1), pa=round(t["rec"][4], 1),
                          seed=t["seed"], fin=t["fin"], ap=ap, eff=round(act / opt, 3), left=round(opt - act), bench=round(bench)))

    adds = [(t["tm"], i[1], int(w), t["t"], t.get("pd") or t["d"]) for w, l in d["tx"].items() for t in l for i in t["items"] if i[0] == "ADD"]

    best = {}
    for t, p, w, kind, when in adds:
        st = stint(t, p, w)
        pts = round(sum(x[2] for x in st), 1)
        if st and pts > best.get((t, p), {}).get("pts", 0):
            best[t, p] = dict(t=t, p=p, w=w, k=kind[0], pts=pts, n=len(st))

    # A trade is a player on a new team the very next week, with no pickup to explain it.
    owner, trades = {p[4]: (p[3], 0) for p in d["draft"]}, {}
    for w in range(1, 18):
        now = {e[0]: t for t, r in box[w].items() for e in r}
        for p, t in now.items():
            old, seen = owner.get(p, (t, 0))
            if old != t and seen == w - 1 and not any(a[0] == t and a[1] == p for a in adds):
                st = stint(t, p, w)
                trades.setdefault((w, *sorted((old, t))), []).append([t, p, len(st), round(sum(x[2] for x in st), 1)])
            owner[p] = (t, w)

    tot, rank = d["tot"], {}
    for P in ("QB", "RB", "WR", "TE"):
        for i, p in enumerate(sorted((p for p in tot if pos(p) == P), key=lambda p: -tot[p])):
            rank[p] = f"{P}{i + 1}"
    draft = [[p[1], p[0], p[3], p[4], round(tot.get(str(p[4]), 0)), rank.get(str(p[4]), pos(p[4]))] for p in d["draft"]]

    boxes = {w: {t: [[e[0], SLOT[e[1]], e[2] or 0, round(e[3] or 0, 1), line(y, e[0], w)]
                     for e in sorted(r, key=lambda e: (ORDER.index(e[1]), -(e[2] or 0)))] for t, r in b.items()} for w, b in box.items()}
    return dict(reg=reg, teams=teams, games=games, box=boxes, draft=draft,
                trades=[dict(w=k[0], ab=k[1:], m=v) for k, v in sorted(trades.items())],
                adds=sorted(best.values(), key=lambda a: -a["pts"])[:12])


if __name__ == "__main__":
    out = {y: season(y) for y in sorted(D)}
    used = {str(e[0]) for s in out.values() for b in s["box"].values() for r in b.values() for e in r} | {str(p[3]) for s in out.values() for p in s["draft"]}
    data = dict(players={p: [N[p][0], pos(p)] for p in used if p in N}, seasons=out)
    (HERE.parent / "data.js").write_text("window.DATA=" + json.dumps(data, separators=(",", ":"), ensure_ascii=False).replace("</", "<\\/") + ";\n")
    print({y: (len(s["games"]), len(s["trades"]), len(s["draft"])) for y, s in out.items()}, "ok")
