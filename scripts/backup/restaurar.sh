#!/usr/bin/env bash
# Restaura uma cópia num banco VAZIO. Recusa banco que já tenha tabela.
#   BACKUP_DESTINO_URL=… BACKUP_SENHA=… scripts/backup/restaurar.sh <arquivo.dump.gpg>
set -euo pipefail
umask 077
: "${BACKUP_DESTINO_URL:?defina BACKUP_DESTINO_URL}" "${BACKUP_SENHA:?defina BACKUP_SENHA}"
arquivo="${1:?diga o arquivo da cópia}"
destino="${BACKUP_DESTINO_URL%%\?*}"

contar() { psql "$destino" -XAtc "select count(*) from pg_tables where schemaname = 'public'"; }

existentes="$(contar)"
if [[ "$existentes" != 0 ]]; then
  echo "O destino já tem $existentes tabelas. Restaure num banco vazio; nada foi alterado." >&2
  exit 1
fi

pasta="$(mktemp -d)"
trap 'rm -rf "$pasta"' EXIT
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 \
  --output "$pasta/copia.dump" --decrypt "$arquivo" 3<<<"$BACKUP_SENHA"

# O schema "public" já existe em todo banco novo; criá-lo de novo é erro.
pg_restore --list "$pasta/copia.dump" | grep -v ' SCHEMA - public ' > "$pasta/lista"

# Uma transação só: ou volta tudo, ou o destino continua vazio.
pg_restore --exit-on-error --single-transaction --no-owner --no-privileges \
  --use-list "$pasta/lista" --dbname "$destino" "$pasta/copia.dump"

echo "Restauradas $(contar) tabelas."
