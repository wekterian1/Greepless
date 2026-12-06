<p align="center">
  <img src="../assets/greepless-logo.svg" alt="Greepless Blueprint Logo" width="96" height="96" />
</p>

<h1 align="center">Greepless · BlueprintUMLDiagram</h1>

<p align="center"><em>Pare de procurar às cegas. Veja a arquitetura.</em></p>

<p align="center">
  <a href="https://wekterian1.github.io/Greepless/"><strong>▶ Testar Prévia Interativa (GitHub Pages · Somente Leitura)</strong></a>
</p>

> **Idiomas (Alfabeto Latino):** [English (US)](../README.md) | [Türkçe](README.tr.md) | [Español](README.es.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | **Português** | [Italiano](README.it.md)

**Greepless (`BlueprintUMLDiagram`)** é um estúdio visual de arquitetura autônomo que vive dentro da pasta do seu projeto. Clique em **Scan Codebase** ou **Open Project** para extrair imports reais e rotas `/api/` direto do disco, detectar desvios (**Drift**), proteger módulos estáveis com o **Escudo do Sistema** e editar planos Mermaid/Obsidian — sem pacotes `npm` e sem etapa de build.

> **Nota honesta:** Ainda sou novo na criação de ferramentas open-source e estou aprendendo no processo. Este é um projeto em estágio inicial, então pode haver arestas, bugs ou recursos faltando.

<p align="center">
  <img src="../assets/demo-intro-hub.gif" alt="Greepless Intro Animation" width="820" />
</p>

---

## Por que Greepless?

Quando um projeto cresce, fica difícil lembrar qual arquivo conversa com qual serviço, o que já está estável e o que falta construir. Com o Greepless você pode:

- Colocar uma única pasta (`BlueprintUMLDiagram/`) em qualquer repositório e iniciar com Node.js.
- Mapear seu sistema em camadas claras (`UI`, `API`, `Core`, `Middleware`, `Data`, `Test/Infra`).
- Proteger módulos estáveis com o **Escudo do Sistema** para que ferramentas de IA mexam apenas no que você pedir.
- Sincronizar nos dois sentidos com arquivos **`.canvas` e `.md` do Obsidian** sem perder metadados.
- Rodar **modelos de IA locais (Ollama)** ou o **CLI local Antigravity (`agy`)** para revisar planos ou atualizar a tela.

---

## Módulos Principais

### 1. Hub Grade de 12 Módulos e Janelas Flutuantes
- Alterne entre o **Hub Grade** (visão geral com 12 cartões) e a **Tela Principal**.
- Recolha qualquer lado do espaço de trabalho com a barra de 4 painéis (`Topo [U]`, `Esquerda [L]`, `Direita [R]`, `Inferior [B]`) ou ative o **Modo Zen (`[F]`)**.
- Dê clique duplo em qualquer cartão ou pressione `[O]` para abrir em uma **janela flutuante** redimensionável.
- Inclui animação opcional `Gr` na abertura e transições de tela (desativada por padrão para abertura em `0ms`; clique no logo superior esquerdo ou use `?splash=1` para reproduzir).

### 2. Tela Principal e Mermaid Bidirecional
- Arraste nós, conecte fios, dê zoom no cursor e use o botão direito para ações rápidas.
- Filtre por camada ou pressione `[I]` (**Somente E/S**) para isolar entradas e saídas diretas do nó selecionado.
- Desenhe caixas de **Área e Comentário (`[C]`)** com prioridades `P0–P3` para montar uma fila de tarefas para IA.
- Exporte **Mermaid `flowchart LR` / `TD`** ao vivo, importe diagramas existentes (**Mesclar** ou **Substituir**) e compile tudo em `compiled_blueprint.md`.
- **Escudo do Sistema (`🟢`):** Marca componentes estáveis como protegidos no pacote compilado.

<p align="center">
  <img src="../assets/demo-canvas-mermaid.gif" alt="Main Canvas and Live Mermaid Sync" width="820" />
</p>

### 3. Obsidian Freeplan Bidirecional (`.canvas` e `.md`)
- Abra e edite arquivos **JSON Canvas 1.0** do seu cofre local preservando todos os campos do Obsidian (`color`, `subpath`, `fromEnd`, `toEnd`).
- Salvamento atômico (`tmp` + `rename`) e detecção de conflitos `mtime`/`sha256` (`409 Conflict`).
- **Histórico com Desfazer / Refazer e Restauração de snapshots** em um clique.
- Editor Markdown integrado (**Editar / Dividido / Prévia**) e gestos táteis completos em dispositivos móveis.

### 4. IA Local (Ollama) e Antigravity CLI
- **Modo Planejar (Somente leitura + Visão):** Resume imagens da tela localmente com Ollama (`qwen2.5vl:7b`) e revisa a arquitetura sem alterar arquivos.
- **Modo Construir (JSON estruturado):** Usa saída JSON Schema (`qwen2.5-coder:7b`, `qwen3:1.7b`, `qwen3:8b`, `deepseek-r1:8b`) ou `agy` CLI para criar/conectar cartões e atualizar notas `.md`.
- Personalize cada modelo editando os arquivos Markdown em `skills/`.

<p align="center">
  <img src="../assets/demo-obsidian-ai.gif" alt="Obsidian Freeplan and Local AI" width="820" />
</p>

### 5. Busca Global e CRUD (`Ctrl+K` / `/`)
- Pesquise na **Tela Principal** e no **Freeplan (Obsidian)** em um único painel.
- Filtre por status, edite em linha, exclua itens ou salte direto para o nó.

### 6. Seletor de Idioma da Interface (Alfabeto Latino)
- Troque a interface principal (barra superior, painéis laterais, Hub Grade e botões principais) entre **English (US)**, **Türkçe**, **Español**, **Deutsch**, **Français**, **Português** e **Italiano**. Alguns modais avançados e todo o código-fonte permanecem em **Native US English**.

---

## Escopo Atual e Limitações

Para deixar totalmente claro o que o Greepless faz (e não faz) hoje:

- **Análise estática leve (não é um compilador/LSP completo):** **Scan Codebase** (`GET /api/scan-codebase`) e **Open Project** analisam arquivos reais JS/TS (`require`/`import`/`export ... from`), HTML `<script>`, Python `import`, C/C++ `#include`, Kotlin/Java `import` e rotas `/api/`, apontam desvios (`POST /api/drift`) e mantêm o Escudo do Sistema. Go/Rust, imports dinâmicos e aliases `@/` ainda não são suportados.
- **Início sem atrito (`0ms`):** O splash animado `Gr` vem desativado por padrão (clique no logo ou use `?splash=1`).
- **A prévia no GitHub Pages é somente leitura:** Serve para experimentar a interface no navegador. Salvar arquivos ou usar Ollama local requer rodar `node server.js` localmente.
- **Projeto em início de jornada:** Desenvolvido principalmente no Windows + Node.js 18+; macOS e Linux ainda precisam de mais testes.

---

## Início Rápido

Requer **Node.js 18+** (sem `npm install`).

```bash
# Iniciar localmente (padrão: http://127.0.0.1:4173)
node BlueprintUMLDiagram/server.js

# Definir pasta do projeto, porta ou nome personalizado
node BlueprintUMLDiagram/server.js --root ./meu-projeto --port 4173 --name "MeuProjeto"

# Opcional: expor na rede local (LAN)
node BlueprintUMLDiagram/server.js --lan
```

Abra **`http://localhost:4173/`** no navegador.

### Variáveis de Ambiente (Opcionais)

| Variável | Padrão | Finalidade |
| :--- | :--- | :--- |
| `PORT` | `4173` | Porta do servidor HTTP |
| `HOST` | `127.0.0.1` | Endereço de escuta (`--lan` ou `0.0.0.0` para LAN) |
| `OBSIDIAN_VAULT_ROOT` | `~/Documents/obsidian` | Caminho padrão do cofre Obsidian |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Endpoint local do Ollama (apenas localhost por proteção SSRF) |
| `AGY_CLI_PATH` | Automático (`agy`) | Caminho personalizado para o binário Antigravity CLI |

---

## Atalhos de Teclado

Atalhos de uma tecla pausam automaticamente enquanto você digita em campos de texto.

| Atalho | Ação |
| :--- | :--- |
| `Ctrl+K` / `/` | Abrir ou fechar Busca Global e CRUD |
| `Ctrl+S` | Salvar o Blueprint ou `.canvas` / `.md` atual |
| `U` / `L` / `R` / `B` | Mostrar ou ocultar painéis Topo / Esquerda / Direita / Inferior |
| `F` | Modo Zen ou Ajustar Visualização no Freeplan |
| `O` / `Clique duplo` | Abrir módulo ou nó selecionado em janela flutuante |
| `I` | Ativar filtro Somente E/S na Tela Principal |
| `C` | Abrir ou fechar o painel Área e Comentário (`P0–P3`) |
| `Setas` / `1–9` | Navegar entre nós ou módulos |
| `Botão direito` | Abrir menu contextual |
| `Esc` | Fechar painel/menu, pular intro ou limpar seleção |

---

## Segurança e Privacidade

- **Localhost por padrão:** Escuta apenas em `127.0.0.1`, a menos que `--lan` ou `--host` seja informado.
- **Sem CORS aberto (`*`):** Respostas apenas da mesma origem com `X-Content-Type-Options: nosniff`.
- **Proteção contra path traversal:** Valida caminhos reais do cofre e bloqueia `..`, bytes nulos e `.obsidian/` (`403 Forbidden`).
- **Proteção SSRF:** Chamadas de IA local permitem apenas `127.0.0.1`, `localhost` ou `::1`.
- **`.gitignore` limpo:** Configurações locais, caches de visão e anexos em `saves/blueprint/` ficam fora do Git.

---

## Executar Testes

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

## Estrutura do Projeto

```text
BlueprintUMLDiagram/
├── server.js                    # Servidor HTTP Node.js sem dependências e roteador API
├── index.html                   # Interface IDE de página única
├── config.js                    # Camadas, prioridades e modelos iniciais
├── assets/                      # Logo vetorial SVG (greepless-logo.svg)
├── docs/                        # READMEs localizados em alfabeto latino
├── engine/                      # Parsers, armazenamento do cofre, codec canvas, IA e visão
├── ui/                          # Tema escuro, Hub Grade, Freeplan, Busca/CRUD, Splash, i18n
├── skills/                      # Prompts de habilidades editáveis por modelo (.md)
├── infra/queue/                 # Barramento de eventos, ACL, políticas e validador
├── saves/                       # Estado inicial (caches locais no .gitignore)
└── tests/                       # Testes unitários e E2E determinísticos
```
