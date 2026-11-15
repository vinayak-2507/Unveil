(async () => {
  const { api, notice } = window.Unveil;
  const crewForm = document.querySelector('#crew-modal form');
  if (crewForm) {
    const controls = crewForm.querySelectorAll('input, textarea, select');
    ['name', 'description', 'category', 'location'].forEach((name, index) => controls[index].name = name);
    controls[0].minLength = 3; controls[0].maxLength = 80; controls[1].maxLength = 1000; controls[3].maxLength = 120;
    const feedback = document.createElement('p'); feedback.className = 'form-feedback'; feedback.setAttribute('role', 'status'); crewForm.append(feedback);
    const list = document.createElement('section'); list.className = 'section-card'; list.innerHTML = '<h2>Community crews</h2><div class="crew-list"></div>';
    document.querySelector('.content').append(list);
    function add(crew) {
      const article = document.createElement('article'); article.className = 'community-item';
      const heading = document.createElement('h3'); heading.textContent = crew.name;
      const text = document.createElement('p'); text.textContent = `${crew.category} · ${crew.location || 'Everywhere'} · ${crew.description || 'Come explore together.'}`;
      article.append(heading, text); list.querySelector('div').prepend(article);
    }
    api('/api/crews').then(({ crews }) => { crews.forEach(add); if (!crews.length) list.querySelector('div').textContent = 'No crews yet. Create the first one.'; }).catch(error => notice(error.message));
    crewForm.addEventListener('submit', async event => {
      event.preventDefault(); const button = crewForm.querySelector('[type=submit]'); if (button.disabled) return; button.disabled = true;
      try {
        const { crew } = await api('/api/crews', Object.fromEntries(new FormData(crewForm)));
        if (!list.querySelector('article')) list.querySelector('div').textContent = '';
        add(crew); crewForm.reset(); feedback.textContent = 'Your crew has been created.';
      } catch (error) { feedback.textContent = error.message; } finally { button.disabled = false; }
    });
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
  function read(key,fallback) {try {return JSON.parse(localStorage.getItem(key)) || fallback;}catch{return fallback;}}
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
  const saved=document.createElement('section');saved.className='section-card';saved.id='saved';saved.innerHTML='<h2>Saved Gems</h2><div class="saved-gems-list"></div>';panel.append(saved);
  const target=saved.querySelector('div'); const bookmarks=read('unveil_gem_bookmarks',[]);
  const savedGems=gems.filter(gem=>bookmarks.includes('created-'+gem.id)||read('unveil-saved-'+gem.id,false)===true);
  savedGems.forEach(gem=>item(gem,target));
  if(bookmarks.some(id=>id.startsWith('static-'))) {
    try {
      const doc=new DOMParser().parseFromString(await (await fetch('discover.html')).text(),'text/html');
      doc.querySelectorAll('.gem-card').forEach((card,index)=>{
        const title=card.querySelector('.gem-copy h3')?.textContent.trim()||'';
        const author=card.querySelector('.author-name-row a')?.textContent.trim()||'';
        const location=Array.from(card.querySelectorAll('.author-meta')).map(el=>el.textContent.trim()).join(' ');
        const id=`static-${encodeURIComponent(title)}-${encodeURIComponent(author)}-${encodeURIComponent(location)}`;
        if(bookmarks.includes(id)) {const link=document.createElement('a');link.className='community-item';link.href='discover.html#sample-'+(index+1);link.textContent=title;target.append(link);}
      });
    } catch {notice('Some saved sample Gems could not be loaded.');}
  }
  if(!target.children.length)target.textContent='Bookmark a Gem on Discover or save one on Explore to find it here.';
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
