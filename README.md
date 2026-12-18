# Bunnys Proximity

**Proximity animation suite for Adobe After Effects.** Create interactive, distance-reactive motion graphics with a single controller layer — move, wiggle, or keyframe the controller and your selected layers automatically react in real time.

One `.jsx` file, dockable ScriptUI panel, no external assets or extension signing required.

Made by **Bunnys Framelab** · [Instagram @bunnysframelab](https://www.instagram.com/bunnysframelab) · [Website](https://framelab-vercel.vercel.app/)

![Bunnys Proximity UI](Bunnys_Proximity_UI.png)

---

## What Is Bunnys Proximity?

**Bunnys Proximity** (`v1.4.0`) is a dockable After Effects ScriptUI panel that links any number of layers to a single **Controller** layer (`Proximity Controller`). As the controller moves closer to or farther from each layer, the layer's scale, position, opacity, rotation, 3D tilt, tint, blur, or glow reacts smoothly based on distance.

---

## How It Works

1. **Controller Layer:** Clicking **Create** (or applying a preset) creates a `Proximity Controller` guide shape layer with an orange **Radius Ring** and blue **Center** dot (or click **Use Selected** to turn any existing layer into the controller).
2. **Distance Calculation:** Each animated layer gets a `BP Controller` layer control and a shared `BP Proximity` slider (`0` to `1`) calculated from the layer's distance to the controller (supports parented layers via `toComp` / `fromComp`).
3. **Controller Controls:**
   - **Radius** (`20 – 2000 px`): Distance where the proximity effect fades to zero.
   - **Strength** (`0 – 200%`): Global multiplier for the proximity response.
   - **Falloff:** Curve controlling how smoothly the effect fades (`Linear`, `Smooth`, `Sharp`, `Soft`, `Smoother`).
   - **Invert:** Reverses the effect so layers react when the controller is *far* instead of *near*.
4. **Controller Motion:** Built-in procedural motion modes so your layout animates out of the box (never overwrites your own keyframes or custom expressions):
   - **Roam:** Glides in a figure-8 across the composition.
   - **Wiggle:** Organic random movement controlled by `Speed` and `Size`.
   - **Sweep:** Horizontal back-and-forth motion.
   - **Circle:** Circular orbit motion.
   - **Manual:** Drag or keyframe the controller yourself, with optional `Smooth` (`0 – 1s`) path smoothing.
5. **Performance:** Automatically switches the project's expression engine to `javascript-1.0` for faster evaluation and computes `BP Proximity` once per layer.

---

## Features & Presets

### 7 One-Click Trending Looks
- **Dock** — `Magnify` + `Fade` (macOS dock-style hover)
- **Magnetic** — `Magnet` + `Magnify`
- **Spotlight** — `Glow` + `Focus` + `Fade`
- **3D Hover** — `3D Tilt` + `Magnify` + `Fade`
- **Ripple** — `Ripple` + `Fade`
- **Force Field** — `Repel` + `Spin`
- **Reveal** — `Pop-In` + `Fade` + `Tint`

### 15 Combinable Animation Presets
| Category | Preset | What it does |
|---|---|---|
| **Scale** | **Magnify** | Scales layers up as the controller gets close |
| **Scale** | **Pop-In** | Pops layers from `Pop Min Scale` to full size |
| **Scale** | **Stretch** | Squash & stretch (wider and flatter near controller) |
| **Position** | **Repel** | Pushes layers away from the controller |
| **Position** | **Magnet** | Pulls layers toward the controller |
| **Position** | **Orbit** | Swirls layers around the controller by angle |
| **Position** | **Ripple** | Traveling sine-wave ripple |
| **Position** | **Shake** | Jitter/wiggle that intensifies near the controller |
| **Opacity** | **Fade** | Spotlight reveal from `Far Opacity` to full opacity |
| **Rotation** | **Spin** | Rotates layers based on proximity |
| **Rotation** | **Look At** | Turns layers to face the controller |
| **3D** | **3D Tilt** | Enables 3D and tilts X/Y toward the controller |
| **Effect** | **Tint** | Adds `BP Tint` (Fill) driven by proximity |
| **Effect** | **Focus** | Adds `BP Blur` (Gaussian Blur) for depth-of-field |
| **Effect** | **Glow** | Adds `BP Glow` that lights up near the controller |

All preset intensities can be scaled globally with the **Intensity** slider (`10 – 300%`) before clicking **APPLY TO SELECTED LAYERS**, and fine-tuned per layer in **Effect Controls**. Every action is undoable with `Ctrl+Z` / `Cmd+Z`.

---

## How to Install

### Option 1: Dockable Panel (Recommended)
1. Download the latest release ZIP (or clone/download this repository) and extract it.
2. Copy **`Bunnys Proximity.jsx`** to your After Effects **`ScriptUI Panels`** folder:
   - **Windows:**
     ```text
     C:\Program Files\Adobe\Adobe After Effects <version>\Support Files\Scripts\ScriptUI Panels\
     ```
     *(e.g., `C:\Program Files\Adobe\Adobe After Effects 2027\Support Files\Scripts\ScriptUI Panels\`)*
   - **macOS:**
     ```text
     /Applications/Adobe After Effects <version>/Scripts/ScriptUI Panels/
     ```
3. Restart Adobe After Effects.
4. Open the panel from **Window → Bunnys Proximity.jsx** and dock it anywhere in your workspace.

### Option 2: Run Once Without Installing
1. In After Effects, go to **File → Scripts → Run Script File…**
2. Select **`Bunnys Proximity.jsx`**.

> **Optional Preference:** To allow the panel to cache its header logo and open social/website links, enable **Edit → Preferences → Scripting & Expressions → Allow Scripts to Write Files and Access Network** (Windows) or **After Effects → Settings → Scripting & Expressions** (macOS). The panel still works normally with a built-in pixel logo fallback if this is off.

---

## How to Use

1. Open a composition in After Effects.
2. Select the layers you want to animate.
3. Pick a **Trending Look** or combine individual **Animation Presets**, adjust **Intensity** if needed, and click **APPLY TO SELECTED LAYERS**.
4. Press **Space** to preview! Adjust **Radius**, **Strength**, **Falloff**, **Invert**, and **Controller Motion** live from the panel or in the controller's **Effect Controls**.

---

## How to Uninstall

1. **Remove from a Project (Optional):** Select any layers animated by the plugin and click **REMOVE** in the panel to strip all `BP *` effects, sliders, and proximity expressions cleanly. You can also delete the `Proximity Controller` layer.
2. **Uninstall the Panel:**
   - Close Adobe After Effects.
   - Delete **`Bunnys Proximity.jsx`** from your `ScriptUI Panels` folder (`Support Files\Scripts\ScriptUI Panels\` on Windows, `Scripts/ScriptUI Panels/` on macOS).
   - *(Optional)* Delete the cached logo folder at `%APPDATA%\Bunnys FrameLab` (Windows) or `~/Library/Application Support/Bunnys FrameLab` (macOS).

---

## Requirements

- **Adobe After Effects** (Windows or macOS)
- Works with Shape layers, Text layers, Solids, Precomps, Footage, and Nulls (Cameras and Lights are automatically skipped).

---

## Credits

- **Made by:** Bunnys Framelab
- **Instagram:** [@bunnysframelab](https://www.instagram.com/bunnysframelab)
- **Website:** [https://framelab-vercel.vercel.app/](https://framelab-vercel.vercel.app/)

After Effects is a trademark of Adobe. Bunnys Proximity is not made by Adobe.

© Bunnys Framelab. All rights reserved.
