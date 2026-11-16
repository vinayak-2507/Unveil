(() => {
  const grid = document.querySelector('.itinerary-grid');
  if (!grid) return;
  const api = window.Unveil.api;
  let category = 'all', days = '', destination = '', query = '';
  const cards = Array.from(grid.children);
  const status = document.createElement('p'); status.setAttribute('role', 'status'); grid.after(status);
  const empty = document.createElement('p'); empty.textContent = 'No guides match. Try another destination, duration, or category.'; empty.hidden = true; grid.after(empty);
  for (const [index, card] of cards.entries()) {
    card.dataset.destination = 'Jaipur';
    card.dataset.days = card.querySelector('.itinerary-duration')?.textContent.match(/\d+/)?.[0] || '';
    card.dataset.order = String(index);
    card.dataset.category = card.querySelector('.itinerary-tag')?.textContent || '';
    card.dataset.budget = card.querySelector('.itinerary-details strong')?.textContent || '';
  }
  function apply() {
    let count = 0;
    const sort = document.querySelector('.guide-recommended-sort select').value;
    const ordered = [...cards].sort((a, b) => {
      if (sort === 'Shortest Trip') return Number(a.dataset.days) - Number(b.dataset.days);
      if (sort === 'Budget') { const rank = card => /luxury/i.test(card.dataset.budget) ? 3 : /moderate/i.test(card.dataset.budget) ? 2 : 1; return rank(a) - rank(b); }
      if (sort === 'Most Popular') return Number(b.dataset.likes || 0) - Number(a.dataset.likes || 0);
      return Number(a.dataset.order) - Number(b.dataset.order);
    });
    for (const card of ordered) {
      card.hidden = !((category === 'all' || (category === 'budget' ? /budget/i.test(card.dataset.budget) : card.dataset.category.toLowerCase().includes(category))) && (!days || card.dataset.days === days) && (!destination || card.dataset.destination.toLowerCase().includes(destination)) && (!query || card.textContent.toLowerCase().includes(query)));
      if (!card.hidden) count++;
      grid.append(card);
    }
    document.querySelector('.curated-count').textContent = `${count} ${count === 1 ? 'itinerary' : 'itineraries'}`;
    empty.hidden = count > 0;
  }
  function add(guide) {
    if (cards.some(card => card.dataset.guideId === String(guide.id))) return;
    const card = document.createElement('article'); card.className = 'itinerary-card'; card.dataset.guideId = guide.id;
    Object.assign(card.dataset, { destination: guide.destination, days: String(guide.duration.match(/\d+/)?.[0] || ''), category: guide.category, budget: guide.budget || 'Moderate', order: String(-cards.length - 1) });
    const body = document.createElement('div'); body.className = 'itinerary-body';
    for (const [tag, cls, value] of [['h3', '', guide.title], ['span', 'itinerary-duration', guide.duration], ['p', '', guide.description], ['span', 'itinerary-tag', guide.category], ['p', '', `${guide.destination} · ${guide.budget} · ${guide.author || 'Community guide'}`]]) {
      const el = document.createElement(tag); el.className = cls; el.textContent = value; body.append(el);
    }
    const button = document.createElement('button'); button.className = 'secondary'; button.textContent = 'View guide'; button.type = 'button'; button.addEventListener('click', () => details(card)); body.append(button);
    card.append(body); cards.push(card); grid.prepend(card);
  }
  const modal = document.createElement('div'); modal.className = 'modal-overlay'; modal.id = 'guide-details'; modal.setAttribute('aria-hidden', 'true');
  modal.innerHTML = '<section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="guide-details-title"><button type="button" class="modal-close" aria-label="Close">×</button><h2 id="guide-details-title"></h2><div class="guide-details-body"></div></section>';
  document.body.append(modal);
  const close = () => { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); document.body.classList.remove('modal-open'); };
  modal.querySelector('button').addEventListener('click', close); modal.addEventListener('click', e => { if (e.target === modal) close(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  function details(card) {
    modal.querySelector('h2').textContent = card.querySelector('h3').textContent;
    modal.querySelector('.guide-details-body').textContent = card.querySelector('.itinerary-body').innerText.replace(/View guide/i, '');
    modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false'); document.body.classList.add('modal-open'); modal.querySelector('button').focus();
  }
  cards.forEach(card => card.querySelectorAll('a').forEach(link => link.addEventListener('click', e => { e.preventDefault(); details(card); })));
  document.querySelectorAll('.trip-filter').forEach(button => button.addEventListener('click', () => {
    category = button.textContent.trim().toLowerCase(); document.querySelectorAll('.trip-filter').forEach(el => el.classList.toggle('active', el === button)); apply();
  }));
  document.querySelectorAll('.trip-length-filters button').forEach(button => button.addEventListener('click', () => {
    days = button.textContent.match(/\d+/)?.[0] || ''; document.querySelectorAll('.trip-length-filters button').forEach(el => el.classList.toggle('active', el === button)); apply();
  }));
  document.querySelector('.find-guides-btn').addEventListener('click', () => {
    destination = document.getElementById('guide-destination').value.toLowerCase(); days = document.getElementById('guide-duration').value.match(/\d+/)?.[0] || '';
    document.querySelector('.guides-results-header h2').textContent = `Guides for ${document.getElementById('guide-destination').value}`;
    document.querySelector('.guides-results-header p').textContent = document.getElementById('guide-duration').value;
    document.querySelectorAll('.trip-length-filters button').forEach(el => el.classList.toggle('active', (el.textContent.match(/\d+/)?.[0] || '') === days)); apply();
  });
  document.querySelector('.change-trip-btn').addEventListener('click', () => {
    destination = ''; days = ''; category = 'all'; query = ''; document.querySelector('.search-wrap input').value = '';
    document.querySelectorAll('.trip-filter, .trip-length-filters button').forEach(el => el.classList.toggle('active', el.textContent.trim() === 'All'));
    document.querySelector('.guides-results-header h2').textContent = 'Travel guides'; apply(); document.getElementById('guide-destination').focus();
  });
  document.querySelector('.search-wrap input').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); apply(); });
  document.querySelector('.guide-recommended-sort select').addEventListener('change', apply);
  const form = document.getElementById('guide-form');
  form.addEventListener('submit', async e => {
    e.preventDefault(); const button = form.querySelector('[type=submit]'); if (button.disabled) return;
    const feedback = form.querySelector('.form-feedback'); button.disabled = true;
    try {
      const { guide } = await api('/api/guides', Object.fromEntries(new FormData(form)));
      add(guide); form.reset(); destination = ''; days = ''; category = 'all'; query = ''; document.querySelector('.search-wrap input').value = '';
      document.querySelectorAll('.trip-filter, .trip-length-filters button').forEach(el => el.classList.toggle('active', el.textContent.trim() === 'All'));
      apply(); feedback.textContent = 'Guide saved. It is now available in Travel Guides.';
    } catch (error) { feedback.textContent = error.message; } finally { button.disabled = false; }
  });
  api('/api/guides').then(({ guides }) => { guides.forEach(add); apply(); }).catch(error => { status.textContent = error.message; });
  apply();
})();
