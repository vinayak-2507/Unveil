(async () => {
  const { api, notice } = window.Unveil;
  if (document.querySelector('.leaderboard-panel')) {
    const section = document.createElement('section'); section.className = 'section-card';
    section.innerHTML = '<h2>Community crews</h2><p><a href="crew.html">Create a crew, join a trip, or view all crews →</a></p><div class="crew-list"></div>';
    document.querySelector('.content').append(section);
    api('/api/crews').then(({crews}) => {
      const target = section.querySelector('.crew-list');
      crews.slice(-3).reverse().forEach(crew => { const row = document.createElement('p'); row.className = 'community-item'; row.textContent = `${crew.name} · ${crew.destination || crew.location || 'Destination to be arranged'} · ${crew.members}/${crew.memberLimit} members`; target.append(row); });
      if (!crews.length) target.textContent = 'No crews yet. Create the first one.';
    }).catch(error => notice(error.message));
  }
  if (document.querySelector('.leaderboard-panel')) {
    const panel = document.querySelector('.leaderboard-panel');
    const activity = document.createElement('section'); activity.className = 'section-card'; activity.innerHTML = '<h2>Community activity</h2><div class="community-rankings" role="status"></div>'; panel.prepend(activity);
    let period = 7;
    const buttons = document.querySelectorAll('.leader-tabs button');
    let gems = [];
    function render() {
      const totals = new Map(); const cutoff = Date.now() - period * 86400000;
      for (const gem of gems) {
        if (!gem.authorId || Date.parse(gem.createdAt) < cutoff) continue;
        const row = totals.get(gem.authorId) || { name: gem.author, count: 0 }; row.count++; totals.set(gem.authorId, row);
      }
      const target = activity.querySelector('div'); target.replaceChildren();
      [...totals.values()].sort((a,b) => b.count-a.count || a.name.localeCompare(b.name)).forEach((row,index) => { const el = document.createElement('p'); el.textContent = `#${index+1} ${row.name} — ${row.count} ${row.count === 1 ? 'Gem' : 'Gems'}`; target.append(el); });
      if (!totals.size) target.textContent = 'No registered explorer submissions in this period yet. Share a Gem to get started.';
      buttons.forEach((button,index) => { const active = [7,30,365][index] === period; button.classList.toggle('active',active); button.setAttribute('aria-pressed',String(active)); });
    }
    buttons.forEach((button,index) => button.addEventListener('click',()=>{period=[7,30,365][index];render();}));
    api('/api/gems').then(result => {gems=result.gems;render();}).catch(error=>notice(error.message)); render();
  }
  if (!document.querySelector('.profile-panel')) return;
  const user = await window.Unveil.ready;
  let gems = [], guides = [];
  try { const result = await Promise.all([api('/api/gems'),api('/api/guides')]); gems=result[0].gems;guides=result[1].guides; } catch(error) {notice(error.message);}
  const panel = document.querySelector('.profile-panel');
  function read(key,fallback) {try {const value=JSON.parse(localStorage.getItem(key));return Array.isArray(fallback)&&!Array.isArray(value)?fallback:value??fallback;}catch{return fallback;}}
  function item(gem,target) {
    const card=document.createElement('article'); card.className='community-item';
    const link=document.createElement('a'); link.href=`discover.html#gem-${gem.id}`; link.textContent=gem.title;
    const summary=document.createElement('p');summary.textContent=`${gem.location} · ${gem.category}`;card.append(link,summary);target.append(card);
  }
  if(user) {
    const mine=gems.filter(gem=>gem.authorId===user.id);
    const recent=document.querySelector('.recent-gems-grid');recent.replaceChildren();mine.slice().reverse().forEach(gem=>item(gem,recent)); if(!mine.length)recent.textContent='Your shared Gems will appear here.';
    const stats=document.querySelectorAll('.activity-stats strong');[mine.length,0,0,0,guides.filter(guide=>guide.authorId===user.id).length].forEach((value,index)=>stats[index].textContent=value);
    document.querySelectorAll('.stats-grid').forEach(grid=>{[mine.length,0,0,0].forEach((n,i)=>grid.querySelectorAll('strong')[i].textContent=n);});
    document.querySelectorAll('.profile-badges,.badges-box').forEach(el=>el.hidden=true);
    const snapshots=document.querySelectorAll('.snapshot-item strong');if(snapshots[0])snapshots[0].textContent=user.location||'Not set';if(snapshots[1])snapshots[1].textContent='0';if(snapshots[2])snapshots[2].textContent=new Set(mine.map(g=>g.location.toLowerCase())).size;
  } else {notice('You are viewing the sample profile. Log in to see and edit your own activity.');}
  const saved = document.createElement('section'); saved.className='section-card'; saved.id='saved';
  saved.innerHTML = '<h2>Saved Gems</h2><p id="savedGemCount" role="status"></p><div class="saved-gems-list"></div>'; panel.append(saved);
  const target = saved.querySelector('.saved-gems-list');
  let featured = [], discoverSamples = [];
  try {
    const parser = new DOMParser();
    const [exploreText, discoverText] = await Promise.all(['explore.html','discover.html'].map(async url => (await fetch(url)).text()));
    const doc = parser.parseFromString(exploreText,'text/html');
    featured = [...doc.querySelectorAll('.explore-discovery-card')].map((card,index) => ({ id:'explore-'+index, title:card.querySelector('h4').textContent.trim(), location:card.querySelector('.discovery-meta span')?.textContent || '', href:'explore.html#featured-'+index }));
    const discoverDoc = parser.parseFromString(discoverText,'text/html');
    discoverSamples = [...discoverDoc.querySelectorAll('.gem-card')].map((card,index) => {
      const title=card.querySelector('.gem-copy h3')?.textContent.trim()||'';
      const author=card.querySelector('.author-name-row a')?.textContent.trim()||'';
      const location=[...card.querySelectorAll('.author-meta')].map(el=>el.textContent.trim()).join(' ');
      return {title,location,id:`static-${encodeURIComponent(title)}-${encodeURIComponent(author)}-${encodeURIComponent(location)}`,href:'discover.html#sample-'+(index+1)};
    });
  } catch { notice('Some saved featured Gems could not be loaded.'); }
  function renderSaved() {
    const bookmarks=read('unveil_gem_bookmarks',[]), legacy=read('unveil-saved',[]);
    const rows = [
      ...gems.filter(gem=>bookmarks.includes('created-'+gem.id)||read('unveil-saved-'+gem.id,false)===true).map(gem=>({...gem,key:'created-'+gem.id,href:'discover.html#gem-'+gem.id})),
      ...featured.filter(gem=>read('unveil-saved-'+gem.title,false)===true||legacy.includes(gem.id)).map(gem=>({...gem,featured:true})),
      ...discoverSamples.filter(gem=>bookmarks.includes(gem.id)).map(gem=>({...gem,key:gem.id}))
    ];
    target.replaceChildren();
    for (const gem of rows) {
      const card=document.createElement('article');card.className='community-item';
      const link=document.createElement('a');link.href=gem.href;link.textContent=gem.title;
      const text=document.createElement('p');text.textContent=gem.location;
      const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='Remove saved Gem';
      remove.addEventListener('click',()=>{
        try {
          if(gem.featured) {
            localStorage.setItem('unveil-saved-'+gem.title,'false');localStorage.setItem('unveil-saved',JSON.stringify(legacy.filter(id=>id!==gem.id)));
          } else {
            localStorage.setItem('unveil_gem_bookmarks',JSON.stringify(bookmarks.filter(id=>id!==gem.key)));localStorage.setItem('unveil-saved-'+gem.id,'false');
          }
          renderSaved();
        }catch{notice('Your browser could not remove the saved Gem.');}
      });
      card.append(link,text,remove);target.append(card);
    }
    document.getElementById('savedGemCount').textContent = `${rows.length} saved ${rows.length===1?'Gem':'Gems'}`;
    if(!rows.length)target.textContent='Gems saved on Discover and Explore will appear here.';
  }
  renderSaved();
  const modal=document.createElement('div');modal.className='modal-overlay';modal.id='profile-modal';modal.setAttribute('aria-hidden','true');
  modal.innerHTML='<section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="profile-edit-title"><button class="modal-close" type="button" aria-label="Close">×</button><h2 id="profile-edit-title">Edit Profile</h2><form class="modal-form"><label>Name<input name="name" minlength="2" maxlength="80" required></label><label>Location<input name="location" maxlength="120"></label><label>About you<textarea name="bio" maxlength="500" rows="4"></textarea></label><p class="form-feedback" role="status"></p><button type="submit" class="primary">Save Profile</button></form></section>';
  document.body.append(modal);
  const close=()=>{modal.classList.remove('is-open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('modal-open');};modal.querySelector('.modal-close').addEventListener('click',close);modal.addEventListener('click',e=>{if(e.target===modal)close();});document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  document.querySelector('.profile-design-actions .primary').addEventListener('click',()=>{
    if(!user){location.href='index.html';return;}
    ['name','location','bio'].forEach(name=>modal.querySelector(`[name=${name}]`).value=user[name]||'');modal.classList.add('is-open');modal.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');modal.querySelector('input').focus();
  });
  modal.querySelector('form').addEventListener('submit',async e=>{
    e.preventDefault();const button=modal.querySelector('[type=submit]');if(button.disabled)return;button.disabled=true;
    try{await api('/api/profile',Object.fromEntries(new FormData(e.target)));location.reload();}catch(error){modal.querySelector('.form-feedback').textContent=error.message;button.disabled=false;}
  });
  document.querySelector('.search-wrap input').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();document.querySelectorAll('.community-item').forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(q));});
})();
