// Заполняются только согласованные для публикации контакты.
const complaintDiscord = '';
const staff = [
  { role: 'Лидер подразделения', nick: '', name: '', deputy: {} },
  { role: 'Коллер подразделения', nick: '', name: '', deputy: {} },
  { role: 'Офицер 1', nick: '', name: '', deputy: {} },
  { role: 'Офицер 2', nick: '', name: '', deputy: {} },
  { role: 'Офицер 3', nick: '', name: '', deputy: {} },
  { role: 'Офицер 4', nick: '', name: '', deputy: {} },
  { role: 'Офицер РАЛ', nick: '', name: '', deputy: {} },
  { role: 'Офицер БИО', nick: '', name: '', deputy: {} }
];

const roster = document.getElementById('roster');
let opened;
function addNames(row, person) {
  row.insertCell().textContent = person.nick || '—';
  row.insertCell().textContent = person.name || '—';
}
staff.forEach((person, index) => {
  const row = roster.insertRow();
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = person.role;
  row.insertCell().append(toggle);
  addNames(row, person);
  const deputy = roster.insertRow();
  deputy.id = 'deputy-' + index;
  deputy.className = 'deputy';
  deputy.insertCell().textContent = 'Заместитель';
  addNames(deputy, person.deputy);
  toggle.setAttribute('aria-controls', deputy.id);
  function show(visible) {
    deputy.hidden = !visible;
    toggle.setAttribute('aria-expanded', String(visible));
    opened = visible ? { show, toggle } : null;
  }
  show(false);
  row.addEventListener('click', () => {
    const expand = deputy.hidden;
    if (opened) opened.show(false);
    if (expand) show(true);
  });
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && opened) {
    opened.toggle.focus();
    opened.show(false);
  }
});
if (complaintDiscord) document.getElementById('discord').textContent = 'Discord · ' + complaintDiscord;
