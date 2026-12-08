from rest_framework import status
from rest_framework.exceptions import APIException

from blockchain.services.outgoing import OutgoingTransactionError
from shared.utils.token_amounts import format_units


class TokenFactoryNotConfiguredException(APIException):
    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    default_detail = "Token factory contract is not configured."
    default_code = "token_factory_not_configured"


class TokenDeploymentFailedException(APIException):
    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    default_detail = "Token deployment failed."
    default_code = "token_deployment_failed"


class DeploymentSigningHold(OutgoingTransactionError):
    def __init__(self, unmet_requirements):
        self.unmet_requirements = unmet_requirements
        super().__init__("The original unsigned deployment waits for its company source.")


class InvalidTokenStateException(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Token is not in the required state for this operation."
    default_code = "invalid_token_state"


class CapitalIncreaseConflict(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "This capital increase requires recovery of its original execution."
    default_code = "capital_increase_conflict"


class CapitalIncreaseUnresolved(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "The capital increase remains unresolved. Recover the original request."
    default_code = "capital_increase_unresolved"


class CapitalIncreaseSigningHold(OutgoingTransactionError):
    def __init__(self, unmet_requirements):
        self.unmet_requirements = unmet_requirements
        super().__init__("The original unsigned capital increase waits for its company source.")


class IssuanceRefusedException(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Issuance refused before any transaction was sent."
    default_code = "issuance_refused"


class CompanyNotReadyException(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Company is not ready for this operation."
    default_code = "company_not_ready"


class InvalidTokenAddressException(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Invalid token contract address."
    default_code = "invalid_token_address"


class InvalidRecipientAddressException(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Invalid recipient address."
    default_code = "invalid_recipient_address"


class InvalidHolderAddressException(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Invalid holder address."
    default_code = "invalid_holder_address"


class TokenBalanceRetrievalException(APIException):
    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    default_detail = "Failed to retrieve token balance."
    default_code = "token_balance_retrieval_failed"


class ContractLoadException(APIException):
    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    default_detail = "Failed to load contract."
    default_code = "contract_load_failed"


class InsufficientBalanceException(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Insufficient token balance."
    default_code = "insufficient_balance"

    def __init__(self, balance=None, required=None, token_symbol=None, decimals=0):
        if balance is not None and required is not None:
            token_str = f" {token_symbol}" if token_symbol else " tokens"
            balance_formatted = format_units(balance, decimals)
            required_formatted = format_units(required, decimals)
            super().__init__(
                detail=f"Insufficient balance: you have {balance_formatted}{token_str} but need {required_formatted}"
            )
        else:
            super().__init__()


class SignatureRequiredException(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Signature and message are required for this operation."
    default_code = "signature_required"


class InvalidSignatureException(APIException):
    status_code = status.HTTP_403_FORBIDDEN
    default_detail = "Invalid signature - does not match the expected wallet address."
    default_code = "invalid_signature"


class RegisterUnavailableException(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = (
        "The share register cannot be produced because the chain could not be read. It is not shown from the "
        "allotment record, because a register that may be missing members cannot say so about itself."
    )


class RegisterNotInitialized(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = (
        "The stored register for this share class has not been opened yet. The company must apply its opening "
        "before holders can be listed or exported."
    )
    default_code = "register_not_initialized"
    expose_code = True


class RegisterChangeConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "The register operation conflicts with its recorded identity or holdings."
    default_code = "register_change_conflict"


class InvitationEmailUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Invitation email was not confirmed. Retry the original invitation."
    default_code = "invitation_email_unavailable"
    expose_code = True


class RegisterOpeningHoldingsMoved(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = (
        "The opening mapping must cover exactly the wallet addresses holding shares at the captured boundary."
    )
    default_code = "opening_holdings_moved"
    expose_code = True


class RegisterIntegrityError(Exception):
    pass


class PauseChangeConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "The earlier pause or unpause must resolve before another request can be admitted."
    default_code = "pause_change_conflict"


class IssuanceExecutionConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "This issuance cannot be changed or retried in its recorded state."
    default_code = "issuance_execution_conflict"


class IssuanceSigningHold(OutgoingTransactionError):
    def __init__(self, unmet_requirements):
        self.unmet_requirements = unmet_requirements
        super().__init__("The original unsigned issue requires its exact current company source.")


class IssuanceExecutionUnresolved(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "The original share issuance requires recovery before its outcome is known."
    default_code = "issuance_execution_unresolved"


class IssuanceExecutionAdvanced(IssuanceExecutionConflict):
    default_detail = "Another worker advanced this issuance. Recover the committed attempt."


class PauseSigningHold(OutgoingTransactionError):
    def __init__(self, unmet_requirements):
        self.unmet_requirements = unmet_requirements
        super().__init__("The original unsigned pause requires its exact current company source.")
