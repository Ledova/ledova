def validated(serializer):
    serializer.is_valid(raise_exception=True)
    return serializer
