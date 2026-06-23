"""Worker entrypoint for FAST SHOPPING.

This module re-exports the worker settings from the API infrastructure layer
so the Arq worker can be started with: arq apps.worker.src.worker.WorkerSettings
"""

from apps.api.src.infrastructure.queue.worker import WorkerSettings

__all__ = ["WorkerSettings"]
