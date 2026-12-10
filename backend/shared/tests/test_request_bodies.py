import io
import json
import tempfile
from unittest.mock import AsyncMock, Mock, patch

from django.core.exceptions import RequestAborted, RequestDataTooBig
from django.core.handlers.asgi import ASGIHandler
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIRequestFactory

from authentication.views.user import AuthViewSet
from shared.upload_gateway import (
    REQUEST_TOO_LARGE,
    BoundedRequestASGI,
    BoundedRequestWSGI,
)


class RequestBodyTest(SimpleTestCase):
    @override_settings(DATA_UPLOAD_MAX_MEMORY_SIZE=16, FILE_UPLOAD_MAX_MEMORY_SIZE=8, UPLOAD_MAX_REQUEST_BYTES=32)
    async def test_receive_limits_precede_spooling_and_preserve_the_upload_allowance(self):
        original_spool = tempfile.SpooledTemporaryFile

        async def exchange(chunks, length=None, path="/api/signup/", root=""):
            streams = []

            def spool(*args, **kwargs):
                stream = original_spool(*args, **kwargs)
                stream.write = Mock(wraps=stream.write)
                streams.append(stream)
                return stream

            async def application(scope, receive, send):
                try:
                    body = await ASGIHandler.read_body(None, receive)
                except RequestAborted:
                    return
                with body:
                    await send({"type": "http.response.start", "status": 200})
                    await send({"type": "http.response.body", "body": body.read()})

            receive = AsyncMock(
                side_effect=[
                    {"type": "http.request", "body": chunk, "more_body": index < len(chunks) - 1}
                    for index, chunk in enumerate(chunks)
                ]
            )
            send = AsyncMock()
            headers = [] if length is None else [(b"content-length", str(length).encode())]
            with patch("django.core.handlers.asgi.tempfile.SpooledTemporaryFile", side_effect=spool):
                await BoundedRequestASGI(application)(
                    {"type": "http", "method": "POST", "path": path, "root_path": root, "headers": headers},
                    receive,
                    send,
                )
            return receive.await_count, streams, [call.args[0] for call in send.await_args_list]

        received, streams, sent = await exchange([b"x" * 17], length=17)
        self.assertEqual((received, streams, sent[0]["status"]), (0, [], 413))
        self.assertEqual(json.loads(sent[1]["body"]), {"detail": REQUEST_TOO_LARGE})

        received, streams, sent = await exchange([b"x" * 8, b"y" * 8, b"z", b"unread"])
        self.assertEqual((received, sent[0]["status"]), (3, 413))
        self.assertEqual(sum(len(call.args[0]) for call in streams[0].write.call_args_list), 16)
        self.assertTrue(streams[0].closed)

        received, streams, sent = await exchange([b"x" * 8, b"y" * 8, b"z"], length=1)
        self.assertEqual((received, sent[0]["status"]), (3, 413))
        self.assertEqual(sum(len(call.args[0]) for call in streams[0].write.call_args_list), 16)

        received, streams, sent = await exchange([b"x" * 8, b"y" * 8], length=16)
        self.assertEqual((received, sent[0]["status"], sent[1]["body"]), (2, 200, b"x" * 8 + b"y" * 8))
        self.assertTrue(streams[0].closed)

        upload = "/api/v1/tokens/register-evidence/"
        received, streams, sent = await exchange([b"x" * 24], length=24, path="/mount" + upload, root="/mount")
        self.assertEqual((received, sent[0]["status"], sent[1]["body"]), (1, 200, b"x" * 24))
        received, streams, sent = await exchange([b"x" * 32, b"y"], path=upload)
        self.assertEqual((received, sent[0]["status"]), (2, 413))
        self.assertEqual(json.loads(sent[1]["body"]), {"detail": "The upload request is too large."})
        with override_settings(UPLOAD_BODY_SECONDS=0):
            received, streams, sent = await exchange([b"x"], path=upload)
        self.assertEqual(sent[0]["status"], 408)

        application = Mock(side_effect=lambda environ, respond: [environ["wsgi.input"].read()])
        gateway = BoundedRequestWSGI(application)
        response = Mock()
        stream = io.BytesIO(b"x" * 17)
        environ = {"REQUEST_METHOD": "POST", "PATH_INFO": "/api/signup/", "wsgi.input": stream}
        refused = gateway(environ | {"CONTENT_LENGTH": "17"}, response)
        application.assert_not_called()
        self.assertEqual((stream.tell(), response.call_args.args[0]), (0, "413 Content Too Large"))
        self.assertEqual(json.loads(refused[0]), {"detail": REQUEST_TOO_LARGE})
        with self.assertRaises(RequestDataTooBig):
            gateway(environ, response)
        self.assertEqual(stream.tell(), 17)
        self.assertEqual(gateway(environ | {"wsgi.input": io.BytesIO(b"x" * 16)}, response), [b"x" * 16])
        self.assertEqual(
            gateway(
                environ | {"PATH_INFO": upload, "CONTENT_LENGTH": "24", "wsgi.input": io.BytesIO(b"x" * 24)}, response
            ),
            [b"x" * 24],
        )

        request = APIRequestFactory().generic(
            "POST", "/api/signup/", b'{"value":"xxxxxxxxxxxxxxxxx"}', content_type="application/json"
        )
        result = AuthViewSet.as_view({"post": "signup"})(request)
        self.assertEqual(result.status_code, 413)
        self.assertEqual(result.data, {"detail": REQUEST_TOO_LARGE})
