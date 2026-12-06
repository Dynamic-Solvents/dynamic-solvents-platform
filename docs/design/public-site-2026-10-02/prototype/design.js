/* Standalone design interactions and deterministic studies. No application APIs. */
(() => {
  const q = new URLSearchParams(location.search), fixture = q.get('fixture') || '';
  document.querySelectorAll('[data-review-controls]').forEach(f=>f.disabled=false);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.site-header');
  const compact = document.querySelector('.compact-nav');
  const notice = document.querySelector('.cookie-notice');
  const settings = document.querySelector('.cookie-settings');
  const loader = document.querySelector('.loader');
  let choice = null, settingsOpener = null, frames = new Map();
  const groups = [...document.querySelectorAll('.nav-group,.compact-group')];
  const closeGroups = () => groups.forEach(g => g.open = false);
  const closeNav = () => { closeGroups(); if (compact) compact.open = false; };
  header && window.addEventListener('scroll', () => header.classList.toggle('is-scrolled', scrollY > 32), {passive:true});
  groups.forEach(g => g.addEventListener('toggle', () => {
    if (g.open) groups.filter(x => x !== g && x.className === g.className).forEach(x => x.open = false);
  }));
  compact?.addEventListener('toggle', () => {
    compact.querySelector('summary').setAttribute('aria-label', compact.open ? 'Close navigation' : 'Open navigation');
    if (notice && !choice && fixture.startsWith('cookies/')) notice.hidden = compact.open;
  });
  document.addEventListener('pointerdown', e => {
    if (!header?.contains(e.target)) closeNav();
  });
  header?.addEventListener('focusout', () => setTimeout(() => {
    if (!header.contains(document.activeElement)) closeNav();
  },0));
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || settings?.open) return;
    const open = groups.find(x => x.open);
    if (open) { open.open = false; open.querySelector('summary').focus(); }
    else if (compact?.open) { compact.open = false; compact.querySelector('summary').focus(); }
  });
  matchMedia('(min-width:1100px)').addEventListener('change', closeNav);
  header?.querySelectorAll('a').forEach(a => a.addEventListener('click',closeNav));
  function openSettings(opener) {
    settingsOpener = opener; closeNav(); if (notice) notice.hidden = true;
    if (!settings.open) settings.showModal();
  }
  document.querySelectorAll('.open-settings,.cookie-settings-link').forEach(a => a.addEventListener('click',e => {e.preventDefault();openSettings(a);}));
  document.querySelectorAll('.close-settings').forEach(a => a.addEventListener('click', () => settings.close()));
  settings?.addEventListener('close', () => settingsOpener?.focus());
  document.querySelectorAll('[data-choice]').forEach(a => a.addEventListener('click', () => {
    choice=a.dataset.choice;
    if (notice) notice.hidden=true;
    const state=settings?.querySelector('.current-choice');
    if (state) {state.hidden=false;state.textContent=choice==='acknowledged'?'Current choice: notice acknowledged. No optional cookies enabled.':'Current choice: optional cookies declined. Essential functions remain available.';}
    if (settings?.open) settings.close();
  }));
  document.querySelectorAll('.review-form').forEach(form => form.addEventListener('submit',e => {
    e.preventDefault();
    form.querySelector('.form-status').textContent='This is a design preview. Nothing was sent.';
  }));
  document.querySelectorAll('.replay').forEach(b => b.addEventListener('click', () => play(b.closest('.graphic'))));
  const clamp = x => Math.max(0,Math.min(1,x));
  const smooth = x => x<.5 ? 2*x*x : 1-Math.pow(-2*x+2,2)/2;
  const progress = (t,start,end) => smooth(clamp((t-start)/(end-start)));
  function stroke(path,p) {
    if (!path) return;
    const length=path.getTotalLength();path.style.strokeDasharray=String(length);path.style.strokeDashoffset=String(length*(1-p));
  }
  function point(path,p,parcel,offset=17) {
    if (!path||!parcel) return;
    const pt=path.getPointAtLength(path.getTotalLength()*p);parcel.setAttribute('transform',`translate(${pt.x},${pt.y-offset})`);
  }
  function seekGraphic(g,t) {
    const svg=g.querySelector('.motion-svg'), kind=svg.dataset.graphic, paths=[...svg.querySelectorAll(':scope > path')];
    const parcel=svg.querySelector('[data-parcel]');
    if (kind==='home') {
      stroke(paths[0],clamp(t/.5));stroke(paths[1],clamp((t-.24)/.5));
      if(t<=1.85) point(paths[0],progress(t,.45,1.85),parcel);
      else if(t<2.4) point(paths[0],1,parcel);
      else point(paths[1],progress(t,2.4,3.8),parcel);
    } else if(kind==='coverage') {
      stroke(paths[0],clamp(t/.6));stroke(paths[1],clamp((t-.3)/.6));
      if(t<1.35)point(paths[0],progress(t,.3,1.35),parcel);
      else point(paths[1],progress(t,1.6,2.55),parcel);
    } else {
      const duration=Number(g.dataset.duration);
      paths.forEach((p,i) => {
        stroke(p,clamp((t - Math.min(i*.12,.36))/(duration*.58)));
        let x=0,y=0;
        if(['about','profile'].includes(kind)&&i>0){x=(i===1?-8:i===3?8:0)*(1-progress(t,.12,.85));y=8*(1-progress(t,.12,.85));}
        if(kind==='industries'&&(i===1||i===3))x=(i===1?-12:12)*(1-progress(t,.12,.95));
        if(kind==='reefer'&&i===1)y=6*(1-progress(t,.15,.85));
        if(kind==='import-export'&&(i===1||i===2))x=(i===1?-8:8)*(1-progress(t,.12,.85));
        p.setAttribute('transform',`translate(${x},${y})`);
      });
    }
  }
  function seekLoader(el,t) {
    const path=el.querySelector('[data-loader-route]'),parcel=el.querySelector('[data-loader-parcel]');
    stroke(path,clamp((t-.12)/.6));point(el.querySelector('[data-loader-travel]'),progress(t,.3,1.3),parcel,0);
  }
  function settle(g) {seekGraphic(g,Number(g.dataset.duration));}
  function stop(target) {if(frames.has(target)){cancelAnimationFrame(frames.get(target));frames.delete(target);}}
  function play(target,loaderStudy=false) {
    stop(target);
    if(reduced.matches||navigator.connection?.saveData){loaderStudy?seekLoader(target,1.8):settle(target);return;}
    const duration=loaderStudy?1.8:Number(target.dataset.duration),start=performance.now();
    const tick=now=>{const t=Math.min(duration,(now-start)/1000);loaderStudy?seekLoader(target,t):seekGraphic(target,t);
      if(t<duration)frames.set(target,requestAnimationFrame(tick));else frames.delete(target);};
    frames.set(target,requestAnimationFrame(tick));
  }
  window.DSDesign={seekGraphic,seekLoader,play,stop};
  // Static finish is the initial/no-JS state. Playback is deliberate in this artifact.
  document.querySelectorAll('.graphic:not(.static-graphic)').forEach(settle);
  reduced.addEventListener('change',()=>{for(const target of frames.keys()){stop(target);target.classList.contains('loader')?seekLoader(target,1.8):settle(target);}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const target of frames.keys()){stop(target);target.classList.contains('loader')?seekLoader(target,1.8):settle(target);}});
  const navState=fixture.replace('navigation/','');
  if(fixture.startsWith('navigation/')) {
    if(innerWidth<1100 && !['compact-closed','compact-closed-narrow','closed-light','closed-dark'].includes(navState))compact.open=true;
    const group=navState.split('-')[0];
    const owner=document.querySelector((innerWidth<1100?'.compact-group':'.nav-group')+`[data-group="${group}"]`);
    if(owner && (navState.includes('open')||navState.includes('expanded')))owner.open=true;
    if(navState==='keyboard-focus')document.querySelector(innerWidth<1100?'.compact-nav>summary':'.nav-group>summary').focus();
    if(navState==='scrolled')scrollTo(0,innerHeight+40);
    if(navState==='closed-dark'){header.classList.add('header-dark');document.querySelector('.hero').classList.add('dark');}
  }
  if(fixture.startsWith('cookies/')) {
    const state=fixture.slice(8);notice.hidden=false;
    if(state==='navigation-open-notice-tucked'){compact.open=true;notice.hidden=true;}
    if(['acknowledged-return','declined-optional-return','accept-from-settings','decline-from-settings'].includes(state))notice.hidden=true;
    if(['customise-open','essential-row-expanded','footer-reopen','current-choice-acknowledged','current-choice-declined-optional','close-or-escape-focus-return'].includes(state))openSettings(document.querySelector('.cookie-settings-link'));
    if(state==='essential-row-expanded')settings.querySelector('details').open=true;
    if(state.startsWith('current-choice')){const p=settings.querySelector('.current-choice');p.hidden=false;p.textContent=state.endsWith('acknowledged')?'Current choice: notice acknowledged. No optional cookies enabled.':'Current choice: optional cookies declined. Essential functions remain available.';}
    if(state==='close-or-escape-focus-return'){settings.close();document.querySelector('.cookie-settings-link').focus();}
    if(state==='no-javascript'){notice.hidden=true;}
  }
  if(fixture.startsWith('loading/')) {
    const state=fixture.slice(8);
    if(!['ready','error'].includes(state)){loader.hidden=false;seekLoader(loader,state==='start'?0:.9);}
  }
  if(fixture.startsWith('loading-fallback/')) {
    const state=fixture.slice(17);
    if(['slow-bounded','reduced-motion','save-data'].includes(state)){loader.hidden=false;loader.classList.toggle('compact-loader',state==='slow-bounded');seekLoader(loader,1.8);}
  }
  if(fixture==='accessible-fallback/hero-image-unavailable')document.querySelector('.hero').classList.add('hero-failed-image');
  if(fixture==='accessible-fallback/multiple-answers-open')document.querySelectorAll('.faqs details').forEach(d=>d.open=true);
  if(fixture==='accessible-fallback/reading-anchor-activated')document.querySelector('#legal-2')?.scrollIntoView();
  if(fixture==='accessible-fallback/cookie-settings-focus'){openSettings(document.querySelector('.cookie-settings-link'));settings.querySelector('.choice').focus();}
  if(fixture==='accessible-fallback/focused-input-keyboard')document.querySelector('.review-form input')?.focus();
  if(fixture.startsWith('enquiry-form/')||fixture.startsWith('application-form/')||fixture.startsWith('access-state/')) {
    const kind=fixture.split('/')[0],state=fixture.split('/')[1],form=document.querySelector('.review-form');
    if(form){
      const status=form.querySelector('.form-status'),button=form.querySelector('.submit');
      if(['sending','submitting','signing-in','requesting-reset'].includes(state)){button.textContent=state==='sending'?'Sending…':state==='submitting'?'Submitting…':state==='signing-in'?'Signing in…':'Requesting…';button.disabled=true;form.setAttribute('aria-busy','true');}
      if(state==='success'){status.classList.add('success');status.textContent=kind==='application-form'?'Application received. An acknowledgement is queued for delivery.':'Thank you. Your enquiry has been received and our team will respond as soon as possible.';if(kind==='application-form'){form.replaceWith(status);status.scrollIntoView({block:'center'});}}
      const errors={
        'error-invalid-origin':'We could not verify this form submission. Refresh the page and try again.',
        'error-invalid-json':'We could not read the form submission. Please try again.',
        'error-payload-too-large':'Please shorten the information in the form and try again.',
        'error-rate-limited':'Too many requests. Please wait before trying again.',
        'error-idempotency-conflict':'The details changed after an earlier submission. Submit again to send the updated enquiry as a new request.',
        'error-service-unavailable':'Enquiries are temporarily unavailable. Please try again later or contact us directly.',
        'pdf-type-error':'Please upload your CV as a PDF.',
        'pdf-size-error':'The PDF must be no larger than 5 MB.',
        'login-error':'The email or password is incorrect, or the account is unavailable.',
        'unauthorised':'Your account does not have active staff access. Contact a portal administrator.',
        'recovery-error':'The recovery link is invalid or expired. Request a new password recovery email.'
      };
      if(state.includes('error')||state==='unauthorised'){status.classList.add('error');status.textContent=errors[state]||'We could not send your enquiry right now. Please try again or contact us directly.';}
      if(state.includes('validation')||state==='native-required-error'){
        const e=form.querySelector('.form-errors'),input=form.querySelector('input');e.hidden=false;e.innerHTML='<strong>Please check these details:</strong><p><button type="button">Full name: Please enter your full name.</button></p>';e.querySelector('button').onclick=()=>input.focus();input.classList.add('invalid');input.setAttribute('aria-invalid','true');input.insertAdjacentHTML('afterend','<p class="field-error">Please enter your full name.</p>');
      }
      if(state==='reset-response'){document.querySelector('.reset-form .form-status').textContent='If that address is eligible, password recovery instructions will arrive by email.';}
      if(state==='requesting-reset'){form.setAttribute('aria-busy','false');document.querySelector('.reset-form').setAttribute('aria-busy','true');document.querySelector('.login-form .submit').disabled=false;document.querySelector('.login-form .submit').textContent='Login';const b=document.querySelector('.reset-form .submit');b.textContent='Requesting…';b.disabled=true;}
      if(kind!=='access-state')form.scrollIntoView({block:'start'});
    }
  }
  if(fixture.startsWith('careers-live-state/')) {
    const state=fixture.slice(19),box=document.querySelector('.vacancy-state');
    if(box && state!=='empty'){
      box.dataset.careersState=state;
      box.innerHTML=state==='unavailable'?'<h3>Vacancies are temporarily unavailable.</h3><p>Please try again shortly.</p>':'<p class="eyebrow">Layout fixture — not a published role</p><h3>'+(state==='published-long-title'?'A deliberately long vacancy title to check wrapping and clear reading at every screen width':'Published vacancy title')+'</h3><p>Actual location · Actual employment type</p><a class="text-link" href="vacancy.html">View vacancy</a>';
    }
    if(document.body.dataset.page==='vacancy'){
      const title=document.querySelector('h1'),intro=document.querySelector('.hero .lead');
      if(state==='closed'||state==='unavailable'){
        title.textContent=state==='closed'?'This vacancy has closed.':'Vacancy details are temporarily unavailable.';
        intro.textContent=state==='closed'?'Applications are no longer being accepted.':'Please check again shortly or return to Careers.';
        document.querySelector('#application')?.remove();document.querySelector('#role-facts')?.remove();
        if(state==='unavailable')document.querySelector('#privacy')?.remove();
        const role=document.querySelector('#role .shell');role.innerHTML='<h2>'+title.textContent+'</h2><p>'+(state==='closed'?'Applications are no longer being accepted.':'Vacancy details are temporarily unavailable. Please check again shortly.')+'</p><a class="button primary" href="careers.html">See current vacancies</a>';
        document.querySelector('.hero .actions').innerHTML='<a class="button primary" href="careers.html">See current vacancies</a>';
      }
      if(state==='published-long-title')title.textContent='A deliberately long published vacancy title for testing readable wrapping at every viewport and text size';
      if(state==='invalid-vacancy-id'){document.querySelector('main').innerHTML='<section id="opening" class="hero hero-editorial"><div class="shell"><p class="eyebrow">Page not found</p><h1>The page you are looking for is not here.</h1><p class="lead">The address may be mistyped, or the page may have moved.</p><a class="button primary" href="home.html">Back to home</a></div></section>';}
    }
  }
  if(q.has('time')){document.querySelectorAll('.graphic:not(.static-graphic)').forEach(g=>seekGraphic(g,Number(q.get('time'))));if(!loader.hidden)seekLoader(loader,Number(q.get('time')));}
})();
