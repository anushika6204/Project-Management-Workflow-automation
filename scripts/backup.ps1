param(
  [string]$OutputDirectory = "./backups"
)

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
New-Item -ItemType Directory -Force $OutputDirectory | Out-Null
$file = Join-Path $OutputDirectory "worksphere-$timestamp.sql"
docker compose exec -T postgres pg_dump -U worksphere -d worksphere --format=custom --file=/tmp/worksphere.dump
docker compose cp postgres:/tmp/worksphere.dump $file
Write-Host "Backup created: $file"
