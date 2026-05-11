from apps.api.src.domain.notifications.models import (
    FakeNotificationProvider,
    NotificationChannel,
    NotificationEvent,
    NotificationLog,
    NotificationMessage,
    NotificationProvider,
    NotificationResult,
    NotificationTemplateModel,
)
from apps.api.src.domain.notifications.templates import (
    DEFAULT_TEMPLATES,
    NotificationTemplate,
    TemplateEngine,
    get_default_template,
)
from apps.api.src.domain.notifications.channels import (
    ChannelRouter,
    EmailChannel,
    NotificationChannelAdapter,
    SMSChannel,
    TelegramChannel,
    WhatsAppChannel,
)
from apps.api.src.domain.notifications.service import NotificationService
from apps.api.src.domain.notifications.retry import (
    DeadLetterEntry,
    DeadLetterStore,
    RetryManager,
    RetryPolicy,
)

__all__ = [
    # -- models --
    "NotificationChannel",
    "NotificationEvent",
    "NotificationMessage",
    "NotificationResult",
    "NotificationProvider",
    "FakeNotificationProvider",
    "NotificationTemplateModel",
    "NotificationLog",
    # -- templates --
    "NotificationTemplate",
    "TemplateEngine",
    "DEFAULT_TEMPLATES",
    "get_default_template",
    # -- channels --
    "NotificationChannelAdapter",
    "EmailChannel",
    "WhatsAppChannel",
    "SMSChannel",
    "TelegramChannel",
    "ChannelRouter",
    # -- service --
    "NotificationService",
    # -- retry --
    "RetryPolicy",
    "DeadLetterEntry",
    "DeadLetterStore",
    "RetryManager",
]
