import csv
import hashlib
import io
import json
import zipfile
from datetime import date, timedelta
from uuid import UUID, uuid4

from django.conf import settings
from django.utils import timezone
from pypdf import PdfReader
from rest_framework.test import APITransactionTestCase

from companies.models import CompanyCapability
from companies.services.authority import DECLARATION_VERSION
from companies.services.team import (
    accept_team_invitation,
    issue_team_invitation,
    revoke_company_appointment,
)
from shared.db import use_operator
from shared.tests.core_fixtures import CoreFixtures, import_payload, retained_evidence
from tokens.models import (
    RegisterAllotment,
    RegisterEvidenceKind,
    RegisterExport,
    RegisterGrant,
    RegisterTransfer,
    ShareToken,
)
from tokens.services.company_pack import produce_company_pack
from tokens.services.former_holders import purge_register_exports
from tokens.services.register_outputs import prepare_notice_figures


class RegisterOutputsTest(CoreFixtures, APITransactionTestCase):
    def test_unsigned_company_own_transfer_certificate_and_complete_core_pack_retain_real_sources(self):
        created_class = self.client.post(
            "/api/v1/tokens/",
            {
                "company": str(self.company.pk),
                "name": "Initial setup class",
                "symbol": "INIT",
            },
            format="json",
        )
        self.assertEqual(created_class.status_code, 201, created_class.content)
        class_id = created_class.json()["uuid"]
        details_endpoint = f"/api/v1/tokens/{class_id}/"
        changed_class = self.client.patch(
            details_endpoint,
            {
                "expected_updated_at": created_class.json()["updatedAt"],
                "name": "Preferred setup class",
                "symbol": "PREF",
                "token_type": "preference",
            },
            format="json",
        )
        self.assertEqual(changed_class.status_code, 200, changed_class.content)
        rights_endpoint = f"/api/v1/tokens/{class_id}/class-rights/"
        class_document = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.CLASS_RIGHTS)
        rights = {
            "appointment": str(self.appointment.pk),
            "idempotency_key": str(uuid4()),
            "previous_revision": 0,
            "summary": "Company-supplied ordinary share rights.",
            "document_reference": "Synthetic constitution, clause 4",
            "documents": [str(class_document.pk)],
            "attributes": {"voting": {"type": "general", "votes_per_share": "1"}},
            "effective_date": "2020-01-01",
        }
        first_rights = self.client.post(rights_endpoint, rights, format="json")
        self.assertEqual(first_rights.status_code, 201, first_rights.content)
        latest_rights = self.client.post(
            rights_endpoint,
            {
                **rights,
                "idempotency_key": str(uuid4()),
                "previous_revision": 1,
                "summary": "Clarified company summary.",
            },
            format="json",
        )
        self.assertEqual(latest_rights.status_code, 201, latest_rights.content)
        renamed_class = self.client.patch(
            details_endpoint,
            {
                "expected_updated_at": changed_class.json()["updatedAt"],
                "name": "Retired setup class",
                "symbol": "RET",
                "token_type": "redeemable",
            },
            format="json",
        )
        self.assertEqual(renamed_class.status_code, 200, renamed_class.content)
        award = self.award_payload(
            name="Synthetic Employee 陈 Demo / José / ليلى",
            residential_address=("Level 12 Example Building, 2 Example Street, Sydney NSW 2000, Australia. " * 15)[
                :1000
            ],
        )
        promised = self.client.post("/api/v1/tokens/register-awards/", award, format="json")
        self.assertEqual(promised.status_code, 201, promised.content)
        vested = self.client.post(
            "/api/v1/tokens/register-award-vestings/", self.vesting_payload(award["operation_id"]), format="json"
        )
        self.assertEqual(vested.status_code, 201, vested.content)
        grant = self.client.post("/api/v1/tokens/register-grants/", self.linked_grant_payload(award), format="json")
        self.assertEqual(grant.status_code, 201, grant.content)
        self.decision("/api/v1/tokens/register-grants/", grant.json()["uuid"], "approve")
        self.decision("/api/v1/tokens/register-grants/", grant.json()["uuid"], "apply")
        allotment_payload = self.allotment_payload()
        allotment = self.client.post("/api/v1/tokens/register-allotments/", allotment_payload, format="json")
        self.assertEqual(allotment.status_code, 201, allotment.content)
        self.decision("/api/v1/tokens/register-allotments/", allotment.json()["uuid"], "approve")
        self.decision("/api/v1/tokens/register-allotments/", allotment.json()["uuid"], "apply")
        evidence = self.grant_payload()
        transfer = self.client.post(
            "/api/v1/tokens/register-transfers/",
            {
                "operation_id": str(uuid4()),
                "appointment": str(self.appointment.pk),
                "token_id": str(self.token.pk),
                "from_member": str(self.member.pk),
                "to_member": award["member"],
                "new_member": False,
                "name": award["name"],
                "residential_address": award["residential_address"],
                "shares": "10",
                "company_event_on": timezone.now().date().isoformat(),
                "signed_on": timezone.now().date().isoformat(),
                "lodged_on": timezone.now().date().isoformat(),
                "terms": "Synthetic signed instrument",
                "approving_director": "Synthetic Independent Director",
                "authority_reference": "SYNTHETIC-OUTPUT-TRANSFER",
                "reason": "Record the company-approved transfer",
                "authority_evidence": evidence["authority_evidence"],
                "instrument_evidence": evidence["terms_evidence"],
            },
            format="json",
        )
        self.assertEqual(transfer.status_code, 201, transfer.content)
        self.decision("/api/v1/tokens/register-transfers/", transfer.json()["uuid"], "approve")
        applied, _ = self.decision("/api/v1/tokens/register-transfers/", transfer.json()["uuid"], "apply")
        entry_id = applied.json()["registerEntry"]
        with use_operator():
            entry = RegisterTransfer.objects.get(pk=transfer.json()["uuid"]).register_entry
            issue = RegisterAllotment.objects.get(pk=allotment.json()["uuid"]).register_entry
        entries_endpoint = f"/api/v1/tokens/{self.token.pk}/register/entries/"
        matching = {"certificate_status": "all", "search": "EMPLOYEE synthetic", "page_size": 1}
        first_match = self.client.get(entries_endpoint, matching)
        self.assertEqual(first_match.status_code, 200, first_match.content)
        self.assertEqual((first_match.json()["count"], len(first_match.json()["results"])), (2, 1))
        self.assertEqual(first_match.json()["results"][0]["uuid"], entry_id)
        later_match = self.client.get(entries_endpoint, {**matching, "page": 2})
        self.assertEqual(later_match.status_code, 200, later_match.content)
        self.assertEqual(later_match.json()["results"][0]["kind"], "issue")
        self.assertNotEqual(later_match.json()["results"][0]["uuid"], entry_id)
        self.assertEqual(self.client.get(entries_endpoint).json()["count"], 4)
        self.assertEqual(self.client.get(entries_endpoint, {"certificate_status": "all"}).json()["count"], 3)
        self.assertEqual(self.client.get(entries_endpoint, {"certificate_status": "can_prepare"}).json()["count"], 3)
        self.assertEqual(self.client.get(entries_endpoint, {"certificate_status": "reversed"}).json()["count"], 0)
        self.assertEqual(self.client.get(entries_endpoint, {"search": "no matching person"}).json()["count"], 0)
        self.assertEqual(self.client.get(entries_endpoint, {"search": "x" * 101}).status_code, 400)
        self.assertEqual(self.client.get(entries_endpoint, {"certificate_status": "requested"}).status_code, 400)
        company_endpoint = f"/api/v1/tokens/{self.token.pk}/register/certificate/"
        preview = self.client.get(f"{company_endpoint}?sequence={entry.sequence}")
        self.assertEqual(preview.status_code, 200, preview.content)
        self.assertEqual(preview.json()["pageCount"], 2)
        fields = {
            "sequence": entry.sequence,
            "appointment": str(self.appointment.pk),
            "source_digest": preview.json()["sourceDigest"],
        }
        stale = self.client.post(company_endpoint, {**fields, "source_digest": "0" * 64}, format="json")
        self.assertEqual(stale.status_code, 409, stale.content)
        with use_operator():
            self.assertFalse(RegisterExport.objects.exists())
        company_pdf = self.client.post(company_endpoint, fields, format="json")
        self.assertEqual(company_pdf.status_code, 200, company_pdf.content)
        with use_operator():
            certificate_audit = RegisterExport.objects.get(kind="certificate")
            self.assertEqual(
                certificate_audit.instruction,
                f"Unsigned certificate requested for ledger entry {entry.pk} (sequence {entry.sequence}).",
            )
            self.assertEqual(certificate_audit.requested_by_id, self.owner.pk)
            self.assertEqual(certificate_audit.register_sequence, entry.sequence)
            self.assertEqual(certificate_audit.digest, hashlib.sha256(company_pdf.content).hexdigest())
        referenced_pdf = self.client.post(
            company_endpoint,
            {**fields, "instruction": "SYNTHETIC-UNSIGNED-COMPANY-CERTIFICATE"},
            format="json",
        )
        self.assertEqual(referenced_pdf.status_code, 200, referenced_pdf.content)
        self.assertEqual(referenced_pdf.content, company_pdf.content)
        with use_operator():
            referenced_audit = RegisterExport.objects.exclude(pk=certificate_audit.pk).get(kind="certificate")
            self.assertEqual(referenced_audit.instruction, "SYNTHETIC-UNSIGNED-COMPANY-CERTIFICATE")
        document = PdfReader(io.BytesIO(company_pdf.content), strict=True)
        self.assertEqual(len(document.pages), 2)
        company_text = "\n".join(page.extract_text() for page in document.pages)
        self.assertIn("Synthetic Member", company_text)
        self.assertIn("Synthetic Employee", company_text)
        self.assertIn(award["name"], company_text)
        self.assertIn(" ".join(award["residential_address"].split()), " ".join(company_text.split()))
        self.assertIn("Prepared unsigned", company_text)
        self.assertIn(f"Company event date: {transfer.json()['companyEventOn']}", company_text)
        self.assertIn(f"Recorded at: {entry.created_at.date().isoformat()}", company_text)
        for amount in ("paid", "unpaid"):
            self.assertEqual(company_text.count(f"Amount {amount} on these shares: Not recorded"), 2)
        issue_digest = self.client.get(f"{company_endpoint}?sequence={issue.sequence}").json()["sourceDigest"]
        issue_pdf = self.client.post(
            company_endpoint, {**fields, "sequence": issue.sequence, "source_digest": issue_digest}, format="json"
        )
        self.assertEqual(issue_pdf.status_code, 200, issue_pdf.content)
        document = PdfReader(io.BytesIO(issue_pdf.content), strict=True)
        self.assertEqual(len(document.pages), 1)
        issue_text = "\n".join(page.extract_text() for page in document.pages)
        self.assertIn("Amount paid on these shares: 250.00\nAmount unpaid on these shares: 0.00", issue_text)
        invitation = self.client.post(
            "/api/v1/tokens/member-invitations/", self.invitation_payload(member=award["member"]), format="json"
        )
        self.assertEqual(invitation.status_code, 201, invitation.content)
        self.client.force_authenticate(self.foreign)
        accepted = self.client.post(
            "/api/v1/tokens/member-invitations/accept/",
            {
                "code": invitation.json()["code"],
                "user_account": str(self.foreign_profile.user_account.pk),
                "confirmation": True,
            },
            format="json",
        )
        self.assertEqual(accepted.status_code, 200, accepted.content)
        self.assertEqual(self.client.get(entries_endpoint, {"certificate_status": "all"}).status_code, 404)
        _, team_code, _ = issue_team_invitation(
            requester=self.owner,
            company_id=self.company.pk,
            inviter_appointment_id=self.appointment.pk,
            idempotency_key=uuid4(),
            capabilities=[CompanyCapability.READ_REGISTER],
        )
        reader = accept_team_invitation(
            requester=self.foreign, code=team_code, declaration_version=DECLARATION_VERSION, accept_declaration=True
        )
        self.assertEqual(self.client.get(entries_endpoint, {"certificate_status": "can_prepare"}).json()["count"], 3)
        for private in ("member-invitations", "member-associations"):
            listed = self.client.get(f"/api/v1/tokens/{private}/", {"company": str(self.company.pk)})
            self.assertEqual(listed.json()["count"], 0, private)
        self.client.force_authenticate(self.owner)
        linked = self.client.get(f"{company_endpoint}?sequence={entry.sequence}").json()["sourceDigest"]
        self.assertNotEqual(linked, fields["source_digest"])
        self.client.force_authenticate(self.foreign)
        reader_preview = self.client.get(f"{company_endpoint}?sequence={entry.sequence}")
        self.assertEqual(reader_preview.json()["sourceDigest"], linked)
        revoke_company_appointment(requester=self.owner, appointment_id=reader.pk)
        self.assertEqual(self.client.get(f"{company_endpoint}?sequence={entry.sequence}").status_code, 404)
        self.client.force_authenticate(self.owner)
        ending_evidence = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.SUPPORTING)
        ending = self.client.post(
            "/api/v1/tokens/register-award-ends/",
            {
                "operation_id": str(uuid4()),
                "appointment": str(self.appointment.pk),
                "award": award["operation_id"],
                "unvested_shares": "1",
                "vested_shares": "0",
                "company_event_on": timezone.now().date().isoformat(),
                "reason": "Company ends unissued entitlement",
                "evidence": str(ending_evidence.pk),
            },
            format="json",
        )
        self.assertEqual(ending.status_code, 201, ending.content)
        shareholder_document = retained_evidence(self.owner, self.appointment, RegisterEvidenceKind.SUPPORTING)
        for member in (str(self.member.pk), award["member"]):
            linked = self.client.post(
                "/api/v1/tokens/register-member-documents/",
                {
                    "company_id": str(self.company.pk),
                    "member": member,
                    "token": str(self.token.pk),
                    "evidence": str(shareholder_document.pk),
                    "category": "shareholder_agreement",
                    "appointment": str(self.appointment.pk),
                    "idempotency_key": str(uuid4()),
                },
                format="json",
            )
            self.assertEqual(linked.status_code, 201, linked.content)
        with use_operator():
            setup_class = ShareToken.objects.get(pk=class_id)
        opening = self.client.post(
            "/api/v1/tokens/register-imports/",
            {
                **import_payload(self.owner, self.appointment, setup_class),
                "members": [],
                "former_members": [],
                "asic_issued_total": "0",
                "asic_member_count": 0,
            },
            format="json",
        )
        self.assertEqual(opening.status_code, 201, opening.content)
        self.decision("/api/v1/tokens/register-imports/", opening.json()["uuid"], "approve")
        self.decision("/api/v1/tokens/register-imports/", opening.json()["uuid"], "apply")
        particulars = self.client.post(
            "/api/v1/tokens/register-particulars-changes/",
            {
                "operation_id": str(uuid4()),
                "appointment": str(self.appointment.pk),
                "member": str(self.member.pk),
                "name": "Synthetic Updated Member",
                "residential_address": "1 Example Street, Sydney NSW 2000",
                "reason": "Include a particulars change in the pack",
                "expected": {
                    "name": "Synthetic Member",
                    "residential_address": "1 Example Street, Sydney NSW 2000",
                },
            },
            format="json",
        )
        self.assertEqual(particulars.status_code, 201, particulars.content)
        packed = self.client.post(
            f"/api/v1/companies/{self.company.pk}/pack/",
            {
                "appointment": str(self.appointment.pk),
                "instruction": "SYNTHETIC-CORE-COMPANY-PACK",
                "recipient": "Synthetic administrator",
            },
            format="json",
        )
        self.assertEqual(packed.status_code, 200, getattr(packed, "content", b""))
        archive = b"".join(packed.streaming_content)
        with use_operator():
            type(self.owner).objects.filter(pk=self.owner.pk).update(is_staff=True)
            produced, _ = produce_company_pack(
                self.company, self.owner, instruction="SYNTHETIC-COMPELLED-REQUEST", recipient="Synthetic regulator"
            )
            produced.close()
            type(self.owner).objects.filter(pk=self.owner.pk).update(is_staff=False)
        history = self.client.get(f"/api/v1/companies/{self.company.pk}/packs/")
        self.assertEqual(history.status_code, 200, history.content)
        self.assertEqual(
            [(row["instruction"], row["recipient"]) for row in history.json()["packs"]],
            [("SYNTHETIC-CORE-COMPANY-PACK", "Synthetic administrator")],
        )
        packed.close()
        with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
            manifest_bytes = bundle.read("manifest.json")
            manifest = json.loads(manifest_bytes)
            self.assertEqual((manifest["format"], manifest["version"]), ("ledova-company-pack", 4))
            paths = [file["path"] for file in manifest["files"]]
            self.assertEqual(paths, sorted(paths))
            self.assertEqual(len(set(paths)), len(paths))
            self.assertEqual(bundle.namelist(), [*paths, "manifest.json"])
            for file in manifest["files"]:
                data = bundle.read(file["path"])
                self.assertEqual((len(data), hashlib.sha256(data).hexdigest()), (file["size"], file["sha256"]))
            exported_details = json.loads(bundle.read(f"classes/{class_id}/class_details_history.json"))
            self.assertEqual([record["revision"] for record in exported_details], [1, 2])
            self.assertEqual(
                exported_details[0]["before"],
                {"name": "Initial setup class", "symbol": "INIT", "token_type": "ordinary"},
            )
            self.assertEqual(
                exported_details[1]["after"],
                {"name": "Retired setup class", "symbol": "RET", "token_type": "redeemable"},
            )
            self.assertEqual(exported_details[0]["recorded_by_id"], self.owner.pk)
            self.assertEqual(exported_details[0]["appointment_id"], str(self.appointment.pk))
            self.assertTrue(exported_details[0]["recorded_by_name"])
            self.assertTrue(exported_details[0]["created_at"])
            exported_rights = json.loads(bundle.read(f"classes/{class_id}/class_rights.json"))
            self.assertEqual([record["revision"] for record in exported_rights], [1, 2])
            self.assertEqual(exported_rights[0]["summary"], rights["summary"])
            self.assertEqual(exported_rights[1]["summary"], "Clarified company summary.")
            self.assertEqual(exported_rights[0]["document_reference"], rights["document_reference"])
            self.assertEqual(exported_rights[0]["attributes"], rights["attributes"])
            self.assertEqual(exported_rights[0]["effective_date"], "2020-01-01")
            self.assertEqual(exported_rights[0]["recorded_by_id"], self.owner.pk)
            self.assertEqual(exported_rights[0]["appointment_id"], str(self.appointment.pk))
            self.assertEqual(exported_rights[0]["idempotency_key"], rights["idempotency_key"])
            self.assertTrue(exported_rights[0]["created_at"])
            self.assertEqual(exported_rights[0]["documents"][0]["evidence"], str(class_document.pk))
            class_documents = json.loads(bundle.read("class_documents.json"))
            self.assertEqual([row["token"] for row in class_documents], [class_id, class_id])
            self.assertEqual(
                {row["revision"] for row in class_documents},
                {first_rights.json()["uuid"], latest_rights.json()["uuid"]},
            )
            class_path = class_documents[0]["path"]
            self.assertEqual(bundle.namelist().count(class_path), 1)
            self.assertEqual(hashlib.sha256(bundle.read(class_path)).hexdigest(), class_document.sha256)
            shareholder_documents = json.loads(bundle.read("member_documents.json"))["links"]
            self.assertEqual(len(shareholder_documents), 2)
            self.assertEqual({row["member"] for row in shareholder_documents}, {str(self.member.pk), award["member"]})
            self.assertEqual(len({row["path"] for row in shareholder_documents}), 1)
            document_path = shareholder_documents[0]["path"]
            self.assertEqual(bundle.namelist().count(document_path), 1)
            self.assertEqual(bundle.read(document_path), shareholder_document.file.open("rb").read())
            sources = json.loads(bundle.read("company_mandates.json"))
            self.assertNotIn("corrections", sources)
            self.assertTrue(sources["appointments"])
            for appointment in sources["appointments"]:
                self.assertEqual(
                    set(appointment["source"]),
                    {"request", "invitation", "declaration_version", "declaration_text"},
                )
            self.assertTrue(sources["particulars_changes"])
            self.assertTrue(all("decisions" not in record for record in sources["particulars_changes"]))
            self.assertTrue(sources["imports"][0]["decisions"])
            for path in paths:
                if path.endswith("/authority.json"):
                    self.assertEqual(set(json.loads(bundle.read(path))), {"imports"})
                if path.endswith("/entries.json"):
                    exported_entries = json.loads(bundle.read(path))
                    register = next(row for row in manifest["registers"] if row["class"] == path.split("/")[1])
                    self.assertEqual(len(exported_entries), register["sequence"])
                    previous = "0" * 64
                    for index, exported_entry in enumerate(exported_entries, 1):
                        self.assertEqual(exported_entry["sequence"], index)
                        self.assertEqual(exported_entry["previous_hash"], previous)
                        self.assertEqual(
                            hashlib.sha256(exported_entry["preimage"].encode()).hexdigest(),
                            exported_entry["entry_hash"],
                        )
                        previous = exported_entry["entry_hash"]
                    self.assertEqual(previous, register["head_hash"])
            exported_particulars = json.loads(bundle.read("particulars_changes.json"))
            self.assertTrue(exported_particulars)
            self.assertTrue(all("decisions" not in record for record in exported_particulars))
            self.assertEqual(sources["awards"][0]["data"]["is_entitlement"], True)
            self.assertEqual(sources["vestings"][0]["data"]["shares"], "25")
            self.assertEqual(sources["award_ends"][0]["data"]["unvested_shares"], "1")
            self.assertEqual(sources["award_ends"][0]["data"]["award"], award["operation_id"])
            self.assertTrue(bundle.read(sources["award_ends"][0]["sources"]["evidence"]["path"]).startswith(b"%PDF"))
            self.assertEqual(sources["grants"][0]["command"]["award"], award["operation_id"])
            self.assertEqual(sources["contributions"][0]["data"]["company_recorded"], True)
            self.assertEqual(sources["contributions"][0]["data"]["verified_by_ledova"], False)
            self.assertEqual(sources["allotments"][0]["command"]["consideration"], "250.00")
            for family in ("grants", "allotments", "transfers"):
                self.assertEqual(sources[family][0]["command"]["company_event_on"], transfer.json()["companyEventOn"])
            self.assertEqual(
                sources["allotments"][0]["result"]["entry"]["uuid"],
                allotment.json().get("registerEntry")
                or self.client.get(f"/api/v1/tokens/register-allotments/{allotment.json()['uuid']}/").json()[
                    "registerEntry"
                ],
            )
            agreement_path = sources["awards"][0]["sources"]["agreement"]["path"]
            self.assertTrue(bundle.read(agreement_path).startswith(b"%PDF"))
            self.assertNotIn(str(self.foreign_company.pk), str(sources))
        with use_operator():
            audit = RegisterExport.objects.get(token=self.token, kind="company_pack", produced_through="company")
            self.assertEqual(audit.digest, hashlib.sha256(manifest_bytes).hexdigest())
            self.assertEqual(audit.requested_by_id, self.owner.pk)
            self.assertEqual(int(self.token.stored_register.issued_supply), 150)
            self.assertEqual(RegisterGrant.objects.get(pk=grant.json()["uuid"]).award_id, UUID(award["operation_id"]))
            self.assertEqual(RegisterExport.objects.count(), 7)
            self.assertEqual(
                purge_register_exports(now=timezone.now() + timedelta(days=settings.FORMER_MEMBER_RETENTION_DAYS + 1)),
                7,
            )
            self.assertFalse(RegisterExport.objects.exists())
            figures, _ = prepare_notice_figures(
                self.token, self.owner, period_from=date(2000, 1, 1), instruction="SYNTHETIC-NOTICE-FIGURES"
            )
        amounts = [
            (row[0], row[1], row[9]) for row in csv.reader(io.StringIO(figures.decode())) if row and row[0].isdigit()
        ]
        self.assertIn((str(issue.sequence), "Issue", "250.00"), amounts)
        other_issues = {
            amount for sequence, kind, amount in amounts if kind == "Issue" and sequence != str(issue.sequence)
        }
        self.assertEqual(other_issues, {"not recorded"})
        self.assertEqual({amount for _, kind, amount in amounts if kind == "Transfer"}, {""})
