(async () => {
  const { api, ready } = window.Unveil;
  const form = document.getElementById('crewForm');
  const list = document.getElementById('crewList');
  const feedback = document.getElementById('crew-feedback');
  const user = await ready;
  document.getElementById('crew-account-note').textContent = user ? `Creating and joining as ${user.name}.` : 'Log in to create or join a crew. You can browse available trips below.';
  let crews = [];
  function render() {
    list.replaceChildren();
    if (!crews.length) { list.textContent = 'No crews yet. Create the first one.'; return; }
    for (const crew of crews.slice().reverse()) {
      const card = document.createElement('article'); card.className = 'crew-card';
      const heading = document.createElement('h3'); heading.textContent = crew.name;
      const details = document.createElement('p'); details.textContent = `Destination: ${crew.destination || crew.location || 'To be arranged'} · ${crew.startDate && crew.endDate ? `${crew.startDate} to ${crew.endDate}` : 'Dates to be arranged'}`;
      const description = document.createElement('p'); description.textContent = crew.description;
      const members = document.createElement('p'); members.textContent = `Members: ${crew.members}/${crew.memberLimit}`;
      const button = document.createElement('button'); button.className = 'secondary'; button.type = 'button';
      button.textContent = crew.joined ? 'Leave Crew' : crew.members >= crew.memberLimit ? 'Crew Full' : 'Join Crew';
      button.disabled = !crew.joined && crew.members >= crew.memberLimit;
      const status = document.createElement('p'); status.setAttribute('role', 'status');
      button.addEventListener('click', async () => {
        if (!user) { status.textContent = 'Log in to join this crew.'; return; }
        button.disabled = true;
        try {
          const result = await api(`/api/crews/${crew.id}/membership`, { join: !crew.joined });
          crews = crews.map(row => row.id === crew.id ? result.crew : row); render();
          feedback.textContent = result.crew.joined ? 'You joined the crew.' : 'You left the crew.';
        } catch (error) { status.textContent = error.message; button.disabled = false; }
      });
      card.append(heading, details, description, members, button, status); list.append(card);
    }
  }
  async function load() { try { ({ crews } = await api('/api/crews')); render(); } catch (error) { list.textContent = error.message; } }
  form.endDate.addEventListener('input', () => form.endDate.setCustomValidity(''));
  form.startDate.addEventListener('input', () => { form.endDate.min = form.startDate.value; form.endDate.setCustomValidity(''); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]'); if (button.disabled) return;
    if (!user) { feedback.textContent = 'Log in to create a crew.'; return; }
    if (form.endDate.value < form.startDate.value) { form.endDate.setCustomValidity('End date cannot be before start date.'); form.endDate.reportValidity(); return; }
    button.disabled = true;
    try {
      const input = Object.fromEntries(new FormData(form)); input.memberLimit = Number(input.memberLimit);
      const { crew } = await api('/api/crews', input); crews.push(crew); render(); form.reset(); form.endDate.removeAttribute('min');
      feedback.textContent = 'Crew saved. You are its first member.';
    } catch (error) { feedback.textContent = error.message; } finally { button.disabled = false; }
  });
  await load();
})();
