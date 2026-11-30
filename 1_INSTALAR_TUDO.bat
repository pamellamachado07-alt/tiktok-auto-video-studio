@echo off
chcp 65001 > nul
title Instalador do Robo TikTok - @pamelamachado35
color 0b
echo ============================================================
echo      INSTALANDO DEPENDENCIAS DO ROBO TIKTOK
echo           Canal: @pamelamachado35
echo ============================================================
echo.
echo Verificando instalacao do Python...
python --version
if errorlevel 1 (
    echo.
    echo [ERRO] Python nao foi encontrado no seu computador!
    echo Por favor, baixe o Python no site: https://www.python.org/downloads/
    echo ATENCAO: Ao instalar, marque a caixinha "Add Python to PATH"!
    echo.
    pause
    exit /b
)

echo.
echo Instalando Playwright e pacotes necessarios...
python -m pip install --upgrade pip
pip install playwright

echo.
echo Baixando navegador Chromium do Playwright...
playwright install chromium

echo.
echo ============================================================
echo   [OK] TUDO PRONTO E INSTALADO COM SUCESSO!
echo ============================================================
echo Agora de um clique duplo no arquivo: 2_CONECTAR_CONTA.bat
echo.
pause
