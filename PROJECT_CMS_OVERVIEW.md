# 3DTweets — technický přehled a Pages CMS

Tento přehled popisuje konfiguraci, která je právě v pracovním stromu repozitáře. Cesty a ukázky jsou převzaté ze zdrojových souborů; provozní časy ani chování externí aplikace Pages CMS, které repozitář nekonfiguruje, nejsou odhadovány.

## 1. Architektura a tech stack

Web je staticky generovaný pomocí Astro. Hlavní stack tvoří Astro (`^7.4.1`), Bulma (`^1.0.4`) se Sass, `astro-pagefind`, Astro RSS a sitemap integrace, Sharp a TypeScript (`^6.0.3`). Sätteri zpracovává matematický Markdown nativně a `rehype-katex` jej vykresluje; syntaxi `$...$` a `$$...$$` podporuje obdobně jako `remark-math`. Styly se sestavují z `src/assets/styles/main.scss`; Bulma se importuje po modulech přes Sass `@use` a projektové styly používají prefix `aw-`. Zvýrazňování syntaxe Astro je vypnuté. Konfigurace je v `astro.config.mjs`, balíčky v `package.json`.

### Mapa projektu

- `src/pages/` — EN stránky bez prefixu, české protějšky pod `cs/`, rozcestník `/tools/` a nástroje `/tools/heat-set-inserts/` a `/tools/pipe-clips/` (obě také pod `/cs/`); stránky nástrojů vykreslují lokalizovaný technický obsah.
- `src/content/` — Markdown články `blog/` a `blog-cs/`; dokumentace TweetONE v `tweetone/en/` a `tweetone/cs/`.
- `src/components/` — sdílené UI včetně `NavBar.astro`, `ThemeToggle.astro` a `LanguageSwitch.astro`; `tools/HeatSetInsertCalculator.astro` poskytuje ovládací panel, kreslicí kartu s řádkovou lištou orientace a integrovanou profilovou legendou, plus samostatné CAD/slicer tabulky; `tools/PipeClipCalculator.astro` vykresluje lokalizovaný konfigurátor a CAD viewport; `blog/` obsahuje komponent `BlogPostSlider.astro` pro karuzel nejnovějších článků s navigačními tečkami, filtr kategorií (`CategoryFilter.astro`), feed (`BlogNewsFeed.astro`), galerii a autorský řádek `AuthorByline.astro`, `seo/` strukturovaná data.
- `src/layouts/BaseLayout.astro` — společný HTML dokument, metadata, hlavička, patička, Pagefind oblast, JSON-LD a volitelný produkční Cloudflare Web Analytics beacon.
- `src/assets/styles/main.scss` — Bulma importy, globální typografie, responzivní styly a theme-aware `--aw-*` tokeny; `src/assets/models/` obsahuje zdrojové modelové obrázky a `src/assets/team/` avatary `vaclav-avatar.webp`, `Tweet219.webp` a `3dtweetTeam.webp`.
- `src/i18n/` — slovník `ui.ts` a mapování URL v `utils.ts`.
- `src/data/` — údaje webu, služeb, cen, týmu, referencí, autorské profily v `authors.ts`, rozměrová data a konstrukční výpočty `heatSetInserts.ts` a `pipeClips.ts`, plus lokalizovaná CSV materiálů.
- `src/scripts/heat-set-calculator.ts` — inicializace kalkulačky po `astro:page-load`, synchronizace ovládání/SVG a sdílitelných parametrů URL; `pipe-clip-calculator.ts` spravuje Three.js scénu a `cad-worker.ts` vytváří B-Rep exporty mimo hlavní vlákno.
- `src/utils/` a `scripts/` — pomocné funkce pro obsah, Markdown, CAD validaci (`cadValidator.ts`) a optimalizaci obrázků.
- `tests/` — Node testy autorů, transformací Markdown tabulek a YouTube odkazů, vyhledávacího našeptávače, konstrukčních výpočtů otvoru pro vložky i klipy a validace CAD exportů.
- `.github/workflows/` — produkční build/deploy a optimalizace nahraných modelových obrázků.
- `public/` — přímo kopírované statické soubory včetně `robots.txt`, `llms.txt`, ikon, OG obrázku a `_headers`.

### Motiv a lokalizace

Astro i sitemap používají `en` jako výchozí jazyk bez prefixu a `cs` s prefixem `/cs/`. UI texty jsou ve slovníku `src/i18n/ui.ts`. `localeSwitchUrl()` v `src/i18n/utils.ts` zachová cestu jen pro známé lokalizované routy; u ostatních přepne na úvodní stránku cílového jazyka.

`BaseLayout.astro` nastaví `data-theme` ještě před prvním vykreslením: použije uloženou volbu `theme` z `localStorage`, jinak systémové `prefers-color-scheme` (bez preference je výchozí světlý motiv). `ThemeToggle.astro` přepíná a ukládá motiv a znovu jej synchronizuje po `astro:page-load`. Základní barvy motivů vycházejí ze sdílených CSS proměnných; jazyková pilulka má vlastní barvy a stíny pro oba motivy.

`NavBar.astro` čte hlavní odkazy z `ui.ts`, nyní včetně Tools / Nástroje; na desktopu je nový odkaz součástí navigačního menu a pod 1024 px zůstává v hamburger menu, takže nemění pevné rozměry mobilního `.navbar-brand`. Pod 1024 px jsou za logem a vyhledáváním trvale viditelné přepínač motivu, jazykový přepínač a hamburger v tomto pořadí; na desktopu jsou přepínače za CTA tlačítkem v navigaci. `ThemeToggle.astro` vykresluje tlačítka `[data-theme-toggle]` bez pevných ID. `LanguageSwitch.astro` obsahuje neklikací popisky EN/CZ a odkaz `.aw-lang-pill` s glóbem pro EN nebo českou vlajkou pro CS; mobilní a desktopový `clipPath` mají různá ID.

### Hlavní routy a integrace

EN routy zahrnují `/`, `/about/`, `/services/`, `/tools/`, `/tools/heat-set-inserts/`, `/tools/pipe-clips/`, `/tweetone/`, `/contact/`, `/blog/`, `/blog/<slug>/` a `/search/`; lokalizované varianty nástrojů jsou `/cs/tools/`, `/cs/tools/heat-set-inserts/` a `/cs/tools/pipe-clips/`, ostatní české verze pod `/cs/`. Přepínač jazyka zachová cestu nástrojů díky allowlistu v `src/i18n/utils.ts`. K dispozici jsou také `/rss.xml` a `/cs/rss.xml`. `404.astro` a `cs/404.astro` dodávají vlastní stránky nenalezené adresy. Sitemap generuje `@astrojs/sitemap`; `public/robots.txt` a `public/llms.txt` jsou statické soubory, nikoli Astro routy.

Asistent otvorů na obou stránkách používá katalog 12 metrických a 14 palcových vložek podle příručky CNC Kitchen a deset lokalizovaných konstrukčních archetypů. Šířka hlavního technického SVG zůstává pevná a nezávislá na závitu; výška vložky i řezu se řídí třídou profilu `short`, `standard` nebo `tall`. Výkres má vlastní flex hlavičku s ovladačem orientace nad SVG plátnem, zobrazuje skutečné hodnoty D1 a délky L v aktivních jednotkách a používá centrovanou šipku s rozšířeným hrotem. Profilová poznámka pod SVG zobrazuje výhody a omezení bez rozbalovacího ovladače. Vedle kreslicí karty jsou samostatné CAD a slicer/montážní tabulky v kompaktním sloupci; doporučení orientace zabírá šířku obou sloupců a mění se spolu s úhlem. Lokalizované obsahové karty pro délku vložky a metodiku následují pod kalkulátorem na obou jazykových stránkách; změněné hodnoty se krátce zvýrazní.

Generátor nacvakávacích klipů používá `pipeClips.ts` pro bezpečnou normalizaci vstupů, sdílené URL a odvození geometrie podle průměru, uložení a materiálu. Vstupy i výsledné kóty lze zobrazit v mm nebo palcích; výpočty a STEP/STL export zůstávají v milimetrech. Přepínač jednotek je u parametrů trubky a palcový režim nabízí zlomkové rychlé předvolby. Montážní systém nabízí osm variant: spodní blok, boční příruby, uchycení do V-slot/T-slot profilu, háček Skådis, svorku na hranu, tunel pro stahovací pásku, plochou podložku VHB a kapsu pro magnet. Každá varianta má vlastní lokalizované ovládání; normalizace zajišťuje minimální šířku klipu 6 mm a nejméně 2mm stěny kolem otvorů a kapes. Profily se spojují s C-klipem a používají zaoblené profily R2,5 mm; boční háky mají zesílené kořeny z kruhových výztuh R2,5 mm, které nezužují mezeru pro desku. Orientace tisku je uzamčená naplocho: profil leží v rovině XY a šířka modelu začíná na Z=0. Replicad/OpenCascade worker vytváří přesnou společnou geometrii pro náhled i export; `cadValidator.ts` před stažením ověřuje strukturu STEP, uzavřenost STL a umístění modelu od Z=0. Three.js zobrazuje model na jednom 2mm pevném obrysu podložky se zaoblením 0,2 mm; horní plocha používá texturu `/3DTweetPlate.svg`, spodní plocha a boky jsou neprůhledné. Sdílený návrh serializuje krátké parametry pro průměr, fit, materiál, šířku, typ uchycení, jednotky a specifické parametry všech variant; starší `base` URL se bezpečně převedou. Routy `/tools/pipe-clips/` a `/cs/tools/pipe-clips/` jsou v jazykovém allowlistu. Worker používá WebAssembly a proto `public/_headers` povoluje `wasm-unsafe-eval` v `script-src`.

**CAD workbench:** obě jazykové stránky pipe-clips používají globální `.aw-cad-*` styly a `src/scripts/tools/cad-workbench.ts`; heat-set zůstává samostatný. Horní `.aw-cad-parameter-bar` obsahuje společné parametry trubky včetně posuvníku průměru, číselné hodnoty a nativního výběru `[data-input="diameterPreset"]` synchronizovaného s aktuální jednotkou; nestandardní hodnoty zobrazují volbu Vlastní. Následující `.aw-cad-ribbon` obsahuje jednotky, vodorovně posuvný `.aw-cad-dock` s osmi tlačítky uchycení, ovládání metrik, sdílení a exporty. `.aw-cad-workspace` má ukotvený levý panel `.aw-cad-dialog[data-cad-docked]` s montážními vstupy a `.aw-cad-content` s náhledem a metrikami. Na mobilu je montážní panel pod náhledem. Tlačítka `[data-cad-dock-position="right"|"bottom"]` zvolí umístění metrik a opětovné stisknutí aktivní volby je skryje; helper ukládá i stav `hidden` do `pipeClipDockPos` a upravuje viewport přes `onResize`. Bez uložené volby se na šířce 768–1023 px metriky umístí dolů. Helper dále podporuje přemístitelné dialogy, záložky a jejich ovládání pro další nástroje; ukotvený panel nepřesouvá. Při `astro:before-swap` uklízí posluchače i `ResizeObserver`.

Náhled pipe-clips má kamerou synchronizovaný `.aw-cad-viewcube` se šesti předvolbami `[data-view]`, hranami a rohy `[data-view-vector]` a směrovými ovladači `[data-cad-rotate]`; na mobilu je zmenšený. Pohyb je animovaný, respektuje omezení pohybu a ruční orbit jej přeruší. Referenční trubka a její obrys jsou v náhledu trvale viditelné, mají délku dvojnásobku šířky klipu a začínají na Z=0, tedy na horní ploše podložky ve světových souřadnicích náhledu; historický parametr `pipe` se nadále zachovává v URL, ale viditelnost náhledu již neovládá. Geometrie a materiály se uklízí při změně nebo opuštění stránky.

`astro-pagefind` vytváří index při buildu; společný obsah stránky je označen `data-pagefind-body` a obě search stránky používají lokalizovaný Pagefind komponent. Kontakt je statický formulář odesílaný přes `fetch` na Web3Forms (`https://api.web3forms.com/submit`); serverová část v tomto projektu není. Přístupový klíč formuláře nepatří do této dokumentace.

Oficiální YouTube kanál je https://www.youtube.com/channel/UCsNenKWa07G8v30aRlqicUw; jeho URL spolu s e-mailem spravuje `src/data/site.ts`. `ContactLink.astro` vykresluje e-mail s ikonou obálky a odkaz na YouTube s ikonou kanálu ve sdílené patičce a na stránce Kontakt pro oba jazyky. YouTube se otevírá v nové kartě s `noopener noreferrer`; URL kanálu je také v JSON-LD `sameAs` společně s Printables profilem.

Patička při sestavení automaticky zobrazí verzi z `package.json` a lokalizované datum buildu. Samostatný `.github/workflows/release-please.yml` spouštěný při pushi do `main` spravuje SemVer release PR podle Conventional Commits (`feat:`, `fix:`, `feat!:`); konfigurace a výchozí verze 1.0.0 jsou v `release-please-config.json` a `.release-please-manifest.json`. PR aktualizuje verzi a `CHANGELOG.md` a workflow zajistí jeho automatické sloučení při splnění pravidel repozitáře; pro vytvoření i sloučení používá secret `RELEASE_PLEASE_TOKEN` s přístupem k repozitáři, aby sloučení vyvolalo navazující workflow. První sběr změn začíná za `bootstrap-sha`; zaváděcí commit je proto vhodné označit `chore:`, aby sám nevytvořil další release. Manifest ani changelog nevytvářejí tag nebo GitHub Release 1.0.0. Workflow používá archivovanou akci `google-github-actions/release-please-action@v4`; její správci doporučují aktivní náhradu `googleapis/release-please-action@v4`. Výchozí `GITHUB_TOKEN` nespouští navazující workflow pro vytvořené release PR ani tagy.

`StructuredData.astro` vytváří JSON-LD `Organization`/`ProfessionalService`; články přidávají `BlogPosting`/`TechArticle` a modelové články mohou přidat `CreativeWork`. `BaseLayout.astro` dále skládá canonical, hreflang, Open Graph, Twitter a RSS metadata. `public/_headers` obsahuje pravidla pro hosty, kteří podporují formát Netlify `_headers`; ověřte podporu cílového hostingu před spoléháním se na tyto hlavičky.

Současná CSP v `public/_headers` nepovoluje `https://api.web3forms.com` v `connect-src` ani `form-action`. Host, který tyto hlavičky skutečně aplikuje, proto může blokovat odeslání kontaktního formuláře; při nasazení ověřte skutečně doručené hlavičky a funkčnost formuláře.

Cloudflare Web Analytics se v `BaseLayout.astro` vkládá jako inline nezpracovaný beacon pouze při produkčním buildu s neprázdným `PUBLIC_CF_BEACON_TOKEN`. Deploy workflow předává hodnotu repository variable, případně výchozí token; lokální vývoj beacon nevkládá.

## 2. Content Collections a Pages CMS — datový kontrakt

Astro definuje tři kolekce: `blog`, `blogCs` a `tweetone` v `src/content.config.ts`. Pages CMS definuje čtyři editovatelné kolekce: EN/CS blog a EN/CS TweetONE. Obsah TweetONE proto má v Astro jednu společnou kolekci s jazykovými složkami, i když CMS nabízí samostatné kolekce. Podrobný seznam polí, typů, CMS popisků a ukázkové frontmatter hlavičky je v části **Detailní reference Pages CMS** níže.

Blog vyžaduje `title`, `description` a `pubDate`; datum zároveň plánuje zveřejnění: produkční build vynechá články s budoucím `pubDate` a denní build v `main.yml` je zveřejní, jakmile nastane jejich datum. `draft` a `unlisted` jsou volitelná boolean pole s výchozí hodnotou `false`. `draft: true` vynechá stránku z produkce; `unlisted: true` stránku vygeneruje pro přímý odkaz, ale skryje ji z výpisů, RSS, sitemap a Pagefind a nastaví `noindex, nofollow`. V lokálním vývoji jsou koncepty a plánované stránky dostupné s noindexem a stavovým štítkem. Další volitelná pole jsou `updatedDate`, `printablesUrl`, `author`, `printSpecs`, `heroImage`, `galleryFolder` a `gallery`. `tags` mají výchozí `[]`, `category` výchozí `projects` a autor `3DTweet team`. Pole `images` schéma ani Pages CMS nedefinují; seznam snímků se zapisuje do `gallery`, případně se načítá z `galleryFolder`. `printablesUrl` validuje Astro jako URL. TweetONE odkazy jsou nyní běžné Markdown odkazy v těle a jejich URL kontroluje obsahová revize, nikoli schéma polí. Tělo Markdownu spravuje rich-text pole CMS, není to další položka frontmatteru.

Platné kategorie blogu jsou výhradně `projects` / `Projects & Guides` / `Projekty & Návody`, `our-models` / `Our Models` / `Naše modely` a `TweetONE`. Kategorie `Showcase` je zrušená; v kontrolovaném obsahu nejsou články, které by ji používaly. Změny schématu musí být sladěny v `src/content.config.ts`, obou blogových polích `.pages.yml`, překladech v `src/i18n/ui.ts` a komponentách filtrování/karet. Nepřidávejte hodnotu do CMS bez odpovídající validace a vykreslení.

## 3. Skryté funkční závislosti

- **Inženýrské nástroje:** rozcestník a asistent otvoru jsou lokalizované Astro stránky; jejich překlady jsou v `src/i18n/ui.ts` a párování jazykových URL v `src/i18n/utils.ts`. `heatSetInserts.ts` je zdrojem rozměrů vložek, deseti profilů, výškových tříd a doporučení podle namáhání/orientace. Sekce **Thread & length** používá přepínač jednotek jako filtr katalogu: `mm` zobrazuje pouze 12 metrických variant a `inch` pouze 14 palcových/UN variant, přičemž nabízí jen jejich dostupné délky. Přepnutí systému vybere platný výchozí závit a délku; URL bez `unit` odvodí jednotku ze závitu a nesoulad `unit`/`thread` bezpečně normalizuje. Živý souhrn závitu a materiálu, jednotky délek, SVG i parametry se synchronizují s query stringem přes `history.replaceState`. Asistent má samostatné CAD a slicer/montážní tabulky; profilová poznámka je pod SVG v kreslicí kartě a zůstává ve výchozím stavu otevřená, zatímco kontrola konkrétního dílu ani stavový box se nevykreslují. Technické SVG má pevnou šířku nezávislou na závitu, výšku profilu podle `heightTier`, symbolické kóty D1/L/D2/W min a archetypové vroubkování, drážky i uzavřené dno profilu 08. V plastovém řezu se přepíná šrafování 0°/45°/90°; typ 08 vykreslí jednu uzavřenou slepou díru bez průchozího popisku. Tři lokalizovaná tlačítka orientace zobrazují pouze piktogram a úhel; vektorová geometrie Prusa je inline, 64×64 a používá theme-aware tokeny 3DTweets. Kalkulační skript při `astro:page-load` aktualizuje geometrii, šrafování i výstupy a zapisuje volby do query stringu přes `history.replaceState`. Prodloužený dřík montážní šipky posouvá celý spodní blok výkresu a jeho kóty o stejnou hodnotu podle výškové třídy; doporučení orientace přes oba sloupce se při změně úhlu aktualizuje a zvýrazní.
- Karta **3. Materiál a namáhání** je v pravém sloupci mezi CAD rozměry a slicer/montážními doporučeními. Používá stejné `.box.aw-card.aw-tool-parameter-card` kontejnery jako sousední karty; existující selektory `data-material` a `data-load` nadále obsluhuje společný root kalkulačky, takže volby aktualizují výstupy i URL bez změny výpočtů nebo SPA lifecycle.

- **Sticky hlavička a kotvy:** `BaseLayout.astro` na všech stránkách včetně Home, Blogu a 404 obaluje `NavBar.astro` a `SmallHeroBar.astro` prvkem `.aw-site-header` s `position: sticky; top: 0; z-index: 40`; `.aw-navbar` používá theme-aware průsvitné pozadí, spodní linku a `backdrop-filter: blur(10px)`. Mobilní `.aw-nav-menu` má maximální výšku podle viewportu a výšky lišty a vlastní svislé posouvání; při změnách zachovejte dostupnost všech položek i při zvětšení písma a na nízkém displeji. Kotvy hlavního obsahu, sekcí TweetONE, citačních položek a Markdown nadpisů používají `scroll-margin-block-start: var(--aw-anchor-offset)`; rezerva zahrnuje navigaci i vysunutý kompaktní pás.
- **Kontextový pás při scrollování:** stránky mají původní úvodní Hero s H1 a perexem; TweetONE zachovává i role členů týmu. Search má místo `.aw-hero` původní `.aw-section-head` s H1 a popisem, detail článku začíná nezměněným `BlogPostNavigation.astro`. Při `astro:page-load` skript v `BaseLayout.astro` přebírá přímo z úvodu `.aw-eyebrow` a `.aw-display` do `SmallHeroBar.astro`; u Search použije jeho `.aw-eyebrow` a H1, u detailu článku `.aw-blog-journal-kicker` a H1 článku. Pokud v úvodu chybí `.aw-display` i H1, použije H1 hlavního obsahu, případně titul předaný layoutu. `SmallHeroBar.astro` vykreslí sémanticky neutrální, pro čtečky skrytý duplicitní text: akcentovaný `.aw-small-hero-eyebrow` a menší neutrální `.aw-small-hero-display` oddělené pomlčkou `.aw-small-hero-separator`. Jednořádkový flex `.aw-small-hero-title` upřednostňuje první část a podle potřeby zkracuje druhou pomocí ellipsis; velmi dlouhou první část také omezuje, aby zbylo místo pro oddělovač a nadpis. `.aw-small-hero-body` přebírá texturu a spodní linku `.aw-hero`, je absolutně umístěn pod navigací a při zobrazení neposouvá obsah. Skript sleduje první `.aw-hero` v hlavním obsahu, případně `.aw-section-head` vyhledávání, a přepíná `.is-visible`, jakmile spodní hrana úvodu dosáhne spodní hrany sticky hlavičky. Kontrolu obnovuje při `scroll`, `resize`, změně rozměrů a `astro:page-load`; při `astro:before-swap` odpojuje observer a skryje starý pás. Animace respektuje `prefers-reduced-motion`.
- **Mobilní navigace:** `NavBar.astro` sdružuje akce v `.aw-navbar-actions` v pořadí vyhledávání, motiv, jazyk a hamburger; na desktopu wrapper používá `display: contents`. Pod 1024 px `.aw-navbar-brand` používá flex, `justify-content: space-between` a `gap: 8px` mezi `.aw-brand` a akcemi. Značka má `inline-flex`, `gap: 6px`, `white-space: nowrap` a `flex-shrink: 0`; její značka, skupina akcí, přepínače a tlačítka se rovněž nezmenšují. Vyhledávání, motiv a hamburger mají `34 × 34px`, jazykové popisky `12px` a pilulka `38 × 20px`. Mobilní ikona vyhledávání je posunutá o `5px` doprava uvnitř nezměněné dotykové plochy a přepínač jazyka má `margin-left: 5px`, což opticky vyrovnává rozestupy kolem motivu. Od 420 px má text značky `18px` a sova šířku `34px`; pod 420 px mají text `15px`, sova `17px`, mezera značky `4px` a rozestupy akcí se zmenší. Tyto rozměry a odstupy nenechte záviset na root `rem`: zvětšené základní písmo mobilního prohlížeče by mohlo způsobit kolizi. Delegované ovládání menu, motivu a přepnutí jazyka musí zůstat funkční i po SPA navigaci.
- **Vyhledávání:** Ikona v navigaci odkazuje na `/search/` nebo `/cs/search/`, nevytváří vlastní pole. Pagefind zobrazuje našeptávač ukotvený k poli a samostatné výsledky v obsahu stránky. Pod 768 px zůstává otevřené pole pod sticky hlavičkou a kontextovým pásem; našeptávač přebírá šířku kontejneru, používá tematické pozadí a maximální výšku `min(60dvh, 420px)` dále omezenou dostupným místem ve vizuálním viewportu. Jeho seznam má vlastní scroll bez řetězení na stránku. Posun stránky, kliknutí mimo pole a Escape našeptávač zavírají; `src/scripts/search-dropdown.ts` také zabrání jeho opětovnému otevření opožděnou odpovědí Pagefindu. Další psaní nebo klávesová navigace jej může znovu otevřít.
- **Blogový karuzel nejnovějších článků (BlogPostSlider):** `/blog/` a `/cs/blog/` zobrazují před filtrem nejnovější články; výchozí `maxItems` je **7** (obě routy mohou počet změnit propem). Karuzel zobrazuje **3 karty na desktopu (≥1024px)**, **2 na tabletu (768–1023px)** a **1 na mobilu (<768px)**. `.aw-slider-dots` zůstává pod karuzelem viditelné i při jediné stránce a počet teček je `Math.max(1, Math.ceil(totalPosts / visibleCount))`: pro 7 článků tedy 3/4/7 teček podle šířky, pro 3 články 1/2/3. Tečka posouvá na odpovídající stránku s počáteční kartou `Math.min(pageIndex * visibleCount, totalPosts - visibleCount)` (minimum 0); aktivní tečka se synchronizuje s ručním horizontálním scrollováním. Resize i změna rozměru kontejneru ihned přepočítají stránkování; obsluha se uklidí na `astro:before-swap` a znovu inicializuje po `astro:page-load`. Pravidla teček jsou globálně v `src/assets/styles/main.scss`, aby pokrývala i JavaScriptem vytvořená tlačítka. Slider respektuje `prefers-reduced-motion`; filtrovaný feed zůstává beze změny.
- **Blogový filtr a navigace detailu:** sdílený `BlogPostNavigation.astro` vykresluje hned pod hlavní navigací kompaktní celoplošný pás `.aw-hero` s diagonální texturou, spodním okrajem a lokalizovaným dvoubarevným nadpisem (PROJECT JOURNAL — Notes from the workshop. / Zápisník z dílny — Poznámky z našich projektů) převzatým z blogového indexu. Nadpis a flex-wrap pilulky zarovnává `.container`; jeho vnější odsazení sdílí stejné Sass proměnné s `.aw-section` článku na všech šířkách. Kategorie vybírají aktivní rubriku z `post.data.category` a vedou na `/blog/?category=<slug>` nebo `/cs/blog/?category=<slug>`. Sdílený `CategoryFilter.astro` používá hodnoty `projects`, `our-models` a `TweetONE`, aplikuje query parametr při načtení, navigaci Astro i `popstate`; kliknutí na All/Vše parametr z URL odstraní. `BlogNewsFeed.astro` používá `data-story-layout="lead"` pro první viditelný článek a `compact` pro ostatní; filtr toto rozložení vždy přepočítá. Lead zobrazuje perex, kompaktní řádky jej skrývají; obě varianty používají 4:3 `SmartMediaFrame` a články bez obrázku vyplní celý řádek textem. Identifikátory filtru a kategorie musí zůstat shodné s frontmatterem.
- **Galerie a náhledy článků:** obě detailní routy používají sdílený `ModelGallery.astro`. Hlavní snímek vybírá v pořadí `heroImage`, první `gallery`, první obrázek z `galleryFolder`; další snímky bere z abecedně seřazené složky, pokud obsahuje obrázky, jinak ze seznamu `gallery`. Duplicitní zdroje odstraní. Galerie se bez snímků nevykreslí; při více snímcích nabízí šipky a klikací miniatury s `aria-pressed`. Zachovejte 4:3 scénu `.hero-stage`, hlavní obrázek `object-fit: contain` a delegované `click`/`keydown` obsluhy na `data-gallery-*`; události na úrovni dokumentu fungují i po navigaci přes Astro `ClientRouter`. Styly galerie i `SmartMediaFrame.astro` jsou v `src/assets/styles/main.scss`, protože `BaseLayout.astro` načítá tento jediný globální stylesheet přes URL; přesunutí těchto pravidel do nedodaného komponentového CSS by rozbilo layout. `SmartMediaFrame.astro` používají obrázky feedu `BlogNewsFeed.astro` i případný `coverImage` v `BlogCard.astro`: rozostřený `object-fit: cover` podklad vyplňuje rám, zatímco ostrý popřední obrázek zůstává celý (`contain`). Výchozí poměr rámu je 16:9; feed jej nastavuje na 4:3. `LatestPosts.astro` nyní `coverImage` nepředává. Pozadí galerie i karet čte `--aw-media-backdrop-tone` a `--aw-media-backdrop-opacity` z motivu; tmavý motiv používá tmavý podklad, světlý zvýšený jas a nižší krytí. Zachovejte tyto kontrakty při změnách layoutu, aby portréty nebyly oříznuté a nezmizel shade efekt.
  Kliknutí na hlavní snímek otevře nativní fullscreen `<dialog>` s aktuální fotografií; vícesnímkový náhled nabízí šipky a počítadlo, Escape nebo kliknutí mimo obsah jej zavře a vrátí fokus. Při procházení náhledu se synchronizuje i hlavní obrázek, jeho pozadí a aktivní miniatura, takže po zavření zůstane poslední zobrazený snímek. Jeden sdílený dialog v `BaseLayout.astro` používají i obrázky v Markdownu; jeho delegované ovládání je v `src/scripts/lightbox.ts`. `data-lightbox-article` otevře popisek a umožní listovat pouze obrázky ve stejné skupině; samostatný obrázek skryje šipky a počítadlo a zavírá se i kliknutím na obrázek. Styly `.aw-lightbox*` s diagonální mřížkou, září a značkou pro oba motivy jsou v `src/assets/styles/main.scss` a `aria-label` překlady v `src/i18n/ui.ts`. Zamčení scrollování se odstraní při `close` i `astro:before-swap`, který otevřený dialog také zavře.
- **EN ↔ CS články:** obě detailní routy používají `post.id` jako slug a neexistuje párovací metadata ani automatický překlad. Jazykový přepínač zachová stejnou cestu; má-li detail existovat v obou jazycích, musí být odpovídající slug přítomen v obou kolekcích.
- **Zarovnání karet:** `.aw-card` v `main.scss` má `height: 100%`, `display: flex` a `flex-direction: column`; `.aw-card-content` je svislý flex s `flex: 1`. V EN i CS domovské stránce `LatestPosts.astro` používá `BlogCard.astro`, jehož `.aw-blog-card-footer` seskupuje tagy a „Read article“ / lokalizovaný text. U služeb `ServiceCard.astro` odsouvá `.aw-card-format`, cenové/projektové nabídky na `services.astro` používají `.aw-plan-cta` a ukázky `TestimonialCard.astro` používají `.aw-testimonial-meta`. Tyto prvky mají `margin-top: auto`; patička článku, CTA a popisek mají navíc horní padding pro minimální odstup. EN/CS stránky O nás používají `.aw-card` pro stejně vysoké karty hodnot a členů týmu; profilová patička je nyní zakomentovaná, její `.aw-team-footer` styl zůstává připravený s `margin-top: auto`. Týmová mřížka se zalamuje do dalších řádků. Zachovejte vztah výšky karty a jejího flex obsahu i v jednosloupcovém mobilním zobrazení.
- **Profily týmu:** EN i CS data v `src/data/team.ts` používají sdílené profily `vaclav` a `frank` ze `src/data/authors.ts` pro jména, lokalizované popisy a avatary; role jsou lokalizované v týmových datech. Profilové URL, popisky a vykreslování odkazů jsou v datech a šablonách zakomentované.
- **Blog detail a autor:** obě detailní routy umísťují `AuthorByline.astro` přímo pod H1, před tagy a galerii. Bez rámečku zobrazuje neklikací jména, datum a dobu čtení; známí autoři mají kruhové avatary (38 px, na mobilu 34 px), které se při více autorech překrývají. Profily v `src/data/authors.ts` propojují Václava se souborem `src/assets/team/vaclav-avatar.webp` a Franka (alias `Tweet219`) se souborem `src/assets/team/Tweet219.webp`. Výchozí `3DTweet team` používá `src/assets/team/3dtweetTeam.webp`. Profilové odkazy i jejich vykreslování jsou pro budoucí obnovení zakomentované. Alias `3DTweets team` a varianty velikosti písmen se sjednocují na `3DTweet team`. Pole `author` zůstává řetězec v CMS i obsahovém schématu; více jmen lze oddělit čárkou, `&` nebo `+`. Neznámá jména zůstávají viditelná bez odkazu a avataru; pokud není žádný profil známý, vykreslí se jen textová metadata. EN/CS `tweetone-corexy-build-notes` uvádí Václava a `tweetone-chapter4` Václava s Frankem. `StructuredData.astro` v hlavičce layoutu zapisuje více autorů samostatně do JSON-LD. `ModelDetailsBox.astro` samotným autorem nezobrazuje box u nemodelových článků.
- **ModelDetailsBox:** na detailech modelových článků (EN i CS) vykresluje `ModelDetailsBox.astro` případného autora a dostupné parametry tisku jako kompaktní technický štítek. Záhlaví autora a „Print settings“ / „Parametry tisku“ sdílí jeden řádek s tenkou spodní linkou; čtyři specifikace tvoří dvousloupcovou mřížku. Při chybějících `printSpecs` se mřížka nevykreslí a zůstane pouze řádek autora. Styl je v `src/assets/styles/main.scss`, používá theme-aware tokeny a zachovává kontrast ve světlém i tmavém motivu. Hodnoty z CMS se nemění.
- **TweetONE projektový hub:** `src/pages/tweetone.astro` a `src/pages/cs/tweetone.astro` načítají stejnou kolekci filtrovanou podle `en/` nebo `cs/`, seřadí sekce podle `order` a předají je do `TweetOneContent.astro`. Komponenta ponechává stabilní ID sekcí odvozená ze jmen souborů, ale nevykresluje skákací navigaci. Galerii a specifikace vykresluje pouze pro první seřazenou sekci, pokud jsou v ní zadány; při galerii tvoří horně zarovnaný dvousloupcový grid `.aw-tweetone-overview--with-gallery`, do 768 px jednosloupcový. Pravý sloupec obsahuje pouze kartu `.aw-tweetone-specs` s jediným lehkým vnějším rámečkem a kompaktními řádky `.aw-tweetone-spec` oddělenými linkou, bez vnořených boxů. Odkazy na blogové články lze vkládat přímo do Markdownu sekcí, nejsou automaticky vypisovány. Každé Markdown body zůstává v `.aw-prose.aw-markdown-body` s maximální šířkou 860 px.
- **Citace TweetONE:** sekce `07-reference-configs.md` v EN i CS obsahuje číslovaný seznam externích zdrojů podle ČSN ISO 690:2022 s kotvami `ref-1` až `ref-10`. Relevantní textové odkazy z kapitol `01`–`07` používají tvar `[[číslo]](#ref-číslo)`; `.aw-tweetone-references li:target` jemně zvýrazní cíl odkazu. Při změně bibliografie zachovejte stejné identifikátory a pořadí v obou jazycích.
- **Materiály:** `MaterialsList.astro` čte `src/data/en/materials.csv` nebo `src/data/cs/materials.csv` během buildu. Parser rozpoznává čárku/středník, uvozované hodnoty a vyžaduje sloupce `name`, `manufacturer`, `type`, `description`; zachovejte hlavičku a počet polí.
- **Vyhledávání a metadata:** Pagefind index vzniká při produkčním buildu a hledá pouze obsah v `data-pagefind-body`; články `unlisted` tento atribut nedostanou. `BaseLayout.astro` pro neindexovatelné články vydává `noindex, nofollow`. Sitemap se generuje z rout a jazyků v `astro.config.mjs` a výslovně vylučuje `unlisted` URL; drafty a budoucí články se do produkčních rout vůbec nevygenerují. `robots.txt`, `llms.txt` a další soubory v `public/` se kopírují beze změny. JSON-LD, canonical a hreflang se skládají v `BaseLayout.astro` a `StructuredData.astro`.
- **Klientské skripty a SPA navigace:** `ClientRouter` v `BaseLayout.astro` znovu vytváří DOM při přechodu mezi stránkami. Skripty Navbaru, motivu, formuláře, videa, blogového filtru a nástroje `src/scripts/heat-set-calculator.ts` proto používají delegované události nebo inicializaci na `astro:page-load` s aktuálními elementy; neponechávejte reference na staré DOM uzly. Kalkulačka ukládá `unit`, `thread`, `profile`, `load`, `mat` a `orient` přes `history.replaceState`; staré parametry kontroly dílu `edge`, `thick` a `thickness` se z odkazu odstraní. Kopírovací tlačítko kopíruje celý tento konfigurovaný URL a při nedostupné Clipboard API zkouší `execCommand('copy')`. Kompaktní responsivní SVG zobrazuje polořez vložky s vnitřním závitem a profilově řízeným vroubkováním, montážní pilulku Ø D2 a sdružený řez dílu; kóty průměru vložky a její délky zobrazují hodnoty ve zvolených jednotkách. Tři lokalizovaná tlačítka orientace jsou ve flexové hlavičce nad SVG plátnem; synchronně mění šrafování, hodnoty W/perimetrů i parametr `orient` v URL. CAD tabulka obsahuje D2, hloubku L+1 a W min; D1 a délka vložky jsou zobrazeny v kresbě. Profilové výhody a omezení zůstávají trvale viditelné pod výkresem bez rozbalovacího ovladače. Samostatná tabulka uvádí počet perimetrů, teplotu hrotu a poznámku k orientaci; řádky se změněnou hodnotou se krátce zvýrazní. Samostatné miniatury otvorů se nevykreslují. Navbar animuje změnu `data-lang` při běžném kliknutí na `.aw-lang-pill`, ale navigaci odkazu neblokuje; motiv synchronizuje všechny `[data-theme-toggle]` při `astro:page-load`.

## 4. Markdown a Rehype pipeline

`astro.config.mjs` ponechává `markdown.syntaxHighlight: false` a zapíná nativní matematické parsování Sätteri (`features.math`), jehož `$...$` a `$$...$$` syntaxi následně vykreslí `rehype-katex` přes kompatibilní HAST plugin. Balíček `remark-math` zůstává mezi závislostmi podle požadované instalace, jeho Unified plugin ale nelze předat Sätteri; stejné delimitery zpracuje nativní Sätteri feature. Astro 7 používá Sätteri namísto Unified; jeho `markdown.remarkPlugins` a `markdown.rehypePlugins` jsou určeny pro jiný processor a Sätteri je nemůže přímo spustit. Vlastní HAST transformace proto zůstávají v pořadí video, obrázky, tabulky za KaTeX renderováním. Toto pořadí zachovejte; změna processoru nebo pořadí pluginů může změnit HTML, na které se spoléhají styly `main.scss`. KaTeX CSS se načítá z `main.scss` a jeho styly respektují barvu textu motivu i mobilní šířku.

- `markdown-figures.mjs` převede obrázky a odkazy obsahující pouze obrázek na `<figure class="aw-markdown-figure">`; textový `title` obrázku se stane popiskem. Při smíšeném odstavci oddělí obrázek do figure a okolní text ponechá v odstavcích; nepřevádí obrázky uvnitř video komponent. Dvě a více sousedních figure bez jiného obsahu mezi nimi seskupí do `.aw-markdown-figure-group` s `data-figure-count`; videa série přerušují. Obrázky mimo odkazy mají `data-lightbox-article`, roli tlačítka a přístup z klávesnice; skript při načtení stránky doplní lokalizovaný `aria-label`. Obrázky v odkazech nadále fungují jako odkazy a nejsou součástí procházení lightboxem. Karty používají theme-aware `--aw-ink-raised` a `--aw-border`; skupiny se responzivně zalamují. Po změně transformace obnovte lokální cache obsahu příkazem `pnpm exec astro sync --force`, aby build nepoužil starší HTML.
- `markdown-videos.mjs` rozpozná pouze samostatný validní HTTPS odkaz na YouTube mimo seznam. Vytvoří responsivní náhled a přehrávací odkaz; až po aktivaci se odkaz v `BaseLayout.astro` změní na iframe z `youtube-nocookie.com`. U podporovaných URL přijímá časové značky a při neplatném vstupu transformaci vynechá.
- `markdown-tables.mjs` obalí Markdown i HTML tabulku ve focusovatelný `.article-table-wrapper` s horizontálním scrollováním; již obalenou tabulku neobaluje podruhé. CSS nezalamuje první datový sloupec a druhý, pokud není poslední; poslední datový sloupec více-sloupcové tabulky se může zalamovat.
- Všechny tři transformace se použijí i na celé Markdown body sekcí TweetONE — obrázky a samostatné YouTube odkazy mohou být mezi odstavci i na konci souboru. CMS zapisuje obrázky v těle `src/content/tweetone/en/` a `src/content/tweetone/cs/` relativně přes `../../../assets/...`; cesta z blogového Markdownu je kratší (`../../assets/...`). Aktuální úvod TweetONE používá u `heroImage` také cestu od kořene `/src/assets/...`.
- Inline kód styluje `.aw-markdown-body :not(pre) > code` oranžovým theme-aware akcentem (`color: var(--aw-accent)`) bez barevného pozadí, ohraničení či bočního odsazení; zachovává monospace písmo a `font-weight: 500` pro čistou čitelnost. Inline matematika `.katex` používá stejný akcent, zatímco centrované rovnice `.katex-display` mají neutrálně zvýrazněné pozadí s ~3% tonálním odstupem od stránky — v tmavém motivu o 3 % světlejší, ve světlém motivu o 3 % tmavší — a rovnoměrné tenké ohraničení ze všech stran. Rám rovnic zachovává horizontální scroll na úzkých displejích. Odstavce v Markdown citacích mají line-height `1.7` a odstup `0.75rem` mezi samostatnými odstavci; zalomení řádku uvnitř odstavce zůstává řízené line-height. Blok `<pre><code>` má stejné theme-aware ~3% tónování přes `color-mix()`. Pravidla `.aw-markdown-body pre > code` nastavují `background: transparent` a brání zdědění inline vzhledu a kaskádě Bulma; text zůstává neutrální s existujícím ohraničením `<pre>` a vodorovným přetečením.
- Navigace seriálu TweetONE `[1] · [2] ...` je součástí Markdown těla jednotlivých článků, nikoli automaticky generovaná komponenta. Udržujte odkazy, pořadí a Markdown `title` texty (tooltipy) konzistentní ve všech kapitolách.

## 5. Typografie, provoz a Git pravidla

### Tabulka zdrojů v projektu

| Zdroj | Odpovědnost |
| --- | --- |
| `src/data/heatSetInserts.ts` | Úplný katalog 26 metrických a UN rozměrů CNC Kitchen, deset lokalizovaných profilů v třídách `short`/`standard`/`tall`, filtrování závitů a délek podle jednotkového systému, bezpečné určení/fallback závitu, převody mm/inch a výpočty stěny/perimetrů. |
| `src/components/tools/HeatSetInsertCalculator.astro` | Ovládací vstupy včetně radiogroup přepínače `mm`/`inch`, oddělených skupin závitů a živého souhrnu; pravý sloupec s kartami CAD, materiál/zatížení a slicer/montáž v tomto pořadí; flex hlavička výkresu, SSR geometrie s hodnotami D1/L a posunutou montážní šipkou, trvale viditelná profilová legenda pod SVG a inline Prusa piktogramy. |
| `src/scripts/heat-set-calculator.ts` | Profilová geometrie SVG s konstantní šířkou nezávislou na závitu, výškou podle `heightTier`, tierovým posunem spodního bloku a kót, D1/L jako skutečnými rozměry v aktivních jednotkách, centrovanou šipkou širší o 10 % a posunutou o 10 jednotek, kótami D2/W min, uzavřeným řezem typu 08, šrafováním, filtrováním závitů/délek a synchronizací aktivního souhrnu, URL a flash zvýrazněním řádků; životní cyklus Astro SPA. |
| `src/pages/tools/heat-set-inserts.astro` a `src/pages/cs/tools/heat-set-inserts.astro` | EN/CS stránky asistenta otvoru; pod interaktivní kalkulačkou vykreslují obsahové karty průvodce délkou a metodiky. |
| `src/i18n/ui.ts` a `src/i18n/utils.ts` | Překlady nástroje a mapování jazykových rout. |
| `src/assets/styles/main.scss` | Theme-aware SVG a šrafování, řádková hlavička výkresu, profilová legenda bez vnořeného rámečku, obsahové karty pod kalkulačkou, jednotkově filtrované flexibilní pilulky závitů a délky, společné styly materiálových/zátěžových pilulek v kartě pravého sloupce, kompaktní zarovnání parametrů a celoplošný zalamovaný řádek orientace. |
| `tests/heat-set-inserts.test.mjs` | Node testy rozměrů CAD tabulky, doporučení sliceru, filtrování závitů a délek podle jednotek, výchozího fallbacku a inference URL, převodů jednotek, orientací 0°/45°/90°, archetypů/výškových tříd, geometrie prodloužené šipky, profilových poznámek i invariantní šířky výkresu. |

- Mobilní horní navigace používá pevné `px` pro velikost značky, ovládacích prvků a jejich rozestupy, aby se při zvětšení základního písma nepřekrývaly; běžná typografie obsahu zůstává převážně v `rem`. Po úpravě kontrolujte pořadí ovladačů, alespoň 8px mezeru značky a lupy a vodorovné přetečení při šířkách 320 a 360 px se základním písmem `20px` i `24px`; ověřte oba motivy, jazyky a ovládání po SPA navigaci.
- Při úpravě sticky hlavičky ověřte otevření i vnitřní scroll mobilního menu na nízkém displeji a odsazení kotev `#ref-1` až `#ref-10` pod oběma lištami. Kompaktní pás nesmí přidat další H1 ani způsobit posun obsahu; ověřte přesné skrytí a zobrazení v obou směrech scrollu i po SPA navigaci. Pás používá pevné `px`: pod 768 px má hlavní část 12 px, vedlejší 10,5 px a svislý padding 6 px; od 768 px mají texty 15 a 13 px. Druhá část má nižší řez a krytí 0,88. Zkontrolujte obě jazykové verze při šířkách 320 a 360 px i se základním písmem 20 a 24 px; příliš dlouhé texty se zkracují.
- Při úpravě karet zachovejte kontrakt `.aw-card` / `.aw-card-content` a spodní prvky s `margin-top: auto` popsané v sekci 3. Ověřte stejné výšky a zarovnání v řádku pro EN i CS a čitelné mezery v mobilním sloupci.
- U autorského řádku ověřte oba motivy, mobilní překryv avatarů a textový fallback neznámých autorů; seznam profilů i aliasů spravuje `src/data/authors.ts`.
- Sdílený Hero H1 `.aw-display` používá `clamp(1.75rem, 4.2vw, 2.975rem)` a `line-height: 1.15`; jeho Bulma vertikální padding je zkrácen pomocí proměnných `--bulma-hero-body-padding*`. Sekční H2 `.aw-section-title` používá `clamp(1.5rem, 2.5vw, 2rem)` a `line-height: 1.2`. Detail článku má samostatný H1 `clamp(1.65rem, 3vw, 2.3rem)` a čtecí sloupec `.aw-prose` s `max-width: 860px`, textem `1.0625rem` a `line-height: 1.6`. Odstavce mají rozestup `1.1rem`, položky seznamu `0.7rem` a seznamy vnější okraj `1rem`.
- Blog index řadí články sestupně podle `pubDate`; karty rubrik, lead story a kompaktní feed jsou v `src/components/blog/`. Obrázky feedu a případný obrázek `BlogCard.astro` používají `SmartMediaFrame`, ne prostý ořezaný `<Image>`; domovské nejnovější články obrázky aktuálně nepředávají. Při změně identifikátorů kategorií zachovejte soulad mezi daty, URL, filtry a navigací detailu.
- `package.json` požaduje Node `>=22.22.0`; `.nvmrc` uvádí `24.22.1`. CI používá Node 24 a pnpm 10. Projektové příkazy jsou `pnpm check` a `pnpm build`; workflow nasazuje statický obsah z `dist/` na GitHub Pages. Hlavní build je naplánován každý den na 05:00 UTC, což odpovídá 06:00 CET / 07:00 CEST a umožní automaticky zveřejnit články po dosažení jejich `pubDate`.
- `.github/workflows/main.yml` sestavuje a nasazuje po pushi do `main`, ručním spuštění nebo denním plánovaném běhu. `.github/workflows/optimize-images.yml` reaguje na změny `src/assets/models/**` a spouští `scripts/optimize-images.mjs`; po konverzi a vytvoření commitu s výstupem vyvolá produkční build. Při chybějícím či nulovém `BASE_SHA` skript odmítne plošné skenování. V repozitáři není workflow automatické aktualizace dokumentace; oba existující workflow neprovádějí `astro check` ani Node testy. Testy lze spustit příkazem `node --test tests/*.test.mjs`.
- Videa ukládejte na YouTube; do Git nepatří zejména soubory nad 100 MB. `.gitignore` vylučuje `*.mp4` a `*.mov` bez ohledu na velikost; Git ignore sám velikostní limit nevynucuje, proto nepoužívejte `git add -f` pro video soubory.
- Před úpravou obsahu ověřte odpovídající EN/CS soubory, platnost frontmatteru, URL odkazů a obrázků, výběr kategorie a slugy. Při změně schématu synchronizujte `src/content.config.ts` s `.pages.yml`; po změně komponent nebo rout ověřte `pnpm check` → `pnpm build` a mobilní i světelný/tmavý vzhled.

### Na co si dát pozor, než něco změníš

- Novou blogovou kategorii přidejte současně do `src/utils/blog.ts`, `src/content.config.ts`, obou blogových kolekcí v `.pages.yml`, překladů a všech komponent filtru/navigace.
- Při přidání přeloženého detailu ověřte shodný slug v `blog/` a `blog-cs/`; jazykový přepínač automaticky nepáruje odlišné slugy.
- Zachovejte cesty médií vůči Markdown souborům a povolené přípony; nové modelové obrázky v `src/assets/models/` procházejí samostatným workflow.
- Při změně Astro Markdown processoru ověřte transformace obrázků, YouTube odkazů a tabulek spolu s jejich CSS i testy v `tests/`.
- Barvy nastavujte přes `--aw-*` tokeny, aby změny zůstaly čitelné v obou motivech. Při změně rout ověřte canonical, hreflang, RSS a Pagefind.
- Nezapisujte do Git videa ani pomocí force-add; `*.mp4`/`*.mov` jsou ignorované bez ohledu na velikost.
- Zachovejte pnpm jako správce závislostí a `pnpm-lock.yaml` jako lockfile používaný CI.

## Detailní reference Pages CMS

### Kolekce a pole CMS

`.pages.yml` obsahuje čtyři položky typu `collection` v tomto pořadí. Neobsahuje samostatné položky typu `file` ani další skupiny.

| Pořadí | Přesný popisek (`label`) | Technický název (`name`) | Cesta v repozitáři |
|---:|---|---|---|
| 1 | Blog (EN) | `blog` | `src/content/blog` |
| 2 | Blog (CS) | `blog-cs` | `src/content/blog-cs` |
| 3 | TweetONE Dokumentace (CS) | `tweetone-cs` | `src/content/tweetone/cs` |
| 4 | TweetONE Documentation (EN) | `tweetone-en` | `src/content/tweetone/en` |

Všechny čtyři kolekce používají `format: yaml-frontmatter`. Blogy vytvářejí nové soubory podle `"{fields.title}.md"`, dokumentace TweetONE podle `"{title}.md"`. V každé kolekci je `operations.rename: false`; existující názvy souborů tedy CMS nemá přejmenovávat. Jazyk je určen složkou a samostatnou kolekcí, nikoli jazykovým polem ve frontmatteru.

### Blog EN a Blog CS

Obě kolekce mají shodná pole. U běžných blogových polí není `label` výslovně nastaveno v YAML; přesná hodnota `name` je uvedena níže. U pole `category` jsou nastavené popisky jednotlivých voleb.

| `name` | `label` v YAML | Typ | Povinné | Další nastavení |
|---|---|---|---|---|
| `title` | neuveden | `string` | ano | — |
| `description` | neuveden | `text` | ano | — |
| `pubDate` | neuveden | `date` | ano | Formát `yyyy-MM-dd` |
| `draft` | Draft (not published) / Koncept (nezveřejňovat) | `boolean` | ne | Výchozí `false`; koncept se v produkci negeneruje |
| `unlisted` | Unlisted (direct link only) / Neveřejné (pouze přímý odkaz) | `boolean` | ne | Výchozí `false`; přímá stránka má noindex, není ve výpisech, RSS, sitemapě ani Pagefind |
| `updatedDate` | neuveden | `date` | ne | Formát `yyyy-MM-dd` |
| `tags` | neuveden | `string` | `required` neuvedeno | `list: true`, výchozí `[]` |
| `category` | neuveden | `select` | `required` neuvedeno | Výchozí hodnota `projects` |
| `printablesUrl` | neuveden | `string` | ne | URL stránky modelu/tisku |
| `author` | neuveden | `string` | ne | Výchozí hodnota `3DTweet team` |
| `printSpecs` | neuveden | `object` | ne | Vnořená pole jsou níže |
| `heroImage` | neuveden | `image` | ne | Rozšíření: `avif`, `jpg`, `jpeg`, `png`, `webp`; přejmenování uploadu vypnuté |
| `galleryFolder` | neuveden | `string` | ne | Složka pod `src/assets`, např. `models/henrys-shave` |
| `gallery` | neuveden | `image` | ne | `multiple: true`; stejná rozšíření jako `heroImage`; přejmenování vypnuté |
| `body` | neuveden | `rich-text` | `required` neuvedeno | Markdown; přejmenování médií vypnuté |

`printSpecs` obsahuje tato volitelná vnořená pole (u všech je `label` neuveden a `required: false`):

| `name` | `label` | Typ |
|---|---|---|
| `material` | neuveden | `string` |
| `layerHeight` | neuveden | `string` |
| `infill` | neuveden | `string` |
| `supports` | neuveden | `string` |

Kategorie ukládají do frontmatteru technickou hodnotu `name`; v EN a CS kolekci se liší pouze jejich zobrazovaný `label`:

| Ukládaná hodnota | Blog (EN) | Blog (CS) |
|---|---|---|
| `projects` | Projects & Guides | Projekty & Návody |
| `our-models` | Our Models | Naše modely |
| `TweetONE` | TweetONE | TweetONE |

`src/content.config.ts` validuje `category` právě hodnotami `projects`, `our-models` a `TweetONE` a při vynechání použije `projects`. `author` je volitelné a při vynechání se doplní jako `3DTweet team`. `printablesUrl` je v CMS typu `string`, ale Astro schéma jej validuje jako URL; zadávejte proto úplnou platnou URL. EN a CS články jsou samostatné soubory, jejich překlad se automaticky nevytváří.

### TweetONE Dokumentace (CS) a TweetONE Documentation (EN)

Obě kolekce mají shodnou strukturu a liší se lokalizovanými popisky. V následujících tabulkách je u každého pole uvedeno `name`, přesné `label`, typ a nastavení povinnosti.

| `name` | `label` (CS) | `label` (EN) | Typ | Povinné / výchozí hodnota |
|---|---|---|---|---|
| `eyebrow` | Nadpis štítku | Section eyebrow | `string` | ano |
| `title` | Nadpis sekce | Section heading | `string` | ano |
| `order` | Pořadí sekce | Section order | `number` | ano |
| `altBackground` | Střídavé pozadí sekce | Use alternating section background | `boolean` | ne, výchozí `false` |
| `heroImage` | Úvodní obrázek | Hero image | `image` | ne |
| `galleryFolder` | Složka galerie v src/assets | Gallery folder under src/assets | `string` | ne |
| `gallery` | Galerie | Gallery images | `image`, `list: true` | ne |
| `specs` | Technické parametry | Technical specifications | `object`, `list: true` | ne |
| `body` | Text sekce (Markdown) | Section body (Markdown) | `rich-text` | `required` neuvedeno; Markdown |

Každý prvek `specs` je objekt se dvěma povinnými textovými poli:

| `name` | `label` (CS) | `label` (EN) | Typ | Povinné |
|---|---|---|---|---|
| `label` | Parametr | Specification | `string` | ano |
| `value` | Hodnota | Value | `string` | ano |

`altBackground` má ve schématu Astro výchozí hodnotu `false`. `heroImage`, `galleryFolder`, `gallery` a `specs` jsou volitelné. Úvodní kolekce používá `galleryFolder: models/tweet-one`; `ModelGallery.astro` sdílí stejné 4:3 ovládání, miniatury a theme-aware ambientní pozadí jako blog. CMS pro výběr obrázků a inline upload používá pojmenovaný zdroj `tweetone-images`, jehož relativní výstupní cesta odpovídá hlubšímu umístění souborů EN/CS.

Všechny tělo sekce tvoří plnohodnotný Markdown rich-text editor. Karty, kódové konfigurace, odkazy, tabulky i citace patří do body, ne do polí CMS. Schéma Astro dočasně přijímá také volitelná starší pole `layout`, `highlightBox`, `cards` a `links`, ale aktuální soubory je nepoužívají a Pages CMS je nenabízí.

### Příklady skutečných souborů

#### Blog: `src/content/blog/henrys-shave-medieval-pedestal.md`

Kompletní současný článek včetně celé YAML hlavičky:

````md
---
title: "Henry's Shave: Medieval Pedestal for Philips OneBlade"
description: "A medieval-inspired, practical home for the Philips OneBlade, with
  a nod to Bohemian history and Kingdom Come: Deliverance II."
pubDate: 2026-11-15
tags:
  - 3d-printing
  - Philips-OneBlade
  - Henry's-Shave
category: our-models
printablesUrl: https://www.printables.com/model/1624431-henrys-shave-medieval-pedestal-for-philips-oneblad
author: Frank
printSpecs:
  material: Prusament PLA Galaxy Black / Marble Grey
  layerHeight: 0.20 mm
  infill: 15 % Gyroid
  supports: Bez podpěr / No supports
heroImage: ../../assets/models/henrys-shave/20260304_175705.webp
galleryFolder: models/henrys-shave
---
The bathroom is a modern room, but it does not have to feel anonymous. **Henry's Shave** gives the Philips OneBlade a small, medieval-inspired pedestal—an everyday object with a little of the atmosphere of Bohemia's past and the world of *Kingdom Come: Deliverance II*.

## A practical place for a modern razor

The pedestal keeps the OneBlade upright and easy to reach instead of leaving it loose on the sink. Its open form leaves room for water to drain away and for the handle to dry, while giving the bathroom a tidier place to keep it between uses.

That mix of old and new is the point: a contemporary grooming tool gets a home that feels more like a tiny piece of carved stonework than another generic bathroom accessory.

## Printing with a stone or metal character

The suggested starting point is a 0.20 mm layer height, 15% Gyroid infill, and no supports. Prusament PLA Marble Grey gives the pedestal a stone-like feel; Galaxy Black makes a darker, more dramatic version. For a metallic look, try a dark filament and bring out the raised details with a light dry-brush finish after printing.

These settings are a practical starting point rather than a substitute for checking your own printer and filament profile.

## Get the model

Download the [Henry's Shave pedestal on Printables](https://www.printables.com/model/1624431-henrys-shave-medieval-pedestal-for-philips-oneblad), or browse [Václav's other models](https://www.printables.com/@Vaclav_757444/models).
````

#### TweetONE: `src/content/tweetone/en/03-hardware-bom.md`

Výňatek ze sekce: frontmatter obsahuje pouze metadata; vlastní seznamy a tabulka jsou standardní Markdown:

````md
---
eyebrow: Hardware & BOM
title: Profile sizes, rails, and motion hardware
order: 3
altBackground: false
---

### Additional hardware

- THK SRS 12GN linear rail (310 mm) for the X axis
- MGN9H / MGN12H rails for the Y axis [[4]](#ref-4)
- F623RS bearings and 2GT belts
- Brass heat-set inserts for structural joints
- POM anti-backlash nuts for the Z screws

### Practical note

The most important design decision was moving away from V-wheels and toward linear motion, better-defined alignment, and stiffer gantry geometry. That allowed the printer to keep a good balance between speed and repeatability.

| Component | Qty | Origin | Use in TweetONE | Note |
|---|---:|---|---|---|
| 4040 profile (290 mm) | 4 | Ender 3 + Ender 3 V2 | Lower rectangular frame | Very stiff base geometry |
| 2040 profile (400 mm) | 4 | Ender 3 + Ender 3 V2 | Main vertical frame members | Maintains full print height |
| 2040 profile (350 mm) | 2 | Added / modified Y-axis | Linear rail guides | Validated against Y-axis geometry |
| 2020 profile (300 mm) | 1 | Top bridge | X gantry cross member | Trimmed for exact 300 mm length |
| 2020 profile (350 mm) | 3 | Added / reused | Triple-Z rail support | Used for the Z-axis layout |
````

### Obrázky, Save a nasazení

#### Kam CMS ukládá obrázky

`.pages.yml` definuje dva pojmenované zdroje médií. Oba ukládají do `src/assets/models`, zachovávají názvy souborů a povolují `avif`, `jpg`, `jpeg`, `png`, `webp`; liší se výstupní relativní cestou podle umístění obsahu:

| Zdroj | Kolekce | `output` zapsaný do Markdownu |
|---|---|---|
| `blog-images` | `blog`, `blog-cs` | `../../assets/models` |
| `tweetone-images` | `tweetone-en`, `tweetone-cs` | `../../../assets/models` |

Pole `heroImage`, `gallery` a rich-text body explicitně vybírají odpovídající zdroj. Galerie může místo seznamu cest použít `galleryFolder` pod `src/assets`, například `models/henrys-shave` nebo `models/tweet-one`; komponenta pak načítá obrázky z dané složky. `ModelGallery.astro` vytváří 4:3 scénu a náhledy; pozadí zobrazuje obrázek rozostřeně přes `cover`, popředí bez ořezu přes `contain`. Lead story a `BlogCard.astro` dosahují stejného chování přes `SmartMediaFrame.astro`. Světlý/tmavý vzhled pozadí řídí tokeny `--aw-media-backdrop-tone` a `--aw-media-backdrop-opacity` v `src/assets/styles/main.scss`; nepřepisujte je pevnými barvami ani nevracejte náhledy k `object-fit: cover`.

#### Co dělá optimalizace

`scripts/optimize-images.mjs` se zaměřuje pouze na přidané nebo změněné soubory ve `src/assets/models` mezi `BASE_SHA` a `HEAD_SHA`. Zpracovává `.jpg`, `.jpeg` a `.png` (ne AVIF ani již existující WebP), podle EXIF obrázek otočí, zmenší jej nejvýše na rozměr 1600 × 1600 px při zachování poměru stran a bez zvětšování menších obrázků, uloží WebP v kvalitě 82, upraví rozpoznané relativní odkazy na převáděné soubory v `src/content/**/*.md` a smaže originál. Cesty od kořene jako `/src/assets/...` nejsou relativní odkazy k Markdown souboru; po konverzi je nutné jejich platnost zvlášť ověřit. Skript nepřepisuje již existující WebP a odmítá symbolické odkazy.

Toto převádí zdrojové soubory v repozitáři. Nezaměňovat s build optimalizací: `ModelGallery.astro` navíc při Astro buildu vytváří plné WebP obrázky s maximálním rozměrem 1600 px a náhledy 300 px (kvalita 75). To samo o sobě zdrojové soubory v GitHubu nepřepisuje.

`public/` není vstupem uploadů Pages CMS ani automatizace. Obsahuje jiné statické obrázky a favicony; workflow je mimo povolenou cestu, a proto je nemaže ani nepřejmenovává.

#### Co lze říct o publikování po Save

V repozitáři není uvedena cílová větev, kterou má aplikace Pages CMS při Save použít. Určuje ji nastavení připojeného repozitáře v Pages CMS. Workflow reagují na větev `main`; produkční build navíc běží denně:

1. Push do `main`, ruční spuštění nebo plán `0 5 * * *` UTC spustí `.github/workflows/main.yml`: nastaví Node 24 a pnpm 10, nainstaluje závislosti příkazem `pnpm install --frozen-lockfile`, spustí `pnpm build`, nahraje `dist` a nasadí GitHub Pages. Astro `site` je nastaveno na `https://3dtweets.com`. Plánovaný běh je v 06:00 CET nebo 07:00 CEST.
2. Push změny v `src/assets/models/**` do `main` navíc spustí `.github/workflows/optimize-images.yml`. Po konverzi workflow zapíše WebP a změněný Markdown zpět do `main` a explicitně vyvolá nový `workflow_dispatch` hlavního produkčního workflow.
3. Protože hlavní workflow reaguje na každý push do `main`, commit s novým obrázkem může spustit build také před dokončením optimalizace; po optimalizačním commitu je vyžádán další build. Ten publikuje výsledný WebP obsah.
4. Workflow nemají nastavenou pevnou dobu nasazení ani časovou garanci. Konkrétní průběh a čekání se ověřuje v GitHub Actions; z kódu nelze slíbit přesný čas dostupnosti na doméně.

Angličtina a čeština se neupravují automatickým překladem. Blog má kolekce `blog` a `blog-cs`; TweetONE má oddělené kolekce `tweetone-en` a `tweetone-cs`, každou se sedmi soubory. Astro používá výchozí jazyk EN bez prefixu a český prefix `/cs/`; stránky TweetONE vybírají složku `en/` nebo `cs/` a řadí sekce podle pole `order`.

### Co upravit v CMS a co přes VS Code

#### Přímo přes Pages CMS

- **Blogové články:** vytvářet a upravovat EN a CS články v odpovídající kolekci. CMS nabízí metadata, kategorie, parametry tisku, obrázky, galerii a Markdown rich-text tělo.
- **TweetONE dokumentaci:** upravovat samostatné sekce EN a CS, jejich pořadí, střídání pozadí, volitelnou galerii/specifikace a celé Markdown tělo. Karty, seznamy, konfigurace, odkazy, tabulky, obrázky a samostatné YouTube odkazy zapisovat přímo do Markdownu.
- Změna titulku existující položky nemá přejmenovat její soubor, protože je `rename` vypnuté. Překlad je třeba uložit do kolekce druhého jazyka.

V `.pages.yml` nejsou položky pro úvodní stránku, O nás, služby, ceny, tým, reference, navigaci, CSV ani styl stránky.

#### Vyžaduje zásah vývojáře ve VS Code

| Obsah nebo chování | Zdroj v projektu |
|---|---|
| Hlavní navigace, přepínače motivu/jazyka a překlady UI (EN/CS) | `src/i18n/ui.ts`, `src/i18n/utils.ts`, `src/components/NavBar.astro`, `ThemeToggle.astro` a `LanguageSwitch.astro` |
| Texty a struktura domovské stránky | `src/pages/index.astro`, `src/pages/cs/index.astro` |
| Obecné údaje webu (název, e-mail, adresa, URL) | `src/data/site.ts` |
| Služby | `src/data/services.ts` |
| Cenové plány | `src/data/pricing.ts` |
| Tým a hodnoty | `src/data/team.ts`, `src/assets/team/`, `src/pages/about.astro`, `src/pages/cs/about.astro` |
| Blogový karuzel, filtr kategorií a feed | `src/components/blog/BlogPostSlider.astro`, `src/components/blog/CategoryFilter.astro`, `src/components/blog/BlogNewsFeed.astro`, `src/pages/blog/index.astro`, `src/pages/cs/blog/index.astro` |
| Autorské profily a řádek v detailu blogu | `src/data/authors.ts`, `src/utils/blog.ts`, `src/components/blog/AuthorByline.astro`, `src/assets/team/vaclav-avatar.webp`, `src/assets/team/Tweet219.webp`, `src/assets/team/3dtweetTeam.webp`, `src/pages/blog/[...slug].astro`, `src/pages/cs/blog/[...slug].astro` |
| Reference / ukázky | `src/data/testimonials.ts` |
| Tabulky materiálů | `src/data/en/materials.csv`, `src/data/cs/materials.csv`; načítá je `src/components/MaterialsList.astro` |
| Designové tokeny, navigace a Bulma Sass | `src/assets/styles/main.scss` |
| URL routy, schémata obsahu a validace Markdown frontmatteru | `src/pages/`, `src/content.config.ts`, `astro.config.mjs` |

Materiálové CSV očekávají sloupce `name,manufacturer,type,description`. Stránky je parsují při buildu, takže je třeba zachovat jejich hlavičku a počet polí. Změny tras, formulářů, rozložení nebo CSS nejsou editací textu v Pages CMS; vyžadují odpovídající změnu komponent a následný build.

#### Projektové prostředí

`package.json` vyžaduje Node `>=22.22.0`; `.nvmrc` obsahuje `24.22.1`. Závislosti jsou spravovány pnpm a `pnpm-lock.yaml`. Astro má výchozí locale `en`, locale `cs` a `prefixDefaultLocale: false`.
