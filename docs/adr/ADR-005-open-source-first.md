# ADR-005: Open-Source First

**Status**: Accepted
**Date**: 2026-05-09

## Context

The project must run fully self-hosted with open-source components. No SaaS lock-in for core functionality.

## Decision

- All core services run as Docker containers (open-source images)
- External service adapters are optional and configurable
- Dev environment uses: Mailpit (email), Fake providers (SMS/WhatsApp), Meilisearch (search), MinIO (storage)
- Production can swap to real providers via env variables without code changes

## Consequences

- **Positive**: Fully functional offline development
- **Positive**: Zero recurring SaaS costs for dev/staging
- **Positive**: Easy to audit, self-host, and fork
- **Negative**: Operational burden of running own services
- **Negative**: Meilisearch vs Elasticsearch trade-off (simplicity vs features)

## Provider Strategy

| Service | Dev | Production |
|---------|-----|------------|
| Email | Mailpit | SMTP adapter (SendGrid, SES) |
| WhatsApp | Fake | Business API adapter |
| SMS | Fake | Twilio/Vonage adapter |
| Storage | MinIO | S3 adapter |
| Search | Meilisearch | Meilisearch/OpenSearch |
