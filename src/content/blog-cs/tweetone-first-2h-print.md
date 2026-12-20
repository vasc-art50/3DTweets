---
title: "TweetONE: Nový zdroj, úspěšný Z-tilt a první dvouhodinový tisk"
description: "Po vynucené pauze způsobené poruchou napájecího zdroje jsme TweetONE osadili výkonnějším PSU a oslavili první dvouhodinový tisk. Podívejte se na výsledky Z-tiltu, bed meshe i plány na další ladění."
pubDate: 2026-12-20
tags:
  - 3d-printing
  - TweetONE
  - CoreXY
  - Klipper
  - tuning
category: TweetONE
author: 3DTweet team
heroImage: ../../assets/images/tweetone-first-2h-print/20261220_110616.webp
gallery:
  - ../../assets/images/tweetone-first-2h-print/20261220_110616.webp
  - ../../assets/images/tweetone-first-2h-print/20261220_110520.webp
  - ../../assets/images/tweetone-first-2h-print/2026-12-20-111413.webp
  - ../../assets/images/tweetone-first-2h-print/2026-12-20-111309.webp
  - ../../assets/images/tweetone-first-2h-print/2026-12-20-111519.webp
  - ../../assets/images/tweetone-first-2h-print/20261220_110932.webp
  - ../../assets/images/tweetone-first-2h-print/20261220_122754.webp
  - ../../assets/images/tweetone-first-2h-print/20261220_135143.webp
---

Kdo někdy stavěl vlastní 3D tiskárnu, ten ví, že cesta od prvního pohybu os k naprosto spolehlivým výtiskům málokdy bývá přímočará. Na projektu **TweetONE** jsme si v posledních týdnech dali neplánovanou pauzu – ale jak už to tak bývá, každá překážka nás nakonec posunula k robustnějšímu řešení.

https://youtu.be/mq3XzaBGBEs

## Krizový moment: Když odejde napájecí zdroj

Před několika týdny nám při testování a ladění odešel původní napájecí zdroj. Podařilo se nám jej opravit, ale v duchu hesla *„co se pokazí jednou při testech, pokazí se podruhé uprostřed dvanáctihodinového tisku“*, jsme se rozhodli neriskovat.

Místo vracení opraveného kusu jsme sáhli po **výkonnějším a spolehlivějším PSU**. I když nás výměna a následná kontrola elektroinstalace trochu zdržely, přineslo to do celé stavby obrovskou výhodu: větší výkonovou rezervu pro budoucí zátěž a klidnější spaní při delších testech.

![Celkový pohled na TweetONE v testovací fázi](../../assets/images/tweetone-first-2h-print/20261220_110616.webp "TweetONE po instalaci nového napájecího zdroje – červená cedulka mluví za vše: ! TESTING IN PROGRESS !")

![Detail tiskové hlavy TweetONE nad podložkou](../../assets/images/tweetone-first-2h-print/20261220_110520.webp "Pohled na tiskovou hlavu, lineární vedení a řemeny osy X/Y připravené na ostrý test")

## Homing, Z-tilt a Bed Mesh na jedničku

Jakmile byla tiskárna znovu pod proudem, přišla chvíle pravdy – ověření senzoriky, kinematiky a vyrovnávání podložky v Klipperu (s využitím **BTT Eddy** a nástrojové desky **EBB36**).

* **Homing:** Všechny osy najíždějí přesně a opakovatelně bez zaváhání.
* **Z-tilt (Triple-Z):** Srovnání tří nezávislých Z šroubů zafungovalo ukázkově. Už na druhý pokus (`Retries: 2/6`) se rozsah měřených bodů dostal na parádních **$0.002431\text{ mm}$** (při nastavené toleranci **$0.005000\text{ mm}$**).
* **Bed Mesh:** Skenování podložky proběhlo rychle a úspěšně. V náhledu výškové mapy je krásně vidět mírné prohnutí podložky v rozsahu do $\pm 0.1\text{ mm}$, se kterým si ale Klipper při tisku první vrstvy hravě poradí.

![Z-tilt v konzoli Mainsail](../../assets/images/tweetone-first-2h-print/2026-12-20-111413.webp "Konzole Mainsail: Z-tilt vyrovnal podložku s přesností 0.002431 mm")

![Heightmap podložky](../../assets/images/tweetone-first-2h-print/2026-12-20-111309.webp "Výsledná výšková mapa (Bed Mesh) v rozhraní Mainsail")

## První dvouhodinový tisk jako důkaz spolehlivosti

S čistou výškovou mapou a srovnaným gantry jsme konečně mohli spustit delší reálnou zakázku (`KeystoneReline (1).gcode`). Tiskárna bez jediného zádrhelu běžela **2 hodiny** a úspěšně dokončila celou úlohu.

![Náhled tisku v G-code vieweru](../../assets/images/tweetone-first-2h-print/2026-12-20-111519.webp "G-code náhled prvního dvouhodinového tisku s několika díly a podpěrami")

Je to pro nás jeden z prvních velkých úspěchů a hlavně potvrzení, že mechanický základ, elektronika i nové napájení spolupracují tak, jak mají. Na fotce z první vrstvy je ale dobře vidět, že **flow nastavení tiskové hlavy ještě není ideální** – povrch vykazuje drobné zvlnění a stopy po přeextruzi, které v rámci dalšího ladění snadno doladíme.

![Detail první vrstvy při tisku](../../assets/images/tweetone-first-2h-print/20261220_110932.webp "První vrstva: dobrá adheze k podložce, ale flow a Z-offset si ještě zaslouží jemné doladění")

V průběhu tisku jsme sledovali i chování stromových podpěr a stabilitu vyšších vrstev. Mechanika i chlazení držely stopu bez posunu vrstev a podpěry rostly naprosto spolehlivě až do finálního dokončení.

![Tisk v polovině – stromové podpěry a díly](../../assets/images/tweetone-first-2h-print/20261220_122754.webp "Střední fáze tisku: čisté rozložení dílů a spolehlivé uchycení k podložce")

![Dokončování 2hodinového tisku](../../assets/images/tweetone-first-2h-print/20261220_135143.webp "Finální fáze dvouhodinového tisku – stromové podpěry drží přesně tam, kde mají")

## Co nás čeká dál?

Teď, když máme ověřenou základní spolehlivost, nás čeká ta nejzábavnější část – **jemné doladění**:

1. **Kalibrace extruze a flow:** Vyladit dávkování filamentu, aby první vrstva i drobné detaily byly ostré jako břitva.
2. **Tlaková kompenzace (Pressure Advance) a Input Shaper:** Posunout tiskové rychlosti výše bez ztráty kvality.
3. **Zvážení silnějších motorů:** Při testování limitů kinematiky se rozhodneme, zda stávající krokáče stačí, nebo zda sáhneme po výkonnějších motorech, které naplno využijí potenciál nového zdroje i tuhého rámu.

Ladění TweetONE rozhodně nekončí – naopak se teprve pořádně rozjíždí. Sledujte náš blog pro další updaty z dílny!