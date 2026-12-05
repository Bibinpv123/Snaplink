# SnapLink: Data Model (MongoDB)

Author: Bibin
Date: 2026-12-04

4 collections. Every index is there because a specific query needs it.

---

## 1. users

```js
{
  _id: ObjectId,
  email: "priya@brightcart.in",   // stored lowercase
  passwordHash: "$2b$12$...",     // bcrypt hash, NEVER the real password
  refreshTokenHash: "...",        // lets logout cancel the refresh token
  createdAt, updatedAt
}
```

| Index            | Serves which query / rule                                  |
| ---------------- | ---------------------------------------------------------- |
| `email` (unique) | Login finds the user by email; stops two accounts per email |

## 2. links

```js
{
  _id: ObjectId,
  code: "aB3xY9k",                       // the short part
  longUrl: "https://happyfeetshoes.in/...",
  userId: ObjectId,                      // owner (multi-tenancy)
  expiresAt: Date,                       // optional
  createdAt, updatedAt
}
```

| Index                            | Serves which query / rule                                        |
| -------------------------------- | ---------------------------------------------------------------- |
| `code` (unique)                  | **Redirect** looks up by code; guarantees no two links share a code |
| `{ userId: 1, _id: -1 }`         | Dashboard: "my links, newest first" (cursor pagination by `_id`) |
| `expiresAt` (TTL)                | MongoDB deletes expired links automatically                      |

Why `_id` and not `createdAt` (changed on Day 10): the list API sorts by `_id` and uses it as
the cursor. An ObjectId starts with its creation timestamp, so `_id` order = creation order,
and unlike `createdAt` it is unique, so the cursor never skips or repeats a link.
The index must match the query's sort, or MongoDB sorts all of a user's links in memory.

## 3. clicks (raw, temporary)

```js
{
  code: "aB3xY9k",
  ts: Date,             // when
  country: "IN",
  browser: "Chrome",
  referrer: "whatsapp"
}
```

| Index                 | Serves which query / rule                                     |
| --------------------- | ------------------------------------------------------------- |
| `ts` (TTL, 90 days)   | Deletes raw clicks after 90 days (2 GB/day must not pile up)  |

## 4. dailyStats (small, forever)

```js
{
  code: "aB3xY9k",
  day: "2026-12-04",
  count: 23000,
  byCountry: { IN: 22500, AE: 500 }
}
```

| Index                            | Serves which query / rule                                    |
| -------------------------------- | ------------------------------------------------------------ |
| `{ code: 1, day: 1 }` (unique)   | Stats page reads one link's days; one row per link per day   |

Why two click collections? A stats page reading millions of raw clicks would be slow.
`dailyStats` has one tiny row per link per day, so the stats page reads ~30 rows for a month.

---

## How TTL (Time To Live) works

A TTL index tells MongoDB to delete documents automatically. A background job runs
**every 60 seconds** and removes what has expired. No cron job needed.

| Collection | TTL index                                  | Effect                                              |
| ---------- | ------------------------------------------ | --------------------------------------------------- |
| clicks     | `{ ts: 1 }, expireAfterSeconds: 7,776,000` | Each click deleted 90 days after it happened (max ~180 GB) |
| links      | `{ expiresAt: 1 }, expireAfterSeconds: 0`  | Deleted AT the user's chosen date; no `expiresAt` = never deleted |

Catch: cleanup can lag up to ~60 s, so the redirect code ALSO checks `expiresAt < now` -> 404.
TTL index = cleans storage. Code check = enforces the rule exactly.

Redis uses TTL too: cached links live 24 h; "not found" answers live 60 s (negative caching).

---

## Short code generation: 3 options

Base62 = 0-9 (10) + a-z (26) + A-Z (26) = 62 symbols. 7 positions -> 62^7 = 3.5 trillion codes.

Collision chance after 5 years (182M links): 6 chars = 1 in ~300 creates retries;
7 chars = 1 in ~19,000. That is why we use 7.

| Option                        | How it works                                   | Good                                     | Bad                                                  |
| ----------------------------- | ---------------------------------------------- | ---------------------------------------- | ---------------------------------------------------- |
| **1. Random base62** (chosen) | Pick 7 random chars from 0-9 a-z A-Z           | No coordination between servers; not guessable | Rare collision -> unique index catches it, retry |
| 2. Counter + base62           | Global counter 1, 2, 3... converted to base62  | Never collides                           | Guessable (next link = +1); counter is a shared bottleneck |
| 3. Hash of URL (MD5)          | First 7 chars of the URL's hash                | Same URL -> same code                    | Collisions; two users shortening the same URL clash  |

**Decision: random base62, 7 characters** (62^7 = 3.5 trillion codes; we need 182 million).
