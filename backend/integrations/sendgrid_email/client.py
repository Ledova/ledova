import logging
from base64 import b64encode
from email.message import MIMEPart
from urllib.parse import urlsplit

import requests
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils.html import strip_tags

from shared.branding import LOGO_PATH

logger = logging.getLogger(__name__)

_LOCAL_HOSTS = frozenset({"localhost", "127.0.0.1", "::1", "host.docker.internal"})
_LOGO_CID = "page-turn@ledova"


def _configured_api_url(value: str) -> str:
    candidate = value.strip()
    parsed = urlsplit(candidate)
    is_local_http = parsed.scheme == "http" and parsed.hostname in _LOCAL_HOSTS

    if (
        not candidate
        or (parsed.scheme != "https" and not is_local_http)
        or not parsed.netloc
        or parsed.username is not None
        or parsed.password is not None
        or parsed.query
        or parsed.fragment
    ):
        return ""
    return candidate


class SendGridClient:
    def __init__(self):
        self.api_key = settings.SENDGRID_API_KEY
        self.api_url = _configured_api_url(settings.SENDGRID_API_URL)
        self.from_email = settings.DEFAULT_FROM_EMAIL
        self.timeout = settings.SENDGRID_TIMEOUT

    def send_email(self, to_email, subject, html_content, from_email=None, text_content=None):
        sender = from_email or self.from_email
        logo = LOGO_PATH.read_bytes() if f'src="cid:{_LOGO_CID}"' in html_content else None
        if not self.api_key:
            message = EmailMultiAlternatives(subject, text_content or strip_tags(html_content), sender, [to_email])
            message.attach_alternative(html_content, "text/html")
            if logo:
                image = MIMEPart()
                image.set_content(logo, maintype="image", subtype="png", disposition="inline", cid=f"<{_LOGO_CID}>")
                message.attach(image)
            if message.send() == 1:
                logger.info("Email accepted by EMAIL_BACKEND (no SendGrid key)")
                return {"success": True, "message_id": ""}
            logger.error("EMAIL_BACKEND did not accept the email")
            return {"success": False, "error": "EMAIL_BACKEND did not accept the email"}
        if not self.api_url:
            logger.error("SENDGRID_API_URL not configured or invalid")
            return {"success": False, "error": "SENDGRID_API_URL not configured or invalid"}

        content = [{"type": "text/html", "value": html_content}]
        if text_content:
            content.insert(0, {"type": "text/plain", "value": text_content})

        payload = {
            "personalizations": [{"to": [{"email": to_email}]}],
            "from": {"email": sender},
            "subject": subject,
            "content": content,
            "tracking_settings": {"click_tracking": {"enable": False, "enable_text": False}},
        }
        if logo:
            payload["attachments"] = [
                {
                    "type": "image/png",
                    "filename": LOGO_PATH.name,
                    "content": b64encode(logo).decode("ascii"),
                    "disposition": "inline",
                    "content_id": _LOGO_CID,
                }
            ]

        try:
            response = requests.post(
                self.api_url,
                json=payload,
                headers={"Authorization": f"Bearer {self.api_key}"},
                timeout=self.timeout,
            )
        except requests.RequestException:
            logger.error("SendGrid request failed")
            return {"success": False, "error": "SendGrid request failed"}

        if response.status_code == 202:
            message_id = response.headers.get("X-Message-Id", "")
            logger.info("Email accepted by SendGrid")
            return {"success": True, "message_id": message_id}

        logger.error(f"SendGrid rejected request with HTTP {response.status_code}")
        return {"success": False, "error": f"SendGrid rejected request with HTTP {response.status_code}"}


sendgrid_client = SendGridClient()
