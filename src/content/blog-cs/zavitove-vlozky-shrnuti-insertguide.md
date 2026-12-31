---
title: "Závitové vložky bez praskání: velké shrnutí pravidel z InsertGuide a praxe na 3DTweets"
description: "Podrobný přehled klíčových zásad pro návrh děr, hloubky, síly stěny a nálitků pro mosazné závitové vložky – od M3 a M5 až po nejčastější příčiny selhání."
pubDate: 2026-12-30
draft: true
unlisted: false
tags:
  - 3d-printing
  - heat-set-inserts
  - cad
  - engineering
  - tools
  - insertguide
category: projects
author: Václav
galleryFolder: models/heat-set-inserts
---

> **[TODO: HERO OBRÁZEK]** Cílový soubor: `../../assets/models/heat-set-inserts/hero-insert-boss.webp`.

Mosazné závitové vložky (heat-set inserts) jsou v 3D tisku jedním z nejlepších způsobů, jak ze „spotřebního plastu“ udělat rozebíratelný, servisovatelný spoj. Zároveň jsou ale místem, kde stačí pár desetin milimetru vedle a celý tříhodinový výtisk skončí v koši – buď se vložka při prvním dotažení protočí, nebo nálitek jednoduše praskne.

Když jsme na [3DTweets – Nástroje](/cs/tools/heat-set-inserts/) stavěli našeho asistenta pro návrh otvorů podle tabulek CNC Kitchen, chtěl jsem si ověřit, jak se naše pravidla potkávají s dalšími specializovanými příručkami. Jako skvělý kontrolní zdroj posloužil web **InsertGuide.com**. Tady je ucelené shrnutí toho nejdůležitějšího ze všech jeho klíčových průvodců – přeložené do řeči reálné dílny.

> **[TODO: SCHÉMA 1 – PRŮŘEZ NÁLITKU]** Řez nálitkem pro vložku: průměr otvoru `D2`, hloubka slepé díry `L + 1 mm`, síla stěny `W min` kolem celého obvodu a náběhová sražená hrana.

## 1. Správný průměr díry: M3 vs. M5 (proč nestačí „odhad“)

Základní chyba při návrhu je modelovat díru podle vnějšího průměru vroubkování vložky. Vložka potřebuje plast **přetavit a zatlačit do svých drážek**, nikoli jen volně spadnout dovnitř nebo násilně roztrhnout stěnu.

* **U M3 vložek** (podle [průvodce pro M3](https://insertguide.com/m3-heat-set-insert-hole-size-for-3d-printed-parts/)) se i malá odchylka o 0,2 mm okamžitě projeví. Příliš velká díra znamená, že se vroubkování nemá do čeho zakousnout; příliš malá vyhrne před sebou roztavený plast a ucpe závit.
* **U M5 vložek** (viz [průvodce pro M5](https://insertguide.com/m5-heat-set-insert-hole-size-for-3d-printed-parts/)) jsou síly i objem vytlačeného plastu násobně větší. Tady už nejde jen o to, aby vložka „nějak držela“, ale aby se při utahování šroubu neroztáhla celá stěna.

> **[TODO: OBRÁZEK]** Sem doplnit: *Ukázka rozdílu velikostí a náběhů pro vložky M3 a M5 v tištěném zkušebním bloku* (cílový soubor: `../../assets/models/heat-set-inserts/m3-vs-m5-test-block.webp`).

## 2. Hloubka otvoru: kam má jít přebytečný plast?

Článek [Heat-Set Insert Hole Depth Chart](https://insertguide.com/heat-set-insert-hole-depth-chart-for-3d-printed-parts/) připomíná pravidlo, na které se často zapomíná: **slepá díra nesmí mít stejnou hloubku jako délka vložky**.

* Vždy přidejte rezervu (typicky **+1 mm**, u delších nebo silnějších vložek i více), aby měl roztavený plast kam uniknout.
* Pokud díru uděláte přesně na doraz, plast se nemá kam vytlačit a vyleze buď nahoru (kde překáží dosedací ploše víka), nebo rovnou do vnitřního závitu vložky.
* Přesně tohle pravidlo hlídá i náš [asistent na 3DTweets](/cs/tools/heat-set-inserts/), kde v CAD tabulce automaticky počítá hloubku `L + 1 mm`.

## 3. Nálitky (bosses) a minimální síla stěny

Sebelepší průměr díry nezachrání špatný nálitek. Z průvodců [How to Design Bosses](https://insertguide.com/guides/guides-how-to-design-bosses-for-heat-set-inserts/) a [Minimum Wall Thickness Reference](https://insertguide.com/heat-set-insert-minimum-wall-thickness-reference-for-3d-printed-parts/) vyplývají tři nekompromisní zásady:

1. **Nešetřete na stěně (`W min`).** Okolo vložky musí zůstat souvislá masa materiálu – ideálně tvořená přímo **perimetry**, ne řídkou výplní (infill). Když vložku zatavíte jen do dvou perimetrů a 15% gyroidu, při prvním utažení se celá „vykroutí“ ven.
2. **Napojte nálitek na okolí.** Samostatně stojící tenký sloup bez žebra nebo rádiusu u základny se chová jako páka. Zaoblení paty (fillet) a žebra výrazně zvyšují odolnost proti vytržení i proti ohybu.
3. **Pozor na okraj dílu.** Pokud je vložka příliš blízko vnější stěny krabičky, při zatavování se stěna vyboulením zdeformuje nebo v jejím nejtenčím místě praskne.

## 4. Jak vybrat správnou vložku pro daný úkol

Jak rozebírá [How to Choose Heat-Set Inserts](https://insertguide.com/guides/how-to-choose-heat-set-inserts-for-3d-printed-parts/), neexistuje jedna univerzální vložka pro všechno:
* **Krátké (short)** šetří místo v tenkých víkách a nízkých krabičkách, ale snesou menší vytrhávací sílu.
* **Standardní a dlouhé (standard / tall)** jsou určené pro nosné spoje a konstrukční části (jako u naší tiskárny TweetONE).
* **S osazením / přírubou** nebo různými typy vroubkování (přímé vs. křížové/šroubovicové) rozhodují o tom, jestli spoj drží lépe proti *vytažení* nebo proti *protočení*.

## 5. Proč závitové vložky selhávají (a jak tomu předejít)

Nejčastější scénáře selhání přehledně shrnuje [Why Heat-Set Inserts Fail](https://insertguide.com/guides/why-heat-set-inserts-fail-in-3d-printed-parts/). V dílně se v podstatě pořád dokola opakují čtyři stejné chyby:

| Příčina | Projev | Oprava v návrhu / tisku |
| :--- | :--- | :--- |
| Slabá stěna / infill | Prasknutí nebo protočení | Víc perimetrů a `W min` |
| Teplota hrotu | Křivý vtisk nebo spálení | Lehce nad teplotu tisku |
| Tlak místo tepla | Stržení vrstev | Lehký tlak, nechat teplo |
| Mělká slepá díra | Plast v závitu | Rezerva `L + 1 mm` |

> **[TODO: SCHÉMA 2 – SROVNÁNÍ ZATÍŽENÍ]** Porovnání: řídký infill + málo perimetrů (riziko protočení/vytržení) vs. plné perimetry kolem `D2` (pevné ukotvení vroubkování).

## Jak to využít přímo na 3DTweets

Všechna tahle pravidla nemusíte nosit v hlavě. V našem [asistentovi pro závitové vložky na `/cs/tools/heat-set-inserts/`](/cs/tools/heat-set-inserts/) si stačí vybrat závit (metrický i palcový/UN), délkový profil a orientaci tisku. Nástroj vám rovnou ukáže doporučený průměr otvoru `D2`, hloubku `L + 1`, minimální sílu stěny `W min` i počet perimetrů pro váš slicer – bez nutnosti pokaždé znovu hledat tabulky po internetu.

## Reference a zdroje
1. InsertGuide – *M3 Heat-Set Insert Hole Size for 3D Printed Parts* ([insertguide.com/m3-heat-set-insert-hole-size-for-3d-printed-parts/](https://insertguide.com/m3-heat-set-insert-hole-size-for-3d-printed-parts/)).
2. InsertGuide – *M5 Heat-Set Insert Hole Size for 3D Printed Parts* ([insertguide.com/m5-heat-set-insert-hole-size-for-3d-printed-parts/](https://insertguide.com/m5-heat-set-insert-hole-size-for-3d-printed-parts/)).
3. InsertGuide – *Heat-Set Insert Hole Depth Chart for 3D Printed Parts* ([insertguide.com/heat-set-insert-hole-depth-chart-for-3d-printed-parts/](https://insertguide.com/heat-set-insert-hole-depth-chart-for-3d-printed-parts/)).
4. InsertGuide – *How to Design Bosses for Heat-Set Inserts* ([insertguide.com/guides/guides-how-to-design-bosses-for-heat-set-inserts/](https://insertguide.com/guides/guides-how-to-design-bosses-for-heat-set-inserts/)).
5. InsertGuide – *Heat-Set Insert Minimum Wall Thickness Reference for 3D Printed Parts* ([insertguide.com/heat-set-insert-minimum-wall-thickness-reference-for-3d-printed-parts/](https://insertguide.com/heat-set-insert-minimum-wall-thickness-reference-for-3d-printed-parts/)).
6. InsertGuide – *How to Choose Heat-Set Inserts for 3D Printed Parts* ([insertguide.com/guides/how-to-choose-heat-set-inserts-for-3d-printed-parts/](https://insertguide.com/guides/how-to-choose-heat-set-inserts-for-3d-printed-parts/)).
7. InsertGuide – *Why Heat-Set Inserts Fail in 3D Printed Parts* ([insertguide.com/guides/why-heat-set-inserts-fail-in-3d-printed-parts/](https://insertguide.com/guides/why-heat-set-inserts-fail-in-3d-printed-parts/)).