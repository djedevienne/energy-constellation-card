# Changelog

## 1.4.0

- **Single-phase stays the default**: a **Single-phase | Three-phase** selector in the Home and Grid panels (`supply: three`); in single-phase no phase field, dot or ring appears, and the phases already chosen are kept for later.
- **Three-phase**: phase sensors on the grid (`phases`, W or A) draw a 3-arc ring around it, a balance label (good / fair / poor, thresholds in `imbalance`) and a per-phase breakdown in its detail panel, naming the phase that carries too much.
- **Phase per device** (`phase: L1|L2|L3|tri|unknown`, inherited by children; *unknown* counts on no phase and the grid panel shows the unassigned share): coloured dot on each orb; the grid panel shows what the assigned devices explain, and without phase sensors the balance is estimated from them.

## 1.3.0

- **Orb content**: show the icon, the power, the name, the share of the home or your own SVG/PNG image inside the orbs (`orb:`, `image:`), per orb or for all of them (Appearance).
- **Orb size** slider (`orb_scale`) and **labels** mode: name and values, name only, or hidden (`labels`).
- Includes 1.2.1: the home's label is placed away from the beams.

## 1.2.1

- The home's name and power are placed in the freest direction around the centre, instead of always below it, so they no longer sit on a beam.

## 1.2.0

- **Appearance panel** in the editor (pencil → Appearance), applied live: ellipse width, line thickness, visibility of idle devices, theme.
- **Automatic width**: the constellation stretches to the shape of the screen (wide monitors, tablets).
- **10 themes**: Cosmos, Minimal (Home Assistant background, no effects), Nebula, Northern lights, Ember, Ocean, Neon, Art deco, Blueprint and Arctic (light). Each sets the background, the colours of the centre, sources and circuits, and the effects.
- New `appearance:` option (`stretch`, `lines`, `idle`, `theme`). Thanks to the community for the suggestions.

## 1.1.0

- **Estimated power**: `watts:` on a switch or climate node (field *Power when on* in the editor). While it is on, the orb counts as a measurement and is added to its circuit — no smart plug needed.
- The *Switch* type also accepts `binary_sensor.` entities.

## 1.0.1

- The confirmation message (saved, moved, deleted…) no longer covers the bottom bar.

## 1.0.0

First public release.

- Animated constellation: home in the centre, grid / solar / battery as sources, circuits and devices as orbs.
- Zoom on any orb: circuits as glass cards, devices in a fan, detail panel with a 6-hour history.
- Visual editor inside the card: add, move (drag and drop), reorder, delete, set sensors and icons, then save to the dashboard.
- Node types: power, group (sum of children), switch, climate, temperature, percent, text.
- English and French, following the Home Assistant language (`language:` to force it).
