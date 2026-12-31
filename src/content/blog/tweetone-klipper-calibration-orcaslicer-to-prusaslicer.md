---
title: "Calibrating a Direct-Drive CoreXY Printer: From OrcaSlicer Test Prints to PrusaSlicer & Klipper"
description: "A complete walkthrough of calibrating Pressure Advance, Flow Rate, Temperature, Retraction, and Input Shaper on a custom Klipper CoreXY printer—using OrcaSlicer's built-in calibration tools and porting the exact results into PrusaSlicer."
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
category: TweetONE
author: Frank
printSpecs:
  material: PLA (Direct-Drive Calibration)
  layerHeight: 0.20 mm
  infill: N/A (Calibration Prints)
  supports: No supports
heroImage: ../../assets/models/calibration/pa-pattern-test.webp
gallery:
  - ../../assets/models/calibration/pa-pattern-test.webp
  - ../../assets/models/calibration/temp-tower.webp
  - ../../assets/models/calibration/retraction-before-zhop.webp
  - ../../assets/models/calibration/retraction-after-zhop.webp
  - ../../assets/models/calibration/mainsail-input-shaper-console.webp
---

When dialing in a custom CoreXY printer running Klipper—like our **TweetONE** build—slicer choice matters. For daily slicing, **PrusaSlicer** remains a reliable workhorse. However, when it comes to methodical filament calibration, **OrcaSlicer** has a major practical advantage: built-in parametric calibration generators (Pressure Advance patterns, two-pass Flow Rate tiles, Temperature Towers, and Retraction Towers) that PrusaSlicer still lacks natively.

The practical workflow is simple: **run the calibration suite in OrcaSlicer, tune Input Shaper in Klipper, read the empirical results, and port every verified value cleanly into Klipper and PrusaSlicer.**

In this guide, I document the full calibration session step by step—including the real troubleshooting detour where disabling a single Z-hop setting turned a stringy mess into a spotless retraction test, and our Input Shaper calibration run on the **BTT Eddy + EBB36** toolhead setup.

https://youtu.be/ZqmnYj_xreo

---

## Why Order Matters in Calibration

Calibration parameters interact with each other. Changing flow rate changes internal nozzle pressure, which shifts Pressure Advance. Changing temperature alters melt viscosity, which affects stringing and retraction. The ideal sequence is:

1. **Temperature Tower** — establishes the thermal window for layer adhesion vs. overhangs.
2. **Flow Rate (Extrusion Multiplier)** — ensures dimensional accuracy and smooth top surfaces.
3. **Pressure Advance (PA)** — synchronizes extruder pressure with CoreXY acceleration/deceleration.
4. **Retraction & Z-Hop** — eliminates stringing without starving seams or risking heat creep.
5. **Input Shaper** — measures frame/gantry resonance frequencies to eliminate ringing/ghosting at high accelerations.

Below is how our trials played out in practice—including what happens when you run PA before Flow Rate and how to recover cleanly.

---

## Step 1: Pressure Advance (PA) — Pattern Method

Pressure Advance compensates for the elasticity of molten filament inside the hotend during rapid speed changes. Without it, CoreXY corners bulge outward; with too much of it, corners thin out or leave pinholes.

Using OrcaSlicer's **PA Pattern** test (`0.00` to `0.08` shown below), we evaluated the sharpness and continuity of the V-shaped chevrons:

![Pressure Advance pattern calibration test from 0.00 to 0.08](../../assets/models/calibration/pa-pattern-test.webp "Pressure Advance pattern test (9.5 mm³/s, 3000 mm/s²). Top lines (0.00–0.02) bulge; bottom lines risk thinning at the apex.")

### How to Read the Pattern Correctly
* **Too low (`0.00` – `0.02`):** Clear excess material (bulging/rounding) right at the apex of the V-shape.
* **Too high (bottom edge):** Tiny pinholes or thinning gaps appear right inside the corner. The extruder relieves pressure too aggressively before the turn finishes.
* **Sweet spot (`0.05` – `0.06`):** The corner is sharp, solid, and continuous with **zero pinholes**.

Between `0.05` (safer, slightly fuller corners for structural strength) and `0.06` (a hair sharper), splitting the difference at **`0.055`** gave the best balance.

### Saving PA in Klipper vs. Slicer G-Code

You have two options to apply `0.055`:

1. **Global default in Klipper (`printer.cfg`):**
   Open Mainsail/Fluidd → `Machine` → `printer.cfg`, find `[extruder]`, and set:
   ```ini
   [extruder]
   pressure_advance: 0.055
   ```
   Save and restart. You can also test temporarily without restarting via the console:
   ```gcode
   SET_PRESSURE_ADVANCE ADVANCE=0.055
   ```

2. **Per-filament override in PrusaSlicer (recommended for multi-material workflows):**
   Since different polymers (PLA, PETG, TPU) compress differently, appending the command at the end of your start G-code after the prime line ensures the exact value applies right as the print begins:
   ```gcode
   SET_PRESSURE_ADVANCE ADVANCE=0.055
   ```

![PrusaSlicer Start G-code showing SET_PRESSURE_ADVANCE ADVANCE=0.055 at the end](../../assets/models/calibration/prusaslicer-start-gcode-pa.webp "Adding SET_PRESSURE_ADVANCE ADVANCE=0.055 at the end of PrusaSlicer's Start G-code after priming the nozzle.")

> **Tip:** Placing the command in **Printer Settings → Custom G-code → Start G-code** applies it globally to every filament. If you want it scoped to one specific filament, place it inside **Filament Settings → Custom G-code → Start G-code** instead. To verify it took effect during a print, run `SET_PRESSURE_ADVANCE` (with no arguments) in the Mainsail console.

---

## Step 2: Flow Rate (Extrusion Multiplier)

Next, we ran OrcaSlicer's **Flow Rate** test (`flowrate_0_0.2mm_PLA_Generic Klipper Printer_34m4s.gcode`, 10 layers). The starting value in the filament profile was **`0.98`**, and the smoothest, cleanest tile in Pass 1 was **`-9`**.

https://youtu.be/ZqmnYj_xreo?t=10

![Mainsail dashboard showing the OrcaSlicer Flow Rate test print](../../assets/models/calibration/mainsail-flowrate-print.webp "Mainsail dashboard with the 34m Flow Rate calibration job loaded (bed at 55 °C, BTT Eddy 40.5 °C, EBB36 38.3 °C).")

A common beginner mistake is typing `-9` somewhere in Klipper's `printer.cfg`. **Do not put Flow Rate in Klipper.** In Klipper, `rotation_distance` is strictly for mechanical extruder calibration (done once per hardware setup). Flow Rate is a material property and belongs in the slicer.

The formula to calculate the updated ratio is:

$$\text{Flow}_{\text{new}} = \text{Flow}_{\text{old}} \times \frac{100 + \Delta}{100}$$

Plugging in our numbers:

$$\text{Flow}_{\text{new}} = 0.98 \times \frac{100 + (-9)}{100} = 0.98 \times 0.91 = 0.8918 \approx \mathbf{0.89}$$

* **Where to enter it in OrcaSlicer:** `Filament settings` (edit pencil icon) → `Basic information` → `Flow ratio` → **`0.89`** (always use a decimal dot, never a comma).
* **Where to enter it in PrusaSlicer:** `Filament` tab → `Filament` → `Extrusion multiplier` → **`0.89`**.

> **Expert Note:** Because a 9% drop in flow rate is significant, always double-check your Pressure Advance value afterward if you ran PA first—and consider running OrcaSlicer's **Pass 2** fine flow calibration to confirm whether `0.89` or `0.88–0.90` is dead center.

---

## Step 3: Temperature Tower (`210 °C` – `230 °C`)

To find the cleanest thermal window for this PLA, we printed a temperature tower (`temperature_tower_0.2mm_PLA_Generic Klipper Printer_32m0s.gcode`, 250 layers) stepping down from **230 °C** to **210 °C** in 5 °C increments.

https://youtu.be/ZqmnYj_xreo?t=85

![Mainsail dashboard during the Temperature Tower print at 230 C](../../assets/models/calibration/mainsail-temp-tower-print.webp "Temperature tower at 16% (layer 40/250) printing at 230.3 °C on a 55.0 °C bed, flowing 3.4 mm³/s at 53 mm/s.")

![Temperature tower test from 230 C at the bottom to 210 C at the top](../../assets/models/calibration/temp-tower.webp "Temperature tower spanning 210–230 °C. Overhangs and bridges hold cleanest at 215–220 °C, while 225–230 °C begin to droop.")

### Visual & Mechanical Evaluation
* **225 °C – 230 °C (bottom):** Undersides of bridges start to sag, and the tips of the left-hand overhangs curl upward slightly from excess heat.
* **215 °C – 220 °C (middle):** Crisp embossed numbers, clean circular overhangs on the right, and minimal sagging across the horizontal bridges.
* **210 °C (top):** Very clean visually, though lower temperatures can sometimes compromise inter-layer bonding on functional parts.

**Decision:**
* **`215 °C`** for aesthetic prints prioritizing sharp details and overhangs.
* **`220 °C`** for functional/structural parts needing stronger layer adhesion.
* **Bed Temperature:** Raised from **`55 °C`** to **`60 °C`**—the gold standard on PEI sheets for preventing corner warping without causing elephant's foot on PLA.

*(Quick physical check: try snapping the tower layers by hand. If `215 °C` delaminates easily, lock in `220 °C`.)*

---

## Step 4: Retraction & The Z-Hop Culprit

This was the most instructive part of the session. Initially, the retraction test was configured from **`0 mm` to `4.0 mm`** (`0.1 mm` step)—a range far more suited to a Bowden setup than a Direct-Drive extruder.

![Initial OrcaSlicer retraction dialog set from 0 to 4 mm](../../assets/models/calibration/retraction-dialog-0-to-4.webp "Initial test range of 0–4 mm (step 0.1 mm)—too high for a Direct-Drive extruder.")

![Retraction tower showing fine uniform stringing from top to bottom](../../assets/models/calibration/retraction-before-zhop.webp "Fine spiderweb stringing persisted across the entire 0–4 mm height, indicating that retraction length alone was not the root cause.")

Even near `4.0 mm`, fine spiderweb stringing covered both towers evenly. When increasing retraction length stops helping, **stop cranking it higher** (above ~`1.5 mm` on a Direct-Drive hotend risks pulling molten plastic into the cold zone and causing a clog). Instead, look at the three real culprits:

1. **Moisture in the filament** (wet PLA steams and oozes even during retraction).
2. **Excess nozzle temperature**.
3. **Z-Hop** (lifting the nozzle before every travel move stretches a molten hair straight up from the perimeter).

Checking OrcaSlicer's **Printer settings → Extruder 1 → Z-Hop** immediately revealed the smoking gun: **Z-Hop height was set to `0.4 mm` with a `Slope` (Sklon) hop type.**

![OrcaSlicer Z-Hop settings showing 0.4 mm height and Slope type](../../assets/models/calibration/orcaslicer-zhop-settings.webp "Z-Hop was active at 0.4 mm (Slope), pulling thin filament hairs across every travel move between the towers.")

### The Fix
1. Set **Z-Hop height** to **`0 mm`** (disabled).
2. Narrowed the test range for Direct Drive to **`0.4 mm` – `1.5 mm`** (`0.1 mm` step).

![Direct-drive retraction dialog set from 0.4 to 1.5 mm](../../assets/models/calibration/retraction-dialog-04-to-15.webp "Narrowed Direct-Drive retraction test range: 0.4–1.5 mm in 0.1 mm steps.")

![Clean retraction tower with zero stringing after disabling Z-hop](../../assets/models/calibration/retraction-after-zhop.webp "Result after setting Z-Hop to 0 mm: completely clean towers with zero stringing starting right at 0.4 mm.")

https://youtu.be/ZqmnYj_xreo?t=254

The difference was immediate and total: **zero stringing from the very bottom of the towers.** Because the test was already spotless at `0.4–0.5 mm`, reducing our previous **`0.8 mm`** retraction down to **`0.5 mm` or `0.6 mm`** (at **`35–40 mm/s`**) saves time, reduces filament grinding, and lowers the risk of pinholes at the Z-seam.

### Verification Print: Voron Design Cube

After dialing in flow, temperature, PA, and retraction, we ran a standard **Voron Design Cube** (`voron_design_cube_v8_0.2mm_PLA_Generic Klipper Printer_30m27s.gcode`, 150 layers) at **220 °C / 55 °C** (`5.1 mm³/s` flow) to confirm overall surface quality and thermal stability before moving on to resonance testing.

![Mainsail dashboard showing the Voron Design Cube at 92% completion](../../assets/models/calibration/mainsail-voron-cube-print.webp "Voron Design Cube at 92% (layer 134/150) holding a rock-steady 219.7 °C nozzle, 55.0 °C bed, and both BTT Eddy and EBB36 stable at 42.8 °C.")

---

## Step 5: Porting Everything into PrusaSlicer

With all calibration tests complete in OrcaSlicer, we mapped the verified values—plus OrcaSlicer's `@MyKlipper` speed profile—directly into **PrusaSlicer**.

### 1. Filament & Printer Settings Summary

| Parameter | Calibrated Value | Where to Set in PrusaSlicer |
| :--- | :--- | :--- |
| **Nozzle Temp** | `215 °C` (aesthetic) / `220 °C` (strength) | `Filament` → `Filament` → `Nozzle` |
| **Bed Temp** | `60 °C` | `Filament` → `Filament` → `Bed` |
| **Extrusion Multiplier** | `0.89` | `Filament` → `Filament` → `Extrusion multiplier` |
| **Retraction Length** | `0.5 mm` (or `0.6 mm`) | `Printers` → `Extruder 1` → `Retraction` → `Length` |
| **Retraction Speed** | `35 mm/s` | `Printers` → `Extruder 1` → `Retraction` → `Retraction speed` |
| **Lift Z (Z-Hop)** | `0 mm` (disabled) | `Printers` → `Extruder 1` → `Retraction` → `Lift Z` |
| **Pressure Advance** | `0.055` | `printer.cfg` or `Custom G-code` (`SET_PRESSURE_ADVANCE ADVANCE=0.055`) |

### 2. Speed Profile Mapping (OrcaSlicer `@MyKlipper` → PrusaSlicer)

![OrcaSlicer 0.20mm Standard @MyKlipper speed profile](../../assets/models/calibration/orcaslicer-speeds.webp "Reference speed profile from OrcaSlicer (0.20mm Standard @MyKlipper).")

![PrusaSlicer speed settings before updating](../../assets/models/calibration/prusaslicer-speeds.webp "Target speed settings screen in PrusaSlicer.")

Here is the exact top-to-bottom translation matching PrusaSlicer's UI order:

| PrusaSlicer Field | New Value | Corresponding OrcaSlicer Setting |
| :--- | :--- | :--- |
| **Perimeters** | `200` mm/s | Inner wall (`200` mm/s) |
| **Small perimeters** | `50%` *(include `%`)* | Small perimeters (`50%`) |
| **External perimeters** | `120` mm/s | Outer wall (`120` mm/s) |
| **Infill** | `200` mm/s | Sparse infill (`200` mm/s) |
| **Solid infill** | `200` mm/s | Internal solid infill (`200` mm/s) |
| **Top solid infill** | `100` mm/s | Top surface (`100` mm/s) |
| **Support material** | `150` mm/s | Support (`150` mm/s) |
| **Support material interface** | `80` mm/s | Support interface (`80` mm/s) |
| **Bridges** | `50` mm/s *(keep default)* | — |
| **Over bridges** | `0` mm/s *(keep default)* | — |
| **Gap fill** | `100` mm/s | Gap infill (`100` mm/s) |
| **Ironing** | `20` mm/s *(keep default)* | — |

Save the updated **Filament**, **Printer**, and **Print Settings** profiles in PrusaSlicer, and you have the best of both worlds: OrcaSlicer's precision calibration workflow feeding directly into your trusted PrusaSlicer + Klipper setup.

---

## Step 6: Input Shaper Calibration (Integrated Accelerometer)

If your CoreXY build uses a toolhead or probe board with an onboard accelerometer—such as a **BTT Eddy** variant with an integrated IMU, or a CAN/USB toolhead board like an EBB36/42—you no longer need to bolt on a temporary USB ADXL345 every time you tension your belts or swap a hotend.

Because a CoreXY gantry couples both X and Y motion directly to the print head, **a single accelerometer mounted on the toolhead** is all Klipper needs to measure and compensate resonances for both axes.

> **Hardware Sanity Check:** Before editing your config, verify that your exact board revision actually includes an accelerometer chip (typically `ADXL345` or `LIS2DW`). Base-model eddy probes (such as older *BTT Eddy USB / Coil* revisions) omit the IMU. If yours doesn't have one, point the configuration below to your toolhead board's accelerometer instead.

### Prerequisites: Host Dependencies

Klipper relies on `numpy` on the host (Raspberry Pi / SBC) to process the Fast Fourier Transform (FFT) data from the sensor. If you haven't installed it yet, SSH into your host and run:

```bash
~/klippy-env/bin/pip install -v numpy
```

### 1. Mechanical Prep (Don't Skip This)

An accelerometer will faithfully measure **everything**—including loose hardware. Before firing up the motors:

- Check that your Eddy or toolhead board is solidly mounted to the carriage with zero flex.
- Ensure the umbilical or CAN cable has proper strain relief and isn't whipping against the frame.
- Turn off part-cooling fans during the baseline noise check; fan imbalance shows up as phantom vibration.

### 2. Configuring `printer.cfg`

Add the accelerometer definition and the `[resonance_tester]` section to your `printer.cfg`. Check your board manufacturer's pinout documentation for the exact `cs_pin` and `spi_bus` (or software SPI pins).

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

Save the file and restart Klipper firmware.

### 3. Verifying Communication & Baseline Noise

Open your Mainsail or Fluidd console and run two quick diagnostics before vibrating the gantry:

1. **Query the sensor:**
   ```gcode
   ACCELEROMETER_QUERY
   ```
   You should get live X, Y, and Z readings back. On a stationary printer, one axis (usually Z) should read roughly `9800` (gravity in $\text{mm/s}^2$). If you get an SPI timeout or error, double-check your `cs_pin`, `spi_bus`, and MCU naming.

2. **Check baseline noise (printer idle):**
   ```gcode
   MEASURE_AXES_NOISE
   ```
   Aim for values **well under 100** (ideally in the low tens). High idle noise usually points to chassis vibration from PSU/controller fans or a loose mount.

### 4. Running the Resonance Calibration

Home the printer first:

```gcode
G28
```

Then kick off the automated sweep for both axes:

```gcode
SHAPER_CALIBRATE
```

*Tip: If you want to isolate or re-test a single axis after adjusting a belt, use `SHAPER_CALIBRATE AXIS=X` or `SHAPER_CALIBRATE AXIS=Y`.*

The toolhead moves to the bed center (`X 125.00, Y 125.00, Z 20.00`) and sweeps through a range of frequencies, exciting the frame's natural resonances.

![Mainsail dashboard during Klipper Input Shaper calibration](../../assets/models/calibration/mainsail-input-shaper-dashboard.webp "TweetONE parked at X 125.00, Y 125.00, Z 20.00 while Klipper calculates Y-axis Input Shaper parameters. Both BTT Eddy (31.8 °C) and EBB36 (29.8 °C) are online.")

### 5. Our TweetONE Calibration Results

Once the sweep completed, Klipper logged both CSV datasets (`/tmp/calibration_data_x_20261230_092602.csv` and `/tmp/calibration_data_y_20261230_092602.csv`) and printed the recommended parameters directly in the Mainsail console:

![Mainsail console output showing Klipper Input Shaper results for X and Y](../../assets/models/calibration/mainsail-input-shaper-console.webp "Actual Klipper SHAPER_CALIBRATE output: X-axis mzv at 71.2 Hz, Y-axis 3hump_ei at 91.4 Hz (suggested max_accel <= 5500 mm/s²).")

| Axis | Recommended Shaper | Frequency | Damping Ratio | Suggested Max Accel |
| :--- | :--- | :--- | :--- | :--- |
| **X** | **`mzv`** | **`71.200 Hz`** | `0.100000` | — *(typically higher than Y)* |
| **Y** | **`3hump_ei`** | **`91.400 Hz`** | `0.100000` | **`<= 5500 mm/s²`** |

For the Y axis, Klipper evaluated all five standard shapers before selecting **`3hump_ei`**:

| Shaper (Y Axis) | Frequency | Vibrations | Smoothing | Suggested Max Accel |
| :--- | :--- | :--- | :--- | :--- |
| `zv` | `55.2 Hz` | `9.0%` | `0.057` | `<= 11900 mm/s²` |
| `mzv` | `59.8 Hz` | `4.6%` | `0.057` | `<= 10500 mm/s²` |
| `ei` | `51.0 Hz` | `0.1%` | `0.127` | `<= 4700 mm/s²` |
| `2hump_ei` | `54.0 Hz` | `0.0%` | `0.194` | `<= 3100 mm/s²` |
| **`3hump_ei`** | **`91.4 Hz`** | **`0.0%`** | **`0.108`** | **`<= 5500 mm/s²`** |

1. Save the shaper parameters to `printer.cfg`:
   ```gcode
   SAVE_CONFIG
   ```
2. **Manual Step Required:** `SAVE_CONFIG` does **not** automatically update `max_accel` under `[printer]`. Take the **lower** of the two recommended max accelerations (here **`5500 mm/s²`** for `3hump_ei` on Y) and update `max_accel` manually in both your `printer.cfg` and your slicer profile. Running above that limit will reintroduce ghosting/ringing or round off sharp corners.

### CoreXY Diagnostics Quick Reference

| Symptom | Likely Cause | Recommended Action |
| :---| :---| :---|
| **Double peaks on the graph** | Uneven A/B belt tension or loose idler/pulley grub screw | Re-tension both belts equally and check pulley set screws |
| **Wildly different X and Y frequencies** | Binding on linear rails, asymmetrical gantry mass, or racked frame | Inspect rail alignment and square the gantry |
| **High baseline noise (> 100)** | Fan vibration or loose sensor mounting | Disable fans during test and tighten board mount |
| **SPI timeout / no data** | Incorrect `cs_pin`, `spi_bus`, or MCU name | Cross-check your board's Klipper pinout docs |

#### When to Re-Run Calibration

Re-run `SHAPER_CALIBRATE` any time you re-tension your belts, change the hotend or extruder, move the printer to a different table/surface, or mount heavy accessories to the gantry.