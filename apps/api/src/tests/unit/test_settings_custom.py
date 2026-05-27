from __future__ import annotations

import pytest
from apps.api.src.core.security import encrypt_value, decrypt_value

def test_encryption_decryption():
    secret = "sk_live_1234567890abcdef"
    enc = encrypt_value(secret)
    assert enc != secret
    assert enc.startswith("gAAAA")  # Fernet standard prefix
    
    dec = decrypt_value(enc)
    assert dec == secret

def test_decryption_fallback():
    # If not encrypted, return as is
    plain = "not_encrypted_value"
    assert decrypt_value(plain) == plain
    assert decrypt_value("") == ""
