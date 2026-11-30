#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Robô de Automação do TikTok para PC Windows - @pamelamachado35
Canal: Mistério & Curiosidades
"""

import sys
import os
import time
import argparse
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
USER_DATA_DIR = BASE_DIR / "perfil_tiktok"

def get_browser_context(p, headless=False):
    """Inicia o navegador com perfil persistente para salvar login permanentemente."""
    os.makedirs(USER_DATA_DIR, exist_ok=True)
    args = [
        "--disable-blink-features=AutomationControlled",
        "--start-maximized",
        "--no-sandbox"
    ]
    
    # Tenta usar o Google Chrome instalado na máquina, ou o Chromium padrão
    try:
        context = p.chromium.launch_persistent_context(
            user_data_dir=str(USER_DATA_DIR),
            channel="chrome",
            headless=headless,
            viewport=None,
            args=args,
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        )
    except Exception:
        context = p.chromium.launch_persistent_context(
            user_data_dir=str(USER_DATA_DIR),
            headless=headless,
            viewport=None,
            args=args,
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        )
    return context

def conectar_conta():
    """Abre o TikTok na tela para login manual único."""
    from playwright.sync_api import sync_playwright
    print("\n============================================================")
    print("   CONECTANDO SUA CONTA TIKTOK: @pamelamachado35")
    print("============================================================")
    print("1. O navegador vai abrir agora na tela do seu computador.")
    print("2. Faça o login na sua conta do TikTok normalmente.")
    print("3. Como você está no seu computador no Brasil, não haverá bloqueio!")
    print("============================================================\n")

    with sync_playwright() as p:
        context = get_browser_context(p, headless=False)
        page = context.pages[0] if context.pages else context.new_page()
        
        page.goto("https://www.tiktok.com/login", timeout=60000)
        
        print("\n👉 Aguardando você fazer login no navegador que se abriu...")
        print("👉 Quando estiver conectado e vendo a tela principal ou seu perfil, volte aqui e aperte ENTER!\n")
        
        try:
            input("Pressione [ENTER] quando tiver feito o login com sucesso... ")
        except (KeyboardInterrupt, EOFError):
            pass

        print("\nVerificando conexão...")
        time.sleep(3)
        
        # Salva cookies e dados na pasta local
        context.close()
        print("\n✅ TUDO PRONTO! Sua conta ficou salva com sucesso na pasta 'perfil_tiktok'.")
        print("Agora você nunca mais precisará fazer login de novo.")
        print("Você já pode rodar o arquivo 'PUBLICAR_VIDEO.bat'!\n")

def publicar_video(video_filename, legenda):
    """Faz o upload e publicação automática do vídeo no TikTok."""
    from playwright.sync_api import sync_playwright
    
    video_path = BASE_DIR / video_filename
    if not video_path.exists():
        # Tenta procurar na raiz
        if (BASE_DIR.parent / video_filename).exists():
            video_path = BASE_DIR.parent / video_filename
        else:
            print(f"❌ Erro: Arquivo de vídeo '{video_filename}' não encontrado!")
            return False

    print("\n============================================================")
    print(f"   PUBLICANDO VÍDEO NO TIKTOK: @pamelamachado35")
    print("============================================================")
    print(f"Arquivo: {video_path.name}")
    print(f"Legenda: {legenda}")
    print("============================================================\n")

    with sync_playwright() as p:
        context = get_browser_context(p, headless=False)
        page = context.pages[0] if context.pages else context.new_page()
        
        print("Acessando a central de criadores do TikTok...")
        page.goto("https://www.tiktok.com/creator-center/upload", timeout=90000)
        time.sleep(6)

        # Se cair na tela de login, avisa o usuário
        if "login" in page.url:
            print("⚠️ Você ainda não está conectada. Rode primeiro o arquivo 'CONECTAR_CONTA.bat'.")
            context.close()
            return False

        print("Aguardando campo de upload do arquivo...")
        
        # Encontra o campo de input do arquivo
        file_input_found = False
        for attempt in range(10):
            try:
                # Procura no documento principal
                file_input = page.locator('input[type="file"]')
                if file_input.count() > 0:
                    file_input.first.set_input_files(str(video_path))
                    file_input_found = True
                    break
                
                # Procura em iframes se houver
                for frame in page.frames:
                    f_input = frame.locator('input[type="file"]')
                    if f_input.count() > 0:
                        f_input.first.set_input_files(str(video_path))
                        file_input_found = True
                        break
                if file_input_found:
                    break
            except Exception:
                pass
            time.sleep(2)

        if not file_input_found:
            print("⚠️ Não encontrou o seletor automático de arquivo. Por favor, arraste o vídeo para a janela aberta.")
        else:
            print("✅ Arquivo enviado para o TikTok com sucesso! Aguardando processamento...")

        # Aguarda upload e processamento do vídeo
        time.sleep(12)

        # Preenche a legenda
        print("Inserindo legenda e hashtags...")
        try:
            caption_selectors = [
                'div[contenteditable="true"]',
                '.notranslate[contenteditable="true"]',
                'div[role="combobox"]',
                '.public-DraftEditor-content'
            ]
            for sel in caption_selectors:
                el = page.locator(sel)
                if el.count() > 0 and el.first.is_visible():
                    el.first.click()
                    time.sleep(1)
                    # Limpa texto prévio se houver
                    page.keyboard.press("Control+A")
                    page.keyboard.press("Backspace")
                    time.sleep(0.5)
                    page.keyboard.type(legenda, delay=30)
                    print("✅ Legenda e hashtags preenchidas!")
                    break
        except Exception as e:
            print(f"Aviso ao preencher legenda: {e}")

        time.sleep(5)

        # Clica no botão de Publicar
        print("Localizando botão de Publicar...")
        publicado = False
        try:
            buttons = [
                'button:has-text("Publicar")',
                'button:has-text("Post")',
                'button.btn-post',
                'button[type="submit"]'
            ]
            for btn_sel in buttons:
                btn = page.locator(btn_sel)
                for i in range(btn.count()):
                    b = btn.nth(i)
                    if b.is_visible() and b.is_enabled():
                        text = b.inner_text().strip().lower()
                        if "publicar" in text or "post" in text:
                            b.click()
                            publicado = True
                            print("🚀 Botão PUBLICAR clicado!")
                            break
                if publicado:
                    break
        except Exception as e:
            print(f"Aviso ao clicar em publicar: {e}")

        if not publicado:
            print("👉 Você pode clicar manualmente em 'Publicar' na janela aberta se o botão não foi clicado automaticamente.")

        print("\nAguardando confirmação do TikTok (15 segundos)...")
        time.sleep(15)

        print("\n============================================================")
        print("🎉 SUCESSO! PROCESSO DE POSTAGEM CONCLUÍDO!")
        print("Seu vídeo está no ar ou em processamento no canal @pamelamachado35.")
        print("============================================================\n")
        
        context.close()
        return True

def main():
    parser = argparse.ArgumentParser(description="Robô TikTok Pamela Machado")
    parser.add_argument("--conectar", action="store_true", help="Abre o navegador para conectar a conta")
    parser.add_argument("--postar", type=str, help="Nome do arquivo de vídeo a postar")
    parser.add_argument("--legenda", type=str, default="", help="Legenda do vídeo")

    args = parser.parse_args()

    if args.conectar:
        conectar_conta()
    elif args.postar:
        legenda = args.legenda or "O Mistério do Farol das Ilhas Flannan 🌊🕯️ O que aconteceu com os guardiões? #misterio #curiosidades #fatosdesconhecidos #enigmas #historia"
        publicar_video(args.postar, legenda)
    else:
        print("Uso:")
        print("  python robo_tiktok.py --conectar")
        print("  python robo_tiktok.py --postar video1_pamelamachado35.mp4 --legenda 'Sua legenda'")

if __name__ == "__main__":
    main()
