---
title: "Kalibrace CoreXY tiskárny s přímým extruderem: Od testů v OrcaSliceru k PrusaSliceru a Klipperu"
description: "Podrobný postup kalibrace Pressure Advance, průtoku, teploty, retrakce a Input Shaperu na vlastní CoreXY tiskárně s Klipperem – s použitím kalibračních nástrojů OrcaSliceru a přenesením přesných výsledků do PrusaSliceru."
pubDate: 2026-12-31
draft: false
unlisted: false
tags:
  - 3d-printing
  - klipper
  - calibration
  - orcaslicer
  - prusaslicer
  - corexy
  - tweetone
  - input-shaper
  - accelerometer
category: projects
author: Frank
printSpecs:
  material: PLA (kalibrace přímého extruderu)
  layerHeight: 0.20 mm
  infill: Nelze použít (kalibrační výtisky)
  supports: Bez podpor
heroImage: ../../assets/models/calibration/pa-pattern-test.webp
gallery:
  - ../../assets/models/calibration/pa-pattern-test.webp
  - ../../assets/models/calibration/temp-tower.webp
  - ../../assets/models/calibration/retraction-before-zhop.webp
  - ../../assets/models/calibration/retraction-after-zhop.webp
  - ../../assets/models/calibration/mainsail-input-shaper-console.webp
---

Při ladění vlastní CoreXY tiskárny s Klipperem, jako je naše **TweetONE**, záleží i na volbě sliceru. Pro každodenní přípravu tisku zůstává **PrusaSlicer** spolehlivým pracantem. Pro systematickou kalibraci filamentu má ale **OrcaSlicer** zásadní praktickou výhodu: vestavěné parametrické generátory kalibračních výtisků (vzory pro Pressure Advance, dvouprůchodové dlaždice pro průtok, teplotní a retrakční věže), které PrusaSlicer zatím nativně nenabízí.

Praktický postup je jednoduchý: **spustit kalibrační sadu v OrcaSliceru, vyladit Input Shaper v Klipperu, vyhodnotit naměřené výsledky a všechny ověřené hodnoty přenést do Klipperu a PrusaSliceru.**

V tomto návodu popisuji celou kalibraci krok za krokem – včetně skutečného řešení problému, kdy vypnutí jediného nastavení Z-hop proměnilo výtisk plný vláken v čistý retrakční test, i kalibrace Input Shaperu na sestavě **BTT Eddy + EBB36** naší tiskové hlavy.

https://youtu.be/ZqmnYj_xreo

---

## Proč při kalibraci záleží na pořadí

Kalibrační parametry se navzájem ovlivňují. Změna průtoku mění tlak v trysce, a tím posouvá nastavení Pressure Advance. Změna teploty mění viskozitu taveniny, která ovlivňuje vláknění i retrakci. Ideální pořadí je:

1. **Teplotní věž** – určí teplotní rozsah s ohledem na přilnavost vrstev a kvalitu převisů.
2. **Průtok (Extrusion Multiplier)** – zajistí rozměrovou přesnost a hladké horní plochy.
3. **Pressure Advance (PA)** – sladí tlak v extruderu se zrychlováním a zpomalováním CoreXY.
4. **Retrakce a Z-hop** – odstraní vláknění bez nedostatku materiálu ve švu nebo rizika tepelného přenosu do studené části.
5. **Input Shaper** – změří rezonanční frekvence rámu a portálu a potlačí ringing/ghosting při vysokém zrychlení.

Níže popisuji, jak naše zkoušky probíhaly v praxi – včetně toho, co se stane, když nastavíte PA před průtokem, a jak postup správně napravit.

---

## Krok 1: Pressure Advance (PA) – metoda vzoru

Pressure Advance kompenzuje pružnost roztaveného filamentu v hotendu při rychlých změnách rychlosti. Bez něj se rohy CoreXY vyboulí; při příliš vysoké hodnotě se naopak ztenčí nebo v nich vzniknou drobné dírky.

Pomocí testu **PA Pattern** v OrcaSliceru (níže je rozsah `0.00` až `0.08`) jsme hodnotili ostrost a souvislost vzorů ve tvaru písmene V:

![Kalibrační vzor Pressure Advance od 0.00 do 0.08](../../assets/models/calibration/pa-pattern-test.webp "Test vzoru Pressure Advance (9.5 mm³/s, 3000 mm/s²). Horní čáry (0.00–0.02) se vyboulí; u spodních hrozí ztenčení ve vrcholu.")

### Jak vzor správně vyhodnotit
* **Příliš nízká hodnota (`0.00` – `0.02`):** Zřetelný přebytek materiálu (vyboulení nebo zaoblení) přímo ve vrcholu písmene V.
* **Příliš vysoká hodnota (spodní okraj):** Na vnitřní straně rohu vznikají drobné dírky nebo mezery způsobené ztenčením. Extruder uvolní tlak příliš agresivně před dokončením zatáčky.
* **Optimální rozsah (`0.05` – `0.06`):** Roh je ostrý, plný a souvislý, **bez dírek**.

Mezi hodnotami `0.05` (bezpečnější, o něco plnější rohy pro vyšší pevnost) a `0.06` (nepatrně ostřejší rohy) poskytla nejlepší kompromis střední hodnota **`0.055`**.

### Uložení PA v Klipperu nebo v G-codu sliceru

Hodnotu `0.055` můžete použít dvěma způsoby:

1. **Globální výchozí hodnota v Klipperu (`printer.cfg`):**
   Otevřete Mainsail/Fluidd → `Machine` → `printer.cfg`, najděte `[extruder]` a nastavte:
   ```ini
   [extruder]
   pressure_advance: 0.055
   ```
   Uložte a restartujte. Dočasně ji můžete bez restartu vyzkoušet také v konzoli:
   ```gcode
   SET_PRESSURE_ADVANCE ADVANCE=0.055
   ```

2. **Přepsání hodnoty pro jednotlivý filament v PrusaSliceru (doporučeno při práci s více materiály):**
   Protože různé polymery (PLA, PETG, TPU) vykazují odlišnou stlačitelnost, přidání příkazu na konec startovacího G-codu za základní čáru zajistí použití přesné hodnoty hned při začátku tisku:
   ```gcode
   SET_PRESSURE_ADVANCE ADVANCE=0.055
   ```

![Startovací G-code PrusaSliceru s příkazem SET_PRESSURE_ADVANCE ADVANCE=0.055 na konci](../../assets/models/calibration/prusaslicer-start-gcode-pa.webp "Přidání SET_PRESSURE_ADVANCE ADVANCE=0.055 na konec startovacího G-codu PrusaSliceru po protažení trysky.")

> **Tip:** Umístění příkazu do **Printer Settings → Custom G-code → Start G-code** jej použije globálně pro všechny filamenty. Pokud jej chcete omezit na konkrétní filament, vložte jej místo toho do **Filament Settings → Custom G-code → Start G-code**. Během tisku můžete nastavenou hodnotu ověřit příkazem `SET_PRESSURE_ADVANCE` (bez parametrů) v konzoli Mainsailu.

---

## Krok 2: Průtok (Extrusion Multiplier)

Poté jsme spustili test **Flow Rate** v OrcaSliceru (`flowrate_0_0.2mm_PLA_Generic Klipper Printer_34m4s.gcode`, 10 vrstev). Výchozí hodnota v profilu filamentu byla **`0.98`** a nejhladší a nejčistší dlaždice v prvním průchodu měla označení **`-9`**.

https://youtu.be/ZqmnYj_xreo?t=10

![Panel Mainsailu s tiskem testu průtoku z OrcaSliceru](../../assets/models/calibration/mainsail-flowrate-print.webp "Panel Mainsailu s načtenou 34minutovou kalibrací průtoku (podložka 55 °C, BTT Eddy 40.5 °C, EBB36 38.3 °C).")

Častou začátečnickou chybou je zapsat `-9` někam do souboru `printer.cfg` v Klipperu. **Průtok do Klipperu nezapisujte.** Hodnota `rotation_distance` v Klipperu slouží výhradně k mechanické kalibraci extruderu (provádí se jednou pro danou sestavu). Průtok je vlastností materiálu a patří do sliceru.

Vzorec pro výpočet upraveného poměru:

$$\text{Flow}_{\text{new}} = \text{Flow}_{\text{old}} \times \frac{100 + \Delta}{100}$$

Po dosazení našich hodnot:

$$\text{Flow}_{\text{new}} = 0.98 \times \frac{100 + (-9)}{100} = 0.98 \times 0.91 = 0.8918 \approx \mathbf{0.89}$$

* **Kde hodnotu zadat v OrcaSliceru:** `Filament settings` (ikona tužky) → `Basic information` → `Flow ratio` → **`0.89`** (vždy používejte desetinnou tečku, nikoli čárku).
* **Kde hodnotu zadat v PrusaSliceru:** karta `Filament` → `Filament` → `Extrusion multiplier` → **`0.89`**.

> **Odborná poznámka:** Protože pokles průtoku o 9 % je značný, po úpravě vždy znovu ověřte Pressure Advance, pokud jste PA kalibrovali jako první. Zvažte také jemnou kalibraci průtoku ve druhém průchodu OrcaSliceru (**Pass 2**), která potvrdí, zda je středem optimálního rozsahu `0.89`, nebo jiná hodnota mezi `0.88–0.90`.

---

## Krok 3: Teplotní věž (`210 °C` – `230 °C`)

Pro nalezení nejvhodnějšího teplotního rozsahu tohoto PLA jsme vytiskli teplotní věž (`temperature_tower_0.2mm_PLA_Generic Klipper Printer_32m0s.gcode`, 250 vrstev), která po krocích 5 °C klesala z **230 °C** na **210 °C**.

https://youtu.be/ZqmnYj_xreo?t=85

![Panel Mainsailu při tisku teplotní věže na 230 C](../../assets/models/calibration/mainsail-temp-tower-print.webp "Teplotní věž při 16 % (vrstva 40/250), tryska 230.3 °C, podložka 55.0 °C, průtok 3.4 mm³/s a rychlost 53 mm/s.")

![Test teplotní věže od 230 C dole po 210 C nahoře](../../assets/models/calibration/temp-tower.webp "Teplotní věž v rozsahu 210–230 °C. Převisy a přemostění vycházejí nejčistěji při 215–220 °C; při 225–230 °C se začínají prohýbat.")

### Vizuální a mechanické vyhodnocení
* **225 °C – 230 °C (dole):** Spodní strany přemostění se začínají prohýbat a špičky levých převisů se kvůli přehřívání mírně zvedají.
* **215 °C – 220 °C (uprostřed):** Ostrá vystouplá čísla, čisté kruhové převisy vpravo a minimální průhyb vodorovných přemostění.
* **210 °C (nahoře):** Vizuálně velmi čistý tisk, nižší teplota však může někdy zhoršit soudržnost vrstev funkčních dílů.

**Rozhodnutí:**
* **`215 °C`** pro vzhledové výtisky, kde jsou důležité ostré detaily a převisy.
* **`220 °C`** pro funkční a konstrukční díly vyžadující pevnější spojení vrstev.
* **Teplota podložky:** Zvýšena z **`55 °C`** na **`60 °C`** – osvědčená hodnota pro PEI povrchy, která pomáhá omezit zvedání rohů PLA bez vzniku sloní nohy.

*(Rychlá mechanická kontrola: zkuste vrstvy věže zlomit rukou. Pokud se při `215 °C` snadno oddělují, nastavte `220 °C`.)*

---

## Krok 4: Retrakce a problém jménem Z-hop

Tato část byla během kalibrace nejpoučnější. Retrakční test byl původně nastaven od **`0 mm` do `4.0 mm`** (krok `0.1 mm`) – tedy v rozsahu mnohem vhodnějším pro Bowden než pro přímý extruder.

![Původní dialog retrakce v OrcaSliceru nastavený od 0 do 4 mm](../../assets/models/calibration/retraction-dialog-0-to-4.webp "Původní rozsah testu 0–4 mm (krok 0.1 mm) je pro přímý extruder příliš vysoký.")

![Retrakční věž s rovnoměrným jemným vlákněním po celé výšce](../../assets/models/calibration/retraction-before-zhop.webp "Jemné pavučinové vláknění přetrvávalo v celém rozsahu 0–4 mm, takže samotná délka retrakce nebyla hlavní příčinou.")

I při téměř `4.0 mm` pokrývalo obě věže rovnoměrné jemné vláknění. Když další zvyšování retrakce nepomáhá, **přestaňte ji zvyšovat** (nad přibližně `1.5 mm` u hotendu s přímým extruderem hrozí zatažení roztaveného plastu do studené části a ucpání). Místo toho zkontrolujte tři skutečné možné příčiny:

1. **Vlhkost filamentu** (vlhké PLA vytváří páru a vytéká i při retrakci).
2. **Příliš vysokou teplotu trysky**.
3. **Z-hop** (zvednutí trysky před každým přejezdem vytáhne z obvodu tenké vlákno roztaveného materiálu).

Kontrola **Printer settings → Extruder 1 → Z-Hop** v OrcaSliceru okamžitě odhalila hlavního podezřelého: **výška Z-hopu byla nastavena na `0.4 mm` s typem `Slope` (Sklon).**

![Nastavení Z-hopu v OrcaSliceru s výškou 0.4 mm a typem Slope](../../assets/models/calibration/orcaslicer-zhop-settings.webp "Z-hop byl aktivní s výškou 0.4 mm (Slope) a při každém přejezdu mezi věžemi vytahoval tenká vlákna.")

### Řešení
1. Nastavit **výšku Z-hopu** na **`0 mm`** (vypnuto).
2. Zúžit rozsah testu pro přímý extruder na **`0.4 mm` – `1.5 mm`** (krok `0.1 mm`).

![Dialog retrakce pro přímý extruder nastavený od 0.4 do 1.5 mm](../../assets/models/calibration/retraction-dialog-04-to-15.webp "Zúžený rozsah retrakčního testu pro přímý extruder: 0.4–1.5 mm po krocích 0.1 mm.")

![Čistá retrakční věž bez vláknění po vypnutí Z-hopu](../../assets/models/calibration/retraction-after-zhop.webp "Výsledek po nastavení Z-hopu na 0 mm: zcela čisté věže bez vláknění už od hodnoty 0.4 mm.")

https://youtu.be/ZqmnYj_xreo?t=254

Rozdíl byl okamžitý a úplný: **žádné vláknění už od samého spodku věží.** Protože byl test čistý již při `0.4–0.5 mm`, snížení předchozí retrakce z **`0.8 mm`** na **`0.5 mm` nebo `0.6 mm`** (při **`35–40 mm/s`**) šetří čas, omezuje obrušování filamentu a snižuje riziko drobných dírek v Z-švu.

### Ověřovací tisk: Voron Design Cube

Po vyladění průtoku, teploty, PA a retrakce jsme vytiskli standardní **Voron Design Cube** (`voron_design_cube_v8_0.2mm_PLA_Generic Klipper Printer_30m27s.gcode`, 150 vrstev) při **220 °C / 55 °C** (průtok `5.1 mm³/s`), abychom před testováním rezonancí ověřili celkovou kvalitu povrchu a teplotní stabilitu.

![Panel Mainsailu s tiskem Voron Design Cube dokončeným z 92 %](../../assets/models/calibration/mainsail-voron-cube-print.webp "Voron Design Cube při 92 % (vrstva 134/150), stabilní teplota trysky 219.7 °C a podložky 55.0 °C; BTT Eddy i EBB36 mají stabilních 42.8 °C.")

---

## Krok 5: Přenesení nastavení do PrusaSliceru

Po dokončení všech kalibračních testů v OrcaSliceru jsme ověřené hodnoty – spolu s rychlostním profilem OrcaSliceru `@MyKlipper` – převedli přímo do **PrusaSliceru**.

### 1. Přehled nastavení filamentu a tiskárny

| Parametr | Kalibrovaná hodnota | Kde nastavit v PrusaSliceru |
| :--- | :--- | :--- |
| **Nozzle Temp** | `215 °C` (vzhled) / `220 °C` (pevnost) | `Filament` → `Filament` → `Nozzle` |
| **Bed Temp** | `60 °C` | `Filament` → `Filament` → `Bed` |
| **Extrusion Multiplier** | `0.89` | `Filament` → `Filament` → `Extrusion multiplier` |
| **Retraction Length** | `0.5 mm` (nebo `0.6 mm`) | `Printers` → `Extruder 1` → `Retraction` → `Length` |
| **Retraction Speed** | `35 mm/s` | `Printers` → `Extruder 1` → `Retraction` → `Retraction speed` |
| **Lift Z (Z-Hop)** | `0 mm` (vypnuto) | `Printers` → `Extruder 1` → `Retraction` → `Lift Z` |
| **Pressure Advance** | `0.055` | `printer.cfg` nebo `Custom G-code` (`SET_PRESSURE_ADVANCE ADVANCE=0.055`) |

### 2. Převod rychlostního profilu (OrcaSlicer `@MyKlipper` → PrusaSlicer)

![Rychlostní profil OrcaSliceru 0.20mm Standard @MyKlipper](../../assets/models/calibration/orcaslicer-speeds.webp "Referenční rychlostní profil OrcaSliceru (0.20mm Standard @MyKlipper).")

![Nastavení rychlostí v PrusaSliceru před úpravou](../../assets/models/calibration/prusaslicer-speeds.webp "Cílová obrazovka nastavení rychlostí v PrusaSliceru.")

Zde je přesný převod shora dolů podle pořadí položek v PrusaSliceru:

| Pole v PrusaSliceru | Nová hodnota | Odpovídající nastavení OrcaSliceru |
| :--- | :--- | :--- |
| **Perimeters** | `200` mm/s | Inner wall (`200` mm/s) |
| **Small perimeters** | `50%` *(uveďte `%`)* | Small perimeters (`50%`) |
| **External perimeters** | `120` mm/s | Outer wall (`120` mm/s) |
| **Infill** | `200` mm/s | Sparse infill (`200` mm/s) |
| **Solid infill** | `200` mm/s | Internal solid infill (`200` mm/s) |
| **Top solid infill** | `100` mm/s | Top surface (`100` mm/s) |
| **Support material** | `150` mm/s | Support (`150` mm/s) |
| **Support material interface** | `80` mm/s | Support interface (`80` mm/s) |
| **Bridges** | `50` mm/s *(ponechte výchozí hodnotu)* | — |
| **Over bridges** | `0` mm/s *(ponechte výchozí hodnotu)* | — |
| **Gap fill** | `100` mm/s | Gap infill (`100` mm/s) |
| **Ironing** | `20` mm/s *(ponechte výchozí hodnotu)* | — |

Uložte upravené profily **Filament**, **Printer** a **Print Settings** v PrusaSliceru a získáte to nejlepší z obou světů: přesný kalibrační postup OrcaSliceru a následný tisk pomocí osvědčené kombinace PrusaSlicer + Klipper.

---

## Krok 6: Kalibrace Input Shaperu (integrovaný akcelerometr)

Pokud vaše CoreXY sestava používá na tiskové hlavě nebo sondě desku s integrovaným akcelerometrem – například variantu **BTT Eddy** s integrovanou IMU nebo desku tiskové hlavy CAN/USB, jako je EBB36/42 – nemusíte při každém napnutí řemenů nebo výměně hotendu dočasně připevňovat USB ADXL345.

Protože portál CoreXY přímo propojuje pohyb os X i Y s tiskovou hlavou, stačí Klipperu k měření a kompenzaci rezonancí obou os **jediný akcelerometr připevněný na tiskové hlavě**.

> **Kontrola hardwaru:** Před úpravou konfigurace ověřte, že přesná revize vaší desky skutečně obsahuje čip akcelerometru (obvykle `ADXL345` nebo `LIS2DW`). Základní sondy Eddy (například starší revize *BTT Eddy USB / Coil*) IMU nemají. Pokud ji vaše deska nemá, odkažte níže uvedenou konfiguraci na akcelerometr desky tiskové hlavy.

### Předpoklady: závislosti hostitelského systému

Klipper používá na hostitelském zařízení (Raspberry Pi / SBC) knihovnu `numpy` ke zpracování dat rychlé Fourierovy transformace (FFT) ze senzoru. Pokud ji ještě nemáte nainstalovanou, připojte se přes SSH a spusťte:

```bash
~/klippy-env/bin/pip install -v numpy
```

### 1. Mechanická příprava (nepřeskakujte)

Akcelerometr věrně změří **všechno**, včetně uvolněných součástí. Před spuštěním motorů:

- Zkontrolujte, že je deska Eddy nebo deska tiskové hlavy pevně připevněná k vozíku a neprohýbá se.
- Zajistěte správné odlehčení svazku kabelů nebo kabelu CAN, aby nenarážel do rámu.
- Při kontrole základního šumu vypněte ventilátory chlazení výtisku; nevyvážený ventilátor se projeví jako zdánlivé vibrace.

### 2. Konfigurace `printer.cfg`

Do souboru `printer.cfg` přidejte definici akcelerometru a sekci `[resonance_tester]`. Přesný `cs_pin` a `spi_bus` (nebo piny softwarového SPI) ověřte v dokumentaci zapojení od výrobce desky.

```ini
# Example for ADXL345 (replace section name with [lis2dw] if applicable)
[adxl345]
cs_pin: eddy:gpio...       # Replace with your board's exact CS pin
spi_bus: spi0a             # Or spi_software_... per your schematic
axes_map: x, y, z          # Optional: match the board's physical orientation

[resonance_tester]
accel_chip: adxl345        # Change to lis2dw if using that sensor
probe_points:
    125, 125, 20           # Center of the bed (X/2, Y/2, Z=20)
```

Soubor uložte a restartujte firmware Klipperu.

### 3. Ověření komunikace a základního šumu

Otevřete konzoli Mainsailu nebo Fluiddu a před rozkmitáním portálu proveďte dvě rychlé kontroly:

1. **Načtení hodnot senzoru:**
   ```gcode
   ACCELEROMETER_QUERY
   ```
   Měli byste obdržet aktuální hodnoty X, Y a Z. U stojící tiskárny by jedna osa (obvykle Z) měla ukazovat přibližně `9800` (gravitace v $\text{mm/s}^2$). Pokud dostanete chybu nebo vypršení časového limitu SPI, zkontrolujte `cs_pin`, `spi_bus` a název MCU.

2. **Kontrola základního šumu (tiskárna v klidu):**
   ```gcode
   MEASURE_AXES_NOISE
   ```
   Usilujte o hodnoty **výrazně pod 100** (ideálně v nízkých desítkách). Vysoký šum v klidu obvykle ukazuje na vibrace ventilátorů zdroje či řídicí jednotky nebo na uvolněné uchycení.

### 4. Spuštění kalibrace rezonancí

Nejprve proveďte homing tiskárny:

```gcode
G28
```

Poté spusťte automatické měření obou os:

```gcode
SHAPER_CALIBRATE
```

*Tip: Pokud chcete po úpravě řemene samostatně otestovat jednu osu, použijte `SHAPER_CALIBRATE AXIS=X` nebo `SHAPER_CALIBRATE AXIS=Y`.*

Tisková hlava se přesune do středu podložky (`X 125.00, Y 125.00, Z 20.00`) a projde rozsahem frekvencí, čímž vybudí vlastní rezonance rámu.

![Panel Mainsailu během kalibrace Input Shaperu v Klipperu](../../assets/models/calibration/mainsail-input-shaper-dashboard.webp "TweetONE stojí na X 125.00, Y 125.00, Z 20.00, zatímco Klipper počítá parametry Input Shaperu pro osu Y. BTT Eddy (31.8 °C) i EBB36 (29.8 °C) jsou připojené.")

### 5. Výsledky kalibrace naší TweetONE

Po dokončení měření Klipper zaznamenal obě datové sady CSV (`/tmp/calibration_data_x_20261230_092602.csv` a `/tmp/calibration_data_y_20261230_092602.csv`) a doporučené parametry vypsal přímo do konzole Mainsailu:

![Výstup konzole Mainsailu s výsledky Input Shaperu pro osy X a Y](../../assets/models/calibration/mainsail-input-shaper-console.webp "Skutečný výstup Klipperu SHAPER_CALIBRATE: osa X mzv na 71.2 Hz, osa Y 3hump_ei na 91.4 Hz (doporučené max_accel <= 5500 mm/s²).")

| Osa | Doporučený shaper | Frekvence | Poměr tlumení | Doporučené max. zrychlení |
| :--- | :--- | :--- | :--- | :--- |
| **X** | **`mzv`** | **`71.200 Hz`** | `0.100000` | — *(obvykle vyšší než u Y)* |
| **Y** | **`3hump_ei`** | **`91.400 Hz`** | `0.100000` | **`<= 5500 mm/s²`** |

Pro osu Y Klipper před výběrem **`3hump_ei`** vyhodnotil všech pět standardních shaperů:

| Shaper (osa Y) | Frekvence | Vibrace | Vyhlazení | Doporučené max. zrychlení |
| :--- | :--- | :--- | :--- | :--- |
| `zv` | `55.2 Hz` | `9.0%` | `0.057` | `<= 11900 mm/s²` |
| `mzv` | `59.8 Hz` | `4.6%` | `0.057` | `<= 10500 mm/s²` |
| `ei` | `51.0 Hz` | `0.1%` | `0.127` | `<= 4700 mm/s²` |
| `2hump_ei` | `54.0 Hz` | `0.0%` | `0.194` | `<= 3100 mm/s²` |
| **`3hump_ei`** | **`91.4 Hz`** | **`0.0%`** | **`0.108`** | **`<= 5500 mm/s²`** |

1. Uložte parametry shaperu do `printer.cfg`:
   ```gcode
   SAVE_CONFIG
   ```
2. **Je nutný ruční krok:** `SAVE_CONFIG` **automaticky neupraví** `max_accel` v sekci `[printer]`. Vezměte **nižší** ze dvou doporučených maximálních zrychlení (zde **`5500 mm/s²`** pro `3hump_ei` na ose Y) a ručně aktualizujte `max_accel` v `printer.cfg` i v profilu sliceru. Při překročení limitu se znovu objeví ghosting/ringing nebo se zaoblí ostré rohy.

### Rychlý přehled diagnostiky CoreXY

| Příznak | Pravděpodobná příčina | Doporučený postup |
| :---| :---| :---|
| **Dvojité vrcholy v grafu** | Nerovnoměrné napnutí řemenů A/B nebo uvolněný červík napínací či hnací kladky | Napněte oba řemeny rovnoměrně a zkontrolujte červíky kladek |
| **Výrazně odlišné frekvence X a Y** | Drhnoucí lineární vedení, nesymetrická hmotnost portálu nebo zkřížený rám | Zkontrolujte souosost vedení a pravoúhlost portálu |
| **Vysoký základní šum (> 100)** | Vibrace ventilátoru nebo uvolněné uchycení senzoru | Během testu vypněte ventilátory a utáhněte uchycení desky |
| **Vypršení časového limitu SPI / žádná data** | Nesprávný `cs_pin`, `spi_bus` nebo název MCU | Porovnejte nastavení s dokumentací zapojení desky pro Klipper |

#### Kdy kalibraci zopakovat

Příkaz `SHAPER_CALIBRATE` spusťte znovu po každém napnutí řemenů, výměně hotendu nebo extruderu, přemístění tiskárny na jiný stůl či povrch nebo po připevnění těžkého příslušenství k portálu.
