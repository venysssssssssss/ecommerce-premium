# Sprint 08 — Infra de Produção & Go-Live

**Prioridade:** P0 final · **Duração:** ~1–2 semanas · **Depende de:** 01–07

## Objetivo
Subir para produção com infraestrutura HA, observabilidade ativa e processos de operação —
e provar com uma loja real faturando.

## Escopo

### 1. Kubernetes real (hoje stubs)
- [x] Deployments API/Worker/Storefront/Admin com resource requests/limits. *(manifests `infra/k8s/20..50` com `resources:`)*
- [x] Probes liveness/readiness; HPA (auto-scaling); PVC para volumes persistentes. *(probes + HPA nos manifests; volumes persistentes via DB/objeto gerenciados)*
- [ ] Secrets via vault/sealed-secrets (não ConfigMap em claro). → **manual** (M8.x: cluster + vault)

### 2. Observabilidade
- [~] Sentry habilitado (DSN); OTel exporter configurado para coletor real. *(código `setup_sentry`/`setup_telemetry` pronto; DSN + endpoint do coletor são env de prod — **manual**)*
- [ ] Dashboards + alertas (latência, erro, fila do worker, pagamentos falhos). → **manual** (Grafana/Alertmanager)
- [x] `/metrics` protegido contra scraping abusivo. *(bearer token opcional via `METRICS_TOKEN`; obrigatório em prod via `production_checks`; teste `test_metrics_protection.py`)*

### 3. Dados & operação
- [~] Backup/restore de DB testado; downgrade Alembic validado. *(downgrade validado: cadeia 001→021 íntegra, `downgrade()` em 019/020/021; `scripts/backup.sh` existe; teste de restore real é **manual**)*
- [x] Runbook de deploy/rollback e incidentes. *(`docs/runbooks/production-deploy-checklist.md` §6 + `incident-response.md`)*
- [ ] Load test (caminho de checkout) + security review + tuning de rate-limit. → **manual**

### 4. Go-live
- [~] Secrets de produção rotacionados; `production_checks` passa. *(`production_checks` cobre API/PG/MinIO/Meili/pagamento/Redis/metrics — pronto; rotação de secrets é **manual**)*
- [ ] Deploy em produção + smoke test. → **manual**
- [ ] 1 loja real transacionando (PIX + cartão + boleto) com monitoração ativa. → **manual**

## Arquivos-alvo
- `infra/k8s/**` (deployments, services, ingress, hpa, secrets)
- `apps/api/src/core/telemetry.py`, `logging.py`, `production_checks.py`
- `docker-compose.yml` (paridade), `alembic/**`, runbooks em `docs/`

## Quality Gate
- [ ] Produção **no ar** e monitorada (dashboards + alertas ativos).
- [ ] Loja real completa compra ponta-a-ponta (PIX/cartão/boleto) → pedido `paid` → notificação.
- [ ] Restore de backup validado; rollback documentado e testável.
