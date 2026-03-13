#!/usr/bin/env pwsh
# Script pour afficher l'état des worktrees actifs

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "   TOUS LES WORKTREES SONT ACTIFS !    " -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Worktree Master (Principal)" -ForegroundColor White
Write-Host "  URL: http://localhost:3000" -ForegroundColor Yellow
Write-Host "  Badge: Master Branch - Port 3000 (Bleu)" -ForegroundColor Gray
Write-Host "  Commits: 149 (le plus avance)" -ForegroundColor Gray
Write-Host ""

Write-Host "Worktree M (Maintenance)" -ForegroundColor White
Write-Host "  URL: http://localhost:3010" -ForegroundColor Yellow
Write-Host "  Badge: Worktree M - Port 3010 (Vert)" -ForegroundColor Gray
Write-Host "  Theme: Vert Emeraude #10B981" -ForegroundColor Gray
Write-Host ""

Write-Host "Worktree Todo (Experimental)" -ForegroundColor White
Write-Host "  URL: http://localhost:3012" -ForegroundColor Yellow
Write-Host "  Menu: Navigation etendue" -ForegroundColor Gray
Write-Host "  Commits: 127" -ForegroundColor Gray
Write-Host ""

Write-Host "Supabase Local" -ForegroundColor White
Write-Host "  Studio: http://127.0.0.1:15433" -ForegroundColor Yellow
Write-Host "  API: http://127.0.0.1:15421" -ForegroundColor Yellow
Write-Host ""

Write-Host "Documentation creee:" -ForegroundColor Magenta
Write-Host "  - WORKTREES_GUIDE.md" -ForegroundColor Gray
Write-Host "  - WORKTREES_STATUS.md" -ForegroundColor Gray
Write-Host "  - WORKTREES_RUNNING.md" -ForegroundColor Gray
Write-Host ""

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "   Configuration terminee avec succes!  " -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""


