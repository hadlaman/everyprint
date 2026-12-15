// Free agent calculators. Plain JavaScript, no dependencies.
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var fmt = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
  var fmt2 = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var pct = function (n, d) { return (n * 100).toFixed(d == null ? 2 : d).replace(/\.?0+$/, '') + '%'; };
  var num = function (id) { var el = document.getElementById(id); if (!el) return 0; var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, '')); return isNaN(v) ? 0 : v; };
  var val = function (id) { var el = document.getElementById(id); return el ? el.value : ''; };
  var checked = function (id) { var el = document.getElementById(id); return !!(el && el.checked); };
  var radio = function (name) { var el = document.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : ''; };
  var set = function (id, text) { var el = document.getElementById(id); if (el) el.textContent = text; };

  // ---------- Shared Canadian mortgage rules ----------
  function minDown(price) {
    if (price >= 1500000) return price * 0.2;
    if (price <= 500000) return price * 0.05;
    return 25000 + (price - 500000) * 0.1;
  }
  function premiumRate(ltv) {
    if (ltv <= 0.65) return 0.006;
    if (ltv <= 0.75) return 0.017;
    if (ltv <= 0.80) return 0.024;
    if (ltv <= 0.85) return 0.028;
    if (ltv <= 0.90) return 0.031;
    return 0.04;
  }
  // Canadian fixed rate mortgages compound semi-annually
  function periodRate(annual, perYear) { return Math.pow(1 + annual / 2, 2 / perYear) - 1; }
  function payment(principal, annual, years, perYear) {
    var i = periodRate(annual, perYear), n = years * perYear;
    if (i === 0) return principal / n;
    return principal * i / (1 - Math.pow(1 + i, -n));
  }
  function payoff(principal, annual, pay, perYear) {
    var i = periodRate(annual, perYear), bal = principal, k = 0, interest = 0;
    while (bal > 0.005 && k < 100 * perYear) { var int = bal * i; interest += int; bal = bal + int - pay; k++; }
    return { periods: k, interest: interest };
  }
  function balanceAfter(principal, annual, pay, perYear, years) {
    var i = periodRate(annual, perYear), bal = principal;
    for (var k = 0; k < years * perYear && bal > 0; k++) bal = bal * (1 + i) - pay;
    return Math.max(bal, 0);
  }

  // ---------- Mortgage payment ----------
  function mortgage() {
    var price = num('m-price'), rate = num('m-rate') / 100, years = num('m-amort');
    var downMode = radio('m-down-mode'), downIn = num('m-down');
    var down = downMode === 'pct' ? price * downIn / 100 : downIn;
    var freq = val('m-freq');
    var need = minDown(price);
    var base = Math.max(price - down, 0);
    var ltv = price ? base / price : 0;
    var insured = ltv > 0.8 && price < 1500000;
    var prem = insured ? base * (premiumRate(ltv) + (years > 25 ? 0.002 : 0)) : 0;
    var principal = base + prem;
    var monthly = payment(principal, rate, years, 12);
    var map = { monthly: [12, monthly], 'semi-monthly': [24, payment(principal, rate, years, 24)], 'bi-weekly': [26, payment(principal, rate, years, 26)],
      'accelerated-bi-weekly': [26, monthly / 2], weekly: [52, payment(principal, rate, years, 52)], 'accelerated-weekly': [52, monthly / 4] };
    var f = map[freq] || map.monthly;
    var po = payoff(principal, rate, f[1], f[0]);
    var label = { monthly: 'per month', 'semi-monthly': 'twice a month', 'bi-weekly': 'every two weeks', 'accelerated-bi-weekly': 'every two weeks', weekly: 'per week', 'accelerated-weekly': 'per week' }[freq];
    set('m-out', fmt2.format(f[1]));
    set('m-out-label', 'Payment ' + label);
    set('m-r-principal', fmt.format(base));
    set('m-r-prem', insured ? fmt.format(prem) : 'Not required');
    set('m-r-total', fmt.format(principal));
    set('m-r-interest', fmt.format(po.interest));
    set('m-r-years', (po.periods / f[0]).toFixed(1) + ' years');
    set('m-r-5yr', fmt.format(balanceAfter(principal, rate, f[1], f[0], 5)));
    var warn = $('#m-warn');
    if (warn) {
      if (price && down < need - 0.5) warn.textContent = 'The minimum down payment for this price is ' + fmt.format(need) + '.';
      else if (years > 25 && insured) warn.textContent = 'Insured mortgages over 25 years are limited to eligible first-time buyers and new builds, and carry a 0.20% premium surcharge, which is included here.';
      else warn.textContent = '';
    }
  }

  // ---------- Land transfer tax (Ontario and Toronto) ----------
  function brackets(price, rows) {
    var tax = 0, prev = 0;
    for (var k = 0; k < rows.length; k++) {
      var top = rows[k][0], r = rows[k][1];
      if (price > prev) tax += (Math.min(price, top) - prev) * r;
      prev = top;
    }
    return tax;
  }
  var ON = [[55000, .005], [250000, .01], [400000, .015], [2000000, .02], [Infinity, .025]];
  var TO = [[55000, .005], [250000, .01], [400000, .015], [2000000, .02], [3000000, .025], [4000000, .044], [5000000, .0545], [10000000, .065], [20000000, .0755], [Infinity, .086]];
  function ltt() {
    var price = num('l-price'), toronto = checked('l-toronto'), ftb = checked('l-ftb');
    var on = brackets(price, ON), to = toronto ? brackets(price, TO) : 0;
    var onReb = ftb ? Math.min(on, 4000) : 0, toReb = ftb && toronto ? Math.min(to, 4475) : 0;
    var total = on + to - onReb - toReb;
    set('l-out', fmt2.format(total));
    set('l-r-on', fmt2.format(on));
    set('l-r-to', toronto ? fmt2.format(to) : 'Not applicable');
    set('l-r-reb', ftb ? '−' + fmt2.format(onReb + toReb) : 'Not applicable');
    set('l-r-total', fmt2.format(total));
  }

  // ---------- CMHC insurance ----------
  function cmhc() {
    var price = num('c-price'), downMode = radio('c-down-mode'), downIn = num('c-down'), thirty = checked('c-30');
    var down = downMode === 'pct' ? price * downIn / 100 : downIn;
    var need = minDown(price), base = Math.max(price - down, 0), ltv = price ? base / price : 0;
    var insured = ltv > 0.8;
    var eligible = price < 1500000;
    var rate = insured ? premiumRate(ltv) + (thirty ? 0.002 : 0) : 0;
    var prem = insured && eligible ? base * rate : 0;
    set('c-min', fmt.format(need));
    set('c-r-ltv', pct(ltv, 1));
    set('c-r-rate', insured && eligible ? pct(rate) : 'None');
    set('c-r-prem', fmt.format(prem));
    set('c-r-pst', fmt.format(prem * 0.08));
    set('c-r-total', fmt.format(base + prem));
    set('c-out', insured && eligible ? fmt.format(prem) : fmt.format(0));
    var msg = '';
    if (down < need - 0.5) msg = 'This down payment is below the minimum of ' + fmt.format(need) + ' for this price.';
    else if (!insured) msg = 'With 20% or more down, mortgage default insurance is not required.';
    else if (!eligible) msg = 'Homes priced at $1.5 million or more are not eligible for default insurance and need at least 20% down.';
    set('c-note', msg);
  }

  // ---------- Affordability ----------
  function affordability() {
    var income = num('a-income'), debts = num('a-debts'), down = num('a-down'), rate = num('a-rate') / 100, years = num('a-amort');
    var tax = num('a-tax'), heat = num('a-heat'), condo = num('a-condo');
    var q = Math.max(rate + 0.02, 0.0525);
    var housing = tax + heat + condo * 0.5;
    var gds = income * 0.39 / 12 - housing;
    var tds = income * 0.44 / 12 - debts - housing;
    var maxPay = Math.max(Math.min(gds, tds), 0);
    var i = periodRate(q, 12), n = years * 12;
    var maxMortgage = i ? maxPay * (1 - Math.pow(1 + i, -n)) / i : maxPay * n;
    var byIncome = maxMortgage + down;
    var byDown = down <= 25000 ? down / 0.05 : down < 125000 ? 500000 + (down - 25000) / 0.1 : down < 300000 ? 1499999 : down / 0.2;
    var price = Math.max(Math.min(byIncome, byDown), 0);
    var actualPay = payment(Math.max(price - down, 0), rate, years, 12);
    set('a-out', fmt.format(price));
    set('a-r-q', pct(q));
    set('a-r-max', fmt.format(maxPay));
    set('a-r-mort', fmt.format(Math.max(price - down, 0)));
    set('a-r-pay', fmt.format(actualPay));
    set('a-r-limit', byIncome <= byDown ? 'Income and debts' : 'Down payment rules');
  }

  // ---------- Commission ----------
  function commission() {
    var price = num('k-price'), rate = num('k-rate') / 100, split = num('k-split') / 100, fees = num('k-fees'), hst = num('k-hst') / 100;
    var gross = price * rate, agent = gross * split, net = agent - fees;
    set('k-out', fmt.format(net));
    set('k-r-gross', fmt.format(gross));
    set('k-r-agent', fmt.format(agent));
    set('k-r-brok', fmt.format(gross - agent));
    set('k-r-fees', '−' + fmt.format(fees));
    set('k-r-hst', fmt.format(net * hst));
  }

  var tools = { mortgage: mortgage, ltt: ltt, cmhc: cmhc, affordability: affordability, commission: commission };
  document.querySelectorAll('[data-tool]').forEach(function (form) {
    var fn = tools[form.getAttribute('data-tool')];
    if (!fn) return;
    form.addEventListener('input', fn);
    form.addEventListener('change', fn);
    form.addEventListener('submit', function (e) { e.preventDefault(); fn(); });
    form.querySelectorAll('[data-sync]').forEach(function (range) {
      var target = document.getElementById(range.getAttribute('data-sync'));
      range.addEventListener('input', function () { target.value = range.value; fn(); });
      target.addEventListener('input', function () { range.value = target.value; });
    });
    fn();
  });
})();
