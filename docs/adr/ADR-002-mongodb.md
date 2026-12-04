# ADR-002: Use MongoDB as the main database

**Status:** Accepted (2026-12-04)

## Context

- The hot query is a **single-key lookup**: "find the link with code = X". No joins.
- Click records may gain new fields over time (device, campaign tag...).
- We must survive a database server failure (99.9% availability) and may need to
  split data across servers at 100x scale.
- Budget is small.

## Options

1. **MongoDB** (Atlas free tier to start)
2. **PostgreSQL** (relational, SQL)
3. **DynamoDB** (AWS key-value store)

## Decision

MongoDB.

## Why

- Single-key lookups by `code` with a unique index are exactly what it does well.
- Flexible schema: adding a field to clicks needs no migration.
- Replication (replica sets, automatic failover) and sharding are built in.
- Atlas M0 is free and is already a 3-node replica set.
- Same JSON shape from database to Node to React.

Honest note: PostgreSQL would also work fine at this size. We pick MongoDB because the
data has no relations to join, and the course teaches replication and sharding with it.

## Consistency (CAP)

Not all data needs the same guarantee:

| Data            | Consistency      | Why                                                              |
| --------------- | ---------------- | ---------------------------------------------------------------- |
| Links           | **Strong**       | A new link must work at once and never redirect to the wrong URL |
| Click analytics | **Eventual**     | A count a few seconds behind costs nothing; lets us use a queue  |

- Links: read from the primary, write with `w: "majority"`.
- Analytics: written by the background worker; dashboards may read slightly old data.

## Consequences

- No joins: "links with click totals" = two queries, which is fine.
- We must design indexes carefully (see data-model.md).
- Rejected PostgreSQL: good choice too, but relational strengths are unused here.
- Rejected DynamoDB: great at scale, but locks us to AWS and is harder to learn and test locally.
