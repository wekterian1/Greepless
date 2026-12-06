/* ui/i18n.js — Lightweight Latin-Script UI Localization (Codebase remains 100% Native US English) */
(function (window, document) {
  'use strict';

  const LANGUAGES = [
    { code: 'en', label: 'EN (US)' },
    { code: 'tr', label: 'TR' },
    { code: 'es', label: 'ES' },
    { code: 'de', label: 'DE' },
    { code: 'fr', label: 'FR' },
    { code: 'pt', label: 'PT' },
    { code: 'it', label: 'IT' }
  ];

  // Keyed by canonical native US English UI text
  const DICT = {
    tr: {
      'Grid Hub': 'Grid Hub',
      'Main Canvas': 'Ana Kanvas',
      'COMPILE: Mermaid + AI': 'DERLE: Mermaid + AI',
      'New Node': 'Yeni Node',
      'Area & Comment': 'Alan & Yorum',
      'I/O Only': 'Sadece G/Ç',
      'System Shield': 'Sistem Kalkanı',
      'LAYER FILTERS': 'KATMAN FİLTRELERİ',
      'AI PRIORITY QUEUE': 'AI ÖNEM SIRASI (KUYRUK)',
      'System Summary': 'Sistem Özeti',
      'Node': 'Düğüm',
      'Mermaid': 'Mermaid',
      'AI Pack': 'AI Paketi',
      'Fit': 'Sığdır',
      'Reset': 'Sıfırla',
      'Copy': 'Kopyala',
      'Close (Esc)': 'Kapat (Esc)',
      'Add to Queue': 'Kuyruğa Ekle',
      '✏️ Draw Area on Canvas': '✏️ Tuvalde Alan Çiz',
      'Add Selected Area & Comment (AI Queue)': 'Seçili Alan & Yorum Ekle (AI Kuyruğu)',
      'PANELS:': 'PANELLER:',
      'Top [U]': 'Üst [U]',
      'Left [L]': 'Sol [L]',
      'Right [R]': 'Sağ [R]',
      'Bottom [B]': 'Alt [B]',
      'Zen / All [F]': 'Zen / Tümü [F]',
      'Open Selected in Window [O]': 'Seçiliyi Pencerede Aç [O]',
      'Close Windows': 'Pencereleri Kapat',
      'Ctrl+K · Global CRUD': 'Ctrl+K · Genel CRUD',
      'Module Switcher Hub': 'Modül Geçiş Merkezi',
      'All (12)': 'Tümü (12)',
      'Core (4)': 'Çekirdek (4)',
      'Engineering (4)': 'Mühendislik (4)',
      'Knowledge & AI (4)': 'Bilgi & AI (4)',
      'Hide Menu': 'Menüyü Gizle',
      '☰ Show Page Switcher Menu': '☰ Sayfa Geçiş Menüsünü Göster',
      'Page Switcher:': 'Sayfa Geçişi:',
      'Attach Node:': 'Node Bağla:',
      '+ Test Node': '+ Test Node',
      '+ Security Node': '+ Güvenlik Node',
      '+ Freeplan Node': '+ Freeplan Node',
      'All Links': 'Tüm Bağlantılar',
      'Clear Selection (Esc)': 'Seçimi Temizle (Esc)',
      'LEFT · PAGE TREE': 'SOL · SAYFA AĞACI',
      'RIGHT · DETAILS & WINDOW': 'SAĞ · DETAY & PENCERE',
      'Hide Bottom': 'Altı Gizle',
      '⚡ Open Module': '⚡ Modülü Aç',
      '🪟 Open in Window [O]': '🪟 Pencerede Aç [O]',
      '🪟 Open in Window': '🪟 Pencerede Aç',
      'Canvas': 'Kanvas',
      'Queue': 'Kuyruk',
      'Inspector': 'İnceleyici',
      'Select': 'Seç',
      'I/O': 'G/Ç',
      'Comment': 'Yorum',
      'Window': 'Pencere',
      'Save': 'Kaydet',
      'Reload': 'Yenile',
      'Undo': 'Geri Al',
      'Plan': 'Plan',
      'Build': 'Üretim',
      'Send': 'Gönder',
      'Change Log': 'Değişiklik Logu',
      'Search: Node, API, DB, Comment...': 'Ara: Node, API, DB, Yorum...',
      'Search modules or tools...': 'Modül veya araç ara...',
      'Write an AI task comment or file note for this area...': 'Bu alan için AI görev yorumu veya dosya notu yazın...',
      'Open Project': 'Proje Aç',
      'Scan Codebase': 'Kod Tabanını Tara',
      'Browse...': 'Gözat...',
      'Open & Scan': 'Aç & Tara',
      'Open Local Project Folder & Auto-Scan Codebase': 'Yerel Proje Klasörünü Aç & Kod Tabanını Otomatik Tara',
      'Close': 'Kapat'
    },
    es: {
      'Grid Hub': 'Centro Grid',
      'Main Canvas': 'Lienzo Principal',
      'COMPILE: Mermaid + AI': 'COMPILAR: Mermaid + IA',
      'New Node': 'Nuevo Nodo',
      'Area & Comment': 'Área y Comentario',
      'I/O Only': 'Solo E/S',
      'System Shield': 'Escudo del Sistema',
      'LAYER FILTERS': 'FILTROS DE CAPA',
      'AI PRIORITY QUEUE': 'COLA DE PRIORIDAD IA',
      'System Summary': 'Resumen del Sistema',
      'Node': 'Nodo',
      'Mermaid': 'Mermaid',
      'AI Pack': 'Paquete IA',
      'Fit': 'Ajustar',
      'Reset': 'Restablecer',
      'Copy': 'Copiar',
      'Close (Esc)': 'Cerrar (Esc)',
      'Add to Queue': 'Añadir a la Cola',
      '✏️ Draw Area on Canvas': '✏️ Dibujar Área',
      'Add Selected Area & Comment (AI Queue)': 'Añadir Área y Comentario (Cola IA)',
      'PANELS:': 'PANELES:',
      'Top [U]': 'Arriba [U]',
      'Left [L]': 'Izquierda [L]',
      'Right [R]': 'Derecha [R]',
      'Bottom [B]': 'Abajo [B]',
      'Zen / All [F]': 'Zen / Todo [F]',
      'Open Selected in Window [O]': 'Abrir en Ventana [O]',
      'Close Windows': 'Cerrar Ventanas',
      'Ctrl+K · Global CRUD': 'Ctrl+K · CRUD Global',
      'Module Switcher Hub': 'Centro de Módulos',
      'All (12)': 'Todos (12)',
      'Core (4)': 'Núcleo (4)',
      'Engineering (4)': 'Ingeniería (4)',
      'Knowledge & AI (4)': 'Conocimiento e IA (4)',
      'Hide Menu': 'Ocultar Menú',
      '☰ Show Page Switcher Menu': '☰ Mostrar Menú de Páginas',
      'Page Switcher:': 'Ir a Página:',
      'Attach Node:': 'Adjuntar Nodo:',
      '+ Test Node': '+ Nodo Test',
      '+ Security Node': '+ Nodo Seguridad',
      '+ Freeplan Node': '+ Nodo Freeplan',
      'All Links': 'Todos los Enlaces',
      'Clear Selection (Esc)': 'Limpiar Selección (Esc)',
      'LEFT · PAGE TREE': 'IZQ · ÁRBOL DE PÁGINAS',
      'RIGHT · DETAILS & WINDOW': 'DER · DETALLES Y VENTANA',
      'Hide Bottom': 'Ocultar Inferior',
      '⚡ Open Module': '⚡ Abrir Módulo',
      '🪟 Open in Window [O]': '🪟 Abrir en Ventana [O]',
      '🪟 Open in Window': '🪟 Abrir en Ventana',
      'Canvas': 'Lienzo',
      'Queue': 'Cola',
      'Inspector': 'Inspector',
      'Select': 'Seleccionar',
      'I/O': 'E/S',
      'Comment': 'Comentario',
      'Window': 'Ventana',
      'Save': 'Guardar',
      'Reload': 'Recargar',
      'Undo': 'Deshacer',
      'Plan': 'Planificar',
      'Build': 'Construir',
      'Send': 'Enviar',
      'Change Log': 'Historial',
      'Search: Node, API, DB, Comment...': 'Buscar: Nodo, API, BD, Comentario...',
      'Search modules or tools...': 'Buscar módulos o herramientas...',
      'Write an AI task comment or file note for this area...': 'Escribe un comentario o nota IA para esta área...',
      'Open Project': 'Abrir Proyecto',
      'Scan Codebase': 'Escanear Código',
      'Browse...': 'Explorar...',
      'Open & Scan': 'Abrir y Escanear',
      'Open Local Project Folder & Auto-Scan Codebase': 'Abrir Carpeta de Proyecto Local y Auto-Escanear Código',
      'Close': 'Cerrar'
    },
    de: {
      'Grid Hub': 'Grid-Hub',
      'Main Canvas': 'Haupt-Canvas',
      'COMPILE: Mermaid + AI': 'KOMPILIEREN: Mermaid + KI',
      'New Node': 'Neuer Knoten',
      'Area & Comment': 'Bereich & Kommentar',
      'I/O Only': 'Nur E/A',
      'System Shield': 'System-Schutzschild',
      'LAYER FILTERS': 'EBENENFILTER',
      'AI PRIORITY QUEUE': 'KI-PRIORITÄTSLISTE',
      'System Summary': 'Systemübersicht',
      'Node': 'Knoten',
      'Mermaid': 'Mermaid',
      'AI Pack': 'KI-Paket',
      'Fit': 'Einpassen',
      'Reset': 'Zurücksetzen',
      'Copy': 'Kopieren',
      'Close (Esc)': 'Schließen (Esc)',
      'Add to Queue': 'Zur Liste hinzufügen',
      '✏️ Draw Area on Canvas': '✏️ Bereich zeichnen',
      'Add Selected Area & Comment (AI Queue)': 'Bereich & Kommentar hinzufügen (KI-Liste)',
      'PANELS:': 'PANELS:',
      'Top [U]': 'Oben [U]',
      'Left [L]': 'Links [L]',
      'Right [R]': 'Rechts [R]',
      'Bottom [B]': 'Unten [B]',
      'Zen / All [F]': 'Zen / Alle [F]',
      'Open Selected in Window [O]': 'Im Fenster öffnen [O]',
      'Close Windows': 'Fenster schließen',
      'Ctrl+K · Global CRUD': 'Ctrl+K · Globales CRUD',
      'Module Switcher Hub': 'Modul-Zentrale',
      'All (12)': 'Alle (12)',
      'Core (4)': 'Kern (4)',
      'Engineering (4)': 'Technik (4)',
      'Knowledge & AI (4)': 'Wissen & KI (4)',
      'Hide Menu': 'Menü ausblenden',
      '☰ Show Page Switcher Menu': '☰ Seitenmenü anzeigen',
      'Page Switcher:': 'Seitenwechsel:',
      'Attach Node:': 'Knoten anhängen:',
      '+ Test Node': '+ Test-Knoten',
      '+ Security Node': '+ Sicherheits-Knoten',
      '+ Freeplan Node': '+ Freeplan-Knoten',
      'All Links': 'Alle Links',
      'Clear Selection (Esc)': 'Auswahl löschen (Esc)',
      'LEFT · PAGE TREE': 'LINKS · SEITENBAUM',
      'RIGHT · DETAILS & WINDOW': 'RECHTS · DETAILS & FENSTER',
      'Hide Bottom': 'Unten ausblenden',
      '⚡ Open Module': '⚡ Modul öffnen',
      '🪟 Open in Window [O]': '🪟 Im Fenster öffnen [O]',
      '🪟 Open in Window': '🪟 Im Fenster öffnen',
      'Canvas': 'Canvas',
      'Queue': 'Warteschlange',
      'Inspector': 'Inspektor',
      'Select': 'Wählen',
      'I/O': 'E/A',
      'Comment': 'Kommentar',
      'Window': 'Fenster',
      'Save': 'Speichern',
      'Reload': 'Neu laden',
      'Undo': 'Rückgängig',
      'Plan': 'Planen',
      'Build': 'Erstellen',
      'Send': 'Senden',
      'Change Log': 'Änderungsprotokoll',
      'Search: Node, API, DB, Comment...': 'Suchen: Knoten, API, DB, Kommentar...',
      'Search modules or tools...': 'Module oder Werkzeuge suchen...',
      'Write an AI task comment or file note for this area...': 'KI-Aufgabenkommentar oder Dateinotiz eingeben...',
      'Open Project': 'Projekt öffnen',
      'Scan Codebase': 'Codebasis scannen',
      'Browse...': 'Durchsuchen...',
      'Open & Scan': 'Öffnen & Scannen',
      'Open Local Project Folder & Auto-Scan Codebase': 'Lokalen Projektordner öffnen & Codebasis automatisch scannen',
      'Close': 'Schließen'
    },
    fr: {
      'Grid Hub': 'Hub Grille',
      'Main Canvas': 'Canevas Principal',
      'COMPILE: Mermaid + AI': 'COMPILER : Mermaid + IA',
      'New Node': 'Nouveau Nœud',
      'Area & Comment': 'Zone & Commentaire',
      'I/O Only': 'E/S Uniquement',
      'System Shield': 'Bouclier Système',
      'LAYER FILTERS': 'FILTRES DE COUCHES',
      'AI PRIORITY QUEUE': 'FILE DE PRIORITÉ IA',
      'System Summary': 'Résumé Système',
      'Node': 'Nœud',
      'Mermaid': 'Mermaid',
      'AI Pack': 'Pack IA',
      'Fit': 'Ajuster',
      'Reset': 'Réinitialiser',
      'Copy': 'Copier',
      'Close (Esc)': 'Fermer (Esc)',
      'Add to Queue': 'Ajouter à la file',
      '✏️ Draw Area on Canvas': '✏️ Tracer une zone',
      'Add Selected Area & Comment (AI Queue)': 'Ajouter Zone & Commentaire (File IA)',
      'PANELS:': 'PANNEAUX :',
      'Top [U]': 'Haut [U]',
      'Left [L]': 'Gauche [L]',
      'Right [R]': 'Droite [R]',
      'Bottom [B]': 'Bas [B]',
      'Zen / All [F]': 'Zen / Tout [F]',
      'Open Selected in Window [O]': 'Ouvrir en fenêtre [O]',
      'Close Windows': 'Fermer fenêtres',
      'Ctrl+K · Global CRUD': 'Ctrl+K · CRUD Global',
      'Module Switcher Hub': 'Centre des Modules',
      'All (12)': 'Tous (12)',
      'Core (4)': 'Cœur (4)',
      'Engineering (4)': 'Ingénierie (4)',
      'Knowledge & AI (4)': 'Savoir & IA (4)',
      'Hide Menu': 'Masquer menu',
      '☰ Show Page Switcher Menu': '☰ Afficher le menu pages',
      'Page Switcher:': 'Pages :',
      'Attach Node:': 'Attacher nœud :',
      '+ Test Node': '+ Nœud Test',
      '+ Security Node': '+ Nœud Sécurité',
      '+ Freeplan Node': '+ Nœud Freeplan',
      'All Links': 'Tous les liens',
      'Clear Selection (Esc)': 'Effacer sélection (Esc)',
      'LEFT · PAGE TREE': 'GAUCHE · ARBORESCENCE',
      'RIGHT · DETAILS & WINDOW': 'DROITE · DÉTAILS & FENÊTRE',
      'Hide Bottom': 'Masquer bas',
      '⚡ Open Module': '⚡ Ouvrir module',
      '🪟 Open in Window [O]': '🪟 Ouvrir en fenêtre [O]',
      '🪟 Open in Window': '🪟 Ouvrir en fenêtre',
      'Canvas': 'Canevas',
      'Queue': 'File',
      'Inspector': 'Inspecteur',
      'Select': 'Sélectionner',
      'I/O': 'E/S',
      'Comment': 'Commentaire',
      'Window': 'Fenêtre',
      'Save': 'Enregistrer',
      'Reload': 'Recharger',
      'Undo': 'Annuler',
      'Plan': 'Planifier',
      'Build': 'Générer',
      'Send': 'Envoyer',
      'Change Log': 'Journal',
      'Search: Node, API, DB, Comment...': 'Rechercher : Nœud, API, BD, Commentaire...',
      'Search modules or tools...': 'Rechercher modules ou outils...',
      'Write an AI task comment or file note for this area...': 'Écrire une note ou tâche IA pour cette zone...',
      'Open Project': 'Ouvrir Projet',
      'Scan Codebase': 'Scanner le Code',
      'Browse...': 'Parcourir...',
      'Open & Scan': 'Ouvrir & Scanner',
      'Open Local Project Folder & Auto-Scan Codebase': 'Ouvrir le Dossier de Projet Local & Auto-Scanner le Code',
      'Close': 'Fermer'
    },
    pt: {
      'Grid Hub': 'Hub Grade',
      'Main Canvas': 'Tela Principal',
      'COMPILE: Mermaid + AI': 'COMPILAR: Mermaid + IA',
      'New Node': 'Novo Nó',
      'Area & Comment': 'Área e Comentário',
      'I/O Only': 'Somente E/S',
      'System Shield': 'Escudo do Sistema',
      'LAYER FILTERS': 'FILTROS DE CAMADA',
      'AI PRIORITY QUEUE': 'FILA DE PRIORIDADE IA',
      'System Summary': 'Resumo do Sistema',
      'Node': 'Nó',
      'Mermaid': 'Mermaid',
      'AI Pack': 'Pacote IA',
      'Fit': 'Ajustar',
      'Reset': 'Redefinir',
      'Copy': 'Copiar',
      'Close (Esc)': 'Fechar (Esc)',
      'Add to Queue': 'Adicionar à Fila',
      '✏️ Draw Area on Canvas': '✏️ Desenhar Área',
      'Add Selected Area & Comment (AI Queue)': 'Adicionar Área e Comentário (Fila IA)',
      'PANELS:': 'PAINÉIS:',
      'Top [U]': 'Topo [U]',
      'Left [L]': 'Esquerda [L]',
      'Right [R]': 'Direita [R]',
      'Bottom [B]': 'Inferior [B]',
      'Zen / All [F]': 'Zen / Tudo [F]',
      'Open Selected in Window [O]': 'Abrir em Janela [O]',
      'Close Windows': 'Fechar Janelas',
      'Ctrl+K · Global CRUD': 'Ctrl+K · CRUD Global',
      'Module Switcher Hub': 'Central de Módulos',
      'All (12)': 'Todos (12)',
      'Core (4)': 'Núcleo (4)',
      'Engineering (4)': 'Engenharia (4)',
      'Knowledge & AI (4)': 'Conhecimento e IA (4)',
      'Hide Menu': 'Ocultar Menu',
      '☰ Show Page Switcher Menu': '☰ Mostrar Menu de Páginas',
      'Page Switcher:': 'Páginas:',
      'Attach Node:': 'Anexar Nó:',
      '+ Test Node': '+ Nó Teste',
      '+ Security Node': '+ Nó Segurança',
      '+ Freeplan Node': '+ Nó Freeplan',
      'All Links': 'Todos os Links',
      'Clear Selection (Esc)': 'Limpar Seleção (Esc)',
      'LEFT · PAGE TREE': 'ESQ · ÁRVORE DE PÁGINAS',
      'RIGHT · DETAILS & WINDOW': 'DIR · DETALHES E JANELA',
      'Hide Bottom': 'Ocultar Inferior',
      '⚡ Open Module': '⚡ Abrir Módulo',
      '🪟 Open in Window [O]': '🪟 Abrir em Janela [O]',
      '🪟 Open in Window': '🪟 Abrir em Janela',
      'Canvas': 'Tela',
      'Queue': 'Fila',
      'Inspector': 'Inspetor',
      'Select': 'Selecionar',
      'I/O': 'E/S',
      'Comment': 'Comentário',
      'Window': 'Janela',
      'Save': 'Salvar',
      'Reload': 'Recarregar',
      'Undo': 'Desfazer',
      'Plan': 'Planejar',
      'Build': 'Construir',
      'Send': 'Enviar',
      'Change Log': 'Histórico',
      'Search: Node, API, DB, Comment...': 'Buscar: Nó, API, BD, Comentário...',
      'Search modules or tools...': 'Buscar módulos ou ferramentas...',
      'Write an AI task comment or file note for this area...': 'Escreva uma nota ou tarefa IA para esta área...',
      'Open Project': 'Abrir Projeto',
      'Scan Codebase': 'Escanear Código',
      'Browse...': 'Procurar...',
      'Open & Scan': 'Abrir e Escanear',
      'Open Local Project Folder & Auto-Scan Codebase': 'Abrir Pasta de Projeto Local e Auto-Escanear Código',
      'Close': 'Fechar'
    },
    it: {
      'Grid Hub': 'Hub Griglia',
      'Main Canvas': 'Area Principale',
      'COMPILE: Mermaid + AI': 'COMPILA: Mermaid + IA',
      'New Node': 'Nuovo Nodo',
      'Area & Comment': 'Area e Commento',
      'I/O Only': 'Solo I/O',
      'System Shield': 'Scudo di Sistema',
      'LAYER FILTERS': 'FILTRI LIVELLO',
      'AI PRIORITY QUEUE': 'CODA PRIORITÀ IA',
      'System Summary': 'Riepilogo Sistema',
      'Node': 'Nodo',
      'Mermaid': 'Mermaid',
      'AI Pack': 'Pacchetto IA',
      'Fit': 'Adatta',
      'Reset': 'Ripristina',
      'Copy': 'Copia',
      'Close (Esc)': 'Chiudi (Esc)',
      'Add to Queue': 'Aggiungi alla Coda',
      '✏️ Draw Area on Canvas': '✏️ Disegna Area',
      'Add Selected Area & Comment (AI Queue)': 'Aggiungi Area e Commento (Coda IA)',
      'PANELS:': 'PANNELLI:',
      'Top [U]': 'Alto [U]',
      'Left [L]': 'Sinistra [L]',
      'Right [R]': 'Destra [R]',
      'Bottom [B]': 'Basso [B]',
      'Zen / All [F]': 'Zen / Tutto [F]',
      'Open Selected in Window [O]': 'Apri in Finestra [O]',
      'Close Windows': 'Chiudi Finestre',
      'Ctrl+K · Global CRUD': 'Ctrl+K · CRUD Globale',
      'Module Switcher Hub': 'Centro Moduli',
      'All (12)': 'Tutti (12)',
      'Core (4)': 'Nucleo (4)',
      'Engineering (4)': 'Ingegneria (4)',
      'Knowledge & AI (4)': 'Conoscenza e IA (4)',
      'Hide Menu': 'Nascondi Menu',
      '☰ Show Page Switcher Menu': '☰ Mostra Menu Pagine',
      'Page Switcher:': 'Pagine:',
      'Attach Node:': 'Collega Nodo:',
      '+ Test Node': '+ Nodo Test',
      '+ Security Node': '+ Nodo Sicurezza',
      '+ Freeplan Node': '+ Nodo Freeplan',
      'All Links': 'Tutti i Collegamenti',
      'Clear Selection (Esc)': 'Annulla Selezione (Esc)',
      'LEFT · PAGE TREE': 'SINISTRA · ALBERO PAGINE',
      'RIGHT · DETAILS & WINDOW': 'DESTRA · DETTAGLI E FINESTRA',
      'Hide Bottom': 'Nascondi Basso',
      '⚡ Open Module': '⚡ Apri Modulo',
      '🪟 Open in Window [O]': '🪟 Apri in Finestra [O]',
      '🪟 Open in Window': '🪟 Apri in Finestra',
      'Canvas': 'Area',
      'Queue': 'Coda',
      'Inspector': 'Ispettore',
      'Select': 'Seleziona',
      'I/O': 'I/O',
      'Comment': 'Commento',
      'Window': 'Finestra',
      'Save': 'Salva',
      'Reload': 'Ricarica',
      'Undo': 'Annulla',
      'Plan': 'Pianifica',
      'Build': 'Costruisci',
      'Send': 'Invia',
      'Change Log': 'Cronologia',
      'Search: Node, API, DB, Comment...': 'Cerca: Nodo, API, DB, Commento...',
      'Search modules or tools...': 'Cerca moduli o strumenti...',
      'Write an AI task comment or file note for this area...': 'Scrivi un commento o nota IA per questa area...',
      'Open Project': 'Apri Progetto',
      'Scan Codebase': 'Scansiona Codice',
      'Browse...': 'Sfoglia...',
      'Open & Scan': 'Apri e Scansiona',
      'Open Local Project Folder & Auto-Scan Codebase': 'Apri Cartella Progetto Locale e Auto-Scansiona Codice',
      'Close': 'Chiudi'
    }
  };

  let currentLang = 'en';
  try {
    const saved = localStorage.getItem('bp_ui_lang');
    if (saved && LANGUAGES.some(function (l) { return l.code === saved; })) currentLang = saved;
  } catch (e) {}

  function translateText(enText, lang) {
    if (lang === 'en' || !DICT[lang]) return enText;
    const trimmed = enText.trim();
    if (!trimmed) return enText;
    const mapped = DICT[lang][trimmed];
    if (!mapped) return enText;
    return enText.replace(trimmed, mapped);
  }

  function applyTranslations(rootEl) {
    const scope = rootEl || document.body;
    if (!scope) return;
    const elements = scope.querySelectorAll('button, span, h1, h2, h3, label, a, strong');
    elements.forEach(function (el) {
      if (el.closest('pre, code, textarea, .material-symbols-outlined') || el.classList.contains('material-symbols-outlined')) return;
      if (el.children.length > 0) return;
      if (!el.dataset.i18nEn) {
        const raw = el.textContent || '';
        const t = raw.trim();
        if (t && DICT.tr[t]) el.dataset.i18nEn = raw;
      }
      if (el.dataset.i18nEn) {
        el.textContent = translateText(el.dataset.i18nEn, currentLang);
      }
    });
    const inputs = scope.querySelectorAll('input[placeholder], textarea[placeholder]');
    inputs.forEach(function (inp) {
      if (!inp.dataset.i18nPhEn) {
        const ph = (inp.getAttribute('placeholder') || '').trim();
        if (ph && DICT.tr[ph]) inp.dataset.i18nPhEn = ph;
      }
      if (inp.dataset.i18nPhEn) {
        inp.setAttribute('placeholder', translateText(inp.dataset.i18nPhEn, currentLang));
      }
    });
    document.documentElement.lang = currentLang;
  }

  function setLanguage(lang) {
    if (!LANGUAGES.some(function (l) { return l.code === lang; })) return;
    currentLang = lang;
    try { localStorage.setItem('bp_ui_lang', lang); } catch (e) {}
    applyTranslations(document.body);
    const sel = document.getElementById('stLangSelect');
    if (sel && sel.value !== lang) sel.value = lang;
  }

  function mountSelector() {
    const rightBar = document.querySelector('#stitchAppHeader .st-header-right');
    if (!rightBar || document.getElementById('stLangSelect')) return;
    const sel = document.createElement('select');
    sel.id = 'stLangSelect';
    sel.className = 'obs-select';
    sel.setAttribute('aria-label', 'UI Language');
    sel.title = 'Interface Language (Latin Script)';
    sel.style.padding = '4px 8px';
    sel.style.fontSize = '11.5px';
    LANGUAGES.forEach(function (l) {
      const opt = document.createElement('option');
      opt.value = l.code;
      opt.textContent = l.label;
      if (l.code === currentLang) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', function () { setLanguage(this.value); });
    rightBar.insertBefore(sel, rightBar.firstChild);
  }

  function init() {
    mountSelector();
    if (currentLang !== 'en') applyTranslations(document.body);
    if (typeof MutationObserver !== 'undefined') {
      let timer = null;
      const obs = new MutationObserver(function () {
        if (currentLang === 'en') return;
        clearTimeout(timer);
        timer = setTimeout(function () { applyTranslations(document.body); }, 60);
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.BlueprintI18n = {
    LANGUAGES: LANGUAGES,
    getLanguage: function () { return currentLang; },
    setLanguage: setLanguage,
    applyTranslations: applyTranslations
  };
})(window, document);
