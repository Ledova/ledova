import asyncio
import json
import time

from django.conf import settings
from django.core.exceptions import RequestDataTooBig
from django.core.handlers.asgi import get_script_prefix
from django.urls import Resolver404, resolve


def is_upload_request(path, method):
    if method.upper() != "POST":
        return False
    try:
        callback = resolve(path).func
    except Resolver404:
        return False
    return (
        hasattr(getattr(callback, "cls", None), "upload_field")
        and getattr(callback, "actions", {}).get("post") == "create"
    )


REQUEST_TOO_LARGE = "The request body is too large. Reduce its size and try again."


def refused_body(status, upload):
    detail = REQUEST_TOO_LARGE
    if upload:
        detail = "The upload request timed out." if status == 408 else "The upload request is too large."
    return json.dumps({"detail": detail}).encode()


def declared_size_is_allowed(value, limit):
    try:
        return 0 <= int(value or 0) <= limit
    except (TypeError, ValueError):
        return False


def asgi_path_info(scope):
    path = scope["path"]
    prefix = get_script_prefix(scope).rstrip("/")
    if prefix and (path == prefix or path.startswith(prefix + "/")):
        return path[len(prefix) :]
    return path


class BoundedRequestASGI:
    def __init__(self, application):
        self.application = application

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.application(scope, receive, send)
        upload = is_upload_request(asgi_path_info(scope), scope["method"])
        limit = settings.UPLOAD_MAX_REQUEST_BYTES if upload else settings.DATA_UPLOAD_MAX_MEMORY_SIZE
        headers = dict(scope.get("headers", []))
        rejected = None if declared_size_is_allowed(headers.get(b"content-length"), limit) else 413
        received = 0
        body_finished = False
        deadline = time.monotonic() + settings.UPLOAD_BODY_SECONDS if upload else None

        async def bounded_receive():
            nonlocal received, rejected, body_finished
            if body_finished:
                return await receive()
            try:
                message = (
                    await receive()
                    if deadline is None
                    else await asyncio.wait_for(receive(), max(0, deadline - time.monotonic()))
                )
            except TimeoutError:
                if deadline is None:
                    raise
                rejected = 408
                return {"type": "http.disconnect"}
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    rejected = 413
                    return {"type": "http.disconnect"}
                body_finished = not message.get("more_body", False)
            return message

        if rejected is None:
            await self.application(scope, bounded_receive, send)
        if rejected is not None:
            body = refused_body(rejected, upload)
            await send(
                {
                    "type": "http.response.start",
                    "status": rejected,
                    "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())],
                }
            )
            await send({"type": "http.response.body", "body": body})


class BoundedRequestInput:
    def __init__(self, stream, limit):
        self.stream = stream
        self.limit = limit
        self.received = 0

    def _read(self, method, size):
        remaining = self.limit + 1 - self.received
        requested = remaining if size is None or size < 0 else min(size, remaining)
        data = getattr(self.stream, method)(requested)
        self.received += len(data)
        if self.received > self.limit:
            raise RequestDataTooBig(REQUEST_TOO_LARGE)
        return data

    def read(self, size=-1):
        return self._read("read", size)

    def readline(self, size=-1):
        return self._read("readline", size)

    def readlines(self, hint=-1):
        lines = []
        total = 0
        for line in self:
            lines.append(line)
            total += len(line)
            if 0 < hint <= total:
                break
        return lines

    def __iter__(self):
        return self

    def __next__(self):
        line = self.readline()
        if not line:
            raise StopIteration()
        return line


class BoundedRequestWSGI:
    def __init__(self, application):
        self.application = application

    def __call__(self, environ, start_response):
        upload = is_upload_request(environ.get("PATH_INFO", ""), environ.get("REQUEST_METHOD", "GET"))
        limit = settings.UPLOAD_MAX_REQUEST_BYTES if upload else settings.DATA_UPLOAD_MAX_MEMORY_SIZE
        if not declared_size_is_allowed(environ.get("CONTENT_LENGTH"), limit):
            body = refused_body(413, upload)
            start_response(
                "413 Content Too Large", [("Content-Type", "application/json"), ("Content-Length", str(len(body)))]
            )
            return [body]
        environ["wsgi.input"] = BoundedRequestInput(environ["wsgi.input"], limit)
        return self.application(environ, start_response)
