from __future__ import annotations

import io
import uuid as _uuid
from typing import BinaryIO

from minio import Minio
from minio.error import S3Error

from apps.api.src.core.config import settings


class MinioStorage:
    """MinIO/S3-compatible object storage client."""

    def __init__(self) -> None:
        self._client = Minio(
            endpoint=settings.minio_endpoint,
            access_key=settings.minio_access_key,
            secret_key=settings.minio_secret_key,
            secure=settings.minio_use_ssl,
        )
        self._bucket = settings.minio_bucket
        self._public_url = settings.minio_public_url

    async def ensure_bucket(self) -> None:
        """Create bucket if it doesn't exist."""
        found = self._client.bucket_exists(self._bucket)
        if not found:
            self._client.make_bucket(self._bucket)

    async def upload(
        self,
        file_data: bytes,
        object_name: str | None = None,
        content_type: str = "image/jpeg",
        prefix: str = "products",
    ) -> str:
        """Upload a file to MinIO and return the public URL."""
        if object_name is None:
            ext = "jpg"
            if content_type == "image/png":
                ext = "png"
            elif content_type == "image/webp":
                ext = "webp"
            object_name = f"{_uuid.uuid4()}.{ext}"

        object_path = f"{prefix}/{object_name}"

        await self.ensure_bucket()

        self._client.put_object(
            bucket_name=self._bucket,
            object_name=object_path,
            data=io.BytesIO(file_data),
            length=len(file_data),
            content_type=content_type,
        )

        return f"{self._public_url}/{self._bucket}/{object_path}"

    async def delete(self, object_path: str) -> bool:
        """Delete an object from MinIO. object_path is the full path after bucket."""
        try:
            self._client.remove_object(self._bucket, object_path)
            return True
        except S3Error:
            return False

    def get_public_url(self, object_path: str) -> str:
        return f"{self._public_url}/{self._bucket}/{object_path}"

    def extract_path_from_url(self, url: str) -> str:
        """Extract object path (bucket/key) from a public URL."""
        prefix = f"{self._public_url}/{self._bucket}/"
        if url.startswith(prefix):
            return url[len(prefix):]
        return url


# Singleton
minio_storage = MinioStorage()
