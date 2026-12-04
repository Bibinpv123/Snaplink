# SnapLink: High-Level Design

Author: Bibin
Date: 2026-12-04

Rule of this course: **add a box only when a problem forces you to.**

---

## Version 1: the simplest thing that works (Week 2)

```
  ┌─────────┐      ┌──────────────┐      ┌──────────┐
  │ Browser │ ───▶ │  Node server │ ───▶ │ MongoDB  │
  └─────────┘      └──────────────┘      └──────────┘
```

Problems with version 1 (each one is fixed later in the course):

- Every box is a **single point of failure (SPOF)**: if the server or DB dies, the site dies.
- Every redirect hits the database (no cache).
- One server cannot handle a 5x TV-ad spike.

---

## Final design (Week 10)

```
                         ┌──────────────────┐   static files    ┌──────────────┐
   User's browser ─────▶ │ CloudFront (CDN) │ ────────────────▶ │ S3: React app│
                         └────────┬─────────┘                   └──────────────┘
                                  │  /api/*  and  /r/* (redirects)
                                  ▼
                         ┌──────────────────┐
                         │  Load balancer   │  (AWS ALB, 2 availability zones)
                         └───┬──────────┬───┘
                             ▼          ▼
                       ┌──────────┐ ┌──────────┐
                       │ Node API │ │ Node API │   2-4 servers (auto scaling)
                       └──┬──┬──┬─┘ └──────────┘
          (1) check cache │  │  │ (3) publish click event
                          ▼  │  ▼
                 ┌─────────┐ │ ┌───────────┐     ┌──────────────┐
                 │  Redis  │ │ │ SQS queue │ ──▶ │ Click worker │
                 └─────────┘ │ └───────────┘     └──────┬───────┘
                (2) on a miss│                          │ saves clicks + daily totals
                             ▼                          ▼
                 ┌────────────────────────────────────────────┐
                 │ MongoDB replica set (1 primary + 2 copies)  │
                 └────────────────────────────────────────────┘

   Around everything:  CloudWatch (logs, metrics, alarms)
                       GitHub Actions (test + deploy on every merge)
```

### The redirect path (most important path)

1. Node checks **Redis**. Hit -> done in ~1 ms.
2. Miss -> read **MongoDB**, then store the answer in Redis for next time.
3. Publish a **click event** to the SQS queue (do not wait for it to be saved).
4. Return **302 redirect** to the user.

---

## Every box: why it exists, and when I build it

| Box                | Why it exists (the problem it solves)                         | Built on            |
| ------------------ | ------------------------------------------------------------- | ------------------- |
| Node API           | Creates links, does redirects                                 | Week 2 (Days 6-10)  |
| MongoDB            | Stores users, links, clicks                                   | Day 6 (local), Day 27 (Atlas) |
| Redis cache        | Reads are 100x writes; most redirects skip the database       | Day 10, shared Day 33 |
| React app          | The dashboard for BrightCart's team                           | Week 3 (Days 11-15) |
| Load balancer      | Spreads traffic; one server dying is no longer an outage      | Day 17 (Nginx), Day 37 (AWS ALB) |
| Auto scaling       | Adds servers during the 5x TV-ad spike                        | Day 38              |
| CloudFront + S3    | Fast, cheap hosting near users in India, plus HTTPS           | Day 29              |
| SQS queue + worker | Clicks are the biggest data; the redirect must not wait       | Days 46-47          |
| Replica set        | Database is no longer a single point of failure               | Day 27 (Atlas), lab Day 42 |
| CloudWatch         | See errors and get alarms before the client notices           | Day 49              |
| GitHub Actions     | Automatic tests and deploys on every change                   | Week 5 (Days 21-25), Day 30 |
