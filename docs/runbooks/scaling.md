# Runbook — Scale-out (horizontal scaling)

How to run the FastShopping API/admin/storefront/worker across **N replicas** with
zero shared process-local state. Compose runs on the dedicated server today; the K8s
manifests in `infra/k8s/` are the cluster path when load demands it.

## Statelessness guarantees

Any API replica is interchangeable. All cross-request state lives in shared backends:

| State | Where it lives | Code |
|-------|----------------|------|
| Refresh-token revocation | Redis `auth:revoked:<jti>` (TTL = token expiry) | `core/auth_store.py` |
| Password-reset tokens | Redis `auth:reset:<token>` (TTL 30 min) | `core/auth_store.py` |
| Rate-limit counters | Redis sorted sets `rl:<ip>:<path>` | `core/security.py` |
| Cache (catalog, store config) | Redis DB 1 | `infrastructure/cache/*` |
| Sessions | Stateless JWT (no server session) | `core/security.py` |

Redis is the single source of truth for auth state. `auth_store` falls back to
in-process memory **only** when Redis is unreachable — acceptable for dev, NOT for a
multi-replica cluster. Alert on Redis connectivity; a partition silently breaks
revocation across replicas.

### Verification (multi-replica)

```bash
docker-compose up -d --scale api=2
# log in, capture refresh_token, then logout on one replica
# retry refresh on the other replica → must return 401 "Refresh token revoked"
```

In K8s the same holds across pods because revocation is in Redis, not pod memory.

## Connection pool sizing

Each replica opens its own pool. Keep total connections under Postgres `max_connections`:

```
total = replicas * (DB_POOL_SIZE + DB_MAX_OVERFLOW)
```

Defaults: `DB_POOL_SIZE=20`, `DB_MAX_OVERFLOW=10` → 30 per replica. With Postgres
`max_connections=200`, cap API at ~6 replicas, or front Postgres with PgBouncer
(transaction pooling) before scaling further. `DB_POOL_RECYCLE=1800` drops stale
connections after 30 min. Tune via `infra/k8s/10-configmap.yaml`.

## Graceful shutdown / rollout

On SIGTERM (rollout, scale-down, node drain):

1. Pod `preStop` sleeps 5s so the Service deregisters the endpoint first.
2. Uvicorn stops accepting new requests; in-flight requests drain within
   `terminationGracePeriodSeconds` (30s api/storefront/admin, 60s worker).
3. Lifespan shutdown disposes the DB pool and closes the Redis client
   (`main.py` → `dispose_engine()` + `auth_store.close()`).

No connection leak on rollout; no requests routed to a terminating pod.

## Zero-downtime database migrations

Run Alembic **separately from** the rollout, not in the container entrypoint:

```bash
# 1. Apply migrations as a one-off Job BEFORE rolling new code
kubectl apply -f infra/k8s/ --dry-run=client   # validate manifests first
alembic upgrade head                            # via migration Job / init container

# 2. Then roll the Deployment
kubectl -n fastshopping rollout restart deployment/api
```

Keep migrations backward-compatible (expand/contract): add columns nullable, deploy
code that writes both, backfill, then drop in a later release. Never combine a
breaking schema change with the same rollout that depends on it.

## Autoscaling

HPA targets 70% CPU (`infra/k8s/*`). API/storefront 3→20, admin 2→10, worker 1→10.
Worker autoscales on CPU; if queue depth is the real signal, add a custom/external
metric (Arq queue length) via KEDA. PDBs keep `minAvailable` up during voluntary
disruptions (node drains, cluster upgrades).

## Apply

```bash
kubectl apply -f infra/k8s/00-namespace.yaml
kubectl apply -f infra/k8s/            # configmap, secret, deployments, HPA, PDB
kubectl -n fastshopping get hpa,pdb,deploy
```

Replace `infra/k8s/11-secret.yaml` with sealed-secrets/external-secrets — the
committed file is a template with `CHANGE_ME` placeholders.
