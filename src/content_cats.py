"""Product category landing pages (SEO pages that lead into the shop). Written for every kind of business."""

GENERAL_POSTS = ['print-file-setup-bleed-safe-zone-resolution', 'business-card-paper-stocks-and-finishes', 'cmyk-vs-rgb-for-print']

CAT_CONTENT = {
'business-cards': dict(
    title='Business Cards Printed in Canada',
    desc='Premium business cards on thick 14pt, 16pt and 18pt stocks with matte, gloss and silk finishes. See prices instantly, order as a guest, free shipping in Ontario.',
    h1='Business cards that feel as solid as your business',
    lead='The card you hand over says a lot before you do. Ours are printed on thick stocks with finishes that look and feel established.',
    body='''<p>Your business card is still the most handled piece of marketing you own. It goes into wallets, onto fridges and into the pile of contacts on someone's desk. A thin card quietly says you cut corners. A heavy, crisp card with a clean layout says you take the work seriously.</p>
<p>Every order is checked twice: once by our online proof tool the moment you upload, and again by our team before it goes to press. No surprise white edges, no blurry logos and no phone numbers trimmed off.</p>''',
    popular=['Standard 3.5 x 2 inch cards, one or two sided', 'Budget friendly 14pt matte for big runs', 'Our most popular 16pt matte', 'High gloss UV cards that make photos pop', 'Silk and gloss laminated 18pt for a luxury feel', 'One design with a version for every team member'],
    specs=[('Size', '3.5 x 2 in (file with bleed 3.75 x 2.25 in)'), ('Stocks', '14pt, 16pt and 18pt card'), ('Finishes', 'Matte, high gloss UV, silk and gloss laminated'), ('Sides', 'One or both sides, full colour'), ('Quantities', '250, 500, 1,000 and 2,500')],
    tips=[('Keep the front simple', 'Logo, name and one way to reach you. Put the rest on the back.'), ('Add a QR code', 'Link it to your booking page, menu or website so the card keeps working after the handshake.'), ('Order for the whole team at once', 'One design, a file per person, all on the same order. It keeps your brand consistent.')],
    faqs=[('What size is a business card in Canada?', 'The standard is 3.5 x 2 inches. Set your file up at 3.75 x 2.25 inches so there is an eighth of an inch of bleed on every side.'), ('Which stock should I choose?', 'For most businesses 16pt is the sweet spot: noticeably thicker than office cards without the cost of the heaviest stocks. Pick 18pt silk or gloss laminated if your brand is premium.'), ('How fast can I get them?', 'Turnaround is shown on every option before you order, usually a few business days, plus shipping. Shipping is free anywhere in Ontario.')],
    posts=GENERAL_POSTS,
),
'postcards': dict(
    title='Postcards and Direct Mail Printing',
    desc='Printed postcards for promotions, announcements and Canada Post mailers. 4 x 6 to 6 x 11, 100 to 5,000 cards, instant prices and free Ontario shipping.',
    h1='Postcards that land on the kitchen counter, not in the recycling',
    lead='A good postcard is the cheapest way to put your offer in front of every home on a route. We print them sharp, thick and fast.',
    body='''<p>Postcards work because there is nothing to open. A bold photo, a clear offer and one next step, and you are in front of people in their own kitchen. Restaurants use them for menus and openings, trades use them before the busy season, clinics use them for reminders and real estate teams use them to farm a neighbourhood.</p>
<p>Pick the size that fits your message. A 4 x 6 card is perfect for a quick offer or a thank you. Bigger cards like 6 x 9 and 6 x 11 stand out in the mailbox and give you room for photos and a coupon.</p>''',
    popular=['Grand opening and new location announcements', 'Coupons and seasonal promotions', 'Canada Post Neighbourhood Mail drops', 'Event and open house invitations', 'Thank you and holiday cards', 'Just Listed and Just Sold cards for agents'],
    specs=[('Sizes', '4 x 6, 5 x 7, 6 x 9, 6 x 11 and 8.5 x 5.5 in'), ('Stocks', '14pt and 16pt matte, 16pt high gloss UV, 18pt silk'), ('Writable', '14pt cards with an uncoated back for handwriting or address labels'), ('Quantities', '100 up to 5,000'), ('Shipping', 'Free anywhere in Ontario')],
    tips=[('Lead with one big idea', 'One photo, one headline, one offer. Busy cards get skipped.'), ('Make the next step obvious', 'A QR code or a phone number in large type. Give people a reason to act this week.'), ('Leave room for the mail panel', 'If you are mailing, keep the right half of the back clear for the address and postage.')],
    faqs=[('What is the best postcard size for a mailer?', '6 x 9 inches is a great all rounder: big enough to stand out, still efficient to mail. 4 x 6 works well on a tighter budget.'), ('Can I use these with Canada Post Neighbourhood Mail?', 'Yes. Keep the back panel clear for the mailing indicia and check Canada Post\'s current size and weight rules before you order.'), ('Can you mail them for me?', 'Right now we print and ship to you. Contact us if you would like help with a mailing list or drop.')],
    posts=['door-hangers-vs-postcards', 'just-listed-postcards-that-get-calls', 'print-file-setup-bleed-safe-zone-resolution'],
),
'flyers-brochures': dict(
    title='Flyers, Sell Sheets and Brochures',
    desc='Flyers, menus, sell sheets and folded brochures on thick 100lb gloss or matte paper. 8.5 x 11, 8.5 x 14 and 11 x 17. Instant prices, free Ontario shipping.',
    h1='Flyers and brochures that people actually keep',
    lead='Menus, sell sheets, price lists and brochures on heavy 100lb paper that feels like a finished piece, not a photocopy.',
    body='''<p>A flyer is often the first thing a customer holds from your business. Thick paper and sharp colour make the difference between a menu that sits by the phone for a year and one that gets tossed by the door.</p>
<p>Choose gloss for photos and bold colour, or matte for a calm, readable finish you can write on. Folded brochures give you panels for your story, your services and a clear way to get in touch.</p>''',
    popular=['Takeout menus and price lists', 'Product sell sheets for trade shows', 'Event and community flyers', 'Half fold and tri fold brochures', 'Feature sheets for property showings', 'Handouts for clinics and classes'],
    specs=[('Sizes', '8.5 x 11, 8.5 x 14 and 11 x 17 in'), ('Paper', '100lb gloss or matte'), ('Sides', 'One or both sides'), ('Brochures', 'Half fold or tri fold, printed both sides'), ('Quantities', '50 up to 1,000')],
    tips=[('Use headings people can scan', 'Most readers look at the headings and the prices. Make those big and clear.'), ('Gloss for food and photos', 'Gloss makes colour pop. Matte is better for text heavy pages and anything people write on.'), ('Plan the folds', 'For a tri fold, the front panel and the inside flap do the selling. Put your offer there.')],
    faqs=[('What paper are your flyers printed on?', 'A thick 100lb text paper in gloss or matte, much heavier than office paper.'), ('Can you fold my brochures?', 'Yes. Choose half fold or tri fold on the brochure products and they arrive folded.'), ('Do you have templates?', 'Every product page has a free template with the bleed and safe lines already set.')],
    posts=GENERAL_POSTS,
),
'signs': dict(
    title='Coroplast Signs, Aluminum Signs and A Frames',
    desc='Weatherproof coroplast lawn signs, aluminum signs, foam boards and sidewalk A frames for businesses and events. Instant prices and free Ontario shipping.',
    h1='Signs built for Canadian weather',
    lead='Lawn signs, job site signs, sidewalk A frames and indoor boards that stay sharp through rain, wind and snow.',
    body='''<p>A sign works around the clock. Coroplast is light, waterproof and perfect for lawns, job sites, events and directions. Aluminum lasts for years on a post or a fence. Foam board is the clean choice indoors for easels, welcome signs and menus.</p>
<p>Pair coroplast signs with wire H stands so they go into the ground in seconds, and use A frame inserts to pull foot traffic in from the sidewalk.</p>''',
    popular=['Contractor and job site signs', 'Event and parking directions', 'Sidewalk A frame specials', 'Open house and directional signs', 'Indoor welcome and menu boards', 'Long lasting aluminum business signs'],
    specs=[('Coroplast', '4mm, 18 x 24, 24 x 32 and 24 x 36 in'), ('Aluminum', '3mm, 18 x 24 up to 24 x 36 in, holes for hanging'), ('Foam board', '4mm, 18 x 24 and 24 x 36 in, for indoors'), ('A frames', 'Printed inserts and reusable stands'), ('Hardware', 'Wire H stands in packs')],
    tips=[('Make it readable from the road', 'Big type, high contrast and no more than seven words on the main line.'), ('Order a few extra', 'Signs walk away. A couple of spares save a rush order later.'), ('Check local rules', 'Many towns have rules for sign size and placement. A quick look saves a fine.')],
    faqs=[('Are coroplast signs waterproof?', 'Yes. Coroplast is a corrugated plastic that handles rain and snow, and the printing is made for outdoor use.'), ('Do signs come with stakes?', 'H stands are sold separately in packs, so you only buy what you need.'), ('Can I print both sides?', 'Coroplast signs can be printed on one side or two sides with the same design.')],
    posts=['real-estate-sign-tips', 'print-file-setup-bleed-safe-zone-resolution', 'canva-hacks-for-real-estate-agents'],
),
'banners-displays': dict(
    title='Banners, Pull Up Displays and Table Covers',
    desc='Vinyl banners, retractable pull up banners, tabletop banners, X frames and printed table covers for trade shows, events and storefronts. Free Ontario shipping.',
    h1='Banners and displays that make your booth look established',
    lead='Pull up banners that set up in seconds, vinyl banners for storefronts and events, and table covers that pull it all together.',
    body='''<p>At a trade show or a community event you have a few seconds to stop someone walking by. A tall, clean pull up banner and a branded table cover make even a small booth look like an established company.</p>
<p>Vinyl banners are tough and weather resistant, with grommets in the corners so you can hang them on a fence, a wall or a storefront for a grand opening or a sale.</p>''',
    popular=['Retractable banners for trade shows', 'Grand opening and sale banners', 'Tabletop banners for counters', 'Budget friendly X frame displays', 'Printed table covers for events', 'Banners for sports teams and fundraisers'],
    specs=[('Vinyl banners', '13oz matte, 24 x 48 up to 96 x 36 in, hemmed with grommets'), ('Retractable', '33 x 81 in with stand and bag, standard or premium'), ('Tabletop', '11 x 18 in retractable'), ('X frame', '23.6 x 63 in with stand'), ('Table cover', '6 ft, 3 sided or 4 sided')],
    tips=[('Put the message at eye level', 'The top third of a pull up banner is what people see over a crowd. Logo and main line go there.'), ('Less text, bigger type', 'If it cannot be read from three metres away, it will not be read.'), ('Invest in the stand you will reuse', 'The premium stand lasts for years of events. You can reprint just the graphic later.')],
    faqs=[('Does the retractable banner include the stand?', 'Yes, every retractable banner comes with its stand and a carry bag.'), ('Can vinyl banners go outside?', 'Yes. Our 13oz vinyl is made for outdoor use and comes hemmed with grommets in the corners.'), ('Which table cover should I choose?', 'Pick 4 sided for a clean look from every angle, or 3 sided with an open back so you can sit at the table and reach your boxes.')],
    posts=GENERAL_POSTS,
),
'door-hangers': dict(
    title='Door Hangers for Local Marketing',
    desc='Matte and high gloss door hangers, 4.25 x 11 with hole and slit. 250 to 5,000. Perfect for trades, restaurants, services and campaigns. Free Ontario shipping.',
    h1='Door hangers that reach every home on the street',
    lead='No postage, no mailbox competition. A door hanger gets handled by every household on your route.',
    body='''<p>Door hangers are a favourite for trades, lawn and snow services, restaurants, cleaners and campaigns because they go exactly where you want them, street by street, with no postage cost.</p>
<p>The tall format gives you room for a photo, your services and a tear off style offer at the bottom. Print both sides and use the back for a coupon or a map.</p>''',
    popular=['Lawn care, snow removal and seasonal services', 'Restaurant menus and delivery offers', 'Contractor and renovation promos', 'Community events and campaigns', 'We were in your neighbourhood notices', 'Open house invitations'],
    specs=[('Size', '4.25 x 11 in with hole and slit'), ('Stocks', '14pt matte or 14pt high gloss UV'), ('Sides', 'One or both sides'), ('Quantities', '250 up to 5,000')],
    tips=[('Put the offer at the top', 'The top third is what people see on the door. Lead with the reason to keep it.'), ('Use the back', 'A coupon, a menu or a before and after photo makes it worth keeping.'), ('Track it', 'A unique code or QR link tells you which streets respond best.')],
    faqs=[('What size are door hangers?', 'Ours are 4.25 x 11 inches with a pre cut hole and slit so they hang on any handle.'), ('Matte or gloss?', 'Gloss makes photos pop. Matte is easier to read in sunlight and to write on.'), ('Are door hangers better than postcards?', 'They skip postage and the mailbox clutter, but you need someone to walk the route. Many businesses use both.')],
    posts=['door-hangers-vs-postcards', 'print-file-setup-bleed-safe-zone-resolution', 'canva-hacks-for-real-estate-agents'],
),
'magnets': dict(
    title='Fridge Magnets and Car Magnets',
    desc='Promotional fridge magnets, cut to shape magnets and 30mil car door magnets that keep your business in sight all year. Prices online, free Ontario shipping.',
    h1='Stay on the fridge, and top of mind, all year',
    lead='Magnets and calendars are the marketing that never gets thrown out. Your number is right there the day someone needs you.',
    body='''<p>A fridge magnet costs less than a coffee and can stay up for years. That is why plumbers, pizza shops, clinics and agents all use them. Calendars do the same job on the wall, twelve months at a time.</p>
<p>Car door magnets turn your vehicle into a moving sign and come off in seconds when you need your car back.</p>''',
    popular=['Fridge magnets for trades and takeout', 'Sports schedule magnets for local teams', 'Thick magnets that hold strong', 'Car door magnets for service vehicles', 'Branded wall calendars for clients', 'Holiday gifts for customers'],
    specs=[('Fridge magnets', '14pt, 2 x 3.5, 4 x 6 and 5 x 7 in'), ('Thick magnets', '20mil, 3.5 x 2, 4 x 4 and 4 x 6 in'), ('Car magnets', '30mil, 12 x 18, 12 x 24 and 18 x 24 in, rounded corners'), ('Calendars', '8.5 x 11 wall calendars, 28 pages'), ('Quantities', 'Car magnets from 1, the rest from 50 or 100')],
    tips=[('Make the number huge', 'People grab the magnet in a hurry. Your phone number should be the biggest thing on it.'), ('Order calendars early', 'Hand them out in November and December so they go up on January 1.'), ('Clean the car first', 'Car magnets hold best on a clean, flat steel panel. Take them off before a car wash.')],
    faqs=[('Will car magnets damage my paint?', 'Not when used properly. Apply them to a clean, dry, flat steel panel and remove them weekly to clean underneath.'), ('How thick are your magnets?', 'Choose 14pt for budget friendly giveaways or 20mil for a sturdier magnet that holds strong.'), ('When should I order calendars?', 'Order by early November so they arrive in time to hand out before the new year.')],
    posts=GENERAL_POSTS,
),
'stationery': dict(
    title='Letterhead, Presentation Folders and Notepads',
    desc='Branded letterhead, 9 x 12 presentation folders with business card slit and custom notepads. Look established in every client meeting. Free Ontario shipping.',
    h1='Stationery that makes every proposal look established',
    lead='Letterhead, presentation folders and branded notepads that make quotes, proposals and client packages look the part.',
    body='''<p>When a client opens your folder or reads your quote, the paper is part of the pitch. Clean letterhead and a sturdy pocket folder with your card tucked in say you are organised and here to stay.</p>
<p>Branded notepads are the quiet workhorse: useful gifts for clients, essentials for your desk and leave behinds that stay in sight.</p>''',
    popular=['Letterhead for quotes, letters and invoices', 'Presentation folders for proposals', 'Client welcome packages', 'Branded notepads for desks and gifts', 'Office starter kits for new teams'],
    specs=[('Letterhead', '8.5 x 11 on smooth 60lb uncoated paper, 250 to 1,000'), ('Folders', '9 x 12 with 4 inch pockets and a business card slit, 100 to 1,000'), ('Notepads', '50 sheets, 4.25 x 5.5 or 5.5 x 8.5 in, 25 to 250 pads')],
    tips=[('Keep letterhead light', 'Logo and contact details at the top or bottom. Leave the page free for the letter.'), ('Fill the folder with a plan', 'Proposal on the right, supporting pages on the left, your card in the slit.'), ('Match your business cards', 'Use the same colours and fonts so everything feels like one brand.')],
    faqs=[('Can I print on your letterhead from my office printer?', 'Yes. The smooth uncoated paper works in most laser and inkjet printers.'), ('Do folders have a business card slit?', 'Yes, on the inside pocket.'), ('How many sheets are in a notepad?', 'Each pad has 50 sheets, glued at the top.')],
    posts=GENERAL_POSTS,
),
}

CAT_CONTENT.update({
'booklets-calendars': dict(
    title='Booklets, Catalogues and Wall Calendars',
    desc='Saddle stitched booklets, catalogues, programs and wall calendars on gloss or silk text. See prices online, order as a guest and get free shipping in Ontario.',
    h1='Booklets and calendars people keep on the table',
    lead='Catalogues, programs, menus, guides and wall calendars, printed full colour and saddle stitched so they lie flat and last.',
    body="""<p>A booklet is where you get to tell the whole story. Product catalogues, event programs, church bulletins, course guides and lookbooks all work best when someone can flip through them at their own pace.</p>
<p>Wall calendars do a different job: they sit on a wall for twelve months with your name on every page. Hand them out in November and they go up on January 1.</p>""",
    popular=['8.5 x 11 product catalogues', '8.5 x 5.5 event programs and menus', 'Church bulletins and annual reports', 'Training manuals and course guides', 'Wall calendars for clients', 'Lookbooks and portfolios'],
    specs=[('Sizes', '8.5 x 11 and 8.5 x 5.5 in'), ('Pages', 'From 8 pages, in multiples of 4'), ('Paper', '80lb and 100lb gloss or silk text, 60lb offset'), ('Binding', 'Saddle stitched (stapled on the spine)'), ('Calendars', '80lb and 100lb gloss text')],
    tips=[('Count in fours', 'Saddle stitched booklets are built from folded sheets, so the page count is always a multiple of 4, cover included.'), ('Keep a safe margin', 'Keep text at least 0.25 in from the trim and further from the spine so nothing disappears into the fold.'), ('Order calendars early', 'Calendars handed out in late fall go up on the wall and stay there all year.')],
    faqs=[('How many pages can a booklet have?', 'Saddle stitched booklets start at 8 pages and go up in multiples of 4. Your options and prices show every page count we offer.'), ('Should I use gloss or silk?', 'Gloss makes photos pop and suits catalogues. Silk is easier to read under bright light and feels more premium for programs and reports.'), ('Can I send one PDF?', 'Yes. Send a single PDF with the pages in reading order, cover first. Our team checks the order before printing.')],
    posts=GENERAL_POSTS,
),
'posters-wall-graphics': dict(
    title='Posters, Window Graphics, Wall Decals and Canvas',
    desc='Large format posters, perforated window vinyl, removable wall decals, floor graphics, adhesive vinyl and stretched canvas prints. Prices online, free Ontario shipping.',
    h1='Posters and graphics that turn walls and windows into marketing',
    lead='Your storefront window and your walls are the biggest ads you already own. We print the graphics that put them to work.',
    body="""<p>Large format print changes how a space feels. A window graphic tells people walking by exactly what you do. A wall decal turns a blank office into a branded one. A canvas print makes a waiting room feel finished.</p>
<p>Perforated window vinyl lets you see out while people outside see your message. Removable wall decals come off cleanly when the season changes.</p>""",
    popular=['Perforated window vinyl for storefronts', 'Large posters for promos and events', 'Removable wall decals for offices', 'Floor graphics for queues and wayfinding', 'Stretched canvas for decor and gifts', 'Adhesive vinyl for signs and displays'],
    specs=[('Posters', '8pt C2S and 100lb gloss, up to 24 x 36 in and larger'), ('Window graphics', 'Perforated vinyl, see through from inside'), ('Wall decals', '7mil removable vinyl'), ('Floor graphics', 'Vinyl with anti slip laminate'), ('Canvas', 'Stretched on a wooden frame, ready to hang')],
    tips=[('Design for distance', 'Window and wall graphics are read from metres away. Use big type and only one message.'), ('Measure twice', 'Measure the glass or wall and leave a small margin. We print to the size you choose.'), ('Mind the light', 'Perforated vinyl reads best from the brighter side, usually outside during the day.')],
    faqs=[('Can you see through window graphics?', 'Yes, perforated window vinyl shows your design on the outside while people inside can still see out.'), ('Will wall decals damage paint?', 'Our 7mil removable vinyl is made to come off cleanly from most painted walls. Test a corner on fresh or textured paint.'), ('What resolution do I need for a large poster?', 'Around 150 DPI at full size is plenty for posters viewed from a few feet away. Our proof tool checks it when you upload.')],
    posts=GENERAL_POSTS,
),
'labels-stickers': dict(
    title='Custom Labels and Stickers',
    desc='Custom roll labels on paper, BOPP and poly, square cut labels and cut to shape vinyl decals for products, packaging and promos. Prices online, free Ontario shipping.',
    h1='Labels and stickers that make your product look store ready',
    lead='Jars, bottles, boxes, bags and laptops. Custom labels and stickers that look like they came from a much bigger brand.',
    body="""<p>A good label is often the first thing a customer touches. Roll labels make packing orders fast, waterproof BOPP holds up in the fridge and the shower, and cut to shape decals turn your logo into something people actually want to stick on things.</p>
<p>Square cut labels are ready to order online. For roll labels and cut to shape decals, <a href="/contact/">send us your size and quantity</a> or call (548) 325-8998 and we will quote you the same day.</p>
<p>Use stickers to seal bags, brand plain boxes, add a thank you to every order or hand out at events.</p>""",
    popular=['Product labels for jars and bottles', 'Waterproof BOPP labels for beverages and cosmetics', 'Packaging seals and thank you stickers', 'Cut to shape logo decals', 'Address and shipping labels', 'Event and giveaway stickers'],
    specs=[('Square cut labels', '60lb paper with slit back, order online'), ('Roll labels', 'Paper, white BOPP and poly, quoted on request'), ('Decals', 'White vinyl cut to shape, quoted on request'), ('Shapes', 'Circles, squares, rectangles and custom'), ('Quantities', 'From small runs to thousands')],
    tips=[('Pick the right material', 'Paper is great for dry goods. Choose BOPP or poly for anything that gets wet, cold or handled a lot.'), ('Check your container', 'Measure the flat area of your jar or bottle and leave room for the curve.'), ('Use rolls for speed', 'If you apply labels by hand or machine, roll labels are much faster than sheets.')],
    faqs=[('Are your labels waterproof?', 'BOPP and poly labels resist water and oil, which makes them a good fit for drinks, cosmetics and anything kept in the fridge.'), ('What is the difference between labels and decals?', 'Labels are made for products and packaging. Vinyl decals are thicker and tougher, made for laptops, windows, vehicles and gear.'), ('Can I order different designs?', 'Each design is ordered as its own item. Add as many as you need to your cart.')],
    posts=GENERAL_POSTS,
),
'cards-invitations': dict(
    title='Greeting Cards, Invitations and Bookmarks',
    desc='Custom greeting cards, holiday cards, invitations, thank you cards and bookmarks on premium, pearl and kraft papers. Prices online, free Ontario shipping.',
    h1='Cards and invitations worth keeping',
    lead='Holiday cards for clients, thank you cards for customers and invitations for the big day, on papers that feel special.',
    body="""<p>A card in the mail still means more than an email. Businesses use them to thank clients, celebrate the holidays and welcome new customers. Families use them for weddings, birthdays, showers and graduations.</p>
<p>Choose pearl, kraft or foil for something extra, and print a different message inside and out.</p>""",
    popular=['Holiday cards for clients', 'Thank you cards for customers', 'Wedding invitations and save the dates', 'Birthday and shower invitations', 'Bookmarks for authors, libraries and churches', 'Event invitations'],
    specs=[('Greeting cards', 'Folded, 14pt matte, UV, pearl, kraft and foil'), ('Invitations', '14pt flat cards, matte, UV, pearl, kraft and foil'), ('Bookmarks', '14pt and 16pt, many finishes'), ('Sizes', 'Standard card and invitation sizes'), ('Writable', 'Uncoated inside options for a handwritten note')],
    tips=[('Leave room to write', 'If you want to sign every card, choose a writable or uncoated inside.'), ('Order holiday cards early', 'Plan to have cards in hand by the first week of December.'), ('Match the envelope', 'Standard sizes fit envelopes you can find anywhere.')],
    faqs=[('Can I write on the cards?', 'Yes. Choose a writable or uncoated stock so pen ink dries without smudging.'), ('Do you print invitations for personal events?', 'Absolutely. Weddings, birthdays, showers and graduations are all welcome, no business needed.'), ('When should I order holiday cards?', 'Order by mid November to have them in hand with time to sign and mail.')],
    posts=GENERAL_POSTS,
),
'promo-products': dict(
    title='Custom Mugs, Tumblers, Bottles and Promotional Products',
    desc='Custom printed mugs, tumblers, stainless steel bottles, coasters, mouse pads and keychains with your logo or photo. Prices online, free Ontario shipping.',
    h1='Branded products people use every day',
    lead='A mug on a desk or a bottle at the gym is seen hundreds of times. Promotional products keep working long after the event.',
    body="""<p>Swag works when it is useful. Mugs, tumblers and bottles get used daily, coasters and mouse pads sit on desks for years and keychains go everywhere.</p>
<p>Use them as client gifts, staff welcome kits, event giveaways or merch for your fans. They also make great personal gifts with a family photo.</p>""",
    popular=['Ceramic mugs for clients and staff', 'Stainless tumblers and bottles', 'Coasters for restaurants and bars', 'Mouse pads for offices', 'Keychains for giveaways', 'Photo gifts for family'],
    specs=[('Mugs', '11oz and 15oz ceramic'), ('Drinkware', '20oz tumblers and 17oz stainless bottles'), ('Desk', 'Mouse pads and coasters'), ('Small items', 'Keychains'), ('Print', 'Full colour sublimation')],
    tips=[('Keep the logo bold', 'Simple, high contrast logos look best on curved surfaces.'), ('Think about the user', 'Pick the product your customer will actually use, not the cheapest one.'), ('Bundle a kit', 'A mug, notepad and card in a box makes a memorable welcome gift.')],
    faqs=[('Are the mugs dishwasher safe?', 'Sublimated ceramic mugs hold up well. For the longest life we suggest hand washing.'), ('Can I print a photo?', 'Yes. Full colour printing is perfect for photos and detailed artwork.'), ('Can I order just one?', 'Many promotional products can be ordered in small quantities. You will see every quantity and price on the product.')],
    posts=GENERAL_POSTS,
),
})
