---
title: "TweetONE: New Power Supply, Dialed Z-Tilt, and Our First 2-Hour Print"
description: "After a short setback caused by a failed power supply, we upgraded TweetONE to a stronger PSU and completed our first 2-hour print. Here are the Z-tilt, bed mesh, and tuning highlights."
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

Anyone who has ever built a custom 3D printer knows that the road from the first axis movement to rock-solid, repeatable prints is rarely a straight line. Over the past few weeks, the **TweetONE** project hit an unexpected detour—but as it usually goes in the workshop, the setback pushed us toward a much sturdier setup.

https://youtu.be/mq3XzaBGBEs

## The Detour: When a Power Supply Gives Up

A few weeks ago, during our testing and tuning runs, the original power supply failed. While we managed to repair it, we decided not to push our luck. If a component fails once on the bench, you really don't want to gamble on it surviving a twelve-hour print later on.

Instead of putting the repaired unit back in, we installed a **more powerful and more reliable PSU**. The swap and wiring checks slowed down our tuning schedule a bit, but the trade-off is worth it: plenty of electrical headroom for future upgrades and far more peace of mind during longer test prints.

![Full view of TweetONE during testing](../../assets/images/tweetone-first-2h-print/20261220_110616.webp "TweetONE after installing the upgraded PSU—the red sign says it all: ! TESTING IN PROGRESS !")

![Close-up of the TweetONE toolhead above the bed](../../assets/images/tweetone-first-2h-print/20261220_110520.webp "Toolhead, linear rail, and X/Y belts ready for a real endurance run")

## Homing, Z-Tilt, and Bed Mesh Are Live

Once the printer was powered back up, it was time to verify sensors, kinematics, and bed leveling in Klipper—powered by our **BTT Eddy** probe and **EBB36** toolhead board.

* **Homing:** Every axis homes cleanly and repeatably.
* **Z-Tilt (Triple-Z):** Our three independent Z leadscrews aligned the bed effortlessly. By the second retry (`Retries: 2/6`), the probed points range dropped to an impressive **$0.002431\text{ mm}$** (well inside our **$0.005000\text{ mm}$** tolerance).
* **Bed Mesh:** The mesh scan completed smoothly. The heightmap clearly shows a slight dish in the bed within roughly $\pm 0.1\text{ mm}$, which Klipper can easily compensate for on the first layer.

![Z-tilt console output in Mainsail](../../assets/images/tweetone-first-2h-print/2026-12-20-111413.webp "Mainsail console: Z-tilt dialed the bed in to a 0.002431 mm range")

![Bed mesh heightmap](../../assets/images/tweetone-first-2h-print/2026-12-20-111309.webp "Resulting Bed Mesh heightmap in Mainsail")

## First 2-Hour Print: Reliability Proven

With a clean mesh and a level gantry, we finally sent a longer real-world job (`KeystoneReline (1).gcode`) to the printer. TweetONE ran steadily for **2 full hours** and finished the print without a single hiccup.

![G-code preview of the 2-hour print](../../assets/images/tweetone-first-2h-print/2026-12-20-111519.webp "G-code preview of the first 2-hour multi-part test print")

It is one of our first major milestones on this build and a solid validation that the mechanics, electronics, and new power supply are working together as intended. Looking closely at the first layer, **the toolhead flow rate isn't quite ideal yet**—there is slight rippling and over-extrusion visible on the flat surface, which gives us a clear target for our next tuning session.

![First layer close-up during printing](../../assets/images/tweetone-first-2h-print/20261220_110932.webp "First layer: solid bed adhesion, while flow rate and Z-offset still need fine-tuning")

Throughout the run, we also kept an eye on the tree supports and taller features. The motion system stayed consistent with zero layer shifts, and the supports held up cleanly all the way to the top layers.

![Mid-print progress with tree supports](../../assets/images/tweetone-first-2h-print/20261220_122754.webp "Mid-print check: clean layout across the bed and reliable adhesion")

![Finishing the 2-hour test print](../../assets/images/tweetone-first-2h-print/20261220_135143.webp "Final stage of the 2-hour run—tree supports holding cleanly all the way through")

## What's Next?

Now that baseline reliability is proven, we are moving straight into the fun part—**fine-tuning**:

1. **Extrusion & flow calibration:** Dialing in the toolhead flow so the first layer and fine features look crisp.
2. **Pressure Advance & Input Shaper:** Pushing speeds higher while keeping corners sharp and ringing under control.
3. **Evaluating stronger stepper motors:** As we test the limits of the motion system, we will decide whether to keep the current motors or upgrade to more powerful ones to take full advantage of the rigid frame and new PSU.

The tuning phase is far from over—in fact, it is just getting started. Stay tuned for more updates from the workshop!