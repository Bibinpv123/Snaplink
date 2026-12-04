# SnapLink: API Contract

Author: Bibin
Date: 2026-12-04

The API contract is the agreement between frontend and backend: which URLs exist,
what you send, and what you get back. Once it is written, the React app and the
Node API can be built separately.

---

## Status code cheat sheet

| Code | Name                  | Meaning in SnapLink                                  |
| ---- | --------------------- | ---------------------------------------------------- |
| 200  | OK                    | Request worked, here is the data                     |
| 201  | Created               | Something new was created (user, link)               |
| 204  | No Content            | Worked, nothing to send back (delete, logout)        |
| 302  | Found (temp redirect) | Go to this other URL (the redirect)                  |
| 400  | Bad Request           | Your input is wrong (invalid URL, short password)    |
| 401  | Unauthorized          | You are not logged in, or your token expired         |
| 404  | Not Found             | No such link (or it is not yours: do not reveal it)  |
| 409  | Conflict              | Already exists (alias taken, email already used)     |
| 429  | Too Many Requests     | Rate limit hit, slow down                            |
| 503  | Service Unavailable   | Server is up but cannot work (database down)         |

---

## 1. Auth

| Method + URL              | Login needed?     | Request body          | Success                                  | Errors                                      |
| ------------------------- | ----------------- | --------------------- | ---------------------------------------- | ------------------------------------------- |
| POST /api/auth/register   | No                | `{ email, password }` | 201                                      | 400 invalid input, 409 email taken, 429     |
| POST /api/auth/login      | No                | `{ email, password }` | 200 `{ accessToken }` + refresh cookie   | 400, 401 wrong email or password, 429       |
| POST /api/auth/refresh    | Refresh cookie    | none                  | 200 `{ accessToken }`                    | 401 cookie missing or expired               |
| POST /api/auth/logout     | Refresh cookie    | none                  | 204 (cookie cleared, token cancelled)    | none needed: logging out twice is harmless  |

## 2. Links (dashboard)

| Method + URL                   | Login needed? | Request body                       | Success                          | Errors                                          |
| ------------------------------ | ------------- | ---------------------------------- | -------------------------------- | ----------------------------------------------- |
| POST /api/links                | Yes           | `{ longUrl, alias?, expiresAt? }`  | 201 `{ code, shortUrl }`         | 400 bad URL, 401, 409 alias taken, 429          |
| GET /api/links?cursor=&limit=  | Yes           | none                               | 200 `{ items, nextCursor }`      | 401                                             |
| GET /api/links/:code/stats     | Yes           | none                               | 200 `{ days, byCountry, total }` | 401, 404 not found or not yours                 |
| DELETE /api/links/:code        | Yes           | none                               | 204 (also clears Redis key)      | 401, 404 not found or not yours                 |

## 3. Redirect + health

| Method + URL  | Login needed? | Request body | Success                              | Errors              |
| ------------- | ------------- | ------------ | ------------------------------------ | ------------------- |
| GET /:code    | No            | none         | **302** with `Location: <longUrl>`   | 404 unknown or expired code, 429 |
| GET /health   | No            | none         | 200 `{ db: true, cache: true }`      | 503 database down   |

---

## Decisions

### Why 302 and not 301 for the redirect?

- **301 = moved permanently.** The browser remembers it forever and next time goes straight
  to the long URL **without asking our server**. We would never see those clicks, so
  analytics would be wrong, and we could never change or expire the link.
- **302 = temporary.** The browser asks our server every time, so every click is counted.

### Why cursor pagination and not skip/offset?

- **Skip:** "give me page 500" = the database reads 10,000 links, throws away 9,980, returns 20.
  The deeper you page, the slower it gets.
- **Cursor:** "give me 20 links older than this `_id`" = the database jumps straight to that
  spot using the index. Page 500 is as fast as page 1.
- The response returns `nextCursor` (the `_id` of the last item); the frontend sends it back
  to get the next page.

### Why 404 (not 403) when a user asks for someone else's link?

403 would confirm "this link exists, but it is not yours", which leaks information to an
attacker. 404 reveals nothing.
