import csv
import hashlib
import io
from datetime import timedelta

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from shared.utils import csv_cell
from tokens.constants import INSPECTION_COPY_DAYS, STATUTORY_CALENDAR
from tokens.exceptions import RegisterChangeConflict, RegisterNotInitialized
from tokens.models import RegisterExport, RegisterExportKind, RegisterExportRoute
from tokens.services.register import (
    INSTRUCTION_ROW,
    PRODUCED_ON_ROW,
    REGISTER_HEADERS,
    _sheet,
    stored_register,
)
from tokens.services.register_authority import (
    current_register_reader,
    register_output_access,
    register_reader_appointment,
)

INSPECTION_COPY_HEADING = "Inspection copy under s173(3) of the Corporations Act"
REQUESTED_ON_ROW = "Requested on"
RECIPIENT_ROW = "Recipient"
LATE_ROW = f"Produced more than {INSPECTION_COPY_DAYS} days after the request"


def _opened_register(token):
    register = stored_register(token)
    if register is None:
        raise RegisterNotInitialized()
    return register


def _record_export(token, requested_by, register, kind, **request):
    RegisterExport.objects.create(
        token=token,
        requested_by_id=requested_by.pk,
        kind=kind,
        register_sequence=register["sequence"],
        member_rows=len(register["rows"]),
        former_rows=len(register["former_members"]),
        **request,
    )


def _inspection_source(token):
    register = _opened_register(token)
    rows = [REGISTER_HEADERS, *_sheet(register)]
    sheet = io.StringIO()
    csv.writer(sheet).writerows(rows)
    source = f"{token.pk}/{register['sequence']}\n".encode() + sheet.getvalue().encode()
    return register, rows, hashlib.sha256(source).hexdigest()


def inspection_copy_preview(token):
    register, _, digest = _inspection_source(token)
    return {"token": token.pk, "register_sequence": register["sequence"], "source_digest": digest}


def prepare_inspection_copy(
    token, requested_by, *, instruction, requested_on, recipient, produced_through, source_digest=None
) -> bytes:
    produced_on = timezone.localdate(timezone=STATUTORY_CALENDAR)
    if requested_on > produced_on:
        raise ValidationError("The request date cannot be in the future.")
    register, rows, digest = _inspection_source(token)
    if source_digest is not None and source_digest != digest:
        raise RegisterChangeConflict("The register changed. Refresh the inspection copy before preparing it.")
    late = produced_on - requested_on > timedelta(days=INSPECTION_COPY_DAYS)
    sheet = io.StringIO()
    csv.writer(sheet).writerows(
        [
            *rows,
            [],
            [INSPECTION_COPY_HEADING],
            [REQUESTED_ON_ROW, requested_on.isoformat()],
            [INSTRUCTION_ROW, csv_cell(instruction)],
            [RECIPIENT_ROW, csv_cell(recipient)],
            [PRODUCED_ON_ROW, produced_on.isoformat()],
            [LATE_ROW, "yes" if late else "no"],
        ]
    )
    content = sheet.getvalue().encode()
    _record_export(
        token,
        requested_by,
        register,
        RegisterExportKind.INSPECTION_COPY,
        digest=hashlib.sha256(content).hexdigest(),
        instruction=instruction,
        requested_on=requested_on,
        recipient=recipient,
        produced_through=produced_through,
        late=late,
    )
    return content


def preview_company_inspection_copy(*, actor, token):
    with register_output_access(actor, token, "register_inspection_copy") as (company, actor, profile, token):
        appointment = current_register_reader(company, actor, profile)
        preview = {**inspection_copy_preview(token), "appointment": appointment.pk}
        register_reader_appointment(company, actor, profile, appointment.pk)
        return preview


def prepare_company_inspection_copy(*, actor, token, appointment, source_digest, instruction, requested_on, recipient):
    with register_output_access(actor, token, "register_inspection_copy") as (company, actor, profile, token):
        register_reader_appointment(company, actor, profile, appointment)
        content = prepare_inspection_copy(
            token,
            actor,
            instruction=instruction,
            requested_on=requested_on,
            recipient=recipient,
            produced_through=RegisterExportRoute.COMPANY,
            source_digest=source_digest,
        )
        register_reader_appointment(company, actor, profile, appointment)
        return content
