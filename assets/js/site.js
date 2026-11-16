(() => {
  async function api(url, payload) {
    let response;
    try {
      response = await fetch(url, { method: payload === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, ...(payload === undefined ? {} : { body: JSON.stringify(payload) }), signal: AbortSignal.timeout(15000) });
    } catch { throw new Error('Could not reach Unveil. Check the server and try again.'); }
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Open Unveil at http://localhost:3000 after running npm start. Live Server cannot process this form.');
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { const error = new Error(result.error || 'The request could not be completed.'); error.status = response.status; throw error; }
    return result;
  }
  const site = window.Unveil = { api, user: null, ready: null };
  site.ready = api('/api/session').then(({ user }) => {
    site.user = user;
    if (user) {
      document.querySelectorAll('.profile-head h2, .profile-name-row h2').forEach(el => el.textContent = user.name);
      document.querySelectorAll('.profile-head > p, .profile-design-bio').forEach(el => el.textContent = user.bio || 'Tell the community what you love exploring.');
      document.querySelectorAll('.profile-head > .muted:not(.small), .profile-location').forEach(el => el.textContent = user.location || 'Add your location in Edit Profile');
      document.querySelectorAll('.profile-head .small').forEach(el => el.textContent = `Joined ${new Date(user.createdAt).toLocaleDateString()}`);
      const avatar = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      avatar.setAttribute('viewBox', '0 0 100 100');
      const circle = document.createElementNS(avatar.namespaceURI, 'circle'); circle.setAttribute('cx', '50'); circle.setAttribute('cy', '50'); circle.setAttribute('r', '50'); circle.setAttribute('fill', '#c88c32');
      const initial = document.createElementNS(avatar.namespaceURI, 'text'); initial.setAttribute('x', '50'); initial.setAttribute('y', '65'); initial.setAttribute('text-anchor', 'middle'); initial.setAttribute('font-size', '48'); initial.setAttribute('fill', '#fff'); initial.textContent = user.name.trim().charAt(0).toUpperCase(); avatar.append(circle, initial);
      const src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(avatar));
      document.querySelectorAll('.profile-avatar, .profile-design-avatar, .header-avatar img').forEach(el => { el.alt = user.name; el.src = src; });
      document.querySelectorAll('.profile-head').forEach(el => el.closest('.profile-card')?.querySelectorAll('.badges-box').forEach(box => box.hidden = true));
      api('/api/gems').then(({gems}) => {
        const count = gems.filter(gem => gem.authorId === user.id).length;
        document.querySelectorAll('.stats-grid').forEach(grid => grid.querySelectorAll('strong').forEach((el,index) => el.textContent = index === 0 ? count : 0));
      }).catch(() => {});
    }
    const actions = document.querySelector('.header-actions');
    if (actions) {
      const button = document.createElement('button'); button.className = 'secondary'; button.type = 'button'; button.textContent = user ? 'Log out' : 'Log in';
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          if (user) await api('/api/logout', {});
          localStorage.removeItem('unveil_session');
          location.href = 'index.html';
        } catch (error) { notice(error.message); button.disabled = false; }
      });
      actions.append(button);
    }
    return user;
  }).catch(error => { notice(error.message); return null; });
  function notice(text) {
    let status = document.getElementById('site-status');
    if (!status) { status = document.createElement('p'); status.id = 'site-status'; status.setAttribute('role', 'status'); document.querySelector('main')?.prepend(status); }
    status.textContent = text;
  }
  site.notice = notice;
  if (document.querySelector('.quick-card')) api('/api/stats').then(stats => {
    document.querySelectorAll('.quick-card').forEach(card => {
      card.querySelector('h3').textContent = 'Community Stats';
      const labels = ['Cities shared', 'Submitted Gems', 'Registered Explorers'];
      card.querySelectorAll('div > span').forEach((el,index) => el.textContent = labels[index]);
      card.querySelectorAll('div > strong').forEach((el,index) => el.textContent = [stats.cities, stats.gems, stats.explorers][index]);
    });
  }).catch(() => {});
  document.querySelectorAll('.notification').forEach(button => { button.setAttribute('aria-label', 'View saved gems'); button.addEventListener('click', () => location.href = 'profile.html#saved'); });
  document.addEventListener('click', async event => {
    const button = event.target.closest('.share, .profile-design-actions .secondary');
    if (!button) return;
    event.preventDefault();
    const card = button.closest('.gem-card');
    const url = new URL(card ? 'discover.html' : 'profile.html', location.href);
    if (card) url.hash = card.id;
    try { await navigator.clipboard.writeText(url.href); notice('Link copied.'); } catch { notice(`Share this link: ${url.href}`); }
  });
})();
