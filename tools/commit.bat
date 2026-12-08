@echo off
cd /d C:\Dev\MonFluxApp
git add -A ":(exclude)tools/commit.bat" ":(exclude)tools/message-commit.txt"
git -c user.name="Hugo Vial-Jaime" -c user.email="hugo@vialjaime.fr" commit -q -F tools\message-commit.txt
git push -q origin main
git log --oneline -3
git status --short
