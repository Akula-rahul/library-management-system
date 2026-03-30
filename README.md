# Library Management Backend

A simple Node.js + Express backend for managing books, members, lendings, and fines.

## Setup

1. Open a terminal in `backend`
2. Run `npm install`
3. Run `npm start`

The server starts on `http://localhost:4000`.

## API Endpoints

- `GET /books`
- `POST /books`
- `GET /members`
- `POST /members`
- `GET /lendings`
- `POST /lendings`
- `POST /returns`
- `GET /fines`
- `GET /members/:id/history`

## Notes

- The backend stores data in `backend/library.db`.
- Book lending decrements `copies_available`.
- Returning a book after 7 days creates a fine at $10 per overdue day.
