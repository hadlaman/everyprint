# Code-drawn product illustrations (placeholders until real photography is added)
MID='#0A1F44'; DEEP='#133A8C'; SIG='#2F6BFF'; ICE='#E9EFFB'; W='#FFFFFF'; SKY='#DCE6F8'; GRASS='#C9D8EF'
F="font-family=\"Arial Black, 'Helvetica Neue', Arial, sans-serif\" font-weight=\"900\""
DEFS='''<defs>
<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="9"/><feOffset dy="10"/><feComponentTransfer><feFuncA type="linear" slope=".22"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="sh2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="4"/><feOffset dy="4"/><feComponentTransfer><feFuncA type="linear" slope=".18"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>'''
def svg(w,h,body,label): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="{label}">{DEFS}{body}</svg>'
def mark(x,y,s,fill=W,letters=DEEP):
    # generic agent logo: a roofline in a square (stands in for the agent's own brand)
    return f'<g transform="translate({x} {y})"><rect width="{s}" height="{s}" rx="{s*.08}" fill="{fill}"/><path d="M{s*.18} {s*.56} L{s*.5} {s*.26} L{s*.82} {s*.56}" fill="none" stroke="{letters}" stroke-width="{s*.1}" stroke-linejoin="round" stroke-linecap="round"/><rect x="{s*.3}" y="{s*.56}" width="{s*.4}" height="{s*.22}" fill="{letters}"/></g>'
def lines(x,y,w,n,gap=12,color=W,op=.55,h=5):
    return ''.join(f'<rect x="{x}" y="{y+i*gap}" width="{w*(1 if i%3!=2 else .62)}" height="{h}" rx="{h/2}" fill="{color}" opacity="{op}"/>' for i in range(n))
def card(x,y,w,h,rot,front=True):
    if front:
        inner=f'<rect width="{w}" height="{h}" rx="5" fill="{MID}"/><path d="M{w*.62} 0 H{w} V{h} H{w*.5} Z" fill="{DEEP}"/>{mark(w*.08,h*.16,h*.34)}<rect x="{w*.08}" y="{h*.64}" width="{w*.42}" height="7" rx="3" fill="{W}"/>{lines(w*.08,h*.76,w*.3,2,11,W,.5,4)}<rect width="{w}" height="{h}" rx="5" fill="url(#gl)"/>'
    else:
        inner=f'<rect width="{w}" height="{h}" rx="5" fill="{W}"/><rect x="0" y="{h-10}" width="{w}" height="10" fill="{SIG}"/><rect x="{w*.08}" y="{h*.2}" width="{w*.5}" height="9" rx="4" fill="{MID}"/>{lines(w*.08,h*.38,w*.42,3,13,MID,.35,5)}<rect x="{w*.7}" y="{h*.2}" width="{w*.2}" height="{w*.2}" fill="{MID}" opacity=".85"/>'
    return f'<g transform="translate({x} {y}) rotate({rot})" filter="url(#sh)">{inner}</g>'
def postcard(x,y,w,h,rot,word='JUST LISTED'):
    return f'''<g transform="translate({x} {y}) rotate({rot})" filter="url(#sh)">
<rect width="{w}" height="{h}" rx="4" fill="{W}"/>
<rect x="10" y="10" width="{w*.58}" height="{h-20}" fill="{SKY}"/>
<path d="M10 {h-10} L{10+w*.2} {h*.52} L{10+w*.33} {h*.66} L{10+w*.45} {h*.44} L{10+w*.58} {h-10} Z" fill="{GRASS}"/>
<path d="M{w*.17} {h*.6} L{w*.31} {h*.36} L{w*.45} {h*.6} V{h*.82} H{w*.17} Z" fill="{DEEP}"/><rect x="{w*.27}" y="{h*.66}" width="{w*.08}" height="{h*.16}" fill="{W}" opacity=".9"/>
<rect x="{w*.64}" y="14" width="{w*.32}" height="{h*.2}" fill="{MID}"/>
<text x="{w*.8}" y="{14+h*.13}" {F} font-size="{min(h*.085, w*.32/len(word)*1.45)}" fill="{W}" text-anchor="middle">{word}</text>
{lines(w*.64,h*.36,w*.3,4,13,MID,.35,5)}
<rect x="{w*.64}" y="{h-36}" width="{w*.18}" height="20" rx="3" fill="{SIG}"/>
</g>'''
def sign(x,y,s,word='JUST LISTED'):
    # coroplast sign on H stake with rider
    w=s; h=s*.7
    return f'''<g transform="translate({x} {y})">
<rect x="{w*.12}" y="{h*.34}" width="8" height="{h*1.25}" fill="#7A8AA8"/><rect x="{w*.84}" y="{h*.34}" width="8" height="{h*1.25}" fill="#7A8AA8"/>
<rect x="{w*.08}" y="{h*.34}" width="{w*.84}" height="8" fill="#7A8AA8"/>
<g filter="url(#sh)"><rect x="0" y="{h*.42}" width="{w}" height="{h}" rx="6" fill="{MID}"/>
<path d="M{w*.66} {h*.42} H{w} V{h*1.42} H{w*.52} Z" fill="{DEEP}"/>
{mark(w*.07,h*.55,h*.36)}
<rect x="{w*.07}" y="{h*1.02}" width="{w*.5}" height="12" rx="5" fill="{W}"/>
<rect x="{w*.07}" y="{h*1.14}" width="{w*.36}" height="8" rx="4" fill="{W}" opacity=".6"/>
<rect x="{w*.07}" y="{h*1.24}" width="{w*.3}" height="8" rx="4" fill="{SIG}"/>
<rect x="0" y="{h*.42}" width="{w}" height="{h}" rx="6" fill="url(#gl)"/></g>
<g filter="url(#sh2)"><rect x="{w*.06}" y="{h*.02}" width="{w*.88}" height="{h*.26}" rx="4" fill="{SIG}"/>
<text x="{w*.5}" y="{h*.2}" {F} font-size="{h*.15}" fill="{W}" text-anchor="middle">{word}</text></g>
</g>'''
def sheet(x,y,w,h,rot):
    return f'''<g transform="translate({x} {y}) rotate({rot})" filter="url(#sh)"><rect width="{w}" height="{h}" rx="3" fill="{W}"/>
<rect x="14" y="14" width="{w-28}" height="{h*.42}" fill="{SKY}"/>
<path d="M14 {14+h*.42} L{w*.3} {h*.24} L{w*.5} {h*.36} L{w*.7} {h*.2} L{w-14} {14+h*.42} Z" fill="{GRASS}"/>
<rect x="{w*.36}" y="{h*.26}" width="{w*.3}" height="{h*.2}" fill="{DEEP}"/>
<rect x="14" y="{h*.52}" width="{w*.6}" height="10" rx="4" fill="{MID}"/>
<rect x="14" y="{h*.58}" width="{w*.3}" height="8" rx="4" fill="{SIG}"/>
{lines(14,h*.66,w*.55,5,12,MID,.3,5)}
<rect x="{w*.66}" y="{h*.66}" width="{w*.25}" height="{h*.2}" fill="{ICE}"/>
<rect x="0" y="{h-16}" width="{w}" height="16" fill="{MID}"/></g>'''
def hanger(x,y,w,h,rot):
    r=w*.2
    return f'''<g transform="translate({x} {y}) rotate({rot})" filter="url(#sh)">
<path d="M0 0 H{w} V{h} H0 Z M{w/2} {w*.32} m-{r} 0 a{r} {r} 0 1 0 {2*r} 0 a{r} {r} 0 1 0 -{2*r} 0" fill="{MID}" fill-rule="evenodd"/>
<path d="M{w/2-6} {w*.32+r} L{w/2-r*.6} {w*.32+r*1.8} H{w/2+r*.6} L{w/2+6} {w*.32+r} Z" fill="{MID}" opacity="0"/>
<rect x="0" y="{h*.42}" width="{w}" height="{h*.58}" fill="{DEEP}"/>
<text x="{w/2}" y="{h*.52}" {F} font-size="{w*.1}" fill="{W}" text-anchor="middle">OPEN HOUSE</text>
<rect x="{w*.12}" y="{h*.58}" width="{w*.76}" height="{h*.16}" fill="{SKY}"/>
{lines(w*.12,h*.78,w*.7,3,12,W,.55,5)}
<rect x="{w*.12}" y="{h*.92}" width="{w*.4}" height="10" rx="4" fill="{SIG}"/></g>'''
def magnet(x,y,w,h,rot):
    return f'''<g transform="translate({x} {y}) rotate({rot})" filter="url(#sh)"><rect width="{w}" height="{h}" rx="16" fill="{W}"/>
<rect x="10" y="10" width="{w-20}" height="{h*.34}" rx="10" fill="{MID}"/>{mark(18,18,h*.24)}
<text x="{w*.58}" y="{h*.27}" {F} font-size="{h*.09}" fill="{W}" text-anchor="middle">2027</text>
<g fill="{ICE}">{''.join(f'<rect x="{14+(i%7)*((w-28)/7)+2}" y="{h*.46+(i//7)*h*.1}" width="{(w-28)/7-4}" height="{h*.08}" rx="2"/>' for i in range(35))}</g>
<rect x="{14+3*((w-28)/7)+2}" y="{h*.46+2*h*.1}" width="{(w-28)/7-4}" height="{h*.08}" rx="2" fill="{SIG}"/></g>'''
def banner(x,y,w,h):
    return f'''<g transform="translate({x} {y})"><rect x="{w*.1}" y="{h-10}" width="{w*.8}" height="14" rx="6" fill="#7A8AA8"/>
<g filter="url(#sh)"><rect x="0" y="0" width="{w}" height="{h}" fill="{MID}"/>
<path d="M0 {h*.55} L{w} {h*.38} V{h} H0 Z" fill="{DEEP}"/>
{mark(w*.18,h*.08,w*.64)}
<text x="{w/2}" y="{h*.56}" {F} font-size="{w*.14}" fill="{W}" text-anchor="middle">OPEN</text>
<text x="{w/2}" y="{h*.64}" {F} font-size="{w*.14}" fill="{W}" text-anchor="middle">HOUSE</text>
{lines(w*.14,h*.72,w*.72,3,16,W,.5,6)}
<rect x="{w*.14}" y="{h*.88}" width="{w*.72}" height="{h*.05}" fill="{SIG}"/></g></g>'''
def box(x,y,s):
    return f'''<g transform="translate({x} {y})" filter="url(#sh)">
<path d="M0 {s*.3} L{s*.5} {s*.05} L{s} {s*.3} L{s*.5} {s*.55} Z" fill="#E4CFA8"/>
<path d="M0 {s*.3} L{s*.5} {s*.55} V{s} L0 {s*.75} Z" fill="#C9AE80"/>
<path d="M{s} {s*.3} L{s*.5} {s*.55} V{s} L{s} {s*.75} Z" fill="#B89B6B"/>
<path d="M{s*.08} {s*.42} L{s*.42} {s*.6} V{s*.78} L{s*.08} {s*.6} Z" fill="{MID}"/>
<text transform="translate({s*.12} {s*.62}) skewY(28)" {F} font-style="italic" font-size="{s*.1}" fill="{W}">RPG</text></g>'''
bg=lambda w,h: ''
out={}
out['business-cards']=svg(400,300, card(70,120,190,110,-12,False)+card(140,95,190,110,-4)+card(120,150,190,110,6), 'Stack of business cards')
out['postcards']=svg(400,300, postcard(60,70,250,170,-6,'JUST SOLD')+postcard(100,95,250,170,4), 'Just Listed postcards')
out['signs']=svg(400,300, sign(100,40,200,'FOR SALE'), 'Real estate lawn sign with rider')
out['feature-sheets']=svg(400,300, sheet(95,40,150,200,-7)+sheet(165,55,150,200,5), 'Listing feature sheets')
out['door-hangers']=svg(400,300, hanger(120,30,100,240,-6)+hanger(190,40,100,240,5), 'Open house door hangers')
out['magnets']=svg(400,300, magnet(95,70,210,160,-5), 'Calendar magnet')
out['banners']=svg(400,300, banner(150,20,110,265), 'Retractable banner stand')
out['brokerage']=svg(400,300, box(90,40,180)+card(230,170,120,70,-8), 'Brokerage bulk print order')
# hero composition
hero=(sign(500,0,420,'JUST LISTED') + postcard(40,300,380,250,-7,'JUST SOLD') + card(330,470,240,140,-4,False) + card(300,520,240,140,9))
out['hero']=svg(1000,720, hero, 'Real estate print: lawn sign, postcard and business cards')
import os
for k,v in out.items(): open(f'/home/claude/rpg-site/public/assets/art/{k}.svg','w').write(v)
print(list(out))
