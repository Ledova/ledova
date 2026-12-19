from rest_framework.routers import DefaultRouter

from tokens.views.member_access import (
    MemberAssociationViewSet,
    MemberInvitationViewSet,
)
from tokens.views.member_record import MemberRecordViewSet
from tokens.views.register_allotment import RegisterAllotmentViewSet
from tokens.views.register_award import (
    RegisterAwardEndViewSet,
    RegisterAwardVestingReversalViewSet,
    RegisterAwardVestingViewSet,
    RegisterAwardViewSet,
)
from tokens.views.register_evidence import RegisterEvidenceViewSet
from tokens.views.register_grant import RegisterGrantViewSet
from tokens.views.register_import import RegisterImportViewSet
from tokens.views.register_member_document import RegisterMemberDocumentViewSet
from tokens.views.register_particulars import RegisterParticularsChangeViewSet
from tokens.views.register_person import RegisterPersonViewSet
from tokens.views.register_transfer import RegisterTransferViewSet
from tokens.views.share_token import ShareTokenViewSet

app_name = "tokens"

router = DefaultRouter()
router.register(r"member-invitations", MemberInvitationViewSet, basename="member-invitations")
router.register(r"member-associations", MemberAssociationViewSet, basename="member-associations")
router.register(r"member-records", MemberRecordViewSet, basename="member-records")
router.register(r"register-people", RegisterPersonViewSet, basename="register-people")
router.register(r"register-allotments", RegisterAllotmentViewSet, basename="register-allotments")
router.register(r"register-grants", RegisterGrantViewSet, basename="register-grants")
router.register(r"register-award-ends", RegisterAwardEndViewSet, basename="register-award-ends")
router.register(
    r"register-award-vesting-reversals",
    RegisterAwardVestingReversalViewSet,
    basename="register-award-vesting-reversals",
)
router.register(r"register-awards", RegisterAwardViewSet, basename="register-awards")
router.register(r"register-award-vestings", RegisterAwardVestingViewSet, basename="register-award-vestings")
router.register(r"register-transfers", RegisterTransferViewSet, basename="register-transfers")
router.register(r"register-imports", RegisterImportViewSet, basename="register-imports")
router.register(r"register-evidence", RegisterEvidenceViewSet, basename="register-evidence")
router.register(r"register-member-documents", RegisterMemberDocumentViewSet, basename="register-member-documents")
router.register(
    r"register-particulars-changes", RegisterParticularsChangeViewSet, basename="register-particulars-changes"
)
router.register(r"", ShareTokenViewSet, basename="tokens")

urlpatterns = router.urls
