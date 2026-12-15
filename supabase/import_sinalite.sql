-- Builds products and variants from the SinaLite capture (print price + cheapest ground shipping to the GTA).
-- cost = SinaLite price + shipping. List price = cost x 1.65 (65% markup), free shipping at checkout.
begin;

update public.settings set default_markup_pct = 65, shipping_flat = 0 where id = 1;

create temp table map (path text, slug text, name text, category text, short text, sort int, img text) on commit drop;
insert into map values
('business-cards/14pt-matte-satin-aq','business-cards-14pt-matte','Classic Matte Business Cards (14pt)','Business Cards','Smooth matte finish on a sturdy 14pt card. Easy to write on, easy on the budget.',10,'realty-print-group-real-estate-business-cards'),
('business-cards/16pt-matte-satin-aq','business-cards-16pt-matte','Premium Matte Business Cards (16pt)','Business Cards','Thicker 16pt stock with a soft matte finish. Our most popular agent card.',11,'realty-print-group-real-estate-business-cards'),
('business-cards/16pt-uv','business-cards-16pt-high-gloss','High Gloss Business Cards (16pt UV)','Business Cards','Bright, shiny UV coating that makes listing photos and headshots pop.',12,'realty-print-group-real-estate-business-cards'),
('business-cards/18pt-matte-silk-lamination','business-cards-18pt-silk','Silk Laminated Business Cards (18pt)','Business Cards','Heavy 18pt card with a velvety silk lamination. Feels luxury in the hand.',13,'realty-print-group-real-estate-business-cards'),
('business-cards/18pt-gloss-lamination','business-cards-18pt-gloss-laminated','Gloss Laminated Business Cards (18pt)','Business Cards','Heavy 18pt card with a durable gloss lamination that resists scuffs.',14,'realty-print-group-real-estate-business-cards'),
('print-products/postcards/14pt-matte-satin-aq','postcards-14pt-matte','Matte Postcards (14pt)','Postcards','Just Listed and Just Sold postcards on a solid 14pt matte stock.',20,'realty-print-group-just-listed-postcards-mailbox'),
('print-products/postcards/16pt-matte-satin-aq','postcards-16pt-matte','Premium Matte Postcards (16pt)','Postcards','Thicker 16pt matte postcards that stand out in the mailbox.',21,'realty-print-group-just-listed-postcards-mailbox'),
('print-products/postcards/16pt-uv','postcards-16pt-high-gloss','High Gloss Postcards (16pt UV)','Postcards','Glossy UV coated postcards for vivid listing photos.',22,'realty-print-group-just-listed-postcards-mailbox'),
('print-products/postcards/14pt-writable-aq-c1s','postcards-14pt-writable','Writable Back Postcards (14pt)','Postcards','Glossy front, uncoated back you can write on or run through a printer for addresses.',23,'realty-print-group-just-listed-postcards-mailbox'),
('print-products/postcards/18pt-matte-silk-lamination','postcards-18pt-silk','Silk Laminated Postcards (18pt)','Postcards','Heavy 18pt postcards with a silky laminated feel for luxury listings.',24,'realty-print-group-just-listed-postcards-mailbox'),
('print-products/greeting-cards/14pt-matte-satin-aq','greeting-cards-14pt-matte','Folded Greeting Cards with Envelopes','Postcards','Holiday and thank you cards for past clients, scored, folded and shipped with envelopes.',25,'realty-print-group-just-listed-postcards-mailbox'),
('print-products/flyers/100lb-gloss-text','feature-sheets-100lb-gloss','Gloss Feature Sheets (100lb)','Feature Sheets','Glossy listing feature sheets for showings and open houses.',30,'realty-print-group-listing-feature-sheets-brochures'),
('print-products/flyers/100lb-matte-satin-aq','feature-sheets-100lb-matte','Matte Feature Sheets (100lb)','Feature Sheets','Matte finish feature sheets with no glare, easy to write notes on.',31,'realty-print-group-listing-feature-sheets-brochures'),
('print-products/brochures/100lb-gloss-text','brochures-100lb-gloss','Gloss Folded Brochures (100lb)','Feature Sheets','Half fold or tri fold listing brochures, printed both sides on gloss.',32,'realty-print-group-listing-feature-sheets-brochures'),
('print-products/brochures/100lb-matte-satin-aq','brochures-100lb-matte','Matte Folded Brochures (100lb)','Feature Sheets','Half fold or tri fold listing brochures with an elegant matte finish.',33,'realty-print-group-listing-feature-sheets-brochures'),
('print-products/door-hangers/14pt-matte-satin-aq','door-hangers-14pt-matte','Matte Door Hangers (14pt)','Door Hangers','Sturdy 4.25 x 11 door hangers with a die cut hole and slit.',40,'realty-print-group-open-house-door-hanger'),
('print-products/door-hangers/14pt-uv-high-gloss','door-hangers-14pt-high-gloss','High Gloss Door Hangers (14pt UV)','Door Hangers','Glossy 4.25 x 11 door hangers that grab attention on the doorstep.',41,'realty-print-group-open-house-door-hanger'),
('print-products/magnets/magnets-14pt','magnets-14pt','Fridge Magnets (14pt)','Magnets','Thin, light printed magnets that families keep on the fridge.',50,'realty-print-group-real-estate-calendar-magnet'),
('print-products/magnets/cut-to-shape-magnets-20mil','magnets-20mil-thick','Thick Magnets (20mil)','Magnets','Extra thick 20mil magnets that hold strong and feel premium.',51,'realty-print-group-real-estate-calendar-magnet'),
('print-products/magnets/car-magnets-30mil','car-magnets-30mil','Car Door Magnets (30mil)','Magnets','Heavy duty vehicle magnets with rounded corners. Your brand on every drive.',52,'realty-print-group-real-estate-calendar-magnet'),
('print-products/calendars/100lb-gloss-text','wall-calendars','Wall Calendars (8.5 x 11)','Magnets','Saddle stitched 28 page wall calendars that stay up all year.',53,'realty-print-group-real-estate-calendar-magnet'),
('large-format/coroplast-signs/4mm-coroplast','coroplast-lawn-signs','Coroplast Lawn Signs (4mm)','Signs','Weatherproof coroplast signs, H stand compatible. Great for open house and directional signs.',60,'realty-print-group-real-estate-lawn-sign-rider'),
('large-format/aluminum-signs/3mm-aluminum-signs','aluminum-signs','Aluminum Signs (3mm)','Signs','Rigid 3mm aluminum panels with top corner holes for hanging on a sign post.',61,'realty-print-group-real-estate-lawn-sign-rider'),
('large-format/h-stands-for-signs/h-stands','h-stands','H Stands (wire sign stakes)','Signs','Metal H stakes for coroplast lawn signs. Sold in packs.',62,'realty-print-group-real-estate-lawn-sign-rider'),
('large-format/foam-board/4mm-foam-board','foam-board-signs','Foam Board Signs (4mm)','Signs','Light indoor boards for easels, open house welcome signs and presentations.',63,'realty-print-group-real-estate-lawn-sign-rider'),
('large-format/a-frame-signs/4mm-coroplast','a-frame-sign-inserts','A Frame Sign Inserts (pair)','Signs','Printed coroplast inserts for A frame sidewalk stands, same design both sides.',64,'realty-print-group-real-estate-lawn-sign-rider'),
('large-format/a-frame-stands/a-frame-stands','a-frame-stands','A Frame Stands','Signs','Folding A frame sidewalk stands that hold your printed inserts.',65,'realty-print-group-real-estate-lawn-sign-rider'),
('large-format/vinyl-banners/13oz-matte-vinyl','vinyl-banners','Vinyl Banners (13oz matte)','Banners','Outdoor matte vinyl banners, hemmed with grommets in all 4 corners.',70,'realty-print-group-open-house-retractable-banner'),
('large-format/pull-up-banners/13oz-matte-vinyl','retractable-banner-standard','Retractable Banner (33 x 81)','Banners','Pull up banner with stand and carry bag. Sets up in seconds at open houses.',71,'realty-print-group-open-house-retractable-banner'),
('large-format/pull-up-banners/premium-stand-13oz-matte-vinyl','retractable-banner-premium','Premium Retractable Banner (33 x 81)','Banners','Sturdier premium stand for agents and teams who set up every weekend.',72,'realty-print-group-open-house-retractable-banner'),
('large-format/pull-up-banners/table-top-13-oz-matte-vinyl','retractable-banner-tabletop','Tabletop Retractable Banner (11 x 18)','Banners','Mini pull up banner for reception desks, seminars and sign in tables.',73,'realty-print-group-open-house-retractable-banner'),
('large-format/x-frame-banners/13oz-matte-vinyl','x-frame-banner','X Frame Banner with Stand (23.6 x 63)','Banners','Light X frame banner and stand, a budget friendly open house display.',74,'realty-print-group-open-house-retractable-banner'),
('large-format/table-covers/table-covers-6-ft-table','table-cover-6ft','Printed Table Cover (6 ft)','Banners','Branded polyester cover for 6 ft tables at events and home shows.',75,'realty-print-group-open-house-retractable-banner'),
('print-products/presentation-folders/standard-matte-aq','presentation-folders','Presentation Folders (9 x 12)','Brokerage','Matte pocket folders with a business card slit for listing and buyer packages.',80,'realty-print-group-brokerage-team-print-order'),
('stationery/notepads/60lb-uncoated-50pgs','notepads-50-sheets','Branded Notepads (50 sheets)','Brokerage','Glued notepads, 50 sheets each. Great client gifts and open house leave behinds.',81,'realty-print-group-brokerage-team-print-order'),
('stationery/letterhead/60lb-uncoated','letterhead','Letterhead (8.5 x 11)','Brokerage','Brokerage and team letterhead on smooth 60lb uncoated paper.',82,'realty-print-group-brokerage-team-print-order');

-- latest good capture per SinaLite product
create temp table cap on commit drop as
select distinct on (product) product path, data from public.sinalite_capture
where data ? 'rows' and (data->>'gen') in ('3','4','5') and product not like '\_\_%' and jsonb_array_length(data->'rows') > 0
order by product, (data->>'gen') desc, id desc;

-- prices re-read for rows the first pass missed
create temp table fix on commit drop as
select f->>'path' path, f->'o' o,
  coalesce(nullif(nullif(regexp_replace(f->>'price', '[^0-9.]', '', 'g'), ''), '0.00')::numeric,
           case when f->>'pp' ~ '^[0-9.]+$' then (f->>'pp')::numeric end) price
from (select data from public.sinalite_capture where product = '__fix' order by id desc limit 1) c,
     jsonb_array_elements(c.data->'rows') f;

create temp table r on commit drop as
select m.*, c.data->>'pid' pid, x.o, x.price, x.ship_amt,
  (regexp_match(x.o->>'size', '^([\d.]+)\s*x\s*([\d.]+)'))[1]::numeric tw,
  (regexp_match(x.o->>'size', '^([\d.]+)\s*x\s*([\d.]+)'))[2]::numeric th
from map m join cap c on c.path = m.path
cross join lateral (
  select e->'o' o,
    coalesce(nullif(nullif(regexp_replace(e->>'price', '[^0-9.]', '', 'g'), ''), '0.00')::numeric,
             (select fx.price from fix fx where fx.path = c.path and fx.o = e->'o' limit 1)) price,
    (e->'ship'->>1)::numeric ship_amt
  from jsonb_array_elements(c.data->'rows') e
) x
where x.price > 0 and coalesce(x.o->>'qty','') ~ '^\d+$';

-- if a shipping quote failed, use the highest quote seen for that product so we never under charge
update r set ship_amt = s.mx from (select path, max(ship_amt) mx from r group by path) s where r.ship_amt is null and s.path = r.path;
update r set ship_amt = 25 where ship_amt is null;

delete from public.products where slug in (select slug from map);
insert into public.products (slug, name, category, short_description, image_url, default_markup_pct, sort, active)
select slug, name, category, short, '/assets/photos/' || img || '.webp', 65, sort, true from map where path in (select path from r);

insert into public.product_variants (product_id, options, quantity, cost, trim_w, trim_h, sides, turnaround, sinalite_sku, active, sort)
select p.id,
  jsonb_strip_nulls(jsonb_build_object(
    'Size', case when r.o->>'size' is not null and r.o->>'size' !~ '^29.5' then r.o->>'size' || case when r.o->>'size' ~ 'ft$' then '' else ' in' end end,
    'Sides', case
      when r.path like 'large-format/coroplast%' then case when r.o->>'Stock' ~ 'Same Image' then 'Two sided, same design' else 'One sided' end
      when r.path in (select path from r r2 where r2.o->>'Stock' ~ '1 Side' intersect select path from r r3 where r3.o->>'Stock' ~ '2 Side')
        then case when r.o->>'Stock' ~ '2 Side' then 'Two sided' else 'One sided' end end,
    'Corners', case r.o->>'Round Corners' when 'YES' then 'Rounded' when 'NO' then 'Square' end,
    'Fold', r.o->>'Fold Type',
    'Style', r.o->>'Sides'
  )),
  (r.o->>'qty')::int,
  round(r.price + r.ship_amt, 2),
  case when r.path like '%table-covers%' or r.path like '%h-stands%' then null
       when r.path like '%greeting-cards%' then r.tw else r.tw end,
  r.th,
  case when r.o->>'Stock' ~ '2 Side' and r.o->>'Stock' !~ 'Same Image' then 2 else 1 end,
  r.o->>'Turnaround',
  'SinaLite ' || r.path || ' | ' || (select string_agg(k || ': ' || v, ', ') from jsonb_each_text(r.o) t(k, v)) || ' | print $' || r.price || ' + ship $' || r.ship_amt,
  true,
  (r.o->>'qty')::int
from r join public.products p on p.slug = r.slug;

commit;

select p.category, p.name, count(v.*) variants, min(v.cost) min_cost, max(v.cost) max_cost
from public.products p join public.product_variants v on v.product_id = p.id group by 1,2, p.sort order by p.sort;
