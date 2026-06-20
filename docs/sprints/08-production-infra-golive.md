# Sprint 08 — Infra de Produção & Go-Live

**Prioridade:** P0 final · **Duração:** ~1–2 semanas · **Depende de:** 01–07

## Objetivo
Subir para produção com infraestrutura HA, observabilidade ativa e processos de operação —
e provar com uma loja real faturando.

## Escopo

### 1. Kubernetes real (hoje stubs)
- [ ] Deployments API/Worker/Storefront/Admin com resource requests/limits.
- [ ] Probes liveness/readiness; HPA (auto-scaling); PVC para volumes persistentes.
- [ ] Secrets via vault/sealed-secrets (não ConfigMap em claro).

### 2. Observabilidade
- [ ] Sentry habilitado (DSN); OTel exporter configurado para coletor real.
- [ ] Dashboards + alertas (latência, erro, fila do worker, pagamentos falhos).
- [ ] `/metrics` protegido contra scraping abusivo.

### 3. Dados & operação
- [ ] Backup/restore de DB testado; downgrade Alembic validado.
- [ ] Runbook de deploy/rollback e incidentes.
- [ ] Load test (caminho de checkout) + security review + tuning de rate-limit.

### 4. Go-live
- [ ] Secrets de produção rotacionados; `production_checks` passa.
- [ ] Deploy em produção + smoke test.
- [ ] 1 loja real transacionando (PIX + cartão + boleto) com monitoração ativa.

## Arquivos-alvo
- `infra/k8s/**` (deployments, services, ingress, hpa, secrets)
- `apps/api/src/core/telemetry.py`, `logging.py`, `production_checks.py`
- `docker-compose.yml` (paridade), `alembic/**`, runbooks em `docs/`

## Quality Gate
- [ ] Produção **no ar** e monitorada (dashboards + alertas ativos).
- [ ] Loja real completa compra ponta-a-ponta (PIX/cartão/boleto) → pedido `paid` → notificação.
- [ ] Restore de backup validado; rollback documentado e testável.
