# Theory notes (Week 1)

Short definitions to revise before interviews.

---

## CAP theorem

A distributed database runs on several servers. Sometimes the network between them breaks
(a **partition**). During a partition you must choose:

- **C (Consistency):** refuse to answer rather than give old data.
- **A (Availability):** always answer, even if the data might be old.

You cannot have both during a partition. (P is not optional: networks do fail.)

SnapLink: links choose **C** (never redirect to a wrong URL); analytics choose **A**
(an old count is fine).

## Strong vs eventual consistency

- **Strong:** after a write, every reader sees the new value immediately.
  Example: Priya creates a link; it must work on the very next tap.
- **Eventual:** readers may see the old value for a short time, but all catch up.
  Example: the click count shows 1,000 for 5 seconds while the real number is 1,003.

## Latency vs throughput

- **Latency:** how long ONE request takes (ms). "How fast is one car?"
- **Throughput:** how many requests per second the system handles. "How many cars per hour
  does the highway carry?"
- They are different: a system can be fast for one user but collapse under 600 users per second.

## Percentiles: p50, p95, p99

Sort 100 request times from fastest to slowest:

- **p50 (median):** the 50th one. The typical user.
- **p95:** the 95th one. 95 of 100 were faster.
- **p99:** the 99th one. Only 1 of 100 was slower.

**Why p99 matters more than the average:** the average hides the slow requests.
If 99 requests take 10 ms and 1 takes 2,000 ms, the average is ~30 ms and looks fine,
but 1 in every 100 users waited 2 seconds. At 600 requests per second, that is
6 unhappy users EVERY SECOND. Our target: p99 < 50 ms.

## ADR (Architecture Decision Record)

A short document per important decision: context, options, decision, why, consequences.
It shows your reasoning, and six months later explains why the system looks the way it does.
