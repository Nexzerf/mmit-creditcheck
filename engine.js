/* MMIT65 calculation engine — mirrors grade-calculation-65-thai-0.0.7.xlsx formulas.
   state = { plan:'WIL'|'IS'|'', att:{code:[{s:'1/1',g:'A',p:false}]}, free:[{id,code,name,credit,att:[...]}] } */
function makeEngine(D) {
  const SUB = {}; D.subjects.forEach(r => SUB[r[0]] = { code: r[0], name: r[1], credit: r[2], group: r[3], mode: r[4], type: r[5], plan: r[6] });
  const GR = {}; D.grades.forEach(r => GR[r[0]] = { g: r[0], point: r[1], type: r[2], isCal: r[3], isKeep: r[4] });
  // planning grades exist only as xA..xF, xS, xU (no xV/xW/xX in the workbook) -> anything else is unknown
  const gOf = a => { const g = GR[a.g]; return !g || (a.p && !g.type) ? null : g; };
  const GROUPS = D.groups.map(r => ({ code: r[0], name: r[1], WIL: r[2], IS: r[3] }));
  // Excel: upper = code + 10^(count of "0" in code)
  const upper = c => c + Math.pow(10, String(c).split('').filter(x => x === '0').length);
  const inRange = (grp, c) => grp >= c && grp < upper(c);
  const SEMS = []; for (let y = 1; y <= 10; y++) for (let t = 1; t <= 3; t++) SEMS.push(y + '/' + t);
  const round2 = x => Number(Math.round(Number(x.toPrecision(15)) + 'e2') + 'e-2');

  function rows(st) {
    const out = [];
    for (const code in (st.att || {})) {
      const s = SUB[code]; if (!s) continue;
      const credit = (s.plan && s.plan !== st.plan) ? 0 : s.credit; // plan-specific course outside chosen plan => no credit
      out.push({ code, credit, group: s.group, mode: s.mode, att: st.att[code] || [] });
    }
    for (const f of (st.free || [])) out.push({ code: f.code, credit: +f.credit || 0, group: 9000, mode: 0, att: f.att || [] });
    return out;
  }
  function required(code, plan) {
    const g = GROUPS.find(x => x.code === code);
    if (!plan && g.WIL !== g.IS) return null;
    return plan === 'WIL' ? g.WIL : g.IS;
  }
  function compute(st) {
    const R = rows(st);
    // per semester (Excel row 84) — includes planning grades
    const sems = {};
    for (const sem of SEMS) {
      let cr = 0, gp = 0, ca = 0, any = false;
      for (const r of R) for (const a of r.att) if (a.s === sem) {
        any = true; cr += r.credit; const g = gOf(a); if (!g) continue;
        gp += (g.point || 0) * r.credit; ca += (g.isCal ? 1 : 0) * r.credit;
      }
      if (any) sems[sem] = { credit: cr, gp, ca, gpa: ca ? round2(gp / ca) : null };
    }
    // GPA (rows 87-92): current excludes planning; planning includes all
    function gpa(filter, withPlan) {
      let gp = 0, ca = 0;
      for (const r of R) { if (!filter(r)) continue; for (const a of r.att) { if (a.p && !withPlan) continue; const g = gOf(a); if (!g) continue; gp += (g.point || 0) * r.credit; ca += (g.isCal ? 1 : 0) * r.credit; } }
      return { gp, ca, gpa: ca ? round2(gp / ca) : 0 };
    }
    const all = () => true, major = r => inRange(r.group, 2200);
    const G = { cur: gpa(all, false), plan: gpa(all, true), majorCur: gpa(major, false), majorPlan: gpa(major, true) };
    // credits earned (rows 95-115): a course counts once if any attempt has isKeep
    const kept = (r, withPlan) => r.att.some(a => (withPlan || !a.p) && gOf(a) && gOf(a).isKeep);
    function credits(filter) {
      let cur = 0, plan = 0;
      for (const r of R) if (filter(r)) { if (kept(r, false)) cur += r.credit; if (kept(r, true)) plan += r.credit; }
      return { cur, plan };
    }
    const groups = {};
    for (const g of GROUPS) { const c = credits(r => inRange(r.group, g.code)); groups[g.code] = { req: required(g.code, st.plan), ...c }; }
    const tops = GROUPS.filter(g => g.code % 1000 === 0);
    const reqW = tops.reduce((a, g) => a + g.WIL, 0), reqI = tops.reduce((a, g) => a + g.IS, 0);
    const total = { req: (!st.plan && reqW !== reqI) ? null : (st.plan === 'WIL' ? reqW : reqI), cur: tops.reduce((a, g) => a + groups[g.code].cur, 0), plan: tops.reduce((a, g) => a + groups[g.code].plan, 0) };
    const lvl300 = { req: 36, ...credits(r => inRange(r.group, 2200) && r.mode >= 300) };
    const lvl400 = { req: 18, ...credits(r => inRange(r.group, 2200) && r.mode >= 400) };
    return { sems, gpa: G, groups, total, lvl300, lvl400 };
  }
  return { SUB, GR, GROUPS, SEMS, upper, inRange, required, compute, round2 };
}
if (typeof module !== 'undefined') module.exports = { makeEngine };
