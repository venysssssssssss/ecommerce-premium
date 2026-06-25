from __future__ import annotations

from opentelemetry import metrics, trace
from opentelemetry.exporter.otlp.proto.grpc.metric_exporter import OTLPMetricExporter
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.sdk.resources import SERVICE_NAME, Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

from apps.api.src.core.config import settings

_resource = Resource.create({SERVICE_NAME: "fast-shopping-api"})


def setup_telemetry() -> None:
    # Tracing
    trace_provider = TracerProvider(resource=_resource)
    trace_exporter = OTLPSpanExporter(endpoint=settings.otel_exporter_otlp_endpoint, insecure=True)
    trace_provider.add_span_processor(BatchSpanProcessor(trace_exporter))
    trace.set_tracer_provider(trace_provider)

    # Metrics
    metric_reader = PeriodicExportingMetricReader(
        OTLPMetricExporter(endpoint=settings.otel_exporter_otlp_endpoint, insecure=True)
    )
    meter_provider = MeterProvider(resource=_resource, metric_readers=[metric_reader])
    metrics.set_meter_provider(meter_provider)


tracer = trace.get_tracer(__name__)
meter = metrics.get_meter(__name__)

# Business metrics
orders_created = meter.create_counter(
    "orders_created_total",
    description="Total orders created",
)

checkout_completed = meter.create_counter(
    "checkout_completed_total",
    description="Total checkouts completed",
)

notification_sent = meter.create_counter(
    "notification_sent_total",
    description="Total notifications sent",
)

promotion_applied = meter.create_counter(
    "promotion_applied_total",
    description="Total promotions applied",
)

low_stock_products = meter.create_gauge(
    "low_stock_products_total",
    description="Products with low stock",
)

# Grafana / Prometheus expected metrics
http_requests_total = meter.create_counter(
    "http_requests_total",
    description="Total HTTP requests",
)

http_request_duration_seconds = meter.create_histogram(
    "http_request_duration_seconds",
    description="HTTP request duration in seconds",
)

active_sessions = meter.create_gauge(
    "active_sessions",
    description="Number of active user sessions",
)

db_connections_active = meter.create_gauge(
    "db_connections_active",
    description="Active database connections",
)

db_connections_idle = meter.create_gauge(
    "db_connections_idle",
    description="Idle database connections",
)

# Cache metrics
cache_hits_total = meter.create_counter(
    "cache_hits_total",
    description="Total cache hits",
)
cache_misses_total = meter.create_counter(
    "cache_misses_total",
    description="Total cache misses",
)

# Outbox metrics
outbox_events_total = meter.create_counter(
    "outbox_events_total",
    description="Total outbox events emitted",
)
outbox_events_failed = meter.create_counter(
    "outbox_events_failed",
    description="Total outbox events that failed",
)

# Initialize gauge values
active_sessions.set(0)
db_connections_active.set(0)
db_connections_idle.set(0)
