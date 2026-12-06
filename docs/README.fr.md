<p align="center">
  <img src="../assets/greepless-logo.svg" alt="Greepless Blueprint Logo" width="96" height="96" />
</p>

<h1 align="center">Greepless · BlueprintUMLDiagram</h1>

<p align="center"><em>Ne cherchez plus à l’aveugle. Voyez l’architecture.</em></p>

<p align="center">
  <a href="https://wekterian1.github.io/Greepless/"><strong>▶ Essayer l’Aperçu Interactif (GitHub Pages · Lecture Seule)</strong></a>
</p>

> **Langues (Alphabet Latin) :** [English (US)](../README.md) | [Türkçe](README.tr.md) | [Español](README.es.md) | [Deutsch](README.de.md) | **Français** | [Português](README.pt.md) | [Italiano](README.it.md)

**Greepless (`BlueprintUMLDiagram`)** est un studio visuel d’architecture autonome qui se place directement dans le dossier de votre projet. Cliquez sur **Scan Codebase** ou **Open Project** pour extraire les imports réels et routes `/api/` directement depuis le disque, détecter les dérives (**Drift**), protéger les modules stables avec le **Bouclier Système** et éditer vos plans Mermaid/Obsidian — sans dépendance `npm` ni étape de build.

> **Note honnête :** Je débute encore dans la création d’outils open-source et j’apprends en avançant. Ce projet est jeune : il peut donc y avoir des imperfections, des bugs ou des fonctionnalités manquantes.

<p align="center">
  <img src="../assets/demo-intro-hub.gif" alt="Greepless Intro Animation" width="820" />
</p>

---

## Pourquoi Greepless ?

Quand un projet grandit, il devient difficile de savoir quel fichier parle à quel service, ce qui est déjà stable et ce qu’il reste à faire. Avec Greepless, vous pouvez :

- Déposer un seul dossier (`BlueprintUMLDiagram/`) dans n’importe quel dépôt et le lancer avec Node.js.
- Organiser votre système par couches claires (`UI`, `API`, `Core`, `Middleware`, `Data`, `Test/Infra`).
- Protéger les modules stables grâce au **Bouclier Système** afin que l’IA ne modifie que ce que vous demandez.
- Synchroniser dans les deux sens vos fichiers **Obsidian `.canvas` et `.md`** sans perdre de métadonnées.
- Utiliser des **modèles d’IA locaux (Ollama)** ou la **CLI locale Antigravity (`agy`)** pour relire un plan ou mettre à jour le canevas.

---

## Modules Principaux

### 1. Hub Grille 12 Modules & Fenêtres Flottantes
- Basculez facilement entre le **Hub Grille** (vue d’ensemble en 12 cartes) et le **Canevas Principal**.
- Masquez chaque panneau via la barre 4 zones (`Haut [U]`, `Gauche [L]`, `Droite [R]`, `Bas [B]`) ou passez en **Mode Zen (`[F]`)**.
- Double-cliquez sur une carte ou appuyez sur `[O]` pour l’ouvrir dans une **fenêtre flottante** redimensionnable.
- Inclut une animation optionnelle `Gr` au démarrage et lors des changements de vue (désactivée par défaut pour un démarrage en `0ms` ; cliquez sur le logo en haut à gauche ou passez `?splash=1` pour la rejouer).

### 2. Canevas Principal & Mermaid Bidirectionnel
- Déplacez les nœuds, reliez les câbles, zoomez sur le curseur et ouvrez les actions rapides au clic droit.
- Filtrez par couche ou appuyez sur `[I]` (**E/S Uniquement**) pour isoler les entrées/sorties directes du nœud sélectionné.
- Tracez des **Zones & Commentaires (`[C]`)** avec priorités `P0–P3` pour bâtir une file de tâches IA ordonnée.
- Exportez en direct **Mermaid `flowchart LR` / `TD`**, importez un diagramme existant (**Fusionner** ou **Remplacer**) et compilez le tout dans `compiled_blueprint.md`.
- **Bouclier Système (`🟢`) :** Protège explicitement les composants fonctionnels dans le pack compilé.

<p align="center">
  <img src="../assets/demo-canvas-mermaid.gif" alt="Main Canvas and Live Mermaid Sync" width="820" />
</p>

### 3. Obsidian Freeplan Bidirectionnel (`.canvas` & `.md`)
- Ouvrez et éditez les fichiers **JSON Canvas 1.0** de votre coffre local en préservant tous les champs Obsidian (`color`, `subpath`, `fromEnd`, `toEnd`).
- Sauvegardes atomiques (`tmp` + `rename`) et détection de conflits `mtime`/`sha256` (`409 Conflict`).
- **Historique intégré (Annuler / Rétablir / Restauration d’instantané)** en un clic.
- Éditeur Markdown intégré (**Édition / Partagé / Aperçu**) et gestes tactiles complets sur mobile.

### 4. IA Locale (Ollama) & Antigravity CLI
- **Mode Plan (Lecture seule + Vision) :** Résume localement les images du canevas via Ollama (`qwen2.5vl:7b`) et vérifie la logique sans modifier vos fichiers.
- **Mode Génération (JSON structuré) :** Utilise un schéma JSON (`qwen2.5-coder:7b`, `qwen3:1.7b`, `qwen3:8b`, `deepseek-r1:8b`) ou `agy` CLI pour créer/relier des cartes et mettre à jour vos notes `.md`.
- Personnalisez chaque modèle dans les fichiers Markdown du dossier `skills/`.

<p align="center">
  <img src="../assets/demo-obsidian-ai.gif" alt="Obsidian Freeplan and Local AI" width="820" />
</p>

### 5. Recherche Globale & CRUD (`Ctrl+K` / `/`)
- Recherchez à la fois dans le **Canevas Principal** et **Freeplan (Obsidian)** depuis un seul tiroir.
- Filtrez par statut, éditez en ligne, supprimez des éléments ou centrez la vue sur un nœud.

### 6. Sélecteur de Langue d’Interface (Alphabet Latin)
- Changez l’interface principale (barre supérieure, panneaux latéraux, Hub Grille et boutons clés) entre **English (US)**, **Türkçe**, **Español**, **Deutsch**, **Français**, **Português** et **Italiano**. Certaines fenêtres avancées et tout le code source restent en **Native US English**.

---

## Périmètre Actuel & Limites

Pour être totalement clair sur ce que Greepless fait (et ne fait pas) aujourd’hui :

- **Analyse statique légère (pas un compilateur/LSP complet) :** **Scan Codebase** (`GET /api/scan-codebase`) et **Open Project** analysent vos fichiers réels JS/TS (`require`/`import`/`export ... from`), HTML `<script>`, Python `import`, C/C++ `#include`, Kotlin/Java `import` et routes `/api/`, signalent les dérives (`POST /api/drift`) et préservent votre Bouclier Système. Go/Rust, imports dynamiques et alias `@/` ne sont pas encore pris en charge.
- **Démarrage `0ms` sans friction :** Le splash animé `Gr` est désactivé par défaut (clic sur le logo ou `?splash=1`).
- **L’aperçu GitHub Pages est en lecture seule :** Il permet d’essayer l’interface dans le navigateur. Enregistrer sur disque ou utiliser Ollama en local nécessite de lancer `node server.js`.
- **Projet en phase initiale :** Développé principalement sous Windows + Node.js 18+ ; macOS et Linux n’ont pas encore été largement testés.

---

## Démarrage Rapide

Nécessite **Node.js 18+** (aucun `npm install`).

```bash
# Lancer en local (par défaut : http://127.0.0.1:4173)
node BlueprintUMLDiagram/server.js

# Cibler un dossier projet, un port ou un nom précis
node BlueprintUMLDiagram/server.js --root ./mon-projet --port 4173 --name "MonProjet"

# Optionnel : rendre accessible sur le réseau local (LAN)
node BlueprintUMLDiagram/server.js --lan
```

Ouvrez **`http://localhost:4173/`** dans votre navigateur.

### Variables d’Environnement (Optionnelles)

| Variable | Défaut | Rôle |
| :--- | :--- | :--- |
| `PORT` | `4173` | Port du serveur HTTP |
| `HOST` | `127.0.0.1` | Adresse d’écoute (`--lan` ou `0.0.0.0` pour le LAN) |
| `OBSIDIAN_VAULT_ROOT` | `~/Documents/obsidian` | Chemin du coffre Obsidian par défaut |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Point de terminaison Ollama (localhost uniquement pour la sécurité SSRF) |
| `AGY_CLI_PATH` | Automatique (`agy`) | Chemin personnalisé vers la CLI Antigravity |

---

## Raccourcis Clavier

Les raccourcis à une touche se mettent en pause automatiquement lors de la saisie dans un champ de texte.

| Raccourci | Action |
| :--- | :--- |
| `Ctrl+K` / `/` | Ouvrir ou fermer la Recherche Globale & CRUD |
| `Ctrl+S` | Enregistrer le Blueprint ou `.canvas` / `.md` courant |
| `U` / `L` / `R` / `B` | Afficher ou masquer les panneaux Haut / Gauche / Droite / Bas |
| `F` | Mode Zen ou Ajuster la vue dans Freeplan |
| `O` / `Double-clic` | Ouvrir le module ou nœud sélectionné en fenêtre flottante |
| `I` | Activer le filtre E/S uniquement sur le Canevas Principal |
| `C` | Ouvrir ou fermer le panneau Zone & Commentaire (`P0–P3`) |
| `Flèches` / `1–9` | Naviguer entre les nœuds ou modules |
| `Clic droit` | Ouvrir le menu contextuel |
| `Esc` | Fermer le panneau/menu, passer l’intro ou effacer la sélection |

---

## Sécurité & Confidentialité

- **Localhost par défaut :** Écoute uniquement sur `127.0.0.1` sauf si `--lan` ou `--host` est fourni.
- **Pas de CORS ouvert (`*`) :** Réponses same-origin uniquement avec `X-Content-Type-Options: nosniff`.
- **Protection Path Traversal :** Valide les chemins réels du coffre et bloque `..`, octets nuls et `.obsidian/` (`403 Forbidden`).
- **Protection SSRF :** Les appels IA locaux n’autorisent que `127.0.0.1`, `localhost` ou `::1`.
- **`.gitignore` propre :** Les configurations locales, caches vision et pièces jointes sous `saves/blueprint/` sont ignorés par défaut.

---

## Lancer les Tests

```bash
node BlueprintUMLDiagram/tests/test_security_hardening_ic.js
node BlueprintUMLDiagram/tests/test_offline_icons_and_readme_ic.js
node BlueprintUMLDiagram/tests/test_code_graph_scanner_ic.js
node BlueprintUMLDiagram/tests/test_demo_shim_and_crud_ic.js
node BlueprintUMLDiagram/tests/test_standalone_studio.js
node BlueprintUMLDiagram/tests/test_order_pipeline_ic.js
node BlueprintUMLDiagram/tests/test_event_bus_ic.js
node BlueprintUMLDiagram/tests/obsidian-freeplan.test.js
node BlueprintUMLDiagram/tests/obsidian-ai-history.test.js
node BlueprintUMLDiagram/tests/test_doc_reader_ic.js
node BlueprintUMLDiagram/tests/learn_ic01_mermaid.js
node BlueprintUMLDiagram/tests/lesson00_config_rules.js
node -e "require('./BlueprintUMLDiagram/engine/obsidian-vault-store').selfTest()"
node -e "require('./BlueprintUMLDiagram/engine/obsidian-canvas-codec').selfTest()"
```

---

## Structure du Projet

```text
BlueprintUMLDiagram/
├── server.js                    # Serveur HTTP Node.js sans dépendance & routeur API
├── index.html                   # Interface IDE monopage
├── config.js                    # Couches, priorités et modèles de départ
├── assets/                      # Logo vectoriel SVG (greepless-logo.svg)
├── docs/                        # READMEs localisés en alphabet latin
├── engine/                      # Parseurs, stockage coffre, codec canvas, IA & vision
├── ui/                          # Thème sombre, Hub Grille, Freeplan, Recherche/CRUD, Splash, i18n
├── skills/                      # Prompts de compétences modifiables par modèle (.md)
├── infra/queue/                 # Bus d’événements, ACL, politiques & validateur
├── saves/                       # État initial (caches locaux ignorés par git)
└── tests/                       # Suites de tests unitaires et E2E déterministes
```
