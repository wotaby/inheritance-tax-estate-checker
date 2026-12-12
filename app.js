(function () {
  'use strict';
  var KEY = 'inheritance_tax_estate_checker_v1';
  var C = window.InheritCalc;
  var NUM = ['children','parents','siblings','cashSecurities','landValue','landArea','otherRealEstate','otherAssets','lifeInsurance','deathRetirement','giftAddback','debtsFuneral','spouseRatio','surchargeRatio'];
  var DEFAULTS = { hasSpouse:true, children:2, parents:0, siblings:0, cashSecurities:60000000, landValue:0, landArea:0, tokureiType:'none',
    otherRealEstate:0, otherAssets:0, lifeInsurance:0, deathRetirement:0, giftAddback:0, debtsFuneral:0, spouseRatio:0.5, surchargeRatio:0 };
  var PRESETS = [
    { name:'標準世帯（配偶者＋子2人・預貯金等2億円）', v:{ hasSpouse:true, children:2, parents:0, siblings:0, cashSecurities:200000000, landValue:0, landArea:0, tokureiType:'none', lifeInsurance:0, debtsFuneral:0, spouseRatio:0.5, surchargeRatio:0 } },
    { name:'自宅あり特例ケース（特例で税額0円でも申告必須）', v:{ hasSpouse:true, children:1, parents:0, siblings:0, cashSecurities:20000000, landValue:50000000, landArea:300, tokureiType:'residential', lifeInsurance:0, debtsFuneral:0, spouseRatio:1, surchargeRatio:0 } },
    { name:'兄弟姉妹相続（2割加算）', v:{ hasSpouse:false, children:0, parents:0, siblings:2, cashSecurities:82000000, landValue:0, landArea:0, tokureiType:'none', lifeInsurance:0, debtsFuneral:0, spouseRatio:0, surchargeRatio:1 } }
  ];
  var $ = function (id) { return document.getElementById(id); };
  var yen = function (n) { return Number(n).toLocaleString('ja-JP') + '円'; };
  var STATUS = { NO_FILING_NEEDED:['申告不要（原則）','ok'], FILING_REQUIRED_TAX_ZERO:['税額0円だが申告必須','warn'], FILING_REQUIRED_WITH_TAX:['申告・納税必須','ng'] };
  function load() { var s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; } return Object.assign({}, DEFAULTS, s); }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function read() {
    var st = { hasSpouse: $('hasSpouse').checked, tokureiType: $('tokureiType').value };
    NUM.forEach(function (k) { var v = parseFloat($(k).value); st[k] = isFinite(v) && v > 0 ? v : 0; });
    return st;
  }
  function write(st) { $('hasSpouse').checked = !!st.hasSpouse; $('tokureiType').value = st.tokureiType; NUM.forEach(function (k) { $(k).value = st[k]; }); }
  function render() {
    var st = read(); save(st);
    var r = C.calc(st), w = [];
    $('rError').hidden = !r.error; $('rBody').hidden = !!r.error;
    if (r.error) { $('rError').textContent = r.error; $('warns').innerHTML = ''; return r; }
    var s = STATUS[r.filingStatus];
    $('rBadge').textContent = s[0]; $('rBadge').className = 'badgebar ' + s[1];
    $('rTotal').textContent = yen(r.totalTax); $('rTaxable').textContent = yen(r.taxableEstate); $('rFinal').textContent = yen(r.finalTotalTax);
    $('tHeirs').textContent = r.heirCount + '人'; $('tBasic').textContent = yen(r.basicDeduction); $('tNonTax').textContent = yen(r.nonTaxableLimit);
    $('tRed').textContent = yen(r.landReduction); $('tNetBefore').textContent = yen(r.netBeforeTokurei); $('tNet').textContent = yen(r.netEstate);
    $('tCredit').textContent = yen(r.spouseCredit); $('tSur').textContent = yen(r.surchargeTax);
    if (r.filingStatus === 'FILING_REQUIRED_TAX_ZERO') w.push('特例・軽減で納付税額が0円でも、特例適用前の正味遺産額が基礎控除額を超えるため申告書の提出が必須です。');
    if (r.filingStatus !== 'NO_FILING_NEEDED') w.push('申告期限は、相続の開始を知った日の翌日から10か月以内です。');
    if (st.hasSpouse && st.spouseRatio > 0) w.push('配偶者の税額軽減は、遺産が未分割のままだと原則適用できません（申告期限後3年以内の分割見込書の添付が必要）。');
    if (st.surchargeRatio > 0) w.push('2割加算の対象者の取得割合を ' + st.surchargeRatio + ' として計算しています。');
    if (st.tokureiType !== 'none' && st.landValue > 0 && st.landArea <= 0) w.push('土地の面積が0のため小規模宅地等の特例は計算されていません。');
    w.push('小規模宅地等の特例は単一の宅地を選択する簡易モデルです。適用要件は税理士・税務署で確認してください。');
    $('warns').innerHTML = '';
    w.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; $('warns').appendChild(li); });
    return r;
  }
  function init() {
    PRESETS.forEach(function (p) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = p.name;
      b.addEventListener('click', function () { write(Object.assign({}, DEFAULTS, p.v)); render(); });
      $('presets').appendChild(b);
    });
    write(load());
    document.querySelectorAll('input,select').forEach(function (el) { el.addEventListener('input', render); el.addEventListener('change', render); });
    $('resetBtn').addEventListener('click', function () { write(DEFAULTS); render(); });
    $('copyBtn').addEventListener('click', function () {
      var r = render(); if (r.error) return;
      var t = '相続税チェッカー結果（参考目安）\n判定: ' + STATUS[r.filingStatus][0] + '\n相続税の総額: ' + yen(r.totalTax) + '\n最終納付税額合計: ' + yen(r.finalTotalTax);
      try { navigator.clipboard.writeText(t); $('copyBtn').textContent = 'コピーしました'; setTimeout(function () { $('copyBtn').textContent = '結果をコピー'; }, 1500); } catch (e) {}
    });
    render();
  }
  init();
})();
