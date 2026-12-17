import os

from django.http import FileResponse, Http404


def stream_stored_file(field, mime_type="", filename=""):
    if not field:
        raise Http404("No file")
    try:
        handle = field.open("rb")
    except (FileNotFoundError, OSError):
        raise Http404("No file")
    content_type = mime_type or "application/octet-stream"
    response = FileResponse(
        handle,
        as_attachment=True,
        content_type=content_type,
        filename=filename or os.path.basename(field.name),
    )
    response["Cache-Control"] = "private, no-store"
    return response


def stream_rechecked_file(view, field, mime_type="", filename=""):
    response = stream_stored_file(field, mime_type, filename)
    try:
        view.get_object()
    except BaseException:
        response.close()
        raise
    return response
