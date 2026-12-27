#!/usr/bin/env bash
# Ida e volta: copia BACKUP_ORIGEM_URL, restaura em BACKUP_DESTINO_URL (vazio) e
# exige os dois bancos idênticos. Roda no CI, em bancos descartáveis.
set -euo pipefail
export BACKUP_SENHA="senha-de-teste"
aqui="$(dirname "$0")"
pasta="$(mktemp -d)"
trap 'rm -rf "$pasta"' EXIT
falhou() { echo "FALHOU: $1" >&2; exit 1; }
# Fora da comparação: o código sorteado do \restrict e a versão do servidor.
retrato() { pg_dump "${1%%\?*}" --schema=public --no-owner --no-privileges | grep -vE '^(\\(un)?restrict |-- Dumped )' | sort; }

copia="$("$aqui/copiar.sh" "$pasta")"
grep -aq "tb_tenants" "$copia" && falhou "a cópia saiu legível, sem cifra"

BACKUP_SENHA="outra" "$aqui/restaurar.sh" "$copia" 2>/dev/null && falhou "abriu com a senha errada"
head -c "$(($(stat -c %s "$copia") / 2))" "$copia" > "$pasta/cortada.gpg"
"$aqui/restaurar.sh" "$pasta/cortada.gpg" 2>/dev/null && falhou "aceitou uma cópia cortada"

"$aqui/restaurar.sh" "$copia"
retrato "$BACKUP_ORIGEM_URL" > "$pasta/antes"
retrato "$BACKUP_DESTINO_URL" > "$pasta/depois"
cmp "$pasta/antes" "$pasta/depois" || falhou "o banco restaurado é diferente do original"

"$aqui/restaurar.sh" "$copia" 2>/dev/null && falhou "restaurou por cima de um banco com dados"
BACKUP_ORIGEM_URL="postgresql://x:y@localhost:6543/z" "$aqui/copiar.sh" "$pasta" 2>/dev/null && falhou "aceitou a porta 6543"
echo "Backup: ida e volta idênticas ($(wc -l < "$pasta/antes") linhas)."
