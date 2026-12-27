# Backup do banco

Todo dia às 3h17 (Brasília) um fluxo do GitHub Actions copia o banco de produção,
cifra o arquivo, guarda por 30 dias e **restaura a cópia num banco descartável**
para provar que ela abre. Se qualquer passo falhar, o GitHub avisa por e-mail.

- **Onde fica:** no repositório **privado** `omnimob-backups`, aba Actions. Nunca
  neste aqui, que é público.
- **O que entra:** todas as tabelas (schema `public`), inclusive as migrations.
- **O que NÃO entra:** as fotos e os documentos (estão no Cloudinary) e as
  variáveis de ambiente. Guarde o `CRYPTO_SECRET` de produção junto com a senha do
  backup: sem ele os tokens cifrados voltam ilegíveis.
- **Quanto se perde no pior caso:** até um dia de trabalho.

| Arquivo | O que faz |
|---|---|
| `scripts/backup/copiar.sh` | copia e cifra; só lê a origem |
| `scripts/backup/restaurar.sh` | restaura num banco **vazio**; recusa banco com tabelas |
| `scripts/backup/testar.sh` | ida e volta com comparação linha a linha; roda no CI em todo push |
| `scripts/backup/fluxo-diario.yml` | o fluxo, para copiar no repositório privado |

## Ligar (uma vez)

1. Criar o repositório privado `omnimob-backups` com `fluxo-diario.yml` em
   `.github/workflows/backup.yml`.
2. Gerar uma senha longa no gerenciador de senhas e **deixá-la salva lá**. Sem ela
   nenhuma cópia abre, e não há como recuperá-la.
3. Cadastrar os dois segredos (o comando pergunta o valor, sem mostrá-lo):

   ```
   gh secret set BACKUP_SENHA --repo richardhhartmann/omnimob-backups
   gh secret set BACKUP_ORIGEM_URL --repo richardhhartmann/omnimob-backups
   ```

   `BACKUP_ORIGEM_URL` é a `DATABASE_URL` de produção na porta **5432** (Session
   pooler do Supabase). A 6543 é recusada.
4. Rodar na hora: `gh workflow run backup.yml --repo richardhhartmann/omnimob-backups`.

Trocou a senha do banco? Troque também o `BACKUP_ORIGEM_URL`.

## Restaurar

Sempre num banco novo, nunca por cima do que está no ar. Precisa de `psql`,
`pg_restore` (versão 17) e `gpg`; no Windows, pelo Git Bash.

1. Baixar a cópia: `gh run download <id> --repo richardhhartmann/omnimob-backups`
   (`gh run list` mostra os ids).
2. Criar um projeto vazio no Supabase, com Postgres 17 ou mais novo, e pegar a URL
   da porta 5432. Num servidor mais velho a restauração é recusada.
3. Restaurar:

   ```
   read -rs BACKUP_SENHA; read -rs BACKUP_DESTINO_URL; export BACKUP_SENHA BACKUP_DESTINO_URL
   scripts/backup/restaurar.sh omnimob-AAAA-MM-DD-HHMMSS.dump.gpg
   ```

4. Conferir os dados e só então trocar `DATABASE_URL` e `DIRECT_URL` no Render.
5. Trocar o `BACKUP_ORIGEM_URL` para o banco novo.
