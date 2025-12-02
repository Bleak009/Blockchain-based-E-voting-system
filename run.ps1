Write-Host " Compiling smart contracts..."
truffle compile

Write-Host " Migrating contracts to Ganache..."
truffle migrate --reset

Write-Host " Bundling frontend JavaScript (uses latest ABI/addresses)..."
browserify ./src/js/app.js -o ./src/dist/app.bundle.js

Write-Host " Starting Node.js server..."
Start-Process -FilePath "node" -ArgumentList "index.js"

Write-Host "  Starting Database_API FastAPI server..."
Set-Location Database_API
Start-Process -FilePath "python" -ArgumentList "-m uvicorn main:app --reload --host 127.0.0.1"
Set-Location ..

Write-Host "============================================================"
Write-Host " All systems up!"
Write-Host " MetaMask RPC: http://127.0.0.1:7545  (Chain ID 1337)"
Write-Host " Node server running (index.js)"
Write-Host " Database_API at http://127.0.0.1:8000"
Write-Host " Frontend bundle: src/dist/app.bundle.js"
Write-Host " Tip: If you re-migrate, re-run the bundle step so the front-end picks new addresses."
Write-Host "============================================================"
