# SecureVault

SecureVault is a shared notes board for signed-in teammates. The React client supports account access and shared note create, read, update, and delete flows.

## Run the client

```sh
cd client
npm install
```

Copy `client/.env.example` to `client/.env` and set `VITE_API_BASE_URL` to the Express server origin (the default is `http://localhost:3000`). Then start Vite:

```sh
npm run dev
```

The browser sends requests with `credentials: 'include'`, so the auth routes should set/clear the session cookie and the Express CORS configuration should allow the client origin with credentials enabled. Do not use `Access-Control-Allow-Origin: *` with credentialed requests.

## API contract used by the client

| Method | Path | Request | Expected result |
| --- | --- | --- | --- |
| GET | `/api/auth/me` | — | Current user, or `401` when signed out |
| POST | `/api/auth/register` | `{ "name": "Alex Morgan", "email": "alex@example.com", "password": "…" }` | Signed-in user (or a user object in the response) |
| POST | `/api/auth/login` | `{ "email": "alex@example.com", "password": "…" }` | Signed-in user (or a user object in the response) |
| POST | `/api/auth/logout` | — | Clears the session |
| GET | `/api/notes` | — | Array of notes, or `{ "notes": [] }` |
| POST | `/api/notes` | `{ "title": "Meeting agenda", "body": "Choose a time for the demo." }` | `201` and the saved note |
| PATCH | `/api/notes/:id` | Fields to update, usually `{ "title": "…", "body": "…" }` | `200` and the updated note |
| DELETE | `/api/notes/:id` | — | `204` with an empty response |

Notes should have an `id`, `title`, and `body`. Optional `authorName`, `userName`, `createdAt`, and `updatedAt` fields are displayed when present. The client expects JSON errors with a `message` or `error` field when available and handles `401` and `404` responses.

The board refreshes on entry and when the user selects **Refresh board**. Teammate changes appear after a refresh, matching the project proposal.

## Preview the notes screen without the backend

With the Vite client running, open the URL with `?preview=1` (for example, `http://localhost:5173/?preview=1`). This displays sample notes and allows local-only add, edit, and delete interactions. Preview changes are kept in React state and are not sent to the API.
