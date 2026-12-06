<p align="center">
  <img src="../assets/greepless-logo.svg" alt="Greepless Blueprint Logo" width="96" height="96" />
</p>

<h1 align="center">Greepless · BlueprintUMLDiagram</h1>

<p align="center"><em>Deja de buscar a ciegas. Mira la arquitectura.</em></p>

> **Idiomas (Alfabeto Latino):** [English (US)](../README.md) | [Türkçe](README.tr.md) | **Español** | [Deutsch](README.de.md) | [Français](README.fr.md) | [Português](README.pt.md) | [Italiano](README.it.md)

**Greepless (`BlueprintUMLDiagram`)** es un estudio visual de arquitectura autocontenido que vive dentro de la carpeta de tu proyecto. Te permite vincular el árbol real de carpetas a nodos visuales, importar/exportar diagramas Mermaid y editar planes `.canvas` de Obsidian — sin paquetes `npm` ni pasos de compilación.

> **Nota honesta:** Todavía soy nuevo construyendo herramientas open-source y estoy aprendiendo sobre la marcha. Es un proyecto en etapa temprana, así que puede haber detalles por pulir, errores o funciones pendientes.

<p align="center">
  <img src="../assets/demo-intro-hub.gif" alt="Greepless Intro Animation" width="820" />
</p>

---

## ¿Por qué Greepless?

Cuando un proyecto crece, cuesta recordar qué archivo conecta con qué servicio, qué partes ya son estables y qué falta por construir. Con Greepless puedes:

- Copiar una sola carpeta (`BlueprintUMLDiagram/`) en cualquier repositorio y abrirla con Node.js.
- Mapear tu sistema por capas claras (`UI`, `API`, `Core`, `Middleware`, `Data`, `Test/Infra`).
- Proteger módulos estables con el **Escudo del Sistema** para que las herramientas de IA solo modifiquen lo que pidas.
- Sincronizar en ambos sentidos con archivos **`.canvas` y `.md` de Obsidian** sin perder metadatos.
- Usar **modelos de IA locales (Ollama)** o el **CLI local de Antigravity (`agy`)** para revisar planes o actualizar el lienzo.

---

## Módulos Principales

### 1. Centro Grid de 12 Módulos y Ventanas Flotantes
- Cambia entre el **Centro Grid** (vista general de 12 herramientas) y el **Lienzo Principal**.
- Oculta o muestra los 4 paneles (`Arriba [U]`, `Izquierda [L]`, `Derecha [R]`, `Abajo [B]`) o activa el **Modo Zen (`[F]`)**.
- Haz doble clic en cualquier tarjeta o pulsa `[O]` para abrirla en una **ventana flotante** redimensionable.
- Incluye una animación breve `Gr` al iniciar y al cambiar de vista (pulsa `Esc` para omitir o haz clic en el logo superior izquierdo para repetirla).

### 2. Lienzo Principal y Mermaid Bidireccional
- Arrastra nodos, conecta cables, haz zoom sobre el cursor y abre el menú contextual con clic derecho.
- Filtra por capa o pulsa `[I]` (**Solo E/S**) para ver únicamente las entradas y salidas directas del nodo seleccionado.
- Dibuja cuadros de **Área y Comentario (`[C]`)** con prioridades `P0–P3` para organizar una cola de tareas para IA.
- Exporta **Mermaid `flowchart LR` / `TD`** en tiempo real, importa diagramas existentes (**Combinar** o **Reemplazar**) y compila todo en `compiled_blueprint.md`.
- **Escudo del Sistema (`🟢`):** Marca componentes estables como protegidos dentro del paquete compilado.

<p align="center">
  <img src="../assets/demo-canvas-mermaid.gif" alt="Main Canvas and Live Mermaid Sync" width="820" />
</p>

### 3. Obsidian Freeplan Bidireccional (`.canvas` y `.md`)
- Abre y edita archivos **JSON Canvas 1.0** desde tu bóveda local conservando todos los campos propios de Obsidian (`color`, `subpath`, `fromEnd`, `toEnd`).
- Guardado atómico (`tmp` + `rename`) y detección de conflictos `mtime`/`sha256` (`409 Conflict`).
- **Historial con Deshacer / Rehacer y Restauración de instantáneas** en un clic.
- Editor Markdown integrado (**Editar / Dividido / Vista previa**) y soporte táctil móvil completo.

### 4. IA Local (Ollama) y Antigravity CLI
- **Modo Plan (Solo lectura + Visión):** Resume imágenes del lienzo localmente con Ollama (`qwen2.5vl:7b`) y audita la arquitectura sin tocar archivos.
- **Modo Construcción (JSON estructurado):** Usa salida JSON Schema (`qwen2.5-coder:7b`, `qwen3:1.7b`, `qwen3:8b`, `deepseek-r1:8b`) o `agy` CLI para crear tarjetas, conectar nodos y editar notas `.md`.
- Personaliza cada modelo editando los archivos Markdown en `skills/`.

<p align="center">
  <img src="../assets/demo-obsidian-ai.gif" alt="Obsidian Freeplan and Local AI" width="820" />
</p>

### 5. Búsqueda Global y CRUD (`Ctrl+K` / `/`)
- Busca simultáneamente en el **Lienzo Principal** y en **Freeplan (Obsidian)** desde un solo panel.
- Filtra por estado, edita en línea, elimina elementos o salta directo al nodo.

### 6. Selector de Idioma de Interfaz (Alfabeto Latino)
- Cambia la interfaz principal (barra superior, paneles laterales, Centro Grid y botones clave) entre **English (US)**, **Türkçe**, **Español**, **Deutsch**, **Français**, **Português** e **Italiano**. Algunos modales secundarios y todo el código fuente permanecen en **Native US English**.

---

## Alcance Actual y Limitaciones

Para ser totalmente transparentes sobre lo que Greepless hace (y no hace) hoy:

- **Sin análisis automático AST de código a UML:** Explora tu árbol de archivos real para vincular ficheros manualmente a nodos, importar Mermaid o editar `.canvas` de Obsidian; todavía no genera UML automáticamente desde el código fuente.
- **La vista previa en GitHub Pages es solo lectura:** Sirve para probar la interfaz en el navegador. Guardar cambios en disco o usar Ollama local requiere ejecutar `node server.js` en tu equipo.
- **Proyecto en fase temprana:** Desarrollado principalmente en Windows + Node.js 18+; aún falta más prueba en macOS y Linux y pueden existir bordes por pulir.

---

## Inicio Rápido

Requiere **Node.js 18+** (sin `npm install`).

```bash
# Iniciar en localhost (por defecto: http://127.0.0.1:4173)
node BlueprintUMLDiagram/server.js

# Indicar proyecto, puerto o nombre personalizado
node BlueprintUMLDiagram/server.js --root ./mi-proyecto --port 4173 --name "MiProyecto"

# Opcional: exponer en la red local (LAN)
node BlueprintUMLDiagram/server.js --lan
```

Abre **`http://localhost:4173/`** en tu navegador.

### Variables de Entorno (Opcionales)

| Variable | Valor por defecto | Descripción |
| :--- | :--- | :--- |
| `PORT` | `4173` | Puerto del servidor HTTP |
| `HOST` | `127.0.0.1` | Dirección de enlace (`--lan` o `0.0.0.0` para LAN) |
| `OBSIDIAN_VAULT_ROOT` | `~/Documents/obsidian` | Ruta de la bóveda de Obsidian |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Endpoint local de Ollama (solo localhost por seguridad SSRF) |
| `AGY_CLI_PATH` | Automático (`agy`) | Ruta personalizada al binario Antigravity CLI |

---

## Atajos de Teclado

Los atajos de una sola tecla se pausan automáticamente al escribir en campos de texto.

| Atajo | Acción |
| :--- | :--- |
| `Ctrl+K` / `/` | Abrir o cerrar Búsqueda Global y CRUD |
| `Ctrl+S` | Guardar el Blueprint o `.canvas` / `.md` actual |
| `U` / `L` / `R` / `B` | Mostrar u ocultar paneles Superior / Izquierdo / Derecho / Inferior |
| `F` | Activar Modo Zen o Ajustar Vista en Freeplan |
| `O` / `Doble clic` | Abrir el módulo o nodo seleccionado en ventana flotante |
| `I` | Activar filtro Solo E/S en el Lienzo Principal |
| `C` | Abrir panel de Área y Comentario (`P0–P3`) |
| `Flechas` / `1–9` | Navegar entre nodos o módulos |
| `Clic derecho` | Abrir menú contextual |
| `Esc` | Cerrar menú/panel, omitir intro o limpiar selección |

---

## Seguridad y Privacidad

- **Localhost por defecto:** Solo escucha en `127.0.0.1` salvo que uses `--lan` o `--host`.
- **Sin CORS abierto (`*`):** Respuestas solo del mismo origen con `X-Content-Type-Options: nosniff`.
- **Protección contra path traversal:** Valida rutas reales de Obsidian y bloquea `..`, bytes nulos y `.obsidian/` (`403 Forbidden`).
- **Protección SSRF:** Las peticiones a IA local solo permiten `127.0.0.1`, `localhost` o `::1`.
- **`.gitignore` seguro:** Excluye configuraciones locales, cachés de visión y adjuntos en `saves/blueprint/`.

---

## Ejecutar Pruebas

```bash
node BlueprintUMLDiagram/tests/test_standalone_studio.js
node BlueprintUMLDiagram/tests/obsidian-freeplan.test.js
node BlueprintUMLDiagram/tests/obsidian-ai-history.test.js
node BlueprintUMLDiagram/tests/test_doc_reader_ic.js
node BlueprintUMLDiagram/tests/learn_ic01_mermaid.js
node BlueprintUMLDiagram/tests/lesson00_config_rules.js
node -e "require('./BlueprintUMLDiagram/engine/obsidian-vault-store').selfTest()"
node -e "require('./BlueprintUMLDiagram/engine/obsidian-canvas-codec').selfTest()"
```

---

## Estructura del Proyecto

```text
BlueprintUMLDiagram/
├── server.js                    # Servidor HTTP Node.js sin dependencias y router API
├── index.html                   # Interfaz IDE de una sola página
├── config.js                    # Capas, prioridades y plantillas iniciales
├── assets/                      # Logo vectorial SVG (greepless-logo.svg)
├── docs/                        # Documentación localizada en alfabeto latino
├── engine/                      # Parsers, almacén de bóveda, codec canvas, IA y visión
├── ui/                          # Tema oscuro, Grid Hub, Freeplan, Búsqueda/CRUD, Splash, i18n
├── skills/                      # Prompts de habilidades editables por modelo (.md)
├── infra/queue/                 # Bus de eventos, ACL, políticas y validador
├── saves/                       # Estado inicial (cachés locales ignorados por git)
└── tests/                       # Pruebas unitarias y E2E deterministas
```
