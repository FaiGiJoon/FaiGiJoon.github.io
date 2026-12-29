---
layout: post
title: "SHUTO / EDENFALL: A Street Racer in Your Browser"
date: 2026-12-29 12:00:00 +0100
categories: games graphics
excerpt: "A 3D street racing game set in a rainy neon city, with a dragon overhead. It runs in your browser, no install needed."
---

SHUTO / EDENFALL is a street racing game set in a rainy neon city, with a dragon flying over the road. I made it together with Claude, and you can play it right here in your browser.

<p><a class="btn btn-primary" href="{{ site.baseurl }}/shuto/">Play SHUTO / EDENFALL</a></p>

The first load is about 10 MB. A computer with a real graphics card gives the best result. There are touch controls for phones, but it is a heavy game for a small device.

![An orange sports car on a wet city street, with neon signs reflected in the road and a mechanical dragon overhead]({{ site.baseurl }}/assets/img/shuto-day.jpg)

### What you can do

* Race three events, or drive around freely.
* Pick from six cars and nine paint colours.
* Leave the city on Route 1, through the tunnel and out to the old town of Hanamachi.
* Change the sky and the weather, from a clear sunrise to a storm at night.
* Open the photo studio and save your own shots.

### Controls

* **W A S D** or the arrow keys: drive
* **Space**: drift
* **R**: start a race
* **C**: change camera
* **G**: change car
* **L** and **T**: change the sky and the weather
* **K**: switch between the Cinematic and Classic look
* **Esc**: menu with all settings

### Making it look good

"Make it realistic" is too vague to build anything with. So the graphics are split into six specific things: detailed geometry, PBR textures, planar reflections, emissive bloom, volumetric fog, and color grading with rain.

The wet road is a good example. The game draws the city a second time from below the road, and uses that picture as the reflection. Puddles are sharper than damp asphalt, and raindrops send rings through them. The street lamps light up the fog and the rain falling under them.

![The same car at night in a storm, with light cones under the street lamps]({{ site.baseurl }}/assets/img/shuto-night.jpg)

Press **K** while driving to see the difference yourself. If the game stutters, open the menu and set **Graphics** to **Performance**.

<p><a class="btn btn-primary" href="{{ site.baseurl }}/shuto/">Play the game</a></p>
