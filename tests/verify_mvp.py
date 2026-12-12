#!/usr/bin/env python3
"""Independent Python reference (exact Fraction/int arithmetic) vs calc.js via node. Exit 0 only if all pass."""
import json, math, os, random, subprocess, sys
from fractions import Fraction
HERE = os.path.dirname(os.path.abspath(__file__))
BR = [(10_000_000, 10, 0), (30_000_000, 15, 500_000), (50_000_000, 20, 2_000_000), (100_000_000, 30, 7_000_000),
      (200_000_000, 40, 17_000_000), (300_000_000, 45, 27_000_000), (600_000_000, 50, 42_000_000), (float('inf'), 55, 72_000_000)]
TK = {'none': (0, 0), 'residential': (330, 80), 'business': (400, 80), 'rental': (200, 50)}
BASE = dict(hasSpouse=False, children=0, parents=0, siblings=0, cashSecurities=0, landValue=0, landArea=0, tokureiType='none',
            otherRealEstate=0, otherAssets=0, lifeInsurance=0, deathRetirement=0, giftAddback=0, debtsFuneral=0, spouseRatio=0, surchargeRatio=0)

def shares(i):
    C, P, S, sp = i['children'], i['parents'], i['siblings'], i['hasSpouse']
    if sp:
        if C: return [Fraction(1, 2)] + [Fraction(1, 2 * C)] * C
        if P: return [Fraction(2, 3)] + [Fraction(1, 3 * P)] * P
        if S: return [Fraction(3, 4)] + [Fraction(1, 4 * S)] * S
        return [Fraction(1)]
    n = C or P or S
    return [Fraction(1, n)] * n if n else []

def ref(i):
    sh = shares(i); h = len(sh)
    if h < 1: return {'error': True}
    basic = 30_000_000 + 6_000_000 * h; lim = 5_000_000 * h
    ti = max(0, i['lifeInsurance'] - lim); tr = max(0, i['deathRetirement'] - lim)
    lv, la = i['landValue'], i['landArea']; red = 0
    if i['tokureiType'] != 'none' and lv > 0 and la > 0:
        a, r = TK[i['tokureiType']]
        red = math.floor(Fraction(lv) * r / 100 * (Fraction(str(min(la, a))) / Fraction(str(la))))
    other = i['cashSecurities'] + i['otherRealEstate'] + i['otherAssets'] + ti + tr + i['giftAddback']
    nb = max(0, other + lv - i['debtsFuneral']); net = max(0, other + lv - red - i['debtsFuneral'])
    taxable = max(0, net - basic); total = 0
    if taxable:
        for s in sh:
            amt = math.floor(taxable * s / 1000) * 1000
            for up, rt, ded in BR:
                if amt <= up: total += amt * rt // 100 - ded; break
    sp = i['hasSpouse']; spR = Fraction(min(1, i['spouseRatio'])).limit_denominator(10**6) if sp else Fraction(0)
    sur = Fraction(min(1, i['surchargeRatio'])).limit_denominator(10**6)
    spA = math.floor(net * spR); spB = math.floor(total * Fraction(spA, net)) if net else 0
    lim2 = max(160_000_000, math.floor(net * sh[0])) if sp else 0
    cr = math.floor(total * Fraction(min(spA, lim2), net)) if sp and net else 0
    spF = max(0, spB - cr); oth = total - spB
    sc = math.floor(math.floor(total * sur) * Fraction(1, 5))
    fin = spF + oth + sc
    st = 'NO_FILING_NEEDED' if nb <= basic else ('FILING_REQUIRED_TAX_ZERO' if fin == 0 else 'FILING_REQUIRED_WITH_TAX')
    return dict(basicDeduction=basic, taxableInsurance=ti, landReduction=red, netBeforeTokurei=nb, netEstate=net, taxableEstate=taxable,
                totalTax=total, spouseCredit=cr, surchargeTax=sc, finalTotalTax=fin, filingStatus=st)

def run_js(cases):
    p = subprocess.run(['node', os.path.join(HERE, '_eval.js')], input=json.dumps(cases), capture_output=True, text=True)
    if p.returncode: print(p.stderr); sys.exit(2)
    return json.loads(p.stdout)

T = [
 ('T01', dict(hasSpouse=True, children=2, cashSecurities=45_000_000), dict(basicDeduction=48_000_000, netEstate=45_000_000, taxableEstate=0, totalTax=0, finalTotalTax=0, filingStatus='NO_FILING_NEEDED')),
 ('T02', dict(hasSpouse=True, children=2, cashSecurities=200_000_000, spouseRatio=0.5), dict(basicDeduction=48_000_000, netEstate=200_000_000, taxableEstate=152_000_000, totalTax=27_000_000, spouseCredit=13_500_000, finalTotalTax=13_500_000, filingStatus='FILING_REQUIRED_WITH_TAX')),
 ('T03', dict(hasSpouse=True, children=1, cashSecurities=20_000_000, landValue=50_000_000, landArea=300, tokureiType='residential', spouseRatio=1), dict(basicDeduction=42_000_000, landReduction=40_000_000, netBeforeTokurei=70_000_000, netEstate=30_000_000, taxableEstate=0, finalTotalTax=0, filingStatus='FILING_REQUIRED_TAX_ZERO')),
 ('T04', dict(children=2, cashSecurities=50_000_000, landValue=66_000_000, landArea=440, tokureiType='residential', lifeInsurance=15_000_000, debtsFuneral=1_400_000), dict(basicDeduction=42_000_000, taxableInsurance=5_000_000, landReduction=39_600_000, netEstate=80_000_000, taxableEstate=38_000_000, totalTax=4_700_000, finalTotalTax=4_700_000, filingStatus='FILING_REQUIRED_WITH_TAX')),
 ('T05', dict(siblings=2, cashSecurities=82_000_000, surchargeRatio=1), dict(basicDeduction=42_000_000, netEstate=82_000_000, taxableEstate=40_000_000, totalTax=5_000_000, surchargeTax=1_000_000, finalTotalTax=6_000_000, filingStatus='FILING_REQUIRED_WITH_TAX')),
 ('T06', dict(hasSpouse=True, debtsFuneral=5_000_000), dict(basicDeduction=36_000_000, netEstate=0, taxableEstate=0, totalTax=0, finalTotalTax=0, filingStatus='NO_FILING_NEEDED')),
]
fail = 0
cases = [dict(BASE, **t[1]) for t in T]
out = run_js(cases)
for (n, _, exp), o, c in zip(T, out, cases):
    bad = {k: (o.get(k), v) for k, v in exp.items() if o.get(k) != v}
    r = ref(c); bad2 = {k: (o.get(k), v) for k, v in r.items() if o.get(k) != v}
    ok = not bad and not bad2
    print(n, 'PASS' if ok else 'FAIL %s %s' % (bad, bad2)); fail += not ok
random.seed(126); rc = []
for _ in range(2000):
    rc.append(dict(BASE, hasSpouse=random.random() < .6, children=random.choice([0, 0, 1, 2, 3, 4]), parents=random.choice([0, 1, 2]), siblings=random.choice([0, 1, 2, 3]),
        cashSecurities=random.randint(0, 500_000_000), landValue=random.choice([0, random.randint(1, 200_000_000)]), landArea=random.choice([0, 80, 199.5, 330, 440, 999.9]),
        tokureiType=random.choice(list(TK)), otherRealEstate=random.randint(0, 50_000_000), lifeInsurance=random.choice([0, random.randint(0, 40_000_000)]),
        deathRetirement=random.choice([0, random.randint(0, 40_000_000)]), giftAddback=random.choice([0, random.randint(0, 20_000_000)]),
        debtsFuneral=random.choice([0, random.randint(0, 30_000_000)]), spouseRatio=random.choice([0, .25, .5, .75, 1]), surchargeRatio=random.choice([0, .25, .5, 1])))
ro = run_js(rc); mism = 0
for c, o in zip(rc, ro):
    r = ref(c)
    if r.get('error'):
        mism += 0 if o.get('error') else 1; continue
    d = {k: (o.get(k), v) for k, v in r.items() if o.get(k) != v}
    if d: mism += 1; print('MISMATCH', d, c)
print('RANDOM 2000 cases mismatches:', mism); fail += mism > 0
print('ALL TESTS PASSED' if not fail else 'FAILED'); sys.exit(1 if fail else 0)
