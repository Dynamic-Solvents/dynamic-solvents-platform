"""Build a standalone design-review artifact. Does not import or mutate the app."""
import copy, html, json, pathlib, re, shutil

ROOT = pathlib.Path(__file__).resolve().parents[4]
PACK = pathlib.Path(__file__).resolve().parent.parent
OUT = PACK / 'prototype'
BASE = ROOT / 'docs/design/public-site-2026-10-01'
SPEC = json.loads((BASE / 'SITE-SPEC.json').read_text())
ROUTES = json.loads((PACK / 'ROUTE-DESIGNS.json').read_text())
ASSETS = {x['key']: x for x in json.loads((BASE / 'ASSET-MANIFEST.json').read_text())['assets']}
PAGE_URLS = {x['route']: x['key'] + '.html' for x in ROUTES['routes']}
SOURCE_LINKS = dict(re.findall(r'(?m)^\[([^]]+)\]:\s*(\S+)', (PACK / 'research/content/PROPOSED-COPY.md').read_text()))
esc = lambda value: html.escape(str(value), quote=True)
ARROW='<svg class="ui-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 19 19 5 M5 5h14v14"/></svg>'
CHEVRON='<svg class="ui-icon small-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
REPLAY='<svg class="ui-icon small-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 8A8 8 0 1 0 21 12 M20 3v5h-5"/></svg>'

def icons(markup):
    return markup.replace('↗',ARROW).replace('⌄',CHEVRON).replace('↻',REPLAY)

def href(url):
    if url.startswith('#') or not url.startswith('/'): return url
    path, _, frag = url.partition('#')
    return PAGE_URLS.get(path, 'not-found.html') + ('#' + frag if frag else '')

def inline(text):
    t = esc(text)
    t = re.sub(r'\[([^]]+)\]\[([^]]+)\]', lambda m: '<a href="' + esc(SOURCE_LINKS.get(m[2], '#')) + '">' + m[1] + '</a>', t)
    t = re.sub(r'\[([^]]+)\]\(([^)]+)\)', lambda m: '<a href="' + esc(href(html.unescape(m[2]))) + '">' + m[1] + '</a>', t)
    return re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', t)

def markdown(text):
    out, items = [], []
    def flush():
        if items: out.append('<ul>' + ''.join('<li>' + inline(x) + '</li>' for x in items) + '</ul>'); items.clear()
    for block in re.split(r'\n\s*\n', text.strip()):
        if not block.strip(): continue
        if all(x.startswith('- ') for x in block.splitlines()):
            items.extend(x[2:] for x in block.splitlines()); flush()
        elif re.fullmatch(r'\*\*[^*]+\*\*', block.strip()):
            flush();out.append('<h3>' + inline(block).replace('<strong>', '').replace('</strong>', '') + '</h3>')
        else:
            flush();out.append('<p>' + inline(block.replace('\n', ' ')) + '</p>')
    flush(); return ''.join(out)

def links(items, buttons=False):
    return '<div class="actions">' + ''.join('<a class="' + ('button primary' if buttons and i == 0 else 'button secondary' if buttons else 'text-link') + '" href="' + esc(href(x['href'])) + '">' + esc(x['label']) + '<span aria-hidden="true">↗</span></a>' for i,x in enumerate(items)) + '</div>'

def photo(key, owner, hero=False):
    a=ASSETS[key]
    assert a['ownerRoute'] == owner, (key, owner)
    variants=sorted((ROOT/'public/media/public-2026').glob(key+'-*.webp'), key=lambda p:int(p.stem.rsplit('-',1)[1]))
    assert variants, key
    chosen=variants[-1]
    dest=OUT/'photos'/chosen.name
    if not dest.exists(): shutil.copy2(chosen,dest)
    img='<img data-asset="'+key+'" src="../photos/'+chosen.name+'" width="'+str(a['width'])+'" height="'+str(a['height'])+'" alt="'+esc(a['alt'])+'" style="object-position:'+esc(a['position'])+'" '+('fetchpriority="high"' if hero else 'loading="lazy"')+'>'
    if key=='home-road-hero':
        mobile=ASSETS['home-road-hero-mobile'];paths=sorted((ROOT/'public/media/public-2026').glob('home-road-hero-mobile-*.webp'),key=lambda p:int(p.stem.rsplit('-',1)[1]));f=paths[-1]
        if not (OUT/'photos'/f.name).exists():shutil.copy2(f,OUT/'photos'/f.name)
        img='<picture><source media="(max-width:599px)" srcset="../photos/'+f.name+'">'+img+'</picture>'
    return '<figure class="photo '+('hero-photo' if hero else '')+'">'+img+'</figure>'

MAP={
 'about':{'working-principles':'principles','services':'approach'},
 'services':{'overlapping-requirements':'regulated','acceptance':'regulated'},
 'containerised':{'explanation':'understand','handover':'review','sea-export':'review'},
 'break-bulk':{'explanation':'understand','load-fit':'review','handling':'review'},
 'reefer':{'explanation':'understand','handovers':'review'},
 'bonded':{'explanation':'understand','licensed-role':'review','transit':'review'},
 'import-export':{'import':'understand','export':'understand','responsibilities':'review','deadlines':'review'},
 'dangerous-goods':{'classification':'understand','packing':'review'},
 'safety':{'four-checks':'checks','regulated-cargo':'regulated','role-check':'checks'},
 'coverage':{'route-brief':'requirements','cross-border':'borders','handover':'borders'},
 'industries':{'handovers':'route'},
 'cargo-guide':{'locations':'route','documents':'documentation','special-cargo':'documentation','next':'example'},
 'quote-checklist':{'special':'additional'},
 'resources':{'start':'planning','cargo-guides':'library','company-information':'library','official-guidance':'how'},
 'profile':{'cargo-services':'services','visibility':'scope','contact':'cta'},
 'contact':{'channels':'contact','enquiry-type':'next','quote':'cta'},
 'careers':{'applying':'process','regional-focus':'region'}
}

proposals={}
for block in re.split(r'(?m)^## ',(PACK/'research/content/PROPOSED-COPY.md').read_text())[1:]:
    head,*_=block.splitlines()
    if ' — /' not in head:continue
    route=head.split(' — ',1)[1].strip();chunks=re.split(r'(?m)^### ',block)
    h=chunks[0];record={'blocks':[]}
    for field,key in [('Eyebrow','eyebrow'),('H1','title'),('Intro','intro')]:
        m=re.search(r'(?m)^'+field+r': (.+)$',h)
        if m:record[key]=m[1]
    for chunk in chunks[1:]:
        title,_,body=chunk.partition('\n')
        ident,_,heading=title.partition(' — ')
        body=re.split(r'(?m)^(?:Evidence(?: note)?|Company confirmation[^:]*|Confirmation[^:]*|Research|Do not|Source definitions):',body)[0]
        body='\n'.join(x for x in body.splitlines() if not re.match(r'^(?:Links?|Actions?):',x)).strip()
        record['blocks'].append({'label':ident,'heading':heading,'markdown':body})
    proposals[route]=record

CONTENT=copy.deepcopy(SPEC)
CONTENT['status']='Selected direction 3; standalone design reference; pending complete user review'
CONTENT['copyProvenance']={'baseline':str(BASE/'SITE-SPEC.json'),'expanded':str(PACK/'research/content/PROPOSED-COPY.md'),'legal':'Baseline six legal documents and draft notices are kept verbatim. Full research proposals and unresolved factual clauses remain in LEGAL-RESEARCH.md for separate approval.'}
for page in CONTENT['pages']:
    proposal=proposals.get(page['route'])
    if not proposal:continue
    page['hero'].update({k:v for k,v in proposal.items() if k!='blocks'})
    for section in page['sections']: section['proposalBlocks']=[]
    lookup={x['id']:x for x in page['sections']}
    for b in proposal['blocks']:
        target=MAP.get(page['key'],{}).get(b['label'],b['label'])
        assert target in lookup,(page['key'],b['label'])
        lookup[target]['proposalBlocks'].append(b)
    for section in page['sections']:
        if section['proposalBlocks'] and page['key']!='careers': section['heading']=section['proposalBlocks'][0]['heading']
(PACK/'DESIGN-CONTENT.json').write_text(json.dumps(CONTENT,indent=1,ensure_ascii=False)+'\n')

def group_menu(kind):
    nav=SPEC['nav']; data=nav[kind]
    if kind=='company': return links(data)
    return links([data['overview']])+'<div class="menu-columns">'+''.join('<div><h3>'+esc(g['label'])+'</h3>'+''.join('<a href="'+esc(href(x['href']))+'">'+esc(x['label'])+('<small>'+esc(x.get('description',''))+'</small>')+'</a>' for x in g['links'])+'</div>' for g in data['groups'])+'</div>'+links(data.get('support',[]))

def header(light=False):
    groups=''.join('<details class="nav-group" data-group="'+k+'"><summary>'+k.title()+' <span aria-hidden="true">⌄</span></summary><div class="dropdown">'+group_menu(k)+'</div></details>' for k in ['company','services'])
    groups+=links([SPEC['nav']['coverage']])+'<details class="nav-group" data-group="resources"><summary>Resources <span aria-hidden="true">⌄</span></summary><div class="dropdown">'+group_menu('resources')+'</div></details>'+links([SPEC['nav']['contact']])
    compact=''.join('<details class="compact-group" data-group="'+k+'"><summary>'+k.title()+' <span aria-hidden="true">+</span></summary><div>'+group_menu(k)+'</div></details>' for k in ['company','services','resources'])+links([SPEC['nav'][k] for k in ['coverage','contact','login','primary']],True)
    return '<header class="site-header '+('header-light' if light else '')+'"><div class="shell header-inner"><a class="brand" aria-label="Dynamic Solvents home" href="home.html"><img src="../logo.png" width="424" height="299" alt="Dynamic Solvents"></a><nav class="desktop-nav" aria-label="Main navigation">'+groups+'</nav><div class="desktop-end">'+links([SPEC['nav']['login']])+links([SPEC['nav']['primary']],True)+'</div><a class="button primary compact-quote" href="quote.html">Quote ↗</a><details class="compact-nav"><summary aria-label="Open navigation"><span class="hamburger" aria-hidden="true"><i></i><i></i><i></i></span></summary><nav class="compact-panel" aria-label="Main navigation">'+compact+'</nav></details></div></header>'

def footer():
    f=SPEC['footer']; cols=''.join('<div><h3>'+title+'</h3>'+links(f[key])+'</div>' for title,key in [('Company','company'),('Explore','explore'),('Resources','resources')])
    contact='<div><h3>Contact</h3>'+links([{'label':SPEC['facts']['telephone'],'href':SPEC['facts']['telephoneHref']},{'label':SPEC['facts']['email'],'href':SPEC['facts']['emailHref']},{'label':'WhatsApp','href':SPEC['facts']['whatsappHref']}])+'<p>'+esc(SPEC['facts']['location'])+'<br>'+esc(SPEC['facts']['hours'])+'</p></div>'
    legal=f['legal']+[{'label':'PAIA','href':'/legal/paia'}]
    return '<footer class="site-footer"><div class="shell"><div class="footer-grid"><div class="footer-brand"><img src="../logo.png" width="120" height="85" alt="Dynamic Solvents"><p>'+esc(f['summary'])+'</p></div>'+cols+contact+'</div><div class="footer-bottom"><p>'+esc(f['copyright'])+'</p>'+links(legal)+'<a class="text-link cookie-settings-link" href="legal-cookies.html#cookie-settings">Cookie settings</a></div></div></footer>'

def stage_graphic(kind,labels=None):
    """Distinct original geometry, no borrowed reference artwork or operational claims."""
    paths={
      'home':['M200 150 C280 116 290 66 360 66','M360 66 C450 66 475 148 540 148'],
      'coverage':['M40 160 H138 Q158 160 158 140 V116 Q158 96 178 96 H280','M280 96 H376 Q396 96 396 116 V140 Q396 160 416 160 H520'],
      'about':['M60 150 H500','M84 145 V65 H214 V145','M210 145 V48 H340 V145','M336 145 V30 H466 V145'],
      'services':['M36 176 H522','M58 160 V70 H112 V160','M142 160 V100 L182 68 L222 100 V160','M248 160 V60 H296 V160','M326 160 V98 H378 V160','M400 160 V42 H450 V160','M474 160 V82 H520 V160'],
      'industries':['M62 174 H488','M80 162 V52 H202 V162','M224 108 H318','M350 162 V92 H474 V162','M101 80 H180 M101 104 H170 M101 128 H180'],
      'safety':['M36 120 H524','M62 84 V154 H154 V84 Z','M177 84 V154 H269 V84 Z','M292 84 V154 H384 V84 Z','M407 84 V154 H499 V84 Z'],
      'resources':['M90 176 H486','M120 168 V42 H270 V168','M216 168 V66 H366 V168','M312 168 V90 H462 V168'],
      'profile':['M44 166 H516','M70 158 V68 H190 V158','M220 158 V52 H340 V158','M370 158 V82 H490 V158'],
      'careers':['M44 174 H512','M68 166 V84 H182 V166','M218 166 V62 H332 V166','M368 166 V40 H482 V166'],
      'containerised':['M44 154 H124 M428 154 H516','M124 76 H428 V164 H124 Z','M146 80 V158 M174 80 V158 M202 80 V158 M230 80 V158 M258 80 V158 M286 80 V158 M314 80 V158 M342 80 V158 M370 80 V158 M398 80 V158'],
      'break-bulk':['M46 180 H514','M72 172 V98 H176 V172','M228 172 V60 H316 V172','M370 172 V120 L426 76 L484 120 V172'],
      'reefer':['M98 50 H462 V186 H98 Z','M132 84 H428 V154 H132 Z','M164 116 H396','M170 104 V128 M206 104 V128 M242 104 V128 M278 104 V128 M314 104 V128 M350 104 V128 M386 104 V128'],
      'bonded':['M52 164 H500','M72 154 V86 H166 V154','M236 154 V42 H330 V154','M400 154 V102 H494 V154','M250 72 H314 M250 96 H298 M250 120 H314'],
      'import-export':['M58 124 H500','M108 174 V40 H230 V174','M328 174 V64 H450 V174','M252 98 L278 124 L252 150 M286 124 H306'],
      'dangerous-goods':['M56 178 H504','M72 162 V64 H158 V162','M180 162 V44 H266 V162','M288 162 V84 H374 V162','M396 162 V60 H482 V162'],
      'cargo-guide':['M86 46 H122 V194 H86','M156 68 H486','M156 104 H420','M156 140 H458','M156 176 H384'],
      'quote-checklist':['M98 30 H446 V212 H98 Z','M134 68 H154 M182 68 H410','M134 112 H154 M182 112 H368','M134 156 H154 M182 156 H396'],
      'team':['M54 156 C140 156 140 64 232 64 S366 156 506 156'],
      'faqs':['M68 48 H108 V192 H68','M142 68 H480 M142 116 H432 M142 164 H462'],
      'contact':['M74 144 H210 Q240 144 240 114 V86 Q240 56 270 56 H482','M92 172 V108 H176 V172'],
      'quote':['M94 180 V40 H466 V180','M132 78 H260 M132 114 H354 M132 150 H414'],
      'legal-privacy':['M102 184 V40 H458 V184','M140 76 H414 M140 110 H372 M140 144 H394'],
      'legal-popia':['M112 38 V192 H448 V38','M150 70 H410 M150 108 H362 M150 146 H392'],
      'legal-terms':['M116 48 H444 M116 184 H444','M158 88 H404 M158 120 H366 M158 152 H392'],
      'legal-cookies':['M110 64 H450 V174 H110 Z','M146 92 H414 M146 120 H344 M146 148 H386'],
      'legal-accessibility':['M90 54 H470 V186 H90 Z','M144 92 H416 M144 130 H376'],
      'legal-paia':['M94 194 V42 H416 V194','M150 72 H380 M150 108 H354 M150 144 H374','M432 112 H502 M484 94 L502 112 L484 130']
    }
    ds=paths.get(kind,paths['quote'])
    view='0 0 750 220' if kind=='home' else '0 0 560 240'
    svg='<svg class="motion-svg" data-graphic="'+kind+'" viewBox="'+view+'" fill="none" aria-hidden="true">'+''.join('<path data-stroke="'+str(i)+'" d="'+d+'"/>' for i,d in enumerate(ds))
    if kind in ['home','coverage']:
        nodes=[(200,150),(360,66),(540,148)] if kind=='home' else [(40,160),(280,96),(520,160)]
        if kind=='home':svg+='<path class="permanent-route" d="M20 166 C110 166 162 166 200 150 M540 148 C610 148 670 84 730 92"/>'
        svg+=''.join('<circle cx="'+str(x)+'" cy="'+str(y)+'" r="6"/>' for x,y in nodes)
        x,y=nodes[-1]
        actor='<rect x="-24" y="-15" width="48" height="30" rx="2"/><path d="M-18 -12 V12 M-12 -12 V12 M-6 -12 V12 M0 -12 V12 M6 -12 V12 M12 -12 V12 M18 -12 V12"/>' if kind=='home' else '<rect x="-12" y="-9" width="24" height="18" rx="2"/><path d="M-6 -7 V7 M0 -7 V7 M6 -7 V7"/>'
        svg+='<g data-parcel="" transform="translate('+str(x)+','+str(y-17)+')">'+actor+'</g>'
    svg+='</svg>'
    duration={'home':4.8,'coverage':2.8,'safety':2.4,'cargo-guide':1.5,'services':1.8,'about':1.5,'industries':1.6,'resources':1.2,'profile':1.5,'careers':1.2,'reefer':1.4}.get(kind,1.6)
    static=kind in ['team','faqs','contact','quote','quote-checklist'] or kind.startswith('legal-')
    return '<div class="graphic graphic-'+kind+' '+('static-graphic' if static else '')+'" data-duration="'+str(duration)+'">'+svg+('<div class="stage-labels">'+''.join('<div><span>'+str(i+1).zfill(2)+'</span><h3>'+esc(x[0])+'</h3><p>'+esc(x[1])+'</p></div>' for i,x in enumerate(labels))+'</div>' if labels else '')+('' if static else '<div class="replay-row"><button class="text-link replay" type="button">↻ Replay graphic</button></div>')+'</div>'

def proposed_blocks(section):
    return ''.join(('<h3 class="subheading">'+esc(b['heading'])+'</h3>' if i else '')+markdown(b['markdown']) for i,b in enumerate(section.get('proposalBlocks',[])))

def rich_groups(section,columns=3):
    blocks=section.get('proposalBlocks',[])
    if not blocks:return ''
    paragraphs=re.split(r'\n\s*\n',blocks[0]['markdown'].strip())
    matches=[re.match(r'^\*\*([^*]+)\*\*\s+(.+)$',x,re.S) for x in paragraphs]
    if not all(matches):return proposed_blocks(section)
    content='<div class="item-grid cols-'+str(columns)+'">'+''.join('<article><span class="short-rule" aria-hidden="true"></span><h3>'+inline(m[1].rstrip('.'))+'</h3><p>'+inline(m[2].replace('\n',' '))+'</p></article>' for m in matches)+'</div>'
    return content+''.join('<h3 class="subheading">'+esc(b['heading'])+'</h3>'+markdown(b['markdown']) for b in blocks[1:])

def item_rows(items,columns=3,numbered=False):
    return '<div class="item-grid cols-'+str(columns)+'">'+''.join('<article>'+('<span class="number">'+str(i+1).zfill(2)+'</span>' if numbered else '<span class="short-rule" aria-hidden="true"></span>')+'<h3>'+inline(x['title'])+'</h3><p>'+inline(x['body'])+'</p></article>' for i,x in enumerate(items))+'</div>'

def service_rows(detailed=False):
    return '<div class="service-rows">'+''.join('<article id="'+esc(s['legacyOverviewId'])+'"><span class="number">'+str(i+1).zfill(2)+'</span><h3><a href="'+href(s['route'])+'">'+esc(s['title'])+' ↗</a></h3><p>'+esc(s['summary'])+'</p>'+('<h4>Prepare</h4><ul>'+''.join('<li>'+esc(x['title'])+'</li>' for x in s['requirements'])+'</ul>' if detailed else '')+'</article>' for i,s in enumerate(SPEC['services']))+'</div>'

def field(f,kind):
    name=f['name'];ident=kind+'-'+name;req=' required' if f.get('required') else '';typ=f['type']
    label=esc(f['label'])+(' <span>*</span>' if req else ' <small>(optional)</small>' if typ!='checkbox' and '(optional)' not in f['label'] else '')
    if typ=='checkbox':return '<label class="check"><input id="'+ident+'" name="'+name+'" type="checkbox"'+req+'><span>'+label+'</span></label>'
    control='<textarea id="'+ident+'" name="'+name+'" rows="5"'+req+'></textarea>' if typ=='textarea' else '<select id="'+ident+'" name="'+name+'"'+req+'>'+('<option value="">Select a service type</option>' if kind=='quote' else '')+''.join('<option value="'+esc(x['value'] if isinstance(x,dict) else x)+'">'+esc(x['label'] if isinstance(x,dict) else x)+'</option>' for x in f.get('options',[]))+'</select>' if typ=='select' else '<input id="'+ident+'" name="'+name+'" type="'+typ+'"'+(' accept="application/pdf,.pdf"' if typ=='file' else '')+req+'>'
    helper=f.get('helper','PDF only. Maximum file size 5 MB.' if typ=='file' else '')
    return '<div class="field"><label for="'+ident+'">'+label+'</label>'+control+('<small>'+esc(helper)+'</small>' if helper else '')+'</div>'

def form(kind):
    data=SPEC['forms'][kind];fs=data['fields'];result='<form class="review-form '+kind+'-form" data-form-kind="'+kind+'"><div class="form-errors" role="alert" hidden></div>'
    if kind=='quote':
        for i,g in enumerate(data['groups']):
            result+='<fieldset><legend><span>'+str(i+1).zfill(2)+'</span> '+esc(g['legend'])+'</legend><div class="fields">'+''.join(field(next(f for f in fs if f['name']==n),kind) for n in g['fields'])+'</div></fieldset>'
        result+=field(next(f for f in fs if f['name']=='consent'),kind)
    else:result+=''.join(field(f,kind) for f in fs)
    result+='<p class="privacy-note">Read our <a href="legal-privacy.html">Privacy policy</a>. This is an enquiry, not a confirmed booking.</p>' if kind!='application' else '<p class="privacy-note">PDF only, maximum 5 MB. Read our <a href="legal-privacy.html">Privacy policy</a>.</p>'
    result+='<button class="button primary submit" type="submit">'+('Submit application' if kind=='application' else 'Send enquiry')+'</button><p class="form-status" role="status" aria-live="polite"></p></form>'
    return result

def methods():
    return '<div class="methods"><h3>Contact the team</h3><p>Cape Town, South Africa<br>Monday to Saturday, 08:00–17:00 SAST</p>'+links([{'label':SPEC['facts']['telephone'],'href':SPEC['facts']['telephoneHref']},{'label':SPEC['facts']['email'],'href':SPEC['facts']['emailHref']},{'label':'WhatsApp · 064 228 8544','href':SPEC['facts']['whatsappHref']}])+'</div>'

def render_section(s,page,design):
    layout=design['layoutRef']; original=s['layout']; kind=page['key'];b=proposed_blocks(s);body=''.join('<p>'+inline(x)+'</p>' for x in s.get('body',[]));items=s.get('items',[]);actions=links(s.get('links',[]));heading='<h2>'+esc(s.get('heading',''))+'</h2>' if s.get('heading') else ''
    content=b or body
    if layout=='navy-split-diagram':
        heading='<h2><span>Across borders.</span><span>Around your requirements.</span></h2>'
        return '<section id="'+s['id']+'" class="chapter immersive dark planning"><div class="shell">'+heading+'<div class="planning-grid"><div class="copy">'+content+actions+'</div>'+stage_graphic('home',[('Cargo brief','Share the requirements.'),('Route review','Assess route and documents.'),('Movement plan','Clarify the next steps.')])+'</div></div></section>'
    if original in ['service-grid','service-grid-detailed']:content=content+service_rows(original.endswith('detailed'))
    elif original in ['three-inline','four-facts','three-numbered','three-principles','two-column-four','two-column-six','two-column-three']:
        columns=4 if original=='four-facts' else 2 if original in ['two-column-four','two-column-six'] else 3
        content=(rich_groups(s,columns) if b else item_rows(items,columns,original=='three-numbered'))
    elif original in ['split-photo-right','photo-editorial']:
        if design['assets']:content='<div class="editorial-grid"><div class="copy">'+content+actions+'</div>'+photo(design['assets'][0],page['route'])+'</div>';actions=''
    elif original=='six-team-placeholders':
        content=body+'<div class="team-grid">'+''.join('<article data-profile-null="true"><div class="portrait"><span>Portrait to be supplied</span></div><h3>Name to be confirmed</h3><p>Role and biography to be confirmed.</p></article>' for _ in range(6))+'</div>'
    elif original=='faq-group':
        qs=[]
        if b:
            for bl in s['proposalBlocks']:
                pieces=re.split(r'(?m)^\*\*([^\n*]+)\*\*\s*\n',bl['markdown'])
                qs.extend((pieces[i],pieces[i+1].strip()) for i in range(1,len(pieces)-1,2))
        else:qs=[(x['title'],x['body']) for x in items]
        content='<div class="faqs">'+''.join('<details '+('open' if i==0 and s['id'] in ['services-cargo','quotes-enquiries'] else '')+'><summary>'+esc(q)+'<span aria-hidden="true">+</span></summary><div>'+markdown(a)+'</div></details>' for i,(q,a) in enumerate(qs))+'</div>'
    elif original in ['static-checklist','two-resource-links']:
        content=b or item_rows(items,2)
    elif original in ['navy-regional-diagram','four-checks-diagram']:
        content='<div class="editorial-grid"><div class="copy">'+content+'</div><div>'+stage_graphic('coverage' if original=='navy-regional-diagram' else 'safety',[('Collection','Describe where cargo is ready.'),('Route review','Review the route and requirements.'),('Delivery','Identify the receiving handover.')] if original=='navy-regional-diagram' else None)+(item_rows(items,2) if items and not b else '')+'</div></div>'
    elif original=='contact-form-split':content='<div class="form-grid">'+methods()+'<div>'+content+form('contact')+'</div></div>'
    elif original=='quote-form-with-sidebar':content='<div class="quote-grid"><div>'+content+form('quote')+'</div><aside class="quote-help"><h3>Prepare your cargo brief</h3><p>Gather the load, locations, timing and any special requirements. Mark what is still to be confirmed.</p>'+links([{'label':'Quote checklist','href':'/resources/quote-checklist'},{'label':'Cargo planning guide','href':'/resources/cargo-planning-guide'}])+methods()+'</aside></div>'
    elif original=='career-application-form':content=content+form('application')
    elif original=='live-careers':content='<div class="vacancy-state" data-careers-state="empty"><h3>No public vacancies are listed right now.</h3><p>Check back for future opportunities.</p>'+links([{'label':'Contact the team','href':'/contact'}],True)+'</div>'
    elif original=='vacancy-copy':content='<div class="copy"><h3>Published role description</h3><p>This design fixture reserves space for the actual published description and requirements. No review role is a vacancy.</p><p>The live page keeps the server-provided title, employment type, location, dates and full role text.</p></div>'
    elif original=='navy-example-brief':content='<div class="brief-example">'+(b or ''.join('<p><strong>'+inline(x.split(':',1)[0])+':</strong> '+inline(x.split(':',1)[-1])+'</p>' for x in s.get('body',[])))+'</div>'+stage_graphic('cargo-guide')
    elif original=='legal-reading-with-toc':
        doc=SPEC['legalDocuments'][page['document']]; content='<div class="legal-grid"><nav aria-label="On this page"><h3>On this page</h3>'+''.join('<a href="#legal-'+str(i)+'">'+esc(t)+'</a>' for i,(t,_) in enumerate(doc['sections']))+'</nav><div class="legal-copy">'+''.join('<section id="legal-'+str(i)+'"><h2>'+esc(t)+'</h2><p>'+esc(text)+'</p></section>' for i,(t,text) in enumerate(doc['sections']))+'</div></div>';heading=''
        if page['document']=='cookies':content+='<section id="cookie-settings" class="cookie-fallback"><h2>Cookie settings</h2><p>No optional analytics or advertising cookies are enabled. Essential storage supports sign-in and secure features when you use them.</p><p>Accept acknowledges the notice. Decline records refusal of optional cookies. Both keep essential features available and neither permits future tracking.</p><a class="text-link open-settings" href="#cookie-settings">Open Cookie settings</a></section>'
    elif original=='topic-links':content=links(s['links']);actions=''
    elif original=='legal-links':content=actions;actions=''
    if original in ['cta-band','quiet-contact-band','document-panel']:actions=links(s.get('links',[]),True)
    graphic_places={'about':'principles','services':'brief','industries':'match','resources':'how','profile':'equipment','careers':'process','containerised':'understand','break-bulk':'understand','reefer':'understand','bonded':'understand','import-export':'understand','dangerous-goods':'understand'}
    if graphic_places.get(kind)==s['id']:content='<div class="editorial-grid"><div class="copy">'+content+'</div>'+stage_graphic(kind)+'</div>'
    mode={'I':'immersive','C':'compact','F':'reading'}[design['heightMode']]
    dark=original.startswith('navy-') or s.get('tone')=='strong'
    if original in ['editorial-two-column','navy-editorial']:
        return '<section id="'+s['id']+'" class="chapter '+mode+' '+('dark' if dark else '')+' recipe-'+original+'"><div class="shell"><div class="editorial-text-grid">'+heading+'<div class="copy">'+content+actions+'</div></div></div></section>'
    return '<section id="'+s['id']+'" class="chapter '+mode+' '+('dark' if dark else '')+' recipe-'+original+'"><div class="shell">'+heading+content+actions+'</div></section>'

def hero(page,template):
    key=page['key'];h=page['hero'];op=template['opening'];layout=op['layoutRef'];full=layout=='landscape-photograph';asset=op['assets'][0] if op['assets'] else None
    if key in ['contact','quote']:asset='contact-cape-town' if key=='contact' else 'quote-container-detail';full=False
    if key=='vacancy':asset=None
    actions=h.get('actions',[])
    if key=='contact':actions=[{'label':'Send an enquiry','href':'#contact'},{'label':'Call the team','href':SPEC['facts']['telephoneHref']}]
    if key=='quote':actions=[{'label':'Start your cargo brief','href':'#form'},{'label':'Quote checklist','href':'/resources/quote-checklist'}]
    if not actions and page['sections']:actions=[{'label':'Explore this page','href':'#'+page['sections'][0]['id']}]
    text='<div class="hero-copy"><p class="eyebrow">'+esc(h['eyebrow'])+'</p><h1>'+esc(h['title'])+'</h1><p class="lead">'+esc(h['intro'])+'</p>'+links(actions,True)+'</div>'
    media=photo(asset,page['route'],True) if asset else stage_graphic(key)
    if key=='vacancy':text='<div class="hero-copy"><p class="eyebrow">Careers — layout fixture</p><h1>Published vacancy title</h1><p class="lead">Actual role details appear here only when a vacancy is published. This review does not publish an opportunity.</p>'+links([{'label':'Read the role','href':'#role'},{'label':'Back to careers','href':'/careers'}],True)+'</div>';media=''
    return '<section id="opening" class="hero '+('hero-landscape' if full else 'hero-split' if asset else 'hero-editorial')+'">'+(media if full else '')+'<div class="shell hero-grid">'+text+('' if full else media)+'</div></section>'

def cookie_ui():
    copy='<p>This site uses essential cookies and storage where needed for sign-in and secure features. We do not use analytics or advertising cookies.</p><p>Accept acknowledges this notice. Decline records that you do not want optional cookies. Both choices keep essential features available and do not permit future tracking.</p>'
    buttons='<div class="cookie-actions"><button class="button choice" data-choice="acknowledged">Accept</button><button class="button choice" data-choice="optional-declined">Decline</button></div>'
    notice='<aside class="cookie-notice" aria-labelledby="cookie-title" hidden><h2 id="cookie-title">Your cookie choices</h2>'+copy+buttons+'<button class="text-link open-settings">Cookie settings</button><a class="text-link" href="legal-cookies.html">Read our Cookie policy ↗</a></aside>'
    dialog='<dialog class="cookie-settings" aria-labelledby="settings-title"><div class="settings-heading"><h2 id="settings-title">Cookie settings</h2><button class="close-settings" aria-label="Close settings">×</button></div>'+copy+'<details class="essential-row"><summary>Essential functions <span>Always active when needed</span></summary><p>Essential storage supports sign-in and secure features when you use them. Blocking it in your browser may affect those functions.</p></details><p>No optional cookies are enabled.</p><p class="current-choice" hidden></p>'+buttons+'<button class="text-link close-settings">Close settings</button></dialog>'
    return notice+dialog

def loader_ui():
    svg='<svg class="loader-svg" viewBox="0 0 560 440" fill="none" aria-hidden="true"><image href="../logo.png" x="168" y="72" width="224" height="158"/><path data-loader-route="" d="M72 322 H154 Q174 322 174 302 V296 Q174 276 194 276 H366 Q386 276 386 296 V314 Q386 334 406 334 H488"/><path data-loader-travel="" d="M72 322 H154 Q174 322 174 302 V296 Q174 276 194 276 H280"/><circle cx="72" cy="322" r="5"/><circle cx="280" cy="276" r="5"/><circle cx="488" cy="334" r="5"/><g data-loader-parcel="" transform="translate(280,276)"><rect x="-12" y="-9" width="24" height="18" rx="2"/><path d="M-6 -7 V7 M0 -7 V7 M6 -7 V7"/></g></svg>'
    return '<div class="loader" hidden>'+svg+'<p role="status">Loading page</p></div>'

def document(title,body,key='index',light=False):
    markup='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(title)+' · DS design review</title><link rel="stylesheet" href="../design.css"></head><body data-page="'+key+'">'+header(light)+'<main>'+body+'</main>'+footer()+cookie_ui()+loader_ui()+'<a class="review-home" href="../index.html" aria-label="Return to design review">Design review</a><script src="../design.js"></script></body></html>'
    markup=re.sub(r'(<form class="review-form[^>]*>)(.*?)(</form>)',r'\1<fieldset disabled data-review-controls="">\2</fieldset>\3',markup,flags=re.S)
    return icons(markup)

for path in ['pages','fonts','photos']: (OUT/path).mkdir(exist_ok=True)
for family in ['archivo','inter-tight']:
    for weight in ['400','700']:
        source=ROOT/'node_modules/@fontsource'/family/'files'/f'{family}-latin-{weight}-normal.woff2';shutil.copy2(source,OUT/'fonts'/source.name)
shutil.copy2(ROOT/'public/dynamic-solvents-logo.png',OUT/'logo.png')

pages={x['key']:x for x in CONTENT['pages']};templates={x['key']:x for x in ROUTES['templates']}
for r in ROUTES['routes']:
    key=r['key']
    if r.get('templateRef'):
        p=copy.deepcopy(pages[r['templateRef']]);t=templates[r['templateRef']]
        if r['templateRef']=='legal':
            name=r['route'].rsplit('/',1)[1];d=SPEC['legalDocuments'][name];p.update(key=key,route=r['route'],document=name);p['hero'].update(title=d['title'],intro=d['intro']);p['sections'][-1]['links']=[{'label':x['title'],'href':'/legal/'+k} for k,x in SPEC['legalDocuments'].items() if k!=name]
        body=hero(p,t)+''.join(render_section(s,p,sd) for s,sd in zip(p['sections'],t['sections']))
        page=document(p['hero']['title'],body,key,False)
    elif key=='login':
        body='<section id="opening" class="hero hero-editorial"><div class="shell hero-grid"><div class="hero-copy"><p class="eyebrow">Authorised access</p><h1>Login</h1><p class="lead">Use your authorised account to access the appropriate portal.</p></div><div class="access-panel"><form class="review-form login-form" data-form-kind="login"><div class="form-errors" hidden role="alert"></div>'+field({'name':'email','label':'Email','type':'email','required':True},'login')+field({'name':'password','label':'Password','type':'password','required':True},'login')+'<button class="button primary submit">Login</button><p class="form-status" role="status"></p></form><form class="review-form reset-form" data-form-kind="reset"><h2>Reset password</h2>'+field({'name':'email','label':'Password recovery email','type':'email','required':True},'reset')+'<button class="button secondary submit">Reset password</button><p class="form-status" role="status"></p></form></div></div></section>'
        body=body.replace('Authorised access','Private operations portal').replace('Use your authorised account to access the appropriate portal.','Authorised staff and invited clients can sign in with their email and password.')
        page=document('Login',body,key)
    else:
        body='<section id="opening" class="hero hero-editorial"><div class="shell"><p class="eyebrow">Page unavailable</p><h1>Page not found</h1><p class="lead">The requested page could not be found.</p>'+links([{'label':'Return home','href':'/'},{'label':'Contact the team','href':'/contact'}],True)+'</div></section>'
        body='<section id="opening" class="hero hero-editorial"><div class="shell"><p class="eyebrow">Page not found</p><h1>The page you are looking for is not here.</h1><p class="lead">The address may be mistyped, or the page may have moved.</p>'+links([{'label':'Back to home','href':'/'}],True)+'</div></section>'
        page=document('Page not found',body,key)
        page=re.sub(r'<header class="site-header.*?</header>','',page)
        page=re.sub(r'<footer class="site-footer.*?</footer>','<footer class="site-footer"><div class="shell boundary-footer"><a class="brand" href="home.html" aria-label="Dynamic Solvents home"><img src="../logo.png" width="84" height="59" alt="Dynamic Solvents"></a><p>© 2026 Dynamic Solvents (Pty) Ltd.</p><p>Cape Town, South Africa</p></div></footer>',page)
    (OUT/'pages'/f'{key}.html').write_text(page)

index='''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Dynamic Solvents · design review</title><link rel="stylesheet" href="design.css"></head><body class="atlas"><main class="shell"><p class="eyebrow">Dynamic Solvents · 2 October 2026</p><h1>Regional Chapters.</h1><p class="lead">The selected direction, developed into a complete public-site design review. These are standalone visual specifications, not changes to the live application.</p><p>Open a page at your browser width. Every opening has a viewport minimum and grows with its contents. Photographs retain their route ownership. Team profiles stay empty.</p><div class="actions"><a class="button primary" href="pages/home.html">Review Home ↗</a><a class="button secondary" href="motion.html">Play motion studies ↗</a><a class="button secondary" href="states.html">Menus, cookies and forms ↗</a></div><h2>All page designs</h2><div class="atlas-list">'''
index+=''.join('<a href="pages/'+r['key']+'.html"><strong>'+esc(r['key'].replace('-',' ').title())+'</strong><span>'+esc(r['route'])+'</span><span aria-hidden="true">↗</span></a>' for r in ROUTES['routes'])
index+='</div><div class="review-notes"><h2>Review boundaries</h2><p>Legal pages keep all six existing draft documents and notices verbatim. The saved legal research supplies proposed expansion and identifies company facts still needed before publication. Vacancy and submission alternate states are isolated layout fixtures, never live records.</p><p>Controls in this artifact make no API requests, upload no files, authenticate no users and save no personal information. Loading studies demonstrate timing; the application version will use genuine pending signals.</p></div></main></body></html>'
(OUT/'index.html').write_text(icons(index))
motion='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DS motion studies · design review</title><link rel="stylesheet" href="design.css"></head><body class="atlas"><main class="shell"><p class="eyebrow">Original DS motion · design study</p><h1>One continuous idea.</h1><p class="lead">Play each study or move its time control. Text and the genuine logo stay stable. Each sequence runs once, settles and allows deliberate replay.</p><p>This is a deterministic design preview. It does not simulate an operational shipment, submit data or claim that a real page is loading.</p><a class="text-link" href="index.html">← All page designs</a>'
for key,duration in [('home',4.8),('coverage',2.8),('safety',2.4),('cargo-guide',1.5),('about',1.5),('services',1.8),('industries',1.6),('resources',1.2),('profile',1.5),('careers',1.2),('containerised',1.6),('break-bulk',1.6),('reefer',1.4),('bonded',1.6),('import-export',1.6),('dangerous-goods',1.6)]:
    labels=[('Cargo brief','Share the requirements.'),('Route review','Assess route and documents.'),('Movement plan','Clarify the next steps.')] if key=='home' else [('Collection','Collection requirements.'),('Route review','Cargo and route inputs.'),('Delivery','Receiving handover.')] if key=='coverage' else None
    motion+='<section class="study dark" id="study-'+key+'"><h2>'+('Across borders. Around your requirements.' if key=='home' else esc(key.replace('-',' ').title()))+'</h2><p class="motion-meta">'+str(duration)+' seconds · one shot · complete static finish</p>'+stage_graphic(key,labels)+'<div class="motion-controls"><button class="button secondary play-study">Play study</button><label>Time <input type="range" min="0" max="'+str(duration)+'" step="0.01" value="'+str(duration)+'"><output>'+str(duration)+'s</output></label></div></section>'
motion+='<section class="study dark" id="study-loader"><h2>Genuine pending: a folded route</h2><p class="motion-meta">300ms threshold · 1.8s once · quiet hold · immediate release when ready</p>'+loader_ui().replace('../logo.png','logo.png').replace(' hidden','')+'<div class="motion-controls"><button class="button secondary play-loader">Play loader study</button><button class="button secondary compact-study">Compact / full</button><button class="button secondary ready-study">Readiness interrupt</button><label>Time <input type="range" min="0" max="1.8" step="0.01" value="1.8"><output>1.8s</output></label></div><p>No percentage, artificial wait, forced splash or loop. A useful current page uses the compact state. Reduced motion uses the final frame.</p></section></main><script src="design.js"></script><script src="studies.js"></script></body></html>'
(OUT/'motion.html').write_text(icons(motion))
coverage=json.loads((PACK/'VISUAL-COVERAGE.json').read_text())
states='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DS states · design review</title><link rel="stylesheet" href="design.css"></head><body class="atlas"><main class="shell"><p class="eyebrow">Shared and alternate states · isolated fixtures</p><h1>Every detail, in context.</h1><p class="lead">These links open the selected design with a specific review condition. Submit buttons send nothing; careers examples publish no vacancy.</p><a class="text-link" href="index.html">← All page designs</a>'
fixtures={}
for e in coverage['entries']:
    ref=e['fixtureRef']
    if ref.startswith(('route-full-page/','direction-selection/')):continue
    if ref not in fixtures:fixtures[ref]=e['routeKey']
last=None
for ref,key in fixtures.items():
    category,state=ref.split('/',1)
    if category!=last:
        if last:states+='</div>'
        states+='<h2>'+esc(category.replace('-',' ').title())+'</h2><div class="state-links">';last=category
    states+='<a href="pages/'+key+'.html?fixture='+ref+'">'+esc(state.replace('-',' ').capitalize())+'<small>'+esc(key.replace('-',' ').title())+' · resize to inspect mobile and landscape</small></a>'
states+='</div></main></body></html>'
(OUT/'states.html').write_text(states)
legal=(PACK/'research/LEGAL-RESEARCH.md').read_text()
drafts=[]
for name in SPEC['legalDocuments']:
    found=re.search(r'(?ms)^### `/legal/'+name+r'`[^\n]*\n(.*?)(?=^### `/legal/|^## Separate transport|\Z)',legal)
    if not found:continue
    sections=[]
    for chunk in re.split(r'(?m)^\*\*',found[1]):
        match=re.match(r'([^\n]+)\*\*\s*\n',chunk)
        if not match:continue
        title=match[1];remainder=chunk[match.end():]
        paragraphs=[]
        for para in re.split(r'\n\s*\n',remainder):
            if para.strip().startswith('>'):paragraphs.append('\n'.join(x[2:] if x.startswith('> ') else x[1:] if x.startswith('>') else x for x in para.splitlines()))
        notes=re.findall(r'(?m)^Review note: (.+)',remainder)
        sections.append({'title':title,'paragraphs':paragraphs,'reviewNotes':notes})
    doc=SPEC['legalDocuments'][name];notice='<p class="draft-flag">Draft for company and legal review. Information Officer registration, the legal contact address, operator and transfer details, retention rules, the PAIA manual and final wording still require confirmation.</p><p class="review-only-note">Research draft shown for review. Bracketed fields are unresolved company information, not approved public copy. The application keeps the existing documents until replacement wording is explicitly approved.</p>'
    opening='<section id="opening" class="hero hero-editorial"><div class="shell"><p class="eyebrow">Legal information — research draft</p><h1>'+esc(doc['title'])+'</h1><p class="lead">Expanded wording for review, based on the saved primary-source research.</p>'+notice+links([{'label':'Review proposed clauses','href':'#proposed-reading'},{'label':'Current document design','href':'/legal/'+name}],True)+'</div></section>'
    reading='<section id="proposed-reading" class="chapter reading"><div class="shell legal-grid"><nav aria-label="Proposed clauses"><h3>On this page</h3>'+''.join('<a href="#clause-'+str(i)+'">'+esc(s['title'])+'</a>' for i,s in enumerate(sections))+'</nav><div class="legal-copy">'+''.join('<section id="clause-'+str(i)+'"><h2>'+esc(s['title'])+'</h2>'+''.join(markdown(x) for x in s['paragraphs'])+''.join('<aside class="review-clause-note"><strong>Company review</strong><p>'+inline(n)+'</p></aside>' for n in s['reviewNotes'])+'</section>' for i,s in enumerate(sections))+'</div></div></section>'
    (OUT/'pages'/('legal-proposal-'+name+'.html')).write_text(document(doc['title']+' — research draft',opening+reading,'legal-proposal-'+name))
    drafts.append({'document':name,'sections':sections,'file':'prototype/pages/legal-proposal-'+name+'.html','status':'Internal draft review only; no app/publication replacement approved'})
(PACK/'LEGAL-PROPOSALS.json').write_text(json.dumps({'source':'research/LEGAL-RESEARCH.md','status':'Expanded legal layout/copy review; unresolved facts remain explicit; current legal documents stay verbatim','drafts':drafts},indent=1,ensure_ascii=False)+'\n')
extra='<h2>Expanded legal drafts</h2><p>Review the proposed wording and its company confirmation notes. The current six document designs above retain their existing copy verbatim.</p><div class="atlas-list">'+''.join('<a href="pages/legal-proposal-'+x['document']+'.html"><strong>'+esc(SPEC['legalDocuments'][x['document']]['title'])+'</strong><span>Research draft · requires company review</span></a>' for x in drafts)+'</div>'
(OUT/'index.html').write_text((OUT/'index.html').read_text().replace('<div class="review-notes">',extra+'<div class="review-notes">'))
home=pages['home'];home_section=next(s for s in home['sections'] if s['id']=='coverage');home_design=next(s for s in templates['home']['sections'] if s['id']=='coverage')
film_head='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DS motion film — design only</title><link rel="stylesheet" href="design.css"></head><body class="film">'
film_home=header().replace('src="../logo.png"','src="logo.png"').replace('class="site-header ','class="site-header header-dark ')+render_section(home_section,home,home_design)
film_home=re.sub(r'href="([^"/:#?]+\.html)"',r'href="pages/\1"',film_home)
(OUT/'motion-film-home.html').write_text(icons(film_head+film_home+'<script src="design.js"></script></body></html>'))
(OUT/'motion-film-loader.html').write_text(film_head+loader_ui().replace('../logo.png','logo.png').replace(' hidden','')+'<script src="design.js"></script></body></html>')
print('Built 30 route design documents and exact copy overlay; no application changes.')
