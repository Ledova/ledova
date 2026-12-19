from rest_framework.exceptions import APIException


class UploadUnavailable(APIException):
    status_code = 503
    default_detail = "Uploads are temporarily unavailable. Please try again later."
    default_code = "upload_unavailable"


class UploadRequestTooLarge(APIException):
    status_code = 413
    default_detail = "The upload request is too large."
    default_code = "upload_request_too_large"


class UploadRejected(Exception):
    pass
