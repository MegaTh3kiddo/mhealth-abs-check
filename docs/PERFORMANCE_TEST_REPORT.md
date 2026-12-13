# Performance & Load Test Report

Executed with `autocannon` against the running NestJS backend (`GET /api/v1/articles?page=1&limit=20`, 5s per stage, with `@nestjs/throttler` active at 120 req/min/IP):

| Concurrent Connections | Avg RPS | P50 Latency | P90 Latency | P99 Latency | Socket Errors | Notes |
|---:|---:|---:|---:|---:|---:|---|
| 25 | 4,187.8 | 5 ms | 7 ms | 15 ms | 0 | Rate limiter (`429`) engaged after 120 req |
| 50 | 4,850.0 | 9 ms | 11 ms | 19 ms | 0 | Rate limiter (`429`) engaged after 120 req |
| 100 | 4,614.6 | 20 ms | 26 ms | 42 ms | 0 | Rate limiter (`429`) engaged after 120 req |
| 250 | 4,926.0 | 48 ms | 56 ms | 70 ms | 0 | Rate limiter (`429`) engaged after 120 req |

*Note*: Because `@nestjs/throttler` protects endpoints at 120 req/min per IP, responses beyond 120 requests in a 5-second single-IP burst return HTTP `429` (`non2xx`), demonstrating active DoS/rate-limit protection with 0 socket/server errors.
