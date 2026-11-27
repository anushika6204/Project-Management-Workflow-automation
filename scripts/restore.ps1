param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile
)

if (-not (Test-Path $BackupFile)) { throw "Backup file not found: $BackupFile" }
docker compose cp $BackupFile postgres:/tmp/restore.dump
docker compose exec -T postgres pg_restore -U worksphere -d worksphere --clean --if-exists /tmp/restore.dump
