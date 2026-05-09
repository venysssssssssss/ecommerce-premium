# ADR-004: Notification Adapter System

**Status**: Accepted
**Date**: 2026-05-09

## Context

Need to send notifications via multiple channels (email, WhatsApp, SMS, Telegram, webhook) without coupling the core domain to any specific provider.

## Decision

Use the **Port/Adapter pattern** for notifications:

- Define a `NotificationProvider` protocol in the domain layer
- Create adapters for each channel (email/Mailpit, WhatsApp/fake, SMS/fake, Telegram/API, webhook/HTTP)
- Use environment variable to select active provider per channel
- Fake providers return success immediately in development

## Consequences

- **Positive**: Swap providers without changing business logic
- **Positive**: Dev environment works without external APIs
- **Positive**: Easy to add new channels (Discord, Push, etc.)
- **Negative**: Each channel needs its own adapter implementation
- **Negative**: Template management needs per-channel consideration

## Alternatives Considered

- **Use a notification SaaS (Twilio, SendGrid) directly**: Rejected — vendor lock-in, cost in dev
- **Monolithic notification service**: Rejected — harder to add channels, less modular
