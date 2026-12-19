from django import forms
from django.contrib import messages

from companies.models import CompanyStatus

STATUS_COLORS = {
    CompanyStatus.DRAFT: "#6c757d",
    CompanyStatus.ACTIVE: "#28a745",
    CompanyStatus.WARNING: ("#ffc107", "black"),
    CompanyStatus.SUSPENDED: "#dc3545",
    CompanyStatus.DELISTED: "#343a40",
}


TRANSITIONS = {
    "resolve-warning": dict(method="resolve_warning", done="Warning resolved for '{name}'. Company is now active."),
    "reinstate": dict(method="reinstate", done="Company '{name}' has been reinstated and is now active."),
    "issue-warning": dict(
        method="issue_warning",
        title="Issue Warning",
        alert="warning",
        heading="Compliance Warning",
        intro=(
            "You are issuing a compliance warning to {name} (ACN: {acn}). Their status will change to "
            '"Compliance Warning"; the reason is recorded on the company and no notification is sent.'
        ),
        legend="Warning Details",
        label="Warning Reason",
        help="Describe the compliance issue.",
        button=("Issue Warning", "btn-warning"),
        done="Warning issued to '{name}'.",
        level=messages.WARNING,
    ),
    "suspend": dict(
        method="suspend",
        title="Suspend Company",
        alert="warning",
        heading="Warning",
        intro=(
            "You are about to suspend the company {name}. "
            "This records the suspended status and reason. Company appointments and register access are unchanged."
        ),
        legend="Suspension Details",
        label="Suspension Reason",
        help="Provide a reason for suspending this company.",
        button=("Suspend Company", "btn-warning"),
        done="Company '{name}' has been suspended.",
        level=messages.WARNING,
    ),
    "delist": dict(
        method="delist",
        title="Delist Company",
        alert="danger",
        heading="IRREVERSIBLE STATUS CHANGE",
        intro=(
            "You are about to delist {name} (ACN: {acn}). This changes the company's status to Delisted "
            "and records the time and reason. This terminal status change cannot be undone; the company "
            "record remains and its ACN stays reserved. Delisting does not delete the company or its records."
        ),
        legend="Delisting Details",
        label="Delisting Reason",
        help="Provide a reason for permanently delisting this company.",
        button=("Permanently Delist Company", "btn-dark"),
        done="Company '{name}' has been permanently delisted.",
        level=messages.ERROR,
    ),
}

for action, spec in TRANSITIONS.items():
    title = action.replace("-", " ").title()
    spec.setdefault("title", title)
    spec.setdefault("alert", "info")
    spec.setdefault("heading", title)
    spec.setdefault("intro", "Confirm this action for {name} (ACN: {acn}).")
    spec.setdefault("legend", "Review confirmation")
    spec.setdefault("button", (title, "btn-primary"))

SUSPEND = ("⏸ Suspend", "suspend", "#dc3545")
DELIST = ("✗ Delist", "delist", "#343a40")
STATUS_BUTTONS = {
    CompanyStatus.ACTIVE: [("⚠ Issue Warning", "issue-warning", "#ffc107", "black"), SUSPEND, DELIST],
    CompanyStatus.WARNING: [("✓ Resolve Warning", "resolve-warning", "#28a745"), SUSPEND, DELIST],
    CompanyStatus.SUSPENDED: [("↻ Reinstate", "reinstate", "#28a745"), DELIST],
    CompanyStatus.DRAFT: [("Signup not completed", None, "#e9ecef", "#6c757d")],
    CompanyStatus.DELISTED: [("Permanently Delisted", None, "#e9ecef", "#6c757d")],
}


class TransitionForm(forms.Form):
    confirm = forms.BooleanField(label="Confirm this company action")
    declarant_name = forms.CharField(max_length=255, label="Named officeholder making the declaration")
    board_resolution_reference = forms.CharField(max_length=255, label="Board-resolution reference")
    attest_officeholder = forms.BooleanField(
        label=(
            "I attest that the named declarant is an officeholder and has a board resolution "
            "authorising this application."
        )
    )
    reason = forms.CharField(widget=forms.Textarea(attrs={"rows": 4, "cols": 60}))

    def __init__(self, *args, spec, attestation_required, **kwargs):
        super().__init__(*args, **kwargs)
        if "label" in spec:
            self.fields["reason"].label = spec["label"]
            self.fields["reason"].help_text = spec["help"]
            self.fields.pop("confirm")
        else:
            self.fields.pop("reason")
        if not attestation_required:
            for field in ("declarant_name", "board_resolution_reference", "attest_officeholder"):
                self.fields.pop(field)
