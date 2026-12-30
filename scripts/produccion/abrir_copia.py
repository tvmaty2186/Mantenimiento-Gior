#!/usr/bin/env python3
"""Abre una copia de seguridad .gior bajada de Google Drive (ADR 178). Pide la frase; no la guarda ni la muestra.

    python3 scripts/produccion/abrir_copia.py base_2026-12-30_0412.sql.gz.gior      → base_2026-12-30_0412.sql
    python3 scripts/produccion/abrir_copia.py archivos_….tar.gior                   → archivos_….tar

Necesita `pip install cryptography`. Cómo volver a cargar todo: docs/copias/README.md.
"""
import getpass
import gzip
import os
import sys
import unicodedata

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC


def abrir(cerrada: bytes, frase: str) -> bytes:
    if cerrada[:5] != b"GIOR1":
        raise SystemExit("No es una copia de Gior.")
    clave = PBKDF2HMAC(SHA256(), 32, cerrada[5:21], 600_000).derive(unicodedata.normalize("NFC", frase.strip()).encode())
    try:
        return AESGCM(clave).decrypt(cerrada[21:33], cerrada[33:], None)
    except InvalidTag:
        raise SystemExit("La frase no es esa, o el archivo está dañado.") from None


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    frase = getpass.getpass("Frase de las copias: ")
    for ruta in sys.argv[1:]:
        with open(ruta, "rb") as f:
            datos = abrir(f.read(), frase)
        salida = ruta.removesuffix(".gior")
        if salida.endswith(".gz"):
            datos, salida = gzip.decompress(datos), salida.removesuffix(".gz")
        if salida == ruta or os.path.exists(salida):
            raise SystemExit(f"Ya existe {salida}: no se pisa.")
        # Trae datos de personas: solo lo puede leer quien lo abre.
        with os.fdopen(os.open(salida, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as f:
            f.write(datos)
        print(f"Abierta: {salida} ({len(datos):,} bytes)")


if __name__ == "__main__":
    main()
