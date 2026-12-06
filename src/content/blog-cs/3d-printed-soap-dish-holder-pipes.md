---
title: "Nacvakávací držák na mýdlo pro stojan na toaletní papír: Fyzika a konstrukce jednoduchého klipu"
description: "Jak jsme spočítali ideální úhel otevření, tloušťku stěny a samosvorné tření pro misku na mýdlo z PETG, která bez vrtání drží na hladkých chromovaných trubkách."
pubDate: 2026-12-06
draft: false
unlisted: false
tags:
  - 3d-tisk
  - funkcni-tisk
  - koupelna
  - PETG
  - konstrukce
category: our-models
# printablesUrl: https://www.printables.com/model/YOUR-MODEL-ID
author: Vaclav
printSpecs:
  material: PETG
  layerHeight: 0.20 mm
  infill: 50 % Gyroid (100 % perimetrů na klipech)
  supports: Bez podpěr
heroImage: ../../assets/models/snap-on-soap-holder/soap_holder_design.webp
galleryFolder: models/snap-on-soap-holder
---

Volně stojící chromované stojany na toaletní papír jsou praktické, ale prostor mezi jejich svislými tyčkami zůstává úplně nevyužitý. Místo vrtání do koupelnových obkladů nebo přísavkových držáků, které časem stejně spadnou, jsme navrhli **nacvakávací držák na mýdlo**, který obě svislé trubky čistě přemostí.

Ačkoliv na první pohled vypadá jako obyčejný koupelnový doplněk, návrh spolehlivého pružného spoje na leštěném chromu vyžaduje skloubit mechaniku ohybu tenkostěnného nosníku, tečení plastů i tribologii hladkých povrchů.

## 1. Mechanika C-klipu: Úhel otevření vs. tloušťka stěny

Při pohledu na konstrukci stojanu — dvě hladké chromované trubky o vnějším průměru **Ø 19 mm** s vnitřní roztečí **129,9 mm** — bylo hlavní výzvou navrhnout klip, který půjde snadno nacvaknout rukou bez prasknutí, ale zároveň si po zaklapnutí udrží dostatečné svěrné předpětí.

C-klip se při nasazování chová jako zakřivený vetknutý nosník. Aby prošel přes trubku, musí se jeho čelisti pružně rozevřít ze vstupní mezery (*w*) na plný průměr trubky (*D*).

> **Geometrie vstupního otvoru klipu**
>
> Pro trubku o průměru $D$ a celkový úhel otevření $\alpha$ (ve stupních) odpovídá šířka vstupní mezery $w$ tětivě kružnice:
>
> $$
> w = D \cdot \sin\left(\frac{\alpha}{2}\right)
> $$
>
> Odtud plyne potřebný úhel otevření $\alpha$ v závislosti na požadovaném roztažení čelistí $\Delta d = D - w$:
>
> $$
> \alpha = 2 \cdot \arcsin\left(1 - \frac{\Delta d}{D}\right)
> $$

Pokud zvolíme příliš silnou stěnu klipu, bude čelist extrémně tuhá a při nasazování překročí mez pružného poměrného prodloužení materiálu (*ε*<sub>max</sub>) — výsledkem je zbělání plastu nebo okamžité prasknutí mezi vrstvami.

> **Maximální dovolená tloušťka stěny**
>
> Aby napětí na vnitřním hřbetu C-klipu zůstalo v bezpečné pružné oblasti ($\varepsilon_{\max}$ ≈ 2,5–3,0 % pro PETG oproti pouhým 1,2–1,5 % u křehčího PLA), řídí se maximální tloušťka stěny $t_{\max}$ vztahem:
>
> $$
> t_{\max} \approx \frac{\pi \cdot \varepsilon_{\max} \cdot (D + t)^2}{2 \cdot (D - w)}
> $$
>
> Na trubce o průměru **19 mm** by masivní 5mm stěna nešla rukou vůbec roztáhnout bez zlomení. Zvolená tloušťka stěny **3,2 mm** v kombinaci s úhlem otevření **115°** (klip objímá **245°** obvodu trubky) představuje ideální kompromis: čelisti se při nasazování rozevřou zhruba o 1,8 mm a po zaklapnutí pevně sevřou profil.

Aby klip neztratil svěrnou sílu ani po usazení, je jeho vnitřní průměr v CADu navržen o **0,25 mm menší** než reálná trubka (**Ø 18,75 mm** v modelu pro **Ø 19,0 mm** trubku). Náběhové hrany vstupu jsou navíc zkosené, aby se čelisti při zatlačení hladce rozevřely a nepoškrábaly chrom.

## 2. Podmínka samosvornosti na hladkém chromu

Leštěný chrom má proti hladkému tištěnému plastu velmi nízký součinitel smykového tření (*μ* ≈ 0,15–0,20). Samotné radiální sevření klipu by mokré mýdlo — natož tlak ruky při jeho zvedání — neudrželo. Držák proto musí využít **klopný moment** od vyloženého těžiště misky, který klip na trubce vzpříčí.

> **Fyzikální podmínka samosvornosti**
>
> Označme *L* jako vyložení těžiště mýdla od osy trubek (typicky ~60 mm), *H* jako výšku objímky klipu a *μ* jako součinitel tření. Aby klopný moment vyvolal na horní a dolní hraně klipu dostatečnou třecí sílu a držák nesjel dolů, musí platit podmínka pro minimální kritickou výšku:
> `H_min > L / μ`
> U holého plastu na hladkém chromu (*μ* ≈ 0,18) a vyložení *L* = 60 mm by samotné tření vyžadovalo absurdně vysoký úchyt (`H_min > 333 mm`).

## **Tento fyzikální limit jsme vyřešili dvěma konstrukčními prvky:**
**Přemostění obou tyček s kónickým přechodem (Rho 0,5):**\
 Propojením obou svislých trubek na rozteči **129,9 mm** získáme dvojnásobnou třecí plochu a úplnou eliminaci kroucení. Plynulý přechod mezi kruhovými klipy a středovým nosníkem pomocí kónických křivek (**Rho 0,5**) odstraňuje ostré rohy, ve kterých by se při ohýbání koncentrovalo napětí.\
**Zvýšení tření uvnitř čelistí:**\
 Při praktické výšce objímky **H = 30 mm** jsme na vnitřní stěnu klipu přidali mělké vybrání (**0,6 mm**). Vlepením tenkého proužku gumy (např. ze staré duše) nebo tenké oboustranné pásky 3M VHB vzroste součinitel tření z *μ* ≈ 0,18 na *μ* ≈ 0,80, čímž kritická samosvorná výška klesne hluboko pod navržených 30 mm.

## 3. Proč tisknout výhradně z PETG

Zatímco PLA je tuhé a skvěle se tiskne pro statické držáky, nacvakávací klip je pod **trvalým mechanickým předpětím** 24 hodin denně. PLA pod dlouhodobým tlakem podléhá tzv. **tečení materiálu (creep / relaxaci napětí)** — během několika týdnů čelisti povolí, ztratí svěrnou sílu a držák začne po hladkých tyčkách sjíždět.

**PETG** nabízí vyšší tažnost při samotném nacvakávání, bez problému odolává vlhkému prostředí koupelny a dlouhodobě si drží pružné předpětí.

## Doporučené nastavení tisku

Aby souvislá vlákna perimetrů kopírovala ohybové namáhání C-klipů, **tiskněte držák naležato**, nikoliv na výšku:

**Materiál:** PETG\
**Výška vrstvy:** 0,20 mm\
**Perimetry a výplň:** Zvolte dostatečný počet perimetrů (např. 8 perimetrů s 0,4mm tryskou), aby stěna klipu (**3,2 mm**) byla tištěná **100 % plně**, a pro středovou misku použijte výplň **50 % Gyroid**.\
**Podpěry:** Nejsou potřeba.

*Model je aktuálně ve fázi prototypu a testovacího tisku — brzy doplníme fotografie finálního kusu i odkaz ke stažení na Printables.*