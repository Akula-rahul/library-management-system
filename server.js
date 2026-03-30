const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();
const port = process.env.PORT || 4000;
const OVERDUE_FEE_PER_DAY = 10.0;

const frontendDir = path.join(__dirname, '../frontend');
app.use(express.static(frontendDir));
app.use(express.json());

function sendError(res, status, message) {
  res.status(status).json({ error: message });
}

app.get('/books', (req, res) => {
  db.all('SELECT * FROM Books', [], (err, rows) => {
    if (err) return sendError(res, 500, err.message);
    res.json(rows);
  });
});

app.post('/books', (req, res) => {
  const { title, author, genre, copies_available = 0 } = req.body;
  if (!title || !author) {
    return sendError(res, 400, 'title and author are required');
  }

  db.run(
    'INSERT INTO Books (title, author, genre, copies_available) VALUES (?, ?, ?, ?)',
    [title, author, genre || null, copies_available],
    function (err) {
      if (err) return sendError(res, 500, err.message);
      res.status(201).json({ book_id: this.lastID });
    }
  );
});

app.get('/members', (req, res) => {
  db.all('SELECT * FROM Members', [], (err, rows) => {
    if (err) return sendError(res, 500, err.message);
    res.json(rows);
  });
});

app.post('/members', (req, res) => {
  const { name, contact, address } = req.body;
  if (!name) return sendError(res, 400, 'name is required');

  db.run(
    'INSERT INTO Members (name, contact, address) VALUES (?, ?, ?)',
    [name, contact || null, address || null],
    function (err) {
      if (err) return sendError(res, 500, err.message);
      res.status(201).json({ member_id: this.lastID });
    }
  );
});

app.get('/lendings', (req, res) => {
  db.all(
    `SELECT l.*, b.title AS book_title, m.name AS member_name
     FROM Lending l
     LEFT JOIN Books b ON l.book_id = b.book_id
     LEFT JOIN Members m ON l.member_id = m.member_id`,
    [],
    (err, rows) => {
      if (err) return sendError(res, 500, err.message);
      res.json(rows);
    }
  );
});

app.post('/lendings', (req, res) => {
  const { book_id, member_id, lend_date, return_date } = req.body;
  if (!book_id || !member_id || !lend_date) {
    return sendError(res, 400, 'book_id, member_id, and lend_date are required');
  }

  db.get('SELECT copies_available FROM Books WHERE book_id = ?', [book_id], (err, book) => {
    if (err) return sendError(res, 500, err.message);
    if (!book) return sendError(res, 404, 'Book not found');
    if (book.copies_available < 1) return sendError(res, 400, 'No copies available');

    db.run(
      'INSERT INTO Lending (book_id, member_id, lend_date, return_date) VALUES (?, ?, ?, ?)',
      [book_id, member_id, lend_date, return_date || null],
      function (err) {
        if (err) return sendError(res, 500, err.message);

        db.run(
          'UPDATE Books SET copies_available = copies_available - 1 WHERE book_id = ?',
          [book_id],
          (updateErr) => {
            if (updateErr) return sendError(res, 500, updateErr.message);
            res.status(201).json({ lending_id: this.lastID });
          }
        );
      }
    );
  });
});

app.post('/returns', (req, res) => {
  const { lending_id, return_date } = req.body;
  if (!lending_id || !return_date) {
    return sendError(res, 400, 'lending_id and return_date are required');
  }

  db.get('SELECT * FROM Lending WHERE lending_id = ?', [lending_id], (err, lending) => {
    if (err) return sendError(res, 500, err.message);
    if (!lending) return sendError(res, 404, 'Lending record not found');
    if (lending.return_date) return sendError(res, 400, 'Book already returned');

    db.run(
      'UPDATE Lending SET return_date = ? WHERE lending_id = ?',
      [return_date, lending_id],
      function (updateErr) {
        if (updateErr) return sendError(res, 500, updateErr.message);

        db.run(
          'UPDATE Books SET copies_available = copies_available + 1 WHERE book_id = ?',
          [lending.book_id],
          (bookUpdateErr) => {
            if (bookUpdateErr) return sendError(res, 500, bookUpdateErr.message);

            const lendDate = new Date(lending.lend_date);
            const returnedDate = new Date(return_date);
            const overdueDays = Math.max(0, Math.floor((returnedDate - lendDate) / (1000 * 60 * 60 * 24)) - 7);
            if (overdueDays <= 0) {
              return res.json({ message: 'Return recorded', overdueDays: 0 });
            }

            const amount = overdueDays * OVERDUE_FEE_PER_DAY;
            db.run(
              'INSERT INTO Fines (member_id, amount, reason, lending_id) VALUES (?, ?, ?, ?)',
              [lending.member_id, amount, 'Overdue', lending_id],
              function (fineErr) {
                if (fineErr) return sendError(res, 500, fineErr.message);
                res.json({ message: 'Return recorded', overdueDays, fine_id: this.lastID, amount });
              }
            );
          }
        );
      }
    );
  });
});

app.get('/fines', (req, res) => {
  db.all(
    `SELECT f.*, m.name AS member_name, l.book_id
     FROM Fines f
     LEFT JOIN Members m ON f.member_id = m.member_id
     LEFT JOIN Lending l ON f.lending_id = l.lending_id`,
    [],
    (err, rows) => {
      if (err) return sendError(res, 500, err.message);
      res.json(rows);
    }
  );
});

app.get('/members/:id/history', (req, res) => {
  const memberId = req.params.id;
  db.all(
    `SELECT l.*, b.title AS book_title
     FROM Lending l
     LEFT JOIN Books b ON l.book_id = b.book_id
     WHERE l.member_id = ?`,
    [memberId],
    (err, rows) => {
      if (err) return sendError(res, 500, err.message);
      res.json(rows);
    }
  );
});

app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.listen(port, () => {
  console.log(`Library backend running on http://localhost:${port}`);
});
