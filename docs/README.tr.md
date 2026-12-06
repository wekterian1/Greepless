<p align="center">
  <img src="../assets/greepless-logo.svg" alt="Greepless Blueprint Logo" width="96" height="96" />
</p>

<h1 align="center">Greepless · BlueprintUMLDiagram</h1>

<p align="center"><em>Kod içinde kaybolma. Mimariyi tek ekranda gör.</em></p>

<p align="center">
  <a href="https://wekterian1.github.io/Greepless/"><strong>▶ Etkileşimli Arayüz Önizlemesini Dene (GitHub Pages · Salt Okunur)</strong></a>
</p>

> **Diller (Latin Alfabesi):** [English (US)](../README.md) | **Türkçe** | [Español](README.es.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | [Português](README.pt.md) | [Italiano](README.it.md)

**Greepless (`BlueprintUMLDiagram`)**, doğrudan projenizin klasörüne bırakıp çalıştırabileceğiniz bağımsız bir görsel mimari stüdyosudur. **Scan Codebase** ile diskteki gerçek `import`/`require`/`<script>` ve `/api/` bağlantılarını tarar, kod-diyagram sapmasını (**Drift**) tespit eder, çalışan modülleri **Sistem Kalkanı** ile korur ve Mermaid/Obsidian planlarını yönetir — `npm install` veya derleme (build) adımı gerektirmez.

> **Dürüst Not:** Açık kaynak geliştirici araçları geliştirme konusunda hâlâ yeniyim ve öğrenerek ilerliyorum. Bu proje henüz erken aşamada; dolayısıyla eksikler, hatalar veya pürüzler olabilir.

<p align="center">
  <img src="../assets/demo-intro-hub.gif" alt="Greepless Intro Animation" width="820" />
</p>

---

## Neden Greepless?

Bir proje büyüdükçe hangi dosyanın hangi servise bağlı olduğunu, nelerin stabil çalıştığını ve sırada ne olduğunu takip etmek zorlaşır. Greepless ile:

- Tek bir klasörü (`BlueprintUMLDiagram/`) herhangi bir projeye ekleyip Node.js ile hemen açabilirsiniz.
- Sisteminizi net katmanlara (`UI`, `API`, `Core`, `Middleware`, `Data`, `Test/Infra`) ayırarak görselleştirebilirsiniz.
- **Çalışan Sistem Kalkanı** ile stabil modülleri işaretleyip yapay zekanın çalışan koda dokunmasını engelleyebilirsiniz.
- **Obsidian `.canvas` ve `.md` dosyalarıyla** veri kaybetmeden çift yönlü senkronize çalışabilirsiniz.
- **Yerel yapay zeka modelleri (Ollama)** veya yerel **Antigravity CLI (`agy`)** ile plan denetimi yapabilir ya da kanvas üretebilirsiniz.

---

## Temel Modüller

### 1. 12 Modüllü Grid Hub & Yüzer Pencereler
- Tüm araçları özetleyen **Grid Hub** ile **Ana Kanvas** arasında tek tıkla geçiş yapın.
- 4 yönlü panel çubuğu (`Üst [U]`, `Sol [L]`, `Sağ [R]`, `Alt [B]`) veya **Zen Modu (`[F]`)** ile çalışma alanını sadeleştirin.
- Herhangi bir modül kartına çift tıklayarak veya `[O]` tuşuyla sürüklenebilir, boyutlandırılabilir **yüzer pencere** açın.
- İsteğe bağlı `Gr` açılış animasyonu ve hızlı görünüm geçişleri içerir (`0ms` açılış için varsayılan olarak kapalıdır; sol üst logoya tıklayarak veya `?splash=1` ile oynatılabilir, `Esc` ile geçilebilir).

### 2. Ana Mimari Kanvas & Çift Yönlü Mermaid
- Sürükle-bırak düğümler, imleç odaklı yakınlaştırma/kaydırma ve sağ tık menüsüyle hızlı düzenleme yapın.
- Katman filtrelerini kullanın veya `[I]` (**Sadece G/Ç**) ile seçili düğümün yalnızca doğrudan giriş ve çıkışlarını görün.
- Kanvas üzerine `P0–P3` öncelikli **Alan & Yorum kutuları (`[C]`)** çizip sıralı bir AI görev kuyruğu oluşturun.
- Canlı **Mermaid `flowchart LR` / `TD`** kodu üretin, mevcut Mermaid diyagramlarını içe aktarın (**Birleştir** veya **Değiştir**) ve tek tıkla `compiled_blueprint.md` görev paketi derleyin.
- **Çalışan Sistem Kalkanı (`🟢`):** Çalışan bileşenleri koruma altına alarak derlenen görev paketinde bu alanlara dokunulmaması kuralını otomatik ekleyin.

<p align="center">
  <img src="../assets/demo-canvas-mermaid.gif" alt="Main Canvas and Live Mermaid Sync" width="820" />
</p>

### 3. Çift Yönlü Obsidian Freeplan (`.canvas` & `.md`)
- Yerel Obsidian kasanızdaki **JSON Canvas 1.0** dosyalarını tüm özel alanları (`color`, `subpath`, `fromEnd`, `toEnd`) koruyarak açın ve düzenleyin.
- Atomik kayıt (`tmp` + `rename`) ve `mtime`/`sha256` çakışma kontrolü (`409 Conflict`) ile veri kaybını önleyin.
- Yerleşik **Geri Al / Yinele / Anlık Görüntü Geçmişi** ile önceki herhangi bir kanvas durumuna tek tıkla dönün.
- Bağlı Markdown notlarını **Düzenle / Bölünmüş / Önizleme** modlarında düzenleyin; mobilde tek parmak kaydırma ve iki parmak yakınlaştırma desteklenir.

### 4. Yerel AI (Ollama) & Antigravity CLI
- **Plan Modu (Salt Okunur + Görsel Analiz):** Kanvastaki görselleri yerel Ollama (`qwen2.5vl:7b`) ile özetler ve dosyalara dokunmadan mantık/mimari incelemesi yapar.
- **Üretim Modu (Yapısal JSON):** JSON Schema desteğiyle (`qwen2.5-coder:7b`, `qwen3:1.7b`, `qwen3:8b`, `deepseek-r1:8b`) veya `agy` CLI ile kart ekler, bağlar, `.md` notları yazar ve Mermaid grafiğini günceller.
- `skills/` klasöründeki Markdown beceri dosyalarını düzenleyerek her modelin davranışını özelleştirebilirsiniz.

<p align="center">
  <img src="../assets/demo-obsidian-ai.gif" alt="Obsidian Freeplan and Local AI" width="820" />
</p>

### 5. Birleşik Arama & CRUD (`Ctrl+K` / `/`)
- Tek çekmeceden hem **Ana Kanvas** hem de **Freeplan (Obsidian)** üzerinde anında arama yapın.
- Duruma göre filtreleyin (`Working`, `Partial`, `Broken`, `Planned`), satır içi düzenleyin, silin veya seçili düğüme odaklanın.

### 6. Arayüz Dil Seçicisi (Latin Alfabesi)
- Ana arayüz öğelerini (üst menü, kenar çubukları, Grid Hub, temel butonlar ve arama kutuları) **English (US)**, **Türkçe**, **Español**, **Deutsch**, **Français**, **Português** ve **Italiano** dilleri arasında değiştirebilirsiniz. Bazı alt araç pencereleri ve tüm kaynak kod tabanı **Native US English** olarak kalır.

---

## Mevcut Kapsam & Sınırlar

Greepless'in bugün tam olarak ne yaptığını (ve ne yapmadığını) netleştirmek gerekirse:

- **Hafif statik tarama (tam derleyici/LSP değildir):** **Scan Codebase** (`GET /api/scan-codebase`) ve **Open Project** ile gerçek JS/TS `require`/`import`/`export ... from`, HTML `<script>`, Python `import`, C/C++ `#include`, Kotlin/Java `import` ve `/api/` çağrılarını tarar, kod-diyagram sapmasını (`POST /api/drift`) raporlar ve Çalışan Sistem Kalkanı durumlarınızı korur. Go/Rust, dinamik runtime import'lar veya `@/` alias'ları henüz desteklenmez.
- **Sıfır bekleme ile açılış:** `Gr` açılış animasyonu varsayılan olarak kapalıdır (0 ms açılış; isteğe bağlı sol üst logoya tıklayarak veya `?splash=1` ile oynatılabilir).
- **GitHub Pages önizlemesi salt okunurdur:** Çevrimiçi demo yalnızca arayüzü tarayıcıda deneyimlemek içindir. Diske kayıt, Obsidian senkronizasyonu ve yerel Ollama kullanımı için yerelde `node server.js` çalıştırılmalıdır.
- **Erken aşama araç:** Ağırlıklı olarak Windows + Node.js 18+ üzerinde geliştirildi; macOS ve Linux ortamlarında kapsamlı test edilmediği için ufak eksikler veya pürüzler bulunabilir.

---

## Hızlı Başlangıç

**Node.js 18+** gerektirir (`npm install` gerekmez).

```bash
# Yerel makinede başlat (varsayılan: http://127.0.0.1:4173)
node BlueprintUMLDiagram/server.js

# Özel proje klasörü, port veya ad ile başlat
node BlueprintUMLDiagram/server.js --root ./projem --port 4173 --name "Projem"

# İsteğe bağlı: yerel ağa (LAN) aç
node BlueprintUMLDiagram/server.js --lan
```

Tarayıcıda **`http://localhost:4173/`** adresini açın.

### Ortam Değişkenleri (İsteğe Bağlı)

| Değişken | Varsayılan | Açıklama |
| :--- | :--- | :--- |
| `PORT` | `4173` | HTTP sunucu portu |
| `HOST` | `127.0.0.1` | Dinleme adresi (LAN için `--lan` veya `0.0.0.0`) |
| `OBSIDIAN_VAULT_ROOT` | `~/Documents/obsidian` | Freeplan için varsayılan Obsidian Vault yolu |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Yerel Ollama adresi (SSRF güvenliği için sadece localhost) |
| `AGY_CLI_PATH` | Otomatik (`agy`) | Antigravity CLI için özel dosya yolu |

---

## Klavye Kısayolları

Metin kutularında (`<input>`, `<textarea>`, `<select>`) yazı yazarken tek tuşlu kısayollar otomatik duraklatılır.

| Kısayol | İşlev |
| :--- | :--- |
| `Ctrl+K` / `/` | Birleşik Arama & Genel CRUD çekmecesini aç/kapat |
| `Ctrl+S` | Mevcut Blueprint veya Obsidian `.canvas` / `.md` dosyasını kaydet |
| `U` / `L` / `R` / `B` | Üst / Sol / Sağ / Alt panelleri göster/gizle |
| `F` | Zen Modu (tüm panelleri gizle/göster) veya Freeplan'de sığdır |
| `O` / `Çift Tık` | Seçili modülü veya düğümü yüzer pencerede aç |
| `I` | Ana Kanvasta Sadece Giriş/Çıkış filtresini aç/kapat |
| `C` | Alan & Yorum (`P0–P3`) panelini aç/kapat |
| `Ok Tuşları` / `1–9` | Düğümler veya Grid Hub modülleri arasında gezin |
| `Sağ Tık` | Bağlam menüsünü aç (düğüm bağla, yorum ekle, bağlantıya atla) |
| `Esc` | Açık panel/menüyü kapat, açılışı geç veya seçimi temizle |

---

## Güvenlik & Gizlilik

- **Varsayılan Olarak Localhost:** `--lan` veya `--host` verilmedikçe yalnızca `127.0.0.1` üzerinde çalışır.
- **Wildcard CORS Yok:** API yanıtları yalnızca aynı kökenden (same-origin) erişilir ve `X-Content-Type-Options: nosniff` başlığı taşır.
- **Dizin Aşımı Koruması:** Obsidian Vault erişimi gerçek yolu doğrular; `..`, null byte ve `.obsidian/` iç dosyalarını engeller (`403 Forbidden`).
- **SSRF Koruması:** Yerel AI istekleri yalnızca `127.0.0.1`, `localhost` ve `::1` adreslerine izin verir.
- **Temiz `.gitignore`:** `saves/blueprint/` altındaki yerel kasa ayarları, önbellekler ve ekler otomatik olarak sürüm kontrolü dışında tutulur.

---

## Testleri Çalıştırma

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

## Proje Yapısı

```text
BlueprintUMLDiagram/
├── server.js                    # Bağımsız Node.js HTTP sunucusu ve API yönlendirici
├── index.html                   # Tek sayfalık IDE arayüzü
├── config.js                    # Katmanlar, öncelik seviyeleri ve başlangıç şablonları
├── assets/                      # Vektörel SVG logo (greepless-logo.svg)
├── docs/                        # Latin alfabesi yerel README dosyaları
├── engine/                      # Ayrıştırıcılar, kasa deposu, canvas codec, AI & görsel analiz
├── ui/                          # Koyu tema, Grid Hub, Freeplan, Arama/CRUD, Splash, i18n
├── skills/                      # Modele göre düzenlenebilir AI beceri dosyaları (.md)
├── infra/queue/                 # Event bus, ACL guard, politika ve doğrulayıcı
├── saves/                       # Başlangıç durum dosyası (yerel önbellekler gitignored)
└── tests/                       # Deterministik birim ve uçtan uca testler
```
