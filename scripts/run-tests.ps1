$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $PSScriptRoot

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " 1/2 Backend Automated Tests (Maven)    " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Push-Location (Join-Path $RootDir "backend")
try {
    & .\mvnw.cmd -B test jacoco:report
    if ($LASTEXITCODE -ne 0) {
        throw "Backend Maven test/jacoco failed with exit code $LASTEXITCODE"
    }
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " 2/2 Frontend Typecheck, Test & Build   " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Push-Location (Join-Path $RootDir "frontend")
try {
    npm run typecheck
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend typecheck failed with exit code $LASTEXITCODE"
    }

    npm run test:ci
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend Vitest failed with exit code $LASTEXITCODE"
    }

    npm run build
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend build failed with exit code $LASTEXITCODE"
    }
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "ALL AUTOMATED TESTS PASSED" -ForegroundColor Green

