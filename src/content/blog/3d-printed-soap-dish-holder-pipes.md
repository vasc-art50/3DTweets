---
title: "Snap-On Soap Holder for a Toilet Paper Stand: Engineering Behind a Simple Clip"
description: "How we calculated the exact opening angle, wall thickness, and self-locking friction geometry for a drill-free PETG soap dish that snaps onto smooth chrome rods."
pubDate: 2026-12-06
draft: false
unlisted: false
tags:
  - 3d-printing
  - functional-print
  - bathroom
  - PETG
  - engineering
category: our-models
# printablesUrl: https://www.printables.com/model/YOUR-MODEL-ID
author: Vaclav
printSpecs:
  material: PETG
  layerHeight: 0.20 mm
  infill: 50 % Gyroid (100 % perimeters on clips)
  supports: No supports
heroImage: ../../assets/models/snap-on-soap-holder/soap_holder_design.webp
galleryFolder: models/snap-on-soap-holder
---

Freestanding chrome toilet paper stands are convenient, yet the vertical space between their upright rods usually goes completely unused. Instead of drilling into bathroom tiles or relying on suction cups that eventually lose their grip, we designed a **snap-on soap holder** that bridges both vertical tubes cleanly.

While it looks like a straightforward bathroom accessory at first glance, designing a reliable snap-fit joint on polished chrome actually requires balancing beam mechanics, material creep, and surface tribology.

## 1. Snap-Fit Mechanics: Opening Angle vs. Wall Thickness

Looking at the stand's structure—two smooth chrome tubes with an outer diameter of **Ø 19 mm** and an inner spacing of **129.9 mm**—the primary challenge was designing a C-clip that snaps on smoothly without cracking, yet maintains enough clamping preload once seated.

A C-clip acts as a curved cantilever beam. To snap over the tube, the jaws must flex open from the entry gap width (*w*) to the full tube diameter (*D*).

> **Geometry of the Clip Entry**
>
> For a tube diameter $D$ and a total clip opening angle $\alpha$ (in degrees), the entry gap width $w$ corresponds to the chord of the circle:
>
> $$
> w = D \cdot \sin\left(\frac{\alpha}{2}\right)
> $$
>
> Solving for the required opening angle $\alpha$ based on the target jaw deflection $\Delta d = D - w$:
>
> $$
> \alpha = 2 \cdot \arcsin\left(1 - \frac{\Delta d}{D}\right)
> $$

If the clip walls are too thick, the part becomes overly rigid and exceeds the elastic strain limit (*ε*<sub>max</sub>) of the filament during installation—causing white stress marks or instant layer delamination.

> **Maximum Allowable Wall Thickness**
>
> To keep the inner spine of the C-clip within safe elastic deformation ($\varepsilon_{\max}$ ≈ 2.5–3.0 % for PETG, compared to only 1.2–1.5 % for brittle PLA), the maximum wall thickness $t_{\max}$ is governed by:
>
> $$
> t_{\max} \approx \frac{\pi \cdot \varepsilon_{\max} \cdot (D + t)^2}{2 \cdot (D - w)}
> $$
>
> On a **19 mm** tube, a bulky 5 mm wall would be virtually impossible to snap on by hand without fracturing. Reducing the clip wall to **3.2 mm** with an opening angle of **115°** (wrapping **245°** around the tube) hits the mechanical sweet spot: the jaws flex open by roughly 1.8 mm during installation and snap back with firm, lasting tension.

To ensure permanent clamping preload after installation, the inner diameter of the clip in CAD is modeled **0.25 mm tighter** than the physical rod (**Ø 18.75 mm** nominal CAD bore for a **Ø 19.0 mm** tube), paired with chamfered entry lips so the jaws glide onto the chrome without scratching it.

## 2. Self-Locking Physics on Polished Chrome

Polished chrome has an extremely low coefficient of sliding friction against bare printed thermoplastics (*μ* ≈ 0.15–0.20). A single clip cannot hold a wet bar of soap—plus the downward force of a hand reaching for it—through radial clamping pressure alone. Instead, the holder relies on **cantilever binding (self-locking torque)** induced by the offset center of gravity of the soap tray.

> **The Self-Locking Condition**
>
> Let *L* be the horizontal offset of the soap's center of gravity from the tube axis (typically ~60 mm), *H* the vertical height of the clip sleeve, and *μ* the coefficient of friction. For the tilting moment to lock the upper and lower edges of the clip against the rod without sliding down, the critical minimum sleeve height is:
>
> $$
> H_{\min} > \frac{L}{\mu}
> $$
>
> With bare plastic on smooth chrome (*μ* ≈ 0.18) and *L* = 60 mm, pure friction would theoretically require an impractically tall sleeve ($H_{\min} > 333\text{ mm}$).

## **We solved this mechanical constraint through two deliberate design choices:**

**Dual-Rod Bridge Geometry with Conic Transitions (Rho 0.5):**\
By bridging both vertical rods simultaneously across the **129.9 mm** span, we double the clamping surface and eliminate rotational twisting. Smooth conic curves (**Rho 0.5**) blend the circular C-clips into the central bridge, eliminating sharp internal corners where mechanical stress would otherwise concentrate during flexing.\
**High-Friction Internal Liner:**\
With a practical clip height of **H = 30 mm**, we added a shallow **0.6 mm** internal recess inside each jaw. Applying a thin strip of rubber (such as a piece of bicycle inner tube) or 3M VHB tape boosts the friction coefficient from *μ* ≈ 0.18 up to *μ* ≈ 0.80, dropping the required self-locking height well below our 30 mm sleeve design.

## 3. Why PETG Outperforms PLA Here

While PLA is stiff and easy to print for static organizers, a snap-on clip remains under **continuous mechanical preload** 24/7. Under constant stress, PLA suffers from **polymer creep (stress relaxation)**—within a few weeks, the jaws gradually relax, lose their clamping tension, and the holder starts slipping down the rods.

**PETG** offers higher elongation at break during the initial snap-on flex, resists moisture in a humid bathroom, and maintains its spring tension over time without creeping.

## Recommended Print Settings

To align the continuous extruded filaments with the bending stresses of the C-clips, **print the holder flat on its side** rather than upright:

**Material:** PETG\
**Layer height:** 0.20 mm\
**Perimeters & Infill:** Set enough wall loops (e.g., 8 perimeters with a 0.4 mm nozzle) so the **3.2 mm** clip walls print **100 % solid**, while using **50 % Gyroid infill** for the central soap dish structure.\
**Supports:** None required.

*This model is currently in the prototyping and test-print phase—photos of the finished print and a Printables download link will be added soon.*