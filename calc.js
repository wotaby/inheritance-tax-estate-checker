(function (root) {
  'use strict';
  var BRACKETS = [[10000000, 10, 0], [30000000, 15, 500000], [50000000, 20, 2000000], [100000000, 30, 7000000],
    [200000000, 40, 17000000], [300000000, 45, 27000000], [600000000, 50, 42000000], [Infinity, 55, 72000000]];
  var TOKUREI = { none: [0, 0], residential: [330, 80], business: [400, 80], rental: [200, 50] }; // [limit m2, percent]
  function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
  function idiv(n, d) { var q = Math.floor(n / d); if ((q + 1) * d <= n) q++; else if (q * d > n) q--; return q; }
  function int(v) { return Math.floor(num(v)); }
  // returns [{num,den,kind}] kind: spouse|child|parent|sibling
  function shares(i) {
    var C = int(i.children), P = int(i.parents), S = int(i.siblings), sp = !!i.hasSpouse, out = [], k;
    if (sp) {
      if (C > 0) { out.push({ n: 1, d: 2, kind: 'spouse' }); for (k = 0; k < C; k++) out.push({ n: 1, d: 2 * C, kind: 'child' }); }
      else if (P > 0) { out.push({ n: 2, d: 3, kind: 'spouse' }); for (k = 0; k < P; k++) out.push({ n: 1, d: 3 * P, kind: 'parent' }); }
      else if (S > 0) { out.push({ n: 3, d: 4, kind: 'spouse' }); for (k = 0; k < S; k++) out.push({ n: 1, d: 4 * S, kind: 'sibling' }); }
      else out.push({ n: 1, d: 1, kind: 'spouse' });
    } else if (C > 0) { for (k = 0; k < C; k++) out.push({ n: 1, d: C, kind: 'child' }); }
    else if (P > 0) { for (k = 0; k < P; k++) out.push({ n: 1, d: P, kind: 'parent' }); }
    else if (S > 0) { for (k = 0; k < S; k++) out.push({ n: 1, d: S, kind: 'sibling' }); }
    return out;
  }
  function taxOn(amount) {
    for (var b = 0; b < BRACKETS.length; b++) if (amount <= BRACKETS[b][0]) return Math.floor(amount * BRACKETS[b][1] / 100) - BRACKETS[b][2];
    return 0;
  }
  function calc(i) {
    var sh = shares(i), heir = sh.length;
    if (heir < 1) return { error: '法定相続人が0人です（配偶者・子・父母・兄弟姉妹のいずれかを入力してください）' };
    var basic = 30000000 + 6000000 * heir, limit = 5000000 * heir;
    var ins = int(i.lifeInsurance), ret = int(i.deathRetirement);
    var taxIns = Math.max(0, ins - limit), taxRet = Math.max(0, ret - limit);
    var lv = int(i.landValue), la = num(i.landArea), tk = TOKUREI[i.tokureiType] || TOKUREI.none, red = 0;
    if (i.tokureiType !== 'none' && TOKUREI[i.tokureiType] && lv > 0 && la > 0) {
      var la100 = Math.round(la * 100), ap100 = Math.min(la100, tk[0] * 100);
      red = idiv(lv * tk[1] * ap100, 100 * la100); // exact integer floor of lv*rate*(applicable/area); area to 0.01 m2
    }
    var landAfter = Math.max(0, lv - red);
    var base = int(i.cashSecurities) + int(i.otherRealEstate) + int(i.otherAssets) + taxIns + taxRet + int(i.giftAddback);
    var debts = int(i.debtsFuneral);
    var netBefore = Math.max(0, base + lv - debts), net = Math.max(0, base + landAfter - debts);
    var taxable = Math.max(0, net - basic), total = 0, k;
    if (taxable > 0) for (k = 0; k < sh.length; k++) total += taxOn(Math.floor(taxable * sh[k].n / (sh[k].d * 1000)) * 1000);
    var hasSp = !!i.hasSpouse, spR = hasSp ? Math.min(1, num(i.spouseRatio)) : 0, surR = Math.min(1, num(i.surchargeRatio));
    var spShare = hasSp ? sh[0] : { n: 0, d: 1 };
    var spActual = Math.floor(net * spR), spBase = net > 0 ? Math.floor(total * (spActual / net)) : 0;
    var spLimit = Math.max(160000000, Math.floor(net * spShare.n / spShare.d));
    var spCredit = hasSp && net > 0 ? Math.floor(total * (Math.min(spActual, spLimit) / net)) : 0;
    var spFinal = Math.max(0, spBase - spCredit), others = total - spBase;
    var surBase = Math.floor(total * surR), sur = Math.floor(surBase * 0.2);
    var fin = spFinal + others + sur, status;
    if (netBefore <= basic) status = 'NO_FILING_NEEDED';
    else if (fin === 0) status = 'FILING_REQUIRED_TAX_ZERO';
    else status = 'FILING_REQUIRED_WITH_TAX';
    return { heirCount: heir, basicDeduction: basic, nonTaxableLimit: limit, taxableInsurance: taxIns, taxableRetirement: taxRet,
      landReduction: red, netBeforeTokurei: netBefore, netEstate: net, taxableEstate: taxable, totalTax: total,
      spouseCredit: spCredit, spouseFinalTax: spFinal, surchargeTax: sur, finalTotalTax: fin, filingStatus: status };
  }
  var api = { calc: calc, shares: shares };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.InheritCalc = api;
})(typeof window !== 'undefined' ? window : this);
