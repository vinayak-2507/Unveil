(() => {
  const {api}=window.Unveil;
  const draftStatus=document.getElementById('draft-status');
  async function loadDrafts(){
    draftStatus.textContent='Loading your drafts…';
    try{
      const {drafts}=await api('/api/discover/drafts');const list=document.getElementById('discover-drafts');list.replaceChildren();
      for(const draft of drafts.slice().reverse()){
        const row=document.createElement('div');row.className='draft-row';const title=document.createElement('span');title.textContent=draft.title||draft.location||'Untitled Gem';
        const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent='Continue Draft';button.addEventListener('click',()=>window.Unveil.restoreGemDraft(draft));row.append(title,button);list.append(row);
      }
      draftStatus.textContent=drafts.length?`${drafts.length} saved ${drafts.length===1?'draft':'drafts'}`:'No drafts saved yet.';
    }catch(error){draftStatus.textContent=error.message;}
  }
  document.getElementById('refresh-drafts').addEventListener('click',loadDrafts);
  document.getElementById('save-gem-draft').addEventListener('click',async event=>{
    const button=event.currentTarget;button.disabled=true;const status=document.getElementById('draft-save-status');
    try{
      const form=document.getElementById('gem-form');const input={};for(const field of ['title','location','category','description'])input[field]=form.elements.namedItem(field).value.trim();
      await api('/api/discover/drafts',input);status.textContent='Draft saved. Find it under Your saved drafts.';await loadDrafts();
    }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
  });
  document.getElementById('discover-weather-form').addEventListener('submit',async event=>{
    event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;const status=document.getElementById('weather-result');status.textContent='Checking destination weather…';
    try{const data=await api('/api/discover/weather?city='+encodeURIComponent(document.getElementById('weather-city').value.trim()));status.textContent=`${data.place}, ${data.country}: ${data.current.temperature_2m}${data.units.temperature_2m} · Wind ${data.current.wind_speed_10m} ${data.units.wind_speed_10m} · Updated ${data.current.time.replace('T',' ')} (${data.timezone || 'local time'}).`;}
    catch(error){status.textContent=error.message;}finally{button.disabled=false;}
  });
})();
