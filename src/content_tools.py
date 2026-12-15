"""Free tool pages: the calculator markup plus explanatory content for search."""

def res(rows):
    return '<div class="rows">' + ''.join(f'<div><span>{a}</span><b id="{b}"></b></div>' for a, b in rows) + '</div>'

def field(id, label, value, help='', prefix='', step='any', minv='0', maxv=None):
    mx = f' max="{maxv}"' if maxv else ''
    return f'<div><label for="{id}">{label}</label><input id="{id}" type="number" inputmode="decimal" value="{value}" min="{minv}"{mx} step="{step}">{f"<div class=help>{help}</div>" if help else ""}</div>'

def down_mode(name, idp):
    return f'''<div><label>Down payment</label><div class="range-row"><input id="{idp}" type="number" inputmode="decimal" value="20" min="0" step="any" aria-label="Down payment amount"><div class="seg-choice" role="radiogroup" aria-label="Down payment type"><label><input type="radio" name="{name}" value="pct" checked><span>%</span></label><label><input type="radio" name="{name}" value="amt"><span>$</span></label></div></div></div>'''

TOOL_PAGES = {
'mortgage-calculator': dict(
    title='Canadian Mortgage Payment Calculator',
    desc='Free Canadian mortgage calculator with semi-annual compounding, CMHC insurance, accelerated bi-weekly payments and balance after a 5 year term.',
    h1='Canadian mortgage payment calculator',
    lead='Built for Canadian rules: semi-annual compounding, CMHC insurance added automatically and accelerated payment options. Share it with clients or use it at your next buyer meeting.',
    form='''<form class="tool-panel form" data-tool="mortgage" novalidate>
<div><label for="m-price">Purchase price</label><input id="m-price" type="number" inputmode="decimal" value="750000" min="0" step="1000"></div>
''' + down_mode('m-down-mode', 'm-down') + '''
<div class="row"><div><label for="m-rate">Interest rate (%)</label><input id="m-rate" type="number" inputmode="decimal" value="4.29" min="0" step="0.01"></div>
<div><label for="m-amort">Amortization (years)</label><select id="m-amort"><option>15</option><option>20</option><option selected>25</option><option>30</option></select></div></div>
<div><label for="m-freq">Payment frequency</label><select id="m-freq"><option value="monthly">Monthly</option><option value="semi-monthly">Semi-monthly</option><option value="bi-weekly">Bi-weekly</option><option value="accelerated-bi-weekly">Accelerated bi-weekly</option><option value="weekly">Weekly</option><option value="accelerated-weekly">Accelerated weekly</option></select></div>
<p class="help" id="m-warn" role="status" style="margin:0"></p>
</form>''',
    result='<div class="result-panel" aria-live="polite"><p style="margin:0" id="m-out-label">Payment per month</p><div class="big" id="m-out"></div>' + res([('Mortgage before insurance', 'm-r-principal'), ('CMHC premium', 'm-r-prem'), ('Total mortgage', 'm-r-total'), ('Total interest to pay off', 'm-r-interest'), ('Paid off in', 'm-r-years'), ('Balance after a 5 year term', 'm-r-5yr')]) + '</div>',
    body='''<h2>How Canadian mortgage payments are calculated</h2>
<p>Canadian fixed rate mortgages are compounded semi-annually, not monthly. That is why a Canadian payment is slightly lower than a US calculator shows for the same rate. This calculator converts the posted rate to the right rate for each payment frequency.</p>
<h3>Accelerated payments, explained</h3>
<p>An accelerated bi-weekly payment is half of the monthly payment, paid every two weeks. Because there are 26 bi-weekly periods in a year, you make the equivalent of one extra monthly payment each year. That shortens the amortization and saves interest. Regular bi-weekly payments simply spread the monthly amount over 26 payments and don't speed things up.</p>
<h3>Down payment and CMHC insurance</h3>
<p>With less than 20% down, the mortgage needs default insurance and the premium is added to the loan. The minimum down payment is 5% of the first $500,000 and 10% of the portion above that, for homes under $1.5 million. Homes at $1.5 million or more need at least 20% down.</p>''',
    faqs=[('Why is my Canadian payment lower than a US calculator shows?', 'Canadian fixed rate mortgages compound twice a year by law, while most US calculators assume monthly compounding. Semi-annual compounding produces a slightly lower effective rate.'), ('Is accelerated bi-weekly worth it?', 'It adds roughly one extra monthly payment per year, which can take years off a 25 year amortization. Buyers should check their budget can handle the slightly higher annual total.'), ('Does this include property tax?', 'No. This calculator shows principal and interest, plus the CMHC premium added to the loan. Property tax, insurance and condo fees are extra.')],
),
'land-transfer-tax-calculator': dict(
    title='Ontario and Toronto Land Transfer Tax Calculator',
    desc='Free Ontario land transfer tax calculator with Toronto municipal land transfer tax and first-time homebuyer rebates. Updated for current Toronto rates.',
    h1='Ontario and Toronto land transfer tax calculator',
    lead='Estimate provincial land transfer tax, Toronto municipal land transfer tax and first-time buyer rebates in seconds. A great tool to walk buyers through closing costs.',
    form='''<form class="tool-panel form" data-tool="ltt" novalidate>
<div><label for="l-price">Purchase price</label><input id="l-price" type="number" inputmode="decimal" value="850000" min="0" step="1000"></div>
<label class="check"><input type="checkbox" id="l-toronto"><span>The home is in the City of Toronto</span></label>
<label class="check"><input type="checkbox" id="l-ftb"><span>The buyer is a first-time homebuyer</span></label>
<p class="help" style="margin:0">Rates shown are for homes with one or two single-family residences.</p>
</form>''',
    result='<div class="result-panel" aria-live="polite"><p style="margin:0">Total land transfer tax</p><div class="big" id="l-out"></div>' + res([('Ontario land transfer tax', 'l-r-on'), ('Toronto municipal land transfer tax', 'l-r-to'), ('First-time buyer rebates', 'l-r-reb'), ('You pay', 'l-r-total')]) + '</div>',
    body='''<h2>Ontario land transfer tax rates</h2>
<div class="table-wrap"><table><thead><tr><th>Portion of the price</th><th class="num">Rate</th></tr></thead><tbody>
<tr><td>Up to $55,000</td><td class="num">0.5%</td></tr><tr><td>$55,000 to $250,000</td><td class="num">1.0%</td></tr><tr><td>$250,000 to $400,000</td><td class="num">1.5%</td></tr><tr><td>$400,000 to $2,000,000</td><td class="num">2.0%</td></tr><tr><td>Over $2,000,000 (one or two single-family residences)</td><td class="num">2.5%</td></tr></tbody></table></div>
<p>First-time homebuyers can receive a refund of up to $4,000 of the provincial tax, which covers the full tax on homes up to about $368,000.</p>
<h2>Toronto municipal land transfer tax</h2>
<p>Homes in the City of Toronto pay a municipal land transfer tax on top of the provincial tax. Its rates match the provincial rates up to $2 million, then rise in steps for high value homes: 2.5% to $3 million, then higher graduated rates above $3 million that took effect April 1, 2026. First-time buyers can receive a Toronto rebate of up to $4,475.</p>
<div class="callout"><p>This calculator gives estimates for residential purchases. Eligibility rules for rebates are specific, and non-resident speculation taxes may also apply. Buyers should confirm amounts with their real estate lawyer.</p></div>''',
    faqs=[('Who pays land transfer tax in Ontario?', 'The buyer pays land transfer tax when the purchase closes. Their lawyer usually collects and remits it as part of closing costs.'), ('How much is the first-time buyer rebate?', 'Up to $4,000 on the Ontario tax and up to $4,475 on the Toronto tax, for buyers who meet the first-time buyer rules.'), ('Do homes outside Toronto pay municipal land transfer tax?', 'Within Ontario, only the City of Toronto charges a municipal land transfer tax. Homes elsewhere in the province pay the provincial tax only.')],
),
'cmhc-insurance-calculator': dict(
    title='CMHC Mortgage Insurance and Minimum Down Payment Calculator',
    desc='Free CMHC insurance calculator: minimum down payment, loan-to-value, mortgage default insurance premium and Ontario PST, using current Canadian rules.',
    h1='CMHC insurance and minimum down payment calculator',
    lead='See the minimum down payment, the default insurance premium and the total mortgage for any price. Uses the current $1.5 million insured price limit.',
    form='''<form class="tool-panel form" data-tool="cmhc" novalidate>
<div><label for="c-price">Purchase price</label><input id="c-price" type="number" inputmode="decimal" value="650000" min="0" step="1000"></div>
''' + down_mode('c-down-mode', 'c-down').replace('value="20"', 'value="10"') + '''
<label class="check"><input type="checkbox" id="c-30"><span>30 year amortization (first-time buyers and new builds)</span></label>
<p class="help" style="margin:0">Minimum down payment for this price: <b id="c-min"></b></p>
<p class="help" id="c-note" role="status" style="margin:0"></p>
</form>''',
    result='<div class="result-panel" aria-live="polite"><p style="margin:0">Insurance premium added to the mortgage</p><div class="big" id="c-out"></div>' + res([('Loan to value', 'c-r-ltv'), ('Premium rate', 'c-r-rate'), ('Premium', 'c-r-prem'), ('Ontario PST on premium, paid at closing', 'c-r-pst'), ('Total mortgage', 'c-r-total')]) + '</div>',
    body='''<h2>Minimum down payment in Canada</h2>
<ul class="ticks"><li>Homes up to $500,000: 5% of the price.</li><li>Homes from $500,000 to under $1.5 million: 5% of the first $500,000 plus 10% of the rest.</li><li>Homes at $1.5 million or more: at least 20%, and default insurance is not available.</li></ul>
<h2>CMHC premium rates</h2>
<div class="table-wrap"><table><thead><tr><th>Loan to value</th><th class="num">Premium on the loan</th></tr></thead><tbody>
<tr><td>Up to 65%</td><td class="num">0.60%</td></tr><tr><td>65.01% to 75%</td><td class="num">1.70%</td></tr><tr><td>75.01% to 80%</td><td class="num">2.40%</td></tr><tr><td>80.01% to 85%</td><td class="num">2.80%</td></tr><tr><td>85.01% to 90%</td><td class="num">3.10%</td></tr><tr><td>90.01% to 95%</td><td class="num">4.00%</td></tr></tbody></table></div>
<p>Insurance is required when the down payment is under 20%. The premium is usually added to the mortgage. In Ontario, provincial sales tax of 8% applies to the premium and is paid at closing, not added to the loan. A 0.20% surcharge applies to eligible 30 year amortizations.</p>''',
    faqs=[('When is CMHC insurance required?', 'When the down payment is less than 20% of the purchase price. Homes priced at $1.5 million or more are not eligible and need at least 20% down.'), ('Is the premium paid upfront?', 'The premium is normally added to the mortgage balance. In Ontario, the sales tax on the premium is paid in cash at closing.'), ('Who offers mortgage default insurance?', 'CMHC, Sagen and Canada Guaranty all offer mortgage default insurance in Canada. Premiums are similar; this calculator uses CMHC\'s published rates.')],
),
'affordability-calculator': dict(
    title='Home Affordability Calculator with the Canadian Stress Test',
    desc='Free Canadian home affordability calculator using the mortgage stress test, GDS and TDS limits and minimum down payment rules. Estimate a buyer\'s maximum price.',
    h1='Home affordability calculator with the stress test',
    lead='Estimate the maximum purchase price a buyer could qualify for, using the stress test, typical debt service limits and Canadian down payment rules.',
    form='''<form class="tool-panel form" data-tool="affordability" novalidate>
<div class="row">''' + field('a-income', 'Household income (yearly)', '140000') + field('a-debts', 'Monthly debt payments', '600', 'Car loans, credit cards, lines of credit') + '''</div>
<div class="row">''' + field('a-down', 'Down payment', '100000') + field('a-rate', 'Interest rate (%)', '4.29', '', '', '0.01') + '''</div>
<div class="row"><div><label for="a-amort">Amortization (years)</label><select id="a-amort"><option>20</option><option selected>25</option><option>30</option></select></div>''' + field('a-tax', 'Property tax (monthly)', '450') + '''</div>
<div class="row">''' + field('a-heat', 'Heating (monthly)', '120') + field('a-condo', 'Condo fees (monthly)', '0') + '''</div>
</form>''',
    result='<div class="result-panel" aria-live="polite"><p style="margin:0">Estimated maximum purchase price</p><div class="big" id="a-out"></div>' + res([('Stress test rate used', 'a-r-q'), ('Maximum qualifying payment', 'a-r-max'), ('Mortgage amount', 'a-r-mort'), ('Payment at the actual rate', 'a-r-pay'), ('Limited by', 'a-r-limit')]) + '</div>',
    body='''<h2>How lenders work out affordability</h2>
<p>Lenders qualify buyers at a stress test rate: the greater of 5.25% or the contract rate plus 2%. They then check two ratios.</p>
<ul class="ticks"><li><strong>Gross debt service (GDS):</strong> housing costs (mortgage payment, property tax, heating and half of condo fees) should be no more than about 39% of gross income.</li><li><strong>Total debt service (TDS):</strong> housing costs plus all other debt payments should be no more than about 44% of gross income.</li></ul>
<p>The purchase price is also limited by the down payment, because of Canada's minimum down payment rules.</p>
<div class="callout"><p>This is an estimate for planning conversations only. Lenders look at credit, employment and other factors, and limits vary. Buyers should get a mortgage pre-approval.</p></div>''',
    faqs=[('What is the mortgage stress test?', 'Federally regulated lenders qualify borrowers at the higher of 5.25% or their contract rate plus 2%, to make sure they could handle higher payments.'), ('Why does the down payment limit the price?', 'Canadian rules set a minimum down payment based on price. Even with strong income, a buyer needs enough down payment for the home they choose.'), ('Should buyers spend the maximum?', 'Not necessarily. The maximum is what a lender may approve, not what fits every budget. Encourage buyers to plan for maintenance, savings and lifestyle.')],
),
'commission-calculator': dict(
    title='Real Estate Commission Calculator for Agents',
    desc='Free real estate commission calculator for Canadian agents: gross commission, brokerage split, fees and HST to see your take home on a deal.',
    h1='Real estate commission calculator',
    lead='See what a deal is really worth to you after the brokerage split and fees, and how much HST to collect and set aside.',
    form='''<form class="tool-panel form" data-tool="commission" novalidate>
<div class="row">''' + field('k-price', 'Sale price', '900000', '', '', '1000') + field('k-rate', 'Your side commission (%)', '2.5', '', '', '0.05') + '''</div>
<div class="row">''' + field('k-split', 'Your split (%)', '80', 'The share of commission you keep', '', '1', '0', '100') + field('k-fees', 'Fees per deal ($)', '350', 'Transaction, desk or admin fees') + '''</div>
<div class="row">''' + field('k-hst', 'HST rate (%)', '13', 'Ontario HST is 13%', '', '0.5') + '''<div></div></div>
</form>''',
    result='<div class="result-panel" aria-live="polite"><p style="margin:0">Your take home before income tax</p><div class="big" id="k-out"></div>' + res([('Gross commission', 'k-r-gross'), ('Your share', 'k-r-agent'), ('Brokerage share', 'k-r-brok'), ('Fees', 'k-r-fees'), ('HST collected on your share', 'k-r-hst')]) + '</div>',
    body='''<h2>Understanding your commission</h2>
<p>Commission is calculated on the sale price, then divided with your brokerage based on your agreement. Fees such as transaction or desk fees come off your share. If you are registered for HST, you collect it on your commission and remit it, so it is not income.</p>
<h3>Set aside for marketing</h3>
<p>Many agents put a fixed percentage of every commission into their marketing budget. It keeps farming and listing marketing consistent even in slower months. Read our <a href="/blog/real-estate-marketing-budget-plan/">annual print budget guide</a> for a simple plan.</p>
<div class="callout"><p>Splits, caps and fees vary widely between brokerages. Check your own agreement and speak with your accountant about income tax and HST.</p></div>''',
    faqs=[('Do agents charge HST on commission?', 'Agents registered for HST charge it on their commission. Many agents must register once their revenue passes the small supplier threshold. Ask your accountant about your situation.'), ('What is a typical brokerage split?', 'It varies widely, from traditional splits to high split and capped models. Use your own numbers in the calculator.'), ('Does this include income tax?', 'No. The result is your take home before income tax.')],
),
}
