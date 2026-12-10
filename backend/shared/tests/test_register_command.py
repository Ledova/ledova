import io
import json
from contextlib import nullcontext
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import SimpleTestCase, override_settings

from tokens.management.commands.register_foundation import Command


class RegisterCommandTest(SimpleTestCase):
    def test_synthetic_load_requires_development_before_access_but_verification_remains_available(self):
        token = uuid4()
        with (
            override_settings(DEBUG=False),
            patch("tokens.management.commands.register_foundation.use_operator") as operator,
            patch.object(Command, "load_opening") as load,
        ):
            with self.assertRaisesMessage(CommandError, "Synthetic register openings require DEBUG=True"):
                call_command(
                    "register_foundation", "load-synthetic-opening", token=str(token), input="not-read.json", actor=1
                )
            operator.assert_not_called()
            load.assert_not_called()

        stored = SimpleNamespace(pk=token)
        result = {"register": str(token), "sequence": 1}
        with (
            patch("tokens.management.commands.register_foundation.use_operator", side_effect=nullcontext),
            patch("tokens.management.commands.register_foundation.atomic", side_effect=nullcontext),
            patch("tokens.management.commands.register_foundation.ShareToken.objects.get", return_value=stored),
            patch("tokens.management.commands.register_foundation.ShareRegister.objects.get", return_value=stored),
            patch("tokens.management.commands.register_foundation.verify_register", return_value=result) as verify,
            patch.object(Command, "load_opening") as load,
        ):
            output = io.StringIO()
            with override_settings(DEBUG=False):
                call_command("register_foundation", "verify", token=str(token), stdout=output)
            self.assertEqual(json.loads(output.getvalue()), result)
            verify.assert_called_once_with(token)
            load.assert_not_called()
            with override_settings(DEBUG=True):
                call_command("register_foundation", "load-synthetic-opening", token=str(token), stdout=io.StringIO())
            self.assertEqual(load.call_args.args[0], stored)
            self.assertEqual(verify.call_count, 2)
