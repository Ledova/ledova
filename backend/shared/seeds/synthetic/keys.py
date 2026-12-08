import hashlib

NAMESPACE = "ledova-demo-seed"


def secret(*labels):
    return hashlib.sha256("/".join((NAMESPACE, *(str(label) for label in labels))).encode()).digest()


def device_token(*labels):
    alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    value = int.from_bytes(secret("device", *labels), "big")
    characters = []
    for _ in range(22):
        value, remainder = divmod(value, len(alphabet))
        characters.append(alphabet[remainder])
    return f"ExponentPushToken[{''.join(characters)}]"
