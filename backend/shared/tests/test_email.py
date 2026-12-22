from base64 import b64decode
from unittest.mock import patch

from django.core import mail
from django.template.loader import render_to_string
from django.test import SimpleTestCase, override_settings

from integrations.sendgrid_email import SendGridClient


class EmailTest(SimpleTestCase):
    def test_inline_logo_and_plain_text_survive_both_transports(self):
        url = "https://dashboard.example.test/reset-password#synthetic-proof"
        html = render_to_string("email/reset_password.html", {"reset_url": url})
        options = {"to_email": "reset@example.test", "subject": "Reset", "html_content": html, "text_content": url}
        with override_settings(SENDGRID_API_KEY=""):
            self.assertTrue(SendGridClient().send_email(**options)["success"])
        message = mail.outbox[0].message()
        self.assertEqual(message.get_body(("plain",)).get_content().strip(), url)
        self.assertIn(url, message.get_body(("html",)).get_content())
        (image,) = message.iter_attachments()
        self.assertEqual((image.get_content_type(), image.get_content_disposition()), ("image/png", "inline"))
        cid = image["Content-ID"][1:-1]
        self.assertIn(f'src="cid:{cid}"', html)
        self.assertTrue(image.get_content().startswith(b"\x89PNG\r\n\x1a\n"))
        with override_settings(SENDGRID_API_KEY="synthetic", SENDGRID_API_URL="https://mail.example.test"), patch(
            "integrations.sendgrid_email.client.requests.post"
        ) as post:
            post.return_value.status_code = 202
            self.assertTrue(SendGridClient().send_email(**options)["success"])
        payload = post.call_args.kwargs["json"]
        self.assertEqual([part["value"] for part in payload["content"]], [url, html])
        self.assertFalse(payload["tracking_settings"]["click_tracking"]["enable"])
        (attachment,) = payload["attachments"]
        self.assertEqual((attachment["content_id"], attachment["disposition"]), (cid, "inline"))
        self.assertEqual(b64decode(attachment["content"], validate=True), image.get_content())
