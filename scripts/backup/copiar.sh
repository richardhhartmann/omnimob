#!/usr/bin/env bash
# Copia o banco inteiro para um arquivo CIFRADO. Só lê a origem.
#   BACKUP_ORIGEM_URL=… BACKUP_SENHA=… scripts/backup/copiar.sh <pasta>
# Quem roda todo dia e como restaurar: docs/BACKUP.md
set -euo pipefail
umask 077
: "${BACKUP_ORIGEM_URL:?defina BACKUP_ORIGEM_URL}" "${BACKUP_SENHA:?defina BACKUP_SENHA}"

# Os parâmetros do Prisma (?connection_limit=…) não existem para o pg_dump.
origem="${BACKUP_ORIGEM_URL%%\?*}"
if [[ "$origem" == *:6543/* ]]; then
  echo "A porta 6543 (modo transação) não serve para copiar: use a 5432." >&2
  exit 1
fi

arquivo="${1:?diga a pasta de destino}/omnimob-$(date -u +%Y-%m-%d-%H%M%S).dump.gpg"
# Falhou no meio, não sobra meia cópia com cara de cópia.
trap 'rm -f "$arquivo"' ERR

# O conteúdo nunca toca o disco sem cifra: sai do pg_dump direto para o gpg.
pg_dump "$origem" --schema=public --format=custom --no-owner --no-privileges |
  gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --symmetric --cipher-algo AES256 --output "$arquivo" 3<<<"$BACKUP_SENHA"

echo "$arquivo"
