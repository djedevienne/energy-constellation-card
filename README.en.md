<p align="center"><img src="images/icon.png" width="128" alt="Energy Constellation"></p>

# Energy Constellation

**Your home's power consumption as a living constellation.**
The home glows in the centre, the grid, solar panels and battery feed it with beams of light, and every circuit and device orbits around it — bigger, brighter and faster when it draws more power. Click any orb to zoom in.

[🇫🇷 Français](README.md) · **🇬🇧 English**

![The constellation](images/constellation.gif)

- **Live**: orbs grow and glow with the power they draw, particles flow from the sources to the home and on to each device.
- **Zoom**: click an orb and its circuits turn into glass cards, their devices fan out, and a detail panel shows the last 6 hours.
- **Built-in visual editor**: build your whole constellation without writing YAML — add, move, reorder and set up orbs right on the canvas.
- **Day, month, year**: the same constellation in kWh and money, over the day, the month or the year.
- **Unmeasured share and alerts**: an "Other" orb for what your meters don't account for, and an orb that pulses red when a device goes over a threshold.
- **Any sensor**: anything in W or kW, plus switches, thermostats, temperatures and percentages.
- **No dependencies**, a single file, in English, French, German, Spanish, Dutch and Italian.

---

## Contents

1. [Requirements](#1-requirements)
2. [Installation](#2-installation)
3. [Add the card to a dashboard](#3-add-the-card-to-a-dashboard)
4. [Tutorial: build your constellation with the editor](#4-tutorial-build-your-constellation-with-the-editor)
5. [Using the constellation](#5-using-the-constellation)
6. [Configuration reference](#6-configuration-reference)
7. [How the values are calculated](#7-how-the-values-are-calculated)
8. [Troubleshooting](#8-troubleshooting)

---

## 1. Requirements

- Home Assistant 2024.1 or newer.
- **Power sensors**, in W or kW: smart plugs, energy meters (Shelly EM, Refoss, IoTaWatt…), solar inverter, battery. The more you have, the richer the constellation — but two or three are enough to start.
- An administrator account to use the visual editor (other users only see the constellation).

## 2. Installation

### Option A — Marketplace / HACS (recommended)

1. Open the **Marketplace** (HACS on older versions of Home Assistant).
2. Search for **Energy Constellation** and install it.
   *Not listed yet?* Open the **⋮** menu → **Custom repositories**, paste `https://github.com/djedevienne/energy-constellation-card`, choose the **Dashboard** (plugin) category, then install.
3. Reload your browser (**Ctrl + F5**, or clear the cache of the companion app).

The resource is added for you.

### Option B — Manual

1. Download `energy-constellation-card.js` from the [latest release](https://github.com/djedevienne/energy-constellation-card/releases/latest).
2. Copy it to `/config/www/energy-constellation/energy-constellation-card.js` (create the folder).
3. **Settings → Dashboards → ⋮ → Resources → Add resource**:
   - URL: `/local/energy-constellation/energy-constellation-card.js?v=1`
   - Type: **JavaScript module**
4. Reload your browser (**Ctrl + F5**).

> When you update the file by hand, change `?v=1` to `?v=2`, and so on, otherwise browsers keep the old version.

## 3. Add the card to a dashboard

The constellation needs room: give it **a whole view**.

1. Open a dashboard → **✏️ Edit** → **+ Add view**.
2. Pick the **Panel (single card)** view type, give it a name and an icon (`mdi:creation` suits it well), save.
3. In this view, **+ Add card** → search for **Energy Constellation** → **Save**.

You now have a starter constellation with a single circuit. The rest happens in the card editor.

> In a *Sections* view, give the card the full width and a height, for example `height: 80vh`.
> On a wall tablet in kiosk mode, use `height: 100vh` (or `calc(100vh - 76px)` if something sits above the card).

## 4. Tutorial: build your constellation with the editor

![The visual editor in action](images/editor.gif)

*Add a device, pick its sensor, drag a branch to another circuit, save — no YAML.*

### Step 1 — Enter edit mode

Put the dashboard in edit mode (**✏️ Edit**), then click **Edit** on the card. The Home Assistant editor opens with the constellation itself, inside a gold frame with an editing bar (the gold **Full screen** button at the top gives it the whole screen: use it whenever the dialog is small; on a small screen, the settings panel opens at the bottom).
Nothing is kept until you click Home Assistant's **Save** button, and **Cancel** throws everything away. The ✏️ pencil at the top of the card just reminds you where to edit.

![Edit mode](images/edit.png)

### Step 2 — Connect the sources

The grid, solar and battery are the three orbs at the top. In edit mode, the missing ones are drawn as dotted ghosts.
Click one to set it up:

| Source | Sensor to choose | Sign convention |
|---|---|---|
| **Grid** | grid power, in W | positive = import, negative = export |
| **Solar** | solar production, in W | always positive |
| **Battery** | state of charge, in % — plus the battery power, in W | power: positive = discharging to the home, negative = charging |

If your sensor counts the other way round, tick **Invert the sign**.
You don't have solar or a battery? Just leave them empty: they will not be shown.

**Several PV arrays, several batteries?** Select the source and click the gold **+** (or **Add a PV array below**): each array becomes a small orb beyond the source, with its own power sensor, and energy flows from it up to the source. Their percentage is a share of the source. The source keeps its own sensor (the total production).

```yaml
sources:
  solar:
    entity: sensor.solar_production
    children:
      - name: East roof
        entity: sensor.pv_east_power
      - name: West roof
        entity: sensor.pv_west_power
```

![Setting up a source](images/source.png)

### Step 3 — Set the centre

Click the big golden orb in the middle. Give your home a name, and optionally a **total consumption** sensor.
Without one, the centre is the sum of your circuits.

### Step 4 — Add your circuits

Select the centre: a **gold +** appears next to it. Each click on it adds a circuit — the large orbs around the home (*Heating*, *Kitchen*, *Garage*…).

For each circuit, choose its **type**:

- **Power sensor (W)** if you have a meter on that circuit (a clamp on the breaker, for instance);
- **Group (sum of children)** if you don't: the circuit is simply the sum of the devices you put under it.

Each circuit gets its own colour, which its whole branch inherits. You can change it with **Branch colour**.

### Step 5 — Add the devices

Select a circuit, click its **gold +** (or **Add a device below** in the panel). A new orb appears, and the panel opens with the sensor search ready:

![Adding a device](images/add-device.png)

- Type a few letters of the name or the entity ID: the list only shows sensors in W or kW, with their current value.
- When you pick one, the device takes its name automatically (you can change it).
- **Several sensors for one orb** (several micro-inverters, both clamps of a circuit…): **Add a sensor** under the first one. They are added up (`entities:` in YAML), and each has its own cross to remove it.
- The icon comes from the entity; type another one (`mdi:fridge`, `mdi:washing-machine`…) to replace it. Browse them on [materialdesignicons.com](https://pictogrammers.com/library/mdi/).

Devices can have children of their own: a heat pump with its indoor units, a socket circuit with its smart plugs… go as deep as you like.

Other device types are available in **Type**:

| Type | Use it for | The orb is "on" when |
|---|---|---|
| Power sensor (W) | anything that measures power | above 5 W (change it with **On above**, per device or for a whole circuit) |
| Group | a set of devices without its own meter | its children draw power |
| Switch | a relay, plug, light or sensor without measurement (optionally with an estimated power) | it is on |
| Climate / thermostat | an air conditioner, a heat pump unit | it heats, cools or dries |
| Temperature | a water heater tank, a radiator | the linked power sensor is above 5 W |
| Percentage | a power diverter, a pump speed | above 0 % |
| Fixed text | a note on the map | never |

**Max power (W)** displays the rated power next to the value (*"1.2 kW · max 2 kW"*), handy for heaters.

#### No smart plug on every device? Give it an estimated power

You don't need a meter everywhere. If something is driven by a **switch, relay or thermostat** and you know what it draws, set the type to **Switch** or **Climate / thermostat**, pick the entity, and fill in **Power when on (W)** — say `750` for a pool pump.

While it is on, the orb behaves exactly like a measured one: it lights up, grows, shows *"750 W · estimated"*, and **its power is added to its circuit** and to the percentages. Perfect for electric heaters on relays, pumps, boilers, air conditioners or anything whose consumption you know from its label.

```yaml
- name: Pool pump
  type: switch            # also works with light., fan., input_boolean., binary_sensor.
  entity: switch.pool_pump
  watts: 750
- name: Bedroom AC
  type: climate           # counts while it heats, cools or dries
  entity: climate.bedroom
  watts: 900
```

#### Three-phase supply: phase balance

The card is **single-phase by default**: none of this shows until you turn it on. Switch the **Single-phase | Three-phase** selector to *Three-phase*, in the **Home** or **Grid** panel, then enter in the Grid panel your 3 phase sensors, in W or A (a Shelly Pro 3EM or your meter often provides them):

- a **3-arc ring** (L1 orange, L2 cyan, L3 pink) surrounds the grid, each arc getting thicker with its phase's load;
- a **balance label** goes with it: *⚖ 12 % · good* (green, under 10 %), *fair* (orange, 10 to 25 %), *poor* (red, above);
- the grid's **detail panel** shows each phase and says which one carries too much: *"L1 carries 59 % of the load"*.

The percentage is the largest gap between one phase and the average of the three. When the house draws very little, the card shows *low load* instead of a false verdict.

**Which phase is each device on?** In an orb's panel, choose **Phase**: L1, L2, L3, *Three-phase* (split over all three), or *Unknown* if you don't know: the device then counts on no phase and the grid panel shows the *unassigned* share. A circuit passes its phase on to its devices (except those marked *Unknown*). Each orb then carries a dot in its phase colour, and:

- **with** phase sensors, the grid panel adds what your assigned devices explain (*"Assigned devices: L1 1.46 kW · L2 1.33 kW · L3 682 W"*);
- **without** phase sensors, the balance is **estimated** from those devices (marked *estimated*).

![Three-phase](images/three-phase.png)

```yaml
supply: three          # single-phase by default (single)
sources:
  grid:
    entity: sensor.grid_power
    phases: [sensor.l1_power, sensor.l2_power, sensor.l3_power]   # W or A
    imbalance: { warn: 10, alert: 25 }                            # thresholds in %, optional
nodes:
  - name: Heating
    phase: L1            # L1, L2, L3, tri or unknown
```

#### Day, month, year: energy and its cost

At the top of the card, the **Live · Day · Month · Year** buttons switch the constellation from the power right now (W) to the **energy used** over the period (kWh), with its **cost**:

- each orb grows with what it used since midnight, the 1st of the month or 1 January;
- labels show *"12.4 kWh · €2.61"* and the share of the home;
- the detail panel adds the average price per kWh and bars **per hour**, **per day** or **per month**; for the grid and the battery, export and charging go below zero, in their own colour.

**Nothing to set up in most cases.** The card finds the energy meter (kWh) of each power sensor by itself: first in the **Home Assistant Energy dashboard**, otherwise among the sensors of the **same device** (a Shelly or Tuya plug has both). Grid, solar and battery come from the Energy dashboard. A circuit without a meter adds up its devices' meters, and the home is the balance *grid − export + solar ± battery*.

**Auto-fill**: when you enter edit mode (or pick a power sensor), each device's **Energy meter (kWh)** field is filled with the meter that was found. Check it, fix it if needed, then **Save** to keep them.

**The price per kWh** is set in the **Home** panel, three choices:

- **Automatic**: the **average price actually paid** to the grid over the period (cost ÷ imported kWh, Energy dashboard), otherwise the Energy dashboard's tariff. Best for peak/off-peak or dynamic tariffs;
- **Fixed price**: one price (e.g. `0.2516` €/kWh), for a plan without off-peak hours;
- **Price entity**: an entity giving the price per kWh; its average over the period is used (time-weighted average of its history if it has no statistics). Entities in **c€/kWh** (cents) are converted automatically.

**Count from** (Home panel, **Now** button): the Day, Month and Year views ignore everything before this date. Handy if old meter readings are wrong, or to start from zero on the day you install the card.

The card also ignores **absurd jumps** in a meter (a reading that leaps by thousands of kWh at once, after a plug was replaced or reset).

The starting view is set in **Appearance → Starting view**.

```yaml
period: day              # starting view: live (default), day, month, year
price: 0.2516            # optional: a number or an entity, otherwise the Energy dashboard's average price
since: '2026-12-09T08:00'  # optional: count from this date
nodes:
  - name: Oven
    entity: sensor.oven_power
    energy: sensor.oven_energy   # optional: found automatically otherwise
```

#### "Other" orb: the unmeasured share

Tick **"Other" orb** in the **Home** panel (`unmeasured: true`). Under every measured circuit that has devices, a grey *Other* orb shows what those devices don't account for: your kitchen circuit measures 1.3 kW, the oven and fridge 1.1 kW, *Other* shows the remaining 200 W. Under the home, it shows what no circuit measures. It works in kWh too, over the day, month or year.

#### Alerts: the orb pulses red

In the panel of a device, a circuit, the home or the grid, fill in **Alert above (W)** and, if you like, **For (minutes)**. While the power stays above the threshold, the orb is ringed with red waves, its value turns red with ⚠, and the detail panel says for how long.

Examples: the oven on for more than 2 h (`alert: 1000`, `alert_for: 120`), the grid above your contracted power (`alert: 6000` on `grid`), a freezer that never stops.
### Step 6 — Rearrange

- **Put under another one**: drag an orb onto another one. The target lights up in turquoise with *"Move under …"*. Release to move it — with everything below it.
- **Place by hand**: drag an orb into empty space (*"Place … here"*) to put it wherever you like, for instance when two orbs overlap. Its devices follow it, and sources move the same way. **Automatic position**, in its panel, puts it back.
- **Reorder** among brothers and sisters: **Earlier** / **Later** in the panel.
- **Delete**: **Delete**, then confirm. The panel tells you how many devices go with it.

![Moving a device](images/move.png)

### Step 7 — Adjust the look

Click **Appearance** in the editing bar. Every change shows up live:

| Setting | What it does |
|---|---|
| **Ellipse width** | *Automatic* (default) stretches the constellation to fit the screen — wide on a 21:9 monitor, tighter on a tablet. Untick it to choose the width yourself. |
| **Line thickness** | Thinner or bolder links and beams. |
| **Orb content** | What is drawn **inside** the orbs: nothing, the icon, the power, the name or the share of the home. Each orb can have its own (click it → *Orb content*), including your own **SVG or PNG image** (`/local/…`). Only shown when the orb is big enough. |
| **Orb size** | Bigger orbs, handy with content inside. |
| **Labels** | *Name and values*, *Name only* or *Hidden* (shown on hover). |
| **Visibility of idle devices** | Makes the links and names of devices drawing nothing easier to see. **Hide idle devices** makes them disappear: they come back as soon as they draw power (and always in edit mode or when zoomed on their circuit). A circuit only disappears when all its devices are idle. |
| **Theme** | 10 moods, see below. Circuits without their own colour take the theme palette; *Theme colours for every circuit* removes custom colours. |

In YAML:

```yaml
appearance:
  stretch: auto      # or a number between 0.9 and 2.8
  lines: 1.6
  idle: 0.85
  hide_idle: true    # hide idle devices
  home_color: sources # home in the colours of its sources (gradient); default: theme colour
  background_image: /local/bg.jpg    # custom background (or background_color: "#101a1c")
  background_dim: 0.35               # darken the image (0 to 0.9)
  theme: nebula      # cosmos, minimal, nebula, aurora, ember, ocean, neon, artdeco, blueprint, arctic
  orb: icon          # orb content: none, icon, power, name, percent, info
  orb_scale: 1.5     # orb size (0.6 to 2.5)
  labels: name       # labels: all, name, none
period: live         # starting view (Appearance → Starting view): live, day, month, year
```

The 10 themes — left to right, top to bottom: Cosmos, Minimal, Nebula, Northern lights, Ember, Ocean, Neon, Art deco, Blueprint, Arctic (light).

![The 10 themes](images/themes.jpg)

### Step 8 — Save

Click **Save** at the bottom of the Home Assistant editor. Home Assistant saves the card, and only the card: the rest of the dashboard is left untouched.

> **"Copy YAML" button**: copies the full configuration to your clipboard. Use it to keep a backup, to share your layout, or with dashboards in YAML mode (paste the YAML into the card yourself). Home Assistant's **code editor** is still available too.

## 5. Using the constellation

- **Live · Day · Month · Year**: switch from the power right now to the energy and cost of the period.
  In the **Day** view, the solar shows the forecast production if a forecast (Forecast.Solar, Solcast…) is set up in the Energy dashboard. **Gas** and **water** from the Energy dashboard join the bottom bar (amount and cost), in the Day, Month and Year views; click their tile to open their sheet (bars per hour, per-meter details, history). The **‹ ›** arrows step to the previous or next day (month, year), and the **calendar** in the Day view opens any past day.
- **Pan**: drag the background. **Zoom**: mouse wheel or pinch, or the **− / +** buttons. **⛶** fits everything back on screen.
- **Click an orb** with children: the camera flies to it, its circuits line up as cards and the devices of the selected card fan out. Click another card to switch fans, a device to see its details.
- **Detail panel**: live power, share of the home consumption, the last 6 hours (for the grid, export goes below zero), number of devices downstream and how many are running. **History** opens the Home Assistant history of the sensor.
- **Go back**: the breadcrumb at the top left, or the **Escape** key.
- The bar at the bottom always shows the home, grid, solar and battery at a glance.

![Zoom on a circuit](images/focus.png)

## 6. Configuration reference

Everything the editor does is plain YAML. You can also write it by hand (**✏️ Edit dashboard → ⋮ on the card → Edit in YAML**).

### Card

| Key | Default | Description |
|---|---|---|
| `supply` | `single` | `single` (single-phase) or `three` (three-phase) |
| `title` | Energy constellation | Title at the top left |
| `height` | full view height | Any CSS height: `80vh`, `900px`, `calc(100vh - 76px)` |
| `language` | Home Assistant language | `en`, `fr`, `de`, `es`, `nl` or `it` |
| `editable` | `true` | `false` hides the pencil (the “where to edit” reminder) |
| `period` | `live` | Starting view: `live` (power), `day`, `month`, `year` (energy) |
| `period_selector` | `true` | `false` hides the Live · Day · Month · Year buttons |
| `price` | Energy dashboard average price | Price per kWh: a number (€/kWh) or an entity (€/kWh or c€/kWh) |
| `since` | — | Date `YYYY-MM-DDTHH:mm`: the Day / Month / Year views count nothing before it |
| `unmeasured` | `false` | `true` adds the "Other" orbs (unmeasured share) |
| `appearance` | see below | `stretch`, `lines`, `idle`, `hide_idle`, `theme`, `home_color`, `background_color`, `background_image`, `background_dim` — easiest to set from the editor (**✏️ → Appearance**) |
| `link`, `link_icon`, `link_title` | — | Adds a button that opens another view, e.g. `link: /lovelace/energy` |
| `home` | — | The centre: `name`, `entity` (total power, optional), `icon`, `note` |
| `sources` | — | `grid`, `solar`, `battery` (see below) |
| `nodes` | **required** | The circuits, each with its `children` |

### Sources

| Key | Description |
|---|---|
| `entity` | Power sensor (grid, solar) or state of charge in % (battery) |
| `power` | Battery only: battery power sensor |
| `coupling` | Battery only: `dc` when the panels are connected to the battery (all-in-one such as a Zendure SolarFlow with a PV input) — solar charges the battery first, only the rest goes to the home |
| `solar_to_battery` | With `coupling: dc`, optional: sensor of the solar power going into the battery (otherwise worked out) |
| `reserve` | Battery: minimum reserve in %, the battery then shows “reserve reached” instead of “idle” |
| `no_export` | Solar: `true` when export is not allowed — battery full and no export, the solar shows “throttled” |
| `invert` | `true` flips the sign (grid and battery) |
| `phases` | Three-phase grid: list of phase sensors (W or A) |
| `phase_names` | Phase names (default L1, L2, L3) |
| `imbalance` | Balance thresholds in %, default `{ warn: 10, alert: 25 }` |
| `energy` | kWh meter: import (grid), production (solar), discharge (battery) — otherwise taken from the Energy dashboard |
| `energy_return` / `energy_charge` | kWh meter of the export (grid) / of the charge (battery) |
| `color` | Source colour (import for the grid, discharge for the battery), e.g. `"#7DB0FF"` |
| `color_export` / `color_charge` | Colour when exporting (grid, purple by default) / charging (battery): the orb and its beam change colour with the direction |
| `alert`, `alert_for` | Grid: alert above `alert` W, after `alert_for` minutes |
| `children` | Items under the source (PV arrays, batteries…): same keys as nodes, power sensors |
| `offset` | Position chosen with the mouse: `[dx, dy]`, shift from the automatic place |
| `name`, `icon`, `note` | Optional |

### Nodes (circuits and devices)

| Key | Description |
|---|---|
| `name` | **Required** |
| `entity` | The sensor. Without it (and without `entities`), the node is a group: the sum of its measured children |
| `entities` | A list of power sensors to add up |
| `type` | `power` (default), `group`, `switch`, `climate`, `temperature`, `percent`, `text` |
| `icon` | `mdi:…` — default: the entity's icon |
| `color` | First level only: colour of the branch, e.g. `'#FF7C9E'` |
| `threshold` | W above which the device counts as "on" (default 5). On a circuit, applies to all its devices that don't have their own (e.g. 2 W for sockets, 50 W for heaters) |
| `max` | Rated power in W, shown next to the value |
| `orb` | This orb's content: `none`, `icon`, `image`, `power`, `name`, `percent`, `info` (overrides the general setting) — also for `home` and the sources |
| `info` | Extra info: any entity, in any unit (room temperature, car battery %…), shown next to the value — or inside the orb with `orb: info`; also for `home` and the sources |
| `image` | With `orb: image`: address of an SVG or PNG, e.g. `/local/logos/oven.svg` |
| `phase` | Three-phase: `L1`, `L2`, `L3`, `tri` or `unknown` (counted on no phase); inherited by children |
| `watts` | `switch` / `climate` types: estimated power in W while it is on — counted like a measurement |
| `energy` | Energy meter (kWh) for the Day / Month / Year views — found automatically when missing; also for `home` |
| `alert` | Alert threshold in W: the orb pulses red above it — also for `home` |
| `alert_for` | Minutes above the threshold before the alert (0 by default) |
| `power` | `temperature` type: power sensor telling that it is heating |
| `label` | `percent` type: word shown before the value |
| `value` | `text` type: the text |
| `note` | Free text, shown in the detail panel |
| `control` | Switch in the detail panel to turn the device on / off: an entity (`switch.…`, `light.…`, `input_boolean.…`, `fan.…`, `climate.…`); `control: true` uses the entity of `switch` / `climate` types, or the switch of the smart plug that carries the power sensor (same device). Off by default |
| `confirm` | With `control`: `true` asks for a second tap to confirm (e.g. freezer) |
| `children` | The nodes below |
| `offset` | Position chosen with the mouse: `[dx, dy]`, shift from the automatic place (children follow) |

Two complete examples: [`examples/minimal.yaml`](examples/minimal.yaml) and [`examples/full.yaml`](examples/full.yaml) (the home in the screenshots).

## 7. How the values are calculated

- **Group** (no entity): the sum of its children that measure power — and, for a child that is itself a group, of its own children. Switches and thermostats count only if they have an estimated power (`watts`); temperatures are shown but not added up.
- **Percentages** (*"36 %"*) are shares of the centre's value.
- **Colours of the values**: green below 100 W, yellow up to 500 W, orange up to 1.5 kW, red above.
- **Orb size and glow** follow the power, up to 6 kW. In Day / Month / Year, they follow the energy: the biggest circuit fills its orb.
- **Energy of the period**: the change in Home Assistant's long-term statistics since midnight, the 1st of the month or 1 January (the same ones as the Energy dashboard), or since `since` if it is more recent. It is added up hour by hour (day by day in Year); a jump of more than 30 kWh in an hour or 400 kWh in a day is ignored as absurd. Refreshed every 5 minutes.
- **Cost**: kWh × average price per kWh; the average price is the grid cost divided by the imported kWh over the same period.
- **Other**: the parent's value minus the sum of its children, never negative.
- A child may draw more than its parent if your meters disagree: the constellation shows what the sensors say, it does not correct them.

## 8. Troubleshooting

| Problem | Solution |
|---|---|
| *Custom element doesn't exist: energy-constellation-card* | The resource is missing or the browser has the old list. Check **Settings → Dashboards → Resources**, then **Ctrl + F5**. On the companion app: **Settings → Companion app → Debugging → Reset frontend cache**. |
| How do I edit? | Dashboard edit mode, then **Edit** on the card (administrators). |
| Export shows as import, charging as discharging | Tick **Invert the sign** on the source (or `invert: true`). |
| A device is always "on" | Its standby consumption is above 5 W: raise **On above** (`threshold`), on the device or on its whole circuit. |
| The search does not show my sensor | It only lists sensors that match the type: in W/kW for *Power*, `switch.`/`light.`/`fan.` for *Switch*, `climate.` for *Climate*, °C for *Temperature*, % for *Percentage*. |
| *no energy meter* in the Day / Month / Year views | No kWh meter was found for this sensor: pick it in **Energy meter (kWh)**, or add the device to the HA Energy dashboard. The meter needs statistics (`state_class: total_increasing`). |
| No cost shown (*price per kWh not found*) | No price was found, often because the Energy dashboard's price entity is unavailable: set a tariff in the HA Energy dashboard, or **Price per kWh** in the Home panel. |
| Huge amounts in the Year view | A meter had wrong readings in the past, or the Energy dashboard's cost was computed with a c€ price taken as €. Pick **Fixed price** or **Price entity**, and/or **Count from → Now** in the Home panel. |
| kWh show up although I entered nothing | That is by design: meters are found automatically (Energy dashboard or same device). In edit mode, each device shows the one in use; change it if it is not the right one. |
| The update does not show up | Reload with **Ctrl + F5**; for a manual install, increase `?v=` in the resource URL. |

---

Found a bug, have an idea? [Open an issue](https://github.com/djedevienne/energy-constellation-card/issues).

Visual inspiration: the *Control — AI Policy Platform* concept shot on Dribbble. Icons: [Material Design Icons](https://pictogrammers.com/library/mdi/).
MIT licence.
