"""Free printables and copy banks for agents."""
from layout import esc

def checklist(groups):
    out = ''
    for g, items in groups:
        out += f'<h3>{esc(g)}</h3><ul class="checklist">' + ''.join(f'<li><span>{esc(i)}</span></li>' for i in items) + '</ul>'
    return out

def copy_bank(groups, prefix):
    out, n = '', 0
    for g, items in groups:
        out += f'<h2 style="font-size:26px;margin-top:1.4em">{esc(g)}</h2>'
        for t in items:
            n += 1
            out += f'<div class="copy-block"><p id="{prefix}{n}">{esc(t)}</p><button class="btn secondary small" type="button" data-copy="{prefix}{n}">Copy</button></div>'
    return out

PRINT_BAR = '<div class="no-print" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:24px"><button class="btn" type="button" data-print>Print or save as PDF</button><a class="btn secondary" href="/freebies/">More freebies</a></div>'

SIGNIN = '''<div class="no-print card flat form" style="margin-bottom:24px">
<p style="margin:0"><b>Personalise before printing.</b> Your details appear on the sheet as you type.</p>
<div class="row"><div><label for="si-addr">Listing address</label><input id="si-addr" type="text" placeholder="24 Maple Avenue, Guelph"></div><div><label for="si-date">Open house date</label><input id="si-date" type="text" placeholder="Sunday, 2 to 4 pm"></div></div>
<div class="row"><div><label for="si-agent">Your name and title</label><input id="si-agent" type="text" placeholder="Jane Agent, Sales Representative"></div><div><label for="si-brok">Brokerage</label><input id="si-brok" type="text" placeholder="Your Brokerage Name, Brokerage"></div></div>
</div>
<div class="printable">
<div style="display:flex;justify-content:space-between;gap:20px;align-items:flex-end;border-bottom:3px solid #0B1220;padding-bottom:14px;margin-bottom:18px;flex-wrap:wrap">
<div><p style="margin:0;font-size:14px;color:#5B6475">Welcome to our open house</p><h2 style="margin:4px 0 0" data-out="si-addr">Listing address</h2><p style="margin:4px 0 0" data-out="si-date">Date and time</p></div>
<div style="text-align:right"><b data-out="si-agent">Your name</b><br><span data-out="si-brok">Your brokerage</span></div></div>
<div class="table-wrap"><table class="lines"><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Working with an agent?</th><th>Pre-approved?</th><th>Thinking of selling?</th></tr></thead><tbody>''' + '<tr><td></td><td></td><td></td><td>Y / N</td><td>Y / N</td><td>Y / N</td></tr>' * 14 + '''</tbody></table></div>
<p style="font-size:12px;color:#5B6475;margin-top:12px">By signing in you agree that we may contact you about this home and similar properties. You can ask us to stop at any time.</p>
</div>
<script>document.querySelectorAll('.form input[id^=si-]').forEach(function(i){i.addEventListener('input',function(){var o=document.querySelector('[data-out="'+i.id+'"]');if(o)o.textContent=i.value||i.placeholder;});});</script>'''

LISTING = checklist([
    ('Before the listing goes live', ['Signed listing agreement and seller disclosures complete', 'Pricing strategy agreed, with comparable sales reviewed', 'Professional photography booked, plus video or virtual tour', 'Floor plan measured', 'Home prep checklist sent to the seller', 'Lawn sign and riders ordered', 'Feature sheets designed and ordered', 'Listing description written and proofread twice', 'Brokerage name and your title checked on every piece']),
    ('Launch week', ['Listing live on MLS® and your website', 'Lawn sign installed square to the street', 'Just Listed postcards mailed to the surrounding streets', 'Social posts scheduled for the week', 'Email to your buyer list and agent network', 'Lockbox and showing instructions set', 'Open house date confirmed and door hangers ordered']),
    ('Open house', ['Directional signs at every turn from the main road', 'Neighbour door hangers delivered the day before', 'Feature sheets, sign-in sheet and business cards on the table', 'Banner stand at the entry', 'Follow up messages sent the same day']),
    ('After an offer', ['Sold rider on the sign', 'Seller updated with next steps and closing timeline', 'Just Sold postcards mailed to the same streets', 'Thank you to everyone who helped', 'Past client follow up scheduled for one month after closing']),
])

SELLER = checklist([
    ('Outside', ['Mow, edge and clear leaves or snow from paths', 'Wash the front door and replace a worn doormat', 'Make the house number easy to read', 'Add a planter or two by the entry', 'Clean windows inside and out', 'Tidy the garage and side yard']),
    ('Every room', ['Remove personal photos and collections', 'Clear at least half of every surface', 'Replace burnt out bulbs with matching colour bulbs', 'Open blinds and curtains for showings', 'Fix squeaky doors, loose handles and dripping taps', 'Touch up scuffed paint']),
    ('Kitchen', ['Clear counters except one or two decorative items', 'Clean appliance fronts and inside the oven', 'Hide dish racks, sponges and small appliances', 'Organise the pantry; buyers open cupboards']),
    ('Bathrooms', ['Fresh white towels', 'Re-caulk tubs and showers if needed', 'Put toiletries away', 'Close toilet lids']),
    ('Bedrooms and closets', ['Make beds with neutral bedding', 'Remove a third of what hangs in closets', 'Clear floors and under beds']),
    ('Showing day', ['Pets and pet items out of sight', 'Lights on, thermostat comfortable', 'Valuables and medications locked away', 'Garbage taken out', 'Leave 15 minutes before the showing']),
])

BUYER = checklist([
    ('Get to know them', ['Why are you moving, and why now?', 'Ideal move in date and any hard deadlines', 'Who else is involved in the decision?', 'What do you love and dislike about your current home?']),
    ('Budget and financing', ['Pre-approval status and lender contact', 'Comfortable monthly payment, not just the maximum', 'Down payment source and amount', 'Closing costs reviewed, including land transfer tax', 'First-time buyer programs discussed']),
    ('Must haves', ['Neighbourhoods and commute limits', 'Bedrooms, bathrooms and parking', 'Schools or other location needs', 'Deal breakers', 'Nice to haves to break ties']),
    ('How we will work together', ['Buyer representation agreement explained and signed', 'How showings will be booked and how quickly', 'Preferred way and times to communicate', 'What happens in multiple offers', 'Inspection and condition strategy', 'Next steps and first showing date']),
])

CAPTIONS = [
    ('Just listed', ['Just listed on {street}. Bright, move in ready and close to everything that matters. Message me for the feature sheet.', 'New on the market in {neighbourhood}. Three reasons buyers will love it: {reason 1}, {reason 2} and {reason 3}. Showings start {day}.', 'This one won\'t last long. {Bedrooms} bedrooms, {feature} and a backyard made for summer. Link in bio for the full listing.', 'Neighbours, you get the first look. Join us for a sneak peek before the public open house on {day}.', 'If you have been waiting for the right home in {neighbourhood}, this is your sign. Literally. It went up this morning.']),
    ('Open house', ['Open house this {day}, {time}. Coffee is on me. {address}', 'Come for the {feature}, stay for the {feature}. Open house {day} from {time}.', 'Thinking about buying in {neighbourhood}? Come see what your budget gets you this weekend.', 'Thank you to everyone who came through today. If you missed it, message me for a private showing.', 'Doors open at {time}. Bring your questions about the neighbourhood, the market or the home.']),
    ('Just sold', ['Sold in {days} days on {street}. Congratulations to my wonderful sellers. Curious what your home is worth? Let\'s talk.', 'Another happy family in {neighbourhood}. Thank you for trusting me with such an important move.', 'Sold over asking in {neighbourhood}. Buyers are still looking here, and I have more of them than homes.', 'From keys to closing in {weeks} weeks. Here is what we did to get this home sold.', 'Sold. Thank you to everyone who came to the open house and helped make this one happen.']),
    ('Market updates', ['{Neighbourhood} market update: homes are selling in an average of {days} days. Here is what that means if you are thinking of moving.', 'Three things buyers are asking me about right now, and my honest answers.', 'Is it a good time to sell? It depends on three things. Swipe through to see which one applies to you.', 'Interest rates changed this week. Here is what it means for your monthly payment, in plain English.', 'Spring market checklist: what to do now if you want to list in the next six months.']),
    ('Personal brand and client care', ['Behind every sign is a lot of work. Here is a peek at a typical listing week.', 'My favourite part of this job? Handing over the keys. Congratulations, {client names}.', 'Supporting local today at {business}. This is one of the reasons I love working in {neighbourhood}.', 'A huge thank you to my past clients. Your referrals are the best compliment I could receive.', 'Questions about buying or selling? No pressure, just answers. My inbox is always open.']),
    ('Seasonal', ['Fall home checklist: clean the gutters, test smoke detectors and book a furnace service.', 'Happy holidays from my family to yours. Thank you for an incredible year in {neighbourhood}.', 'Spring is coming and so are buyers. If you are thinking of selling, now is the time to prepare.', 'Summer staging tip: a few planters by the front door make a better first impression than any filter.', 'New year, new goals. If one of yours is a new home, let\'s make a plan together.']),
]

SCRIPTS = [
    ('Before you call', ['Check every number against the National Do Not Call List and your own internal do not call list before any cold call. Keep calls friendly, brief and respectful, and always offer to remove people who are not interested.']),
    ('Just sold circle prospecting', ['Hi, this is {name} with {brokerage}. I\'m calling because I just helped your neighbours at {address} sell their home, and we had more interested buyers than we could help. Have you or anyone you know thought about moving in the next year or so?', 'If not now, would it be helpful if I sent you a quick estimate of what homes like yours are selling for? No obligation, just good information to have.']),
    ('Expired listing', ['Hi, this is {name} with {brokerage}. I noticed your home at {address} came off the market, and I\'m sorry it didn\'t sell. Are you still hoping to move?', 'I don\'t want to criticise anyone\'s work, but I would love to share what I would do differently with pricing, presentation and marketing. Would you be open to a 15 minute conversation this week?']),
    ('For sale by owner', ['Hi, this is {name} with {brokerage}. I saw your home on {street} is for sale, and I respect that you are selling it yourself. I\'m not calling to pressure you. I work with buyers in this area. Would you be open to showing it to a qualified buyer of mine?', 'If it would help, I\'m happy to share a free list of recent sales nearby so you can check your price against the market.']),
    ('Open house follow up', ['Hi {first name}, it\'s {name} from the open house at {address} on {day}. Thanks so much for stopping by. Did the home tick your boxes, or was something missing?', 'I also have a few homes coming up that aren\'t online yet. Would you like me to send you the ones that match what you\'re looking for?']),
    ('Past client check in', ['Hi {first name}, it\'s {name}. It\'s been about a year since you moved into {street}. How are you settling in? Anything I can help with, from contractors to property tax questions?', 'By the way, I\'m always grateful for introductions. If anyone you know mentions moving, I would be happy to help them the same way.']),
    ('Asking for a review or referral', ['Hi {first name}, it was a pleasure helping you with your move. If you were happy with my work, would you mind leaving a short review? It really helps families find an agent they can trust. Here is the link: {link}']),
]

CALENDAR = [
    ('January', 'Year ahead market forecast', 'Last year\'s sales in the neighbourhood and three things to watch this year.', 'Free home value estimate'),
    ('February', 'Love where you live', 'Five local businesses you love, with a short note on each.', 'Tell me your favourite spot'),
    ('March', 'Spring selling prep', 'A six week checklist for homeowners thinking of listing this spring.', 'Book a pre-listing walk through'),
    ('April', 'Just Sold spotlight', 'Your best recent sale with days on market and a short seller quote.', 'See what your home could sell for'),
    ('May', 'Garden and curb appeal', 'Curb appeal tips that cost under $200.', 'Download the seller prep checklist'),
    ('June', 'Mid-year market snapshot', 'Average price, days on market and number of sales for the area.', 'Get your personalised report'),
    ('July', 'Community event calendar', 'Summer events, markets and festivals nearby.', 'Follow me for local updates'),
    ('August', 'Back to school', 'School catchments and a back to school checklist for families.', 'Moving before the school year? Let\'s talk'),
    ('September', 'Fall maintenance', 'Gutters, furnace, smoke detectors: a one page fall checklist.', 'Save this for your fridge'),
    ('October', 'Neighbourhood Just Sold recap', 'Every sale you were part of this year on one card.', 'Thinking of moving in spring?'),
    ('November', 'Client appreciation', 'An invitation to your client appreciation event or pie giveaway.', 'RSVP by phone or QR code'),
    ('December', 'Calendar magnet', 'A full year calendar magnet with your contact details.', 'Happy holidays from my family to yours'),
]

def calendar_html():
    rows = ''.join(f'<tr><td><b>{m}</b></td><td>{esc(t)}</td><td>{esc(c)}</td><td>{esc(a)}</td></tr>' for m, t, c, a in CALENDAR)
    return f'''<div class="printable"><h2>12 month farming calendar</h2><p class="muted">One postcard theme a month. Mix in Just Listed and Just Sold cards whenever you have them.</p>
<div class="table-wrap"><table><thead><tr><th>Month</th><th>Theme</th><th>What to put on the card</th><th>Call to action</th></tr></thead><tbody>{rows}</tbody></table></div>
<p style="margin-top:16px;font-size:14px" class="muted">Tip: order your December calendar magnets by early November.</p></div>'''

FREEBIE_PAGES = {
    'open-house-sign-in-sheet': dict(title='Free Open House Sign-In Sheet (Printable)', desc='Free printable open house sign-in sheet for real estate agents. Add your listing address and brokerage, then print or save as PDF.', h1='Open house sign-in sheet', lead='Type your listing details, then print or save as a PDF. It asks the three questions that matter for follow up.', body=SIGNIN, kind='print'),
    'listing-launch-checklist': dict(title='Listing Launch Checklist for Real Estate Agents', desc='A free printable listing launch checklist: everything from signed listing to open house and Just Sold follow up.', h1='Listing launch checklist', lead='Every step from signed listing agreement to Just Sold postcard, so nothing slips through on a busy week.', body=f'<div class="printable"><h2>Listing launch checklist</h2>{LISTING}</div>', kind='print'),
    'seller-home-prep-checklist': dict(title='Seller Home Prep Checklist (Client Ready)', desc='A free, client ready home preparation checklist to hand your sellers before photos and showings. Print or save as PDF.', h1='Seller home prep checklist', lead='Hand this to sellers at your listing appointment. It is written for homeowners, not agents.', body=f'<div class="printable"><h2>Getting your home ready to sell</h2><p class="muted">Work through this list before photos are taken. Small details make a big difference online and in person.</p>{SELLER}</div>', kind='print'),
    'buyer-consultation-checklist': dict(title='Buyer Consultation Checklist for Agents', desc='A free buyer consultation checklist for real estate agents: questions, budget, must haves and how you will work together.', h1='Buyer consultation checklist', lead='Run a confident first meeting with every buyer and set clear expectations from day one.', body=f'<div class="printable"><h2>Buyer consultation checklist</h2>{BUYER}</div>', kind='print'),
    'social-media-caption-bank': dict(title='Real Estate Social Media Caption Bank (30 Captions)', desc='Thirty real estate social media captions for listings, open houses, sold posts, market updates and client care. Copy with one click.', h1='Social media caption bank', lead='Thirty captions you can copy with one click. Swap the words in curly brackets for your details.', body=copy_bank(CAPTIONS, 'cap'), kind='copy'),
    'real-estate-scripts': dict(title='Real Estate Prospecting Scripts (Friendly, Not Pushy)', desc='Friendly real estate prospecting scripts for just sold circle calls, expired listings, FSBOs, open house follow up and past clients.', h1='Prospecting scripts that sound like a person', lead='Friendly, respectful scripts for the calls agents put off. Use them as a starting point and make them sound like you.', body=copy_bank(SCRIPTS, 'scr'), kind='copy'),
    'farming-calendar': dict(title='12 Month Real Estate Farming Calendar', desc='A free 12 month real estate farming calendar with a postcard theme, content idea and call to action for every month.', h1='12 month farming calendar', lead='Never stare at a blank postcard again. One theme for every month, ready to print and pin above your desk.', body=calendar_html(), kind='print'),
}
