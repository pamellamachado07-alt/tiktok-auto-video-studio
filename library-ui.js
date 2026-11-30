/**
 * Studio Library & TikTok Viral Enhancements
 * Gerencia a biblioteca dos 20 roteiros prontos, modais de dicas e branding customizável.
 */
(function() {
  function $(id) {
    return document.getElementById(id);
  }

  function showToast(msg) {
    const toast = $('toast');
    if (toast) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(window.__studioToastTimer);
      window.__studioToastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
    }
  }

  function setScript(text, title) {
    const scriptInput = $('script-input');
    if (!scriptInput) return;
    scriptInput.value = text;
    scriptInput.dispatchEvent(new Event('input', { bubbles: true }));
    scriptInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast(`História carregada: "${title || 'História'}"! Clique em "Montar Vídeo".`);
  }

  function initStudioLibraryUI() {
    const scripts = window.VIRAL_SCRIPTS || [];

    // Modal Biblioteca
    const libraryModal = $('library-modal');
    const openLibBtn = $('open-library-modal-btn');
    const closeLibBtn = $('close-library-modal-btn');
    const searchInput = $('library-search-input');
    const itemsContainer = $('library-items-container');

    function renderLibrary(filterText = '') {
      if (!itemsContainer) return;
      itemsContainer.innerHTML = '';
      const filter = filterText.toLowerCase().trim();

      const filtered = scripts.filter(s =>
        !filter || s.title.toLowerCase().includes(filter) || s.text.toLowerCase().includes(filter)
      );

      if (filtered.length === 0) {
        itemsContainer.innerHTML = '<div style="text-align:center; padding:20px; color:var(--text-muted);">Nenhuma história encontrada para essa busca.</div>';
        return;
      }

      filtered.forEach(item => {
        const card = document.createElement('div');
        card.style.cssText = 'background:rgba(255,255,255,0.04); border:1px solid var(--border); border-radius:10px; padding:12px 14px; cursor:pointer; transition:all 0.2s ease;';
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <strong style="color:var(--tiktok-cyan); font-size:0.92rem;">#${item.id} • ${item.title}</strong>
            <button class="btn btn-sm btn-primary" style="padding:4px 10px; font-size:0.75rem;">Usar Esta</button>
          </div>
          <p style="font-size:0.78rem; color:var(--text-secondary); margin:0; line-height:1.4;">${item.summary}</p>
        `;

        card.addEventListener('mouseenter', () => {
          card.style.borderColor = 'var(--tiktok-cyan)';
          card.style.background = 'rgba(37,244,238,0.08)';
        });
        card.addEventListener('mouseleave', () => {
          card.style.borderColor = 'var(--border)';
          card.style.background = 'rgba(255,255,255,0.04)';
        });

        card.addEventListener('click', () => {
          setScript(item.text, item.title);
          if (libraryModal) libraryModal.style.display = 'none';
        });

        itemsContainer.appendChild(card);
      });
    }

    if (openLibBtn && libraryModal) {
      openLibBtn.addEventListener('click', () => {
        renderLibrary();
        libraryModal.style.display = 'flex';
        if (searchInput) {
          searchInput.value = '';
          setTimeout(() => searchInput.focus(), 100);
        }
      });
    }

    if (closeLibBtn && libraryModal) {
      closeLibBtn.addEventListener('click', () => {
        libraryModal.style.display = 'none';
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        renderLibrary(e.target.value);
      });
    }

    // Botão Sortear Roteiro
    const randomBtn = $('random-script-btn');
    if (randomBtn) {
      randomBtn.addEventListener('click', () => {
        if (!scripts.length) return;
        const randomItem = scripts[Math.floor(Math.random() * scripts.length)];
        setScript(randomItem.text, randomItem.title);
      });
    }

    // Botão Carregar 20 em Lote
    const loadAllBatchBtn = $('load-all-batch-btn');
    if (loadAllBatchBtn) {
      loadAllBatchBtn.addEventListener('click', () => {
        if (!scripts.length) return;
        const fullBatch = scripts.map(s => s.text).join('\n\n---\n\n');
        setScript(fullBatch, 'Todos os 20 Roteiros em Lote');
        showToast('📦 Todos os 20 roteiros carregados! Use o botão "Gerar em Lote (---)".');
      });
    }

    // Modal Dicas TikTok
    const tipsModal = $('tiktok-tips-modal');
    const openTipsBtn = $('open-tips-btn');
    const closeTipsBtn = $('close-tips-modal-btn');
    const copyHashtagsBtn = $('copy-hashtags-btn');

    if (openTipsBtn && tipsModal) {
      openTipsBtn.addEventListener('click', () => {
        tipsModal.style.display = 'flex';
      });
    }

    if (closeTipsBtn && tipsModal) {
      closeTipsBtn.addEventListener('click', () => {
        tipsModal.style.display = 'none';
      });
    }

    if (copyHashtagsBtn) {
      copyHashtagsBtn.addEventListener('click', () => {
        const text = $('hashtags-copy-box')?.innerText || '#pamelamachado35 #historias #curiosidades #misterios #fatosreais';
        navigator.clipboard.writeText(text).then(() => {
          showToast('Hashtags copiadas para a área de transferência!');
        }).catch(() => {
          showToast('Erro ao copiar hashtags.');
        });
      });
    }

    // Fechar modais ao clicar no backdrop
    [libraryModal, tipsModal].forEach(modal => {
      if (!modal) return;
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.style.display = 'none';
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStudioLibraryUI);
  } else {
    initStudioLibraryUI();
  }
})();
