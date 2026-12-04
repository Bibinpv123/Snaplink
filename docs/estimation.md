# SnapLink: Capacity Estimation

Author: Bibin
Date: 2026-12-04

Goal: turn "1 million daily users" into requests per second, storage, bandwidth,
cache size and server count.

---

## 1. Assumptions (always write these first)

| Assumption                         | Value      | Where it comes from               |
| ---------------------------------- | ---------- | --------------------------------- |
| Daily active users (DAU)           | 1,000,000  | Brief                             |
| Users who create a link per day    | 1 in 10    | Assumption                        |
| Redirects per link created         | 100        | requirements.md (read/write)      |
| Size of one link record            | 500 bytes  | Assumption (URL + code + dates)   |
| Size of one click record           | 200 bytes  | Assumption (code, time, country)  |
| Peak traffic vs average            | 5x         | Brief (TV ad spike)               |
| Seconds in a day                   | 86,400     | Round to 100,000 in interviews    |
| Requests one Node server can serve | ~300 / sec | Assumption (we measure in Week 7) |

## 2. The formulas

```
avg QPS   = things per day / 86,400        (QPS = requests per second)
peak QPS  = avg QPS x 5
storage   = items per day x days x size of one item
bandwidth = peak QPS x size of one response
```

---

## 3. The calculations

Fill in the blanks (\_\_\_\_). Two rows are already worked out as examples.

### Writes (creating links)

- New links per day = 1,000,000 x 0.1 = **100,000** (worked example)
- Write QPS average = 100,000 / 86,400 = **~1.2 per second** (worked example)
- Write QPS peak = 1.2 x 5 = 6

### Reads (redirects)

- Redirects per day = 100,000 links x 100 = 10000000
- Read QPS average = redirects per day / 86,400 = 115
- Read QPS peak = average x 5 = 600

### Storage

- Links in 5 years = 100,000 x 365 x 5 = 182500000 links
- Link storage in 5 years = links x 500 bytes = 91.25 GB
  (hint: 1 GB = 1,000,000,000 bytes)
- Raw clicks per day = 10,000,000 x 200 bytes = 2,000,000,000 bytes = **2 GB per day**
- Raw clicks kept 90 days = 2 GB x 90 = **180 GB**
  - Why: clicks pile up 2 GB EVERY day, while links take 91 GB over 5 YEARS.
    Without the 90-day limit, clicks would reach ~3.6 TB in 5 years.

### Bandwidth

- Peak bandwidth = 600 x 0.5 KB = **300 KB per second**
  - Why: that is less than one phone video call. The network is not our problem.

### Cache size (80/20 rule)

- Say ~1,000,000 different links are opened on a busy day.
- 80/20 rule: 20% of links get 80% of clicks. Cache only those 20%.
- Cache size = 1,000,000 x 0.2 x 500 bytes = 100,000,000 bytes = **100 MB**
  - Why: 100 MB fits in the RAM of the smallest, cheapest Redis. Caching the hot
    20% serves ~80% of redirects without touching the database.

### Short code length

- Characters allowed: 0-9, a-z, A-Z = 62 characters.
- 62^6 = 56.8 billion codes
- 62^7 = 3.5 trillion codes
- We need ~182 million links in 5 years. Which length do we choose? **7 characters**
  - Why: our codes are RANDOM. With 6 chars, 182M links fill 0.3% of the space;
    with 7 chars only 0.005%. The emptier the space, the rarer a random code
    collides with an existing one (so fewer retries), and the harder it is for
    someone to guess other people's links. One extra character costs nothing.

### Servers

- Servers needed at peak = 600 / 300 per server = **2**
- Plus 1 spare (if one dies, the others must cope) = **3 servers minimum**
  - Why: never run at exactly the minimum. In Week 8 we use auto scaling
    (min 2, max 4) so servers are added automatically during a TV ad spike.

---

## 4. Three conclusions

What do these numbers TELL us about the design?

1. **Reads vs writes ->** reads are 100x writes (600/s vs 6/s at peak), so add a
   **cache (Redis)** in front of the database for redirects.
2. **Biggest data ->** clicks (2 GB/day) dwarf links (91 GB in 5 years), so write clicks
   through a **queue** in the background and delete raw clicks after 90 days (**TTL**).
3. **Bandwidth ->** only 300 KB/s, so the network is not the bottleneck; the limits will
   be **CPU and database round-trips**. That is why the cache matters so much.

## 5. Stretch (optional): 100 million DAU (100x)

- Read QPS peak = 600 x 100 = **60,000 per second**
- Link storage in 5 years = 91 GB x 100 = **~9 TB**
- Raw clicks = 2 GB x 100 = **200 GB per day** (~18 TB for 90 days)
- **What breaks first:** the single database. Writing 60,000 clicks per second and
  storing ~9 TB is too much for one MongoDB server. Fix: queue + batch the click writes
  (Week 10), and split the data across many servers with **sharding** (Week 9).
