# SnapLink: Requirements

Client: BrightCart (marketing agency, Bengaluru)
Author: Bibin
Date: 2026-12-04

> How to read this file: each answer has a **Why:** line showing how it was
> worked out from the brief. Read the "Why" lines; they are the real lesson.

---

## 0. The client brief

> "We run SMS, WhatsApp and poster campaigns for retail brands. We need our own
> branded short links with click analytics per campaign. Today we have 50,000
> users; we expect 1 million daily users within a year. When a TV ad runs during
> a cricket match, traffic can jump 5x in a minute, and a link that does not open
> means lost sales. Budget is small: start cheap and grow. Users are mostly in
> India. Our team needs a dashboard, and each brand client must only see its own
> links."

**Numbers I found in the brief:**

- 50,000 users today
- 1,000,000 daily users within 1 year (20x growth)
- 5x traffic jump within 1 minute (during TV ads)

**Worries the client mentioned:**

- "A link that does not open means lost sales" -> redirects must be fast and always up
- "Traffic can jump 5x in a minute" -> the system must survive sudden spikes
- "Budget is small" -> start cheap, grow only when needed
- "Each brand client must only see its own links" -> data must be isolated per client

---

## 1. Answers to the 10 questions

1. **Users:** 50,000 today; design for 1,000,000 daily active users (DAU) within 1 year.
   - Why: both numbers are in the brief. We design for the 1-year number, not today's,
     so we don't rebuild in 6 months.

2. **Read/write ratio:** about 100 : 1 (each link is opened ~100 times). (assumption)
   - Why: a campaign link is created once, then sent to thousands of people by SMS or
     WhatsApp. So "opening" (read) happens far more than "creating" (write).
     This makes the system **read-heavy** -> later we add a cache.

3. **Redirect speed:** p99 under 50 ms on our servers. (assumption)
   - Why: "a link that does not open means lost sales". A user tapping a link on a phone
     should feel it is instant. p99 = 99 of 100 redirects are faster than 50 ms.

4. **Downtime allowed:** 99.9% availability for redirects (about 43 minutes per month). (assumption)
   - Why: redirects earn money, so they need high availability. 99.99% would cost far more
     than a "small budget" allows. 99.9% is the sensible middle.

5. **Can analytics lag?** Yes, by a few seconds. (assumption)
   - Why: nobody loses money if a click count shows 1,000 instead of 1,003 for 5 seconds.
     This freedom lets us count clicks in the background (Week 10: queues) so the
     redirect stays fast.

6. **Data retention:** links kept until deleted or expired; raw click data kept 90 days;
   daily click totals kept forever. (assumption)
   - Why: raw clicks are the biggest data (millions per day). Campaigns are short, so
     90 days of detail is enough; small daily totals are cheap to keep forever.

7. **Where are users?** Mostly India.
   - Why: in the brief. -> Host in the AWS Mumbai region (ap-south-1) for low latency.

8. **Spike behaviour:** traffic can jump 5x within 1 minute during TV ads.
   - Why: in the brief. -> We size for 5x the average ("peak") and later add auto scaling.

9. **Budget:** small; start on free tiers / around USD 10-15 a month and grow with usage. (assumption)
   - Why: "start cheap and grow". -> Start with 1 server, add boxes only when numbers demand it.

10. **Who runs it after handover?** BrightCart's small team, not experts. (assumption)
    - Why: a marketing agency has no big ops team. -> Prefer managed services
      (MongoDB Atlas, AWS managed load balancer) and write a runbook for them.

---

## 2. Functional requirements

What the system DOES.

- **Create a short link** from a long URL, with an optional custom alias
  (e.g. `/diwali-sale`) and an optional expiry date.
- **Redirect** a short link to its long URL.
- **Sign up / log in.** Each user sees and manages only their own links.
  - Why: "each brand client must only see its own links" -> needs accounts + login.
    This hidden requirement is called **multi-tenancy**.
- **Dashboard:** list my links (newest first), copy a link, delete a link.
- **Per-link analytics:** clicks per day, top countries, top browsers.
  - Why: "click analytics per campaign" in the brief.

---

## 3. Non-functional requirements

How WELL it does it. Every line has a number.

| Area           | Requirement                                                                     | Number                                   |
| -------------- | ------------------------------------------------------------------------------- | ---------------------------------------- |
| Latency        | Redirects must feel instant                                                     | p99 < 50 ms                              |
| Availability   | Redirects stay up                                                               | 99.9% (~43 min downtime / month)         |
| Scale          | Handle 1-year growth and TV spikes                                              | 1M DAU, 5x peak within 1 minute          |
| Read/write     | System is read-heavy                                                            | ~100 redirects per link created          |
| Consistency    | A new link works immediately (strong); click stats may lag (eventual)          | Analytics lag: a few seconds             |
| Data retention | Keep detail short, totals forever                                               | Raw clicks 90 days; daily totals forever |
| Security       | Short codes unique and not guessable in sequence; each client sees only own data | 0 cross-client data leaks                |
| Cost           | Start cheap                                                                     | ~USD 10-15 / month at start              |

---

## 4. The most important path

**The redirect** (open short link -> go to long URL) is the most important path, because
every SMS, WhatsApp and TV-ad click goes through it, it happens ~100x more often than
creating links, and if it fails the client loses sales.

---

## 5. Bonus

99.9% availability = **about 43 minutes** of downtime per month.

My working:

- 1 month = 30 days x 24 hours x 60 minutes = 43,200 minutes
- Allowed downtime = 100% - 99.9% = 0.1%
- 0.1% of 43,200 = 43,200 / 1,000 = **43.2 minutes**

For comparison: 99% = ~7.2 hours / month; 99.99% = ~4.3 minutes / month.
