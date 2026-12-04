# ADR-001: Generate short codes with random base62 (7 characters)

**Status:** Accepted (2026-12-04)

## Context

Every link needs a short code that is unique and not guessable in sequence.
We expect ~182 million links over 5 years (see estimation.md).
Several API servers will create links at the same time.

## Options

1. **Random base62** (nanoid, 7 chars) + unique index + retry on collision
2. **Global counter** (Redis INCR or a ticket server) + convert to base62
3. **Hash of the URL** (MD5), first 7 characters

## Decision

Option 1: random base62, 7 characters.

## Why

- No coordination: each server generates codes on its own; nothing shared to slow down or fail.
- Not guessable: a counter gives `abc0001`, `abc0002`, so anyone could walk through every
  client's links. Random codes cannot be walked.
- 62^7 = 3.5 trillion codes. 182 million links fill only 0.005% of the space, so a
  collision is extremely rare.

## Consequences

- Good: simple, fast, private.
- Cost: a rare duplicate can happen. The unique index on `code` rejects it and we retry
  (up to 3 times).
- Rejected option 2: guessable, and the counter is a shared bottleneck / single point of failure.
- Rejected option 3: two users shortening the same URL would clash; collisions still need handling.

## At 100x scale

Pre-allocate counter ranges per server (server A gets 1-1,000,000, server B the next million),
then shuffle/encode, so codes stay unique without a central call per link.
