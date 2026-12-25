$ErrorActionPreference = 'Stop'
if (-not (Test-Path .env)) { Copy-Item .env.example .env; Write-Host 'Created .env. Edit JWT_SECRET and ADMIN_PASSWORD before continuing.' -ForegroundColor Yellow }
docker compose up -d
npm install
npm run db:generate
npm run db:migrate
npm run seed:admin
Write-Host 'Setup complete. Run: npm run dev' -ForegroundColor Green
