const apiBase = '';

function mountList(containerId, items, formatter) {
  const container = document.getElementById(containerId);
  container.innerHTML = items.map(formatter).join('') || '<p>No records yet.</p>';
}

function formatItem(item) {
  return `<div class="item"><strong>ID:</strong> ${item.book_id || item.member_id || item.lending_id || item.fine_id}<br>${Object.entries(item)
    .filter(([key]) => !['book_id','member_id','lending_id','fine_id'].includes(key))
    .map(([key, value]) => `<strong>${key}:</strong> ${value ?? '-'}<br>`)
    .join('')}</div>`;
}

async function loadData() {
  const [books, members, lendings, fines] = await Promise.all([
    fetch(`${apiBase}/books`).then(r => r.json()),
    fetch(`${apiBase}/members`).then(r => r.json()),
    fetch(`${apiBase}/lendings`).then(r => r.json()),
    fetch(`${apiBase}/fines`).then(r => r.json())
  ]);

  mountList('books-list', books, item => `<div class="item"><strong>ID:</strong> ${item.book_id}<br><strong>Title:</strong> ${item.title}<br><strong>Author:</strong> ${item.author}<br><strong>Genre:</strong> ${item.genre || '-'}<br><strong>Copies:</strong> ${item.copies_available}</div>`);
  mountList('members-list', members, item => `<div class="item"><strong>ID:</strong> ${item.member_id}<br><strong>Name:</strong> ${item.name}<br><strong>Contact:</strong> ${item.contact || '-'}<br><strong>Address:</strong> ${item.address || '-'}</div>`);
  mountList('lendings-list', lendings, item => `<div class="item"><strong>ID:</strong> ${item.lending_id}<br><strong>Book:</strong> ${item.book_title || item.book_id}<br><strong>Member:</strong> ${item.member_name || item.member_id}<br><strong>Lend:</strong> ${item.lend_date}<br><strong>Return:</strong> ${item.return_date || '-'}</div>`);
  mountList('fines-list', fines, item => `<div class="item"><strong>ID:</strong> ${item.fine_id}<br><strong>Member:</strong> ${item.member_name || item.member_id}<br><strong>Amount:</strong> $${item.amount.toFixed(2)}<br><strong>Reason:</strong> ${item.reason || '-'}</div>`);
}

async function postForm(formId, url, body) {
  const form = document.getElementById(formId);
  const data = Object.fromEntries(new FormData(form).entries());
  for (const key in data) {
    if (data[key] === '') delete data[key];
  }
  if (data.copies_available) data.copies_available = Number(data.copies_available);
  if (data.book_id) data.book_id = Number(data.book_id);
  if (data.member_id) data.member_id = Number(data.member_id);
  if (data.lending_id) data.lending_id = Number(data.lending_id);

  const res = await fetch(`${apiBase}${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const result = await res.json();
  if (!res.ok) {
    alert(result.error || 'Request failed');
    return;
  }
  await loadData();
  form.reset();
}

window.addEventListener('DOMContentLoaded', () => {
  loadData();

  document.getElementById('book-form').addEventListener('submit', event => {
    event.preventDefault();
    postForm('book-form', '/books');
  });

  document.getElementById('member-form').addEventListener('submit', event => {
    event.preventDefault();
    postForm('member-form', '/members');
  });

  document.getElementById('lending-form').addEventListener('submit', event => {
    event.preventDefault();
    postForm('lending-form', '/lendings');
  });

  document.getElementById('return-form').addEventListener('submit', event => {
    event.preventDefault();
    postForm('return-form', '/returns');
  });
});
