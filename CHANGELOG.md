# Changelog

Each section is a short summary of what changed. It is also used as the text of the GitHub release.

## 1.13.0 — L'export sous le zéro · Export below zero

🙏 Merci à @tmerigout pour l'idée · Thanks to @tmerigout for the idea!

- 🇫🇷 Dans la fiche du **réseau**, l'export passe **sous le zéro**, dans sa couleur : en direct (6 dernières heures) comme en vues Jour, Mois et Année, où chaque créneau montre l'import au-dessus et l'export en dessous. La fiche de la **batterie** fait de même : décharge au-dessus, charge en dessous. Sans export, rien ne change.
- 🇬🇧 In the **grid** detail panel, export now goes **below zero**, in its own colour: live (last 6 hours) as well as in the Day, Month and Year views, where each slot shows import above and export below. The **battery** panel does the same: discharge above, charge below. Without export, nothing changes.

## 1.12.0 — Réserve, bridage, prévision, gaz et eau, choix du jour, commande · Reserve, throttling, forecast, gas and water, day picker, control

🙏 Merci à @lbtairphotovideo-star pour ces idées · Thanks to @lbtairphotovideo-star for these ideas!

🇫🇷
- **Réserve de la batterie** (`reserve`, en %) : à ce niveau, la batterie affiche « réserve atteinte » au lieu de « au repos ».
- **Solaire bridé** (`no_export: true`, « Injection interdite ») : batterie pleine et pas d'export, la pastille « bridé » apparaît sur le solaire — le bon moment pour lancer un appareil.
- **Prévision solaire** : en vue Jour, « 3,2 kWh prévus » sur le solaire, si une prévision est configurée dans le tableau Énergie (Forecast.Solar, Solcast…).
- **Gaz et eau** : s'ils sont dans le tableau Énergie, ils rejoignent la barre du bas en vues Jour, Mois et Année, avec leur coût. Un clic sur leur tuile ouvre leur fiche : quantité et coût de la période, prix moyen, barres par heure (ou par jour), et une ligne par compteur avec son bouton Historique.
- **Choisir le jour** : en vues Jour, Mois et Année, les flèches ‹ › remontent dans le temps (hier, le mois dernier…) et le calendrier de la vue Jour ouvre n’importe quel jour passé. « Direct » revient au présent.
- **Allumer / éteindre depuis la fiche** (`control`, facultatif) : un interrupteur dans la fiche de l’appareil, pour une entité `switch`, `light`, `input_boolean`… (`control: true` pour un nœud interrupteur, ou pour une prise connectée : son interrupteur est retrouvé tout seul, l’éditeur propose alors une simple case). Avec `confirm: true`, il faut toucher deux fois — pour ne pas couper un congélateur par erreur. Désactivé par défaut. Idée de Laurent, merci !

🇬🇧
- **Battery reserve** (`reserve`, in %): at this level, the battery shows "reserve reached" instead of "idle".
- **Throttled solar** (`no_export: true`, "Export not allowed"): battery full and no export, a "throttled" chip appears on the solar — a good time to start an appliance.
- **Solar forecast**: in the Day view, "3.2 kWh forecast" on the solar, if a forecast is set up in the Energy dashboard (Forecast.Solar, Solcast…).
- **Gas and water**: if they are in the Energy dashboard, they join the bottom bar in the Day, Month and Year views, with their cost. Click their tile to open their sheet: amount and cost of the period, average price, bars per hour (or per day), and one row per meter with its History button.
- **Pick the day**: in the Day, Month and Year views, the ‹ › arrows go back in time (yesterday, last month…) and the calendar in the Day view opens any past day. "Live" brings you back to now.
- **Turn on / off from the detail panel** (`control`, optional): a switch in the device panel, for a `switch`, `light`, `input_boolean`… entity (`control: true` for a switch node, or for a smart plug: its switch is found automatically and the editor just shows a checkbox). With `confirm: true` it takes two taps — so you never cut a freezer by mistake. Off by default. Idea from Laurent, thanks!

## 1.11.0 — Batteries tout-en-un · All-in-one batteries

🙏 Merci à @lbtairphotovideo-star pour la demande détaillée · Thanks to @lbtairphotovideo-star for the detailed request!

🇫🇷
- **Panneaux solaires branchés sur la batterie** (option de la batterie, `coupling: dc`) : pour les batteries tout-en-un type Zendure SolarFlow avec entrée PV. Le solaire charge d'abord la batterie (arc Solaire → Batterie), seul le reste va à la maison, et la charge n'est plus dessinée comme venant du réseau quand c'est le solaire qui la fournit.
- **Solaire vers la batterie** (`solar_to_battery`, facultatif) : si l'intégration fournit cette puissance, la carte l'utilise telle quelle ; sinon elle la calcule.
- La maison aux couleurs de ses sources tient compte du solaire parti dans la batterie.

🇬🇧
- **Solar panels connected to the battery** (battery option, `coupling: dc`): for all-in-one batteries such as a Zendure SolarFlow with a PV input. Solar charges the battery first (Solar → Battery arc), only the rest goes to the home, and charging is no longer drawn as coming from the grid when solar provides it.
- **Solar to battery** (`solar_to_battery`, optional): if the integration provides this power, the card uses it as is; otherwise it works it out.
- The home in the colours of its sources takes into account the solar that went into the battery.

## 1.10.0 — Info supplémentaire et fond · Extra info and background

🙏 Merci à @tmerigout pour ces deux idées · Thanks to @tmerigout for both ideas!

🇫🇷
- **Info supplémentaire sur chaque orbe** : n'importe quel capteur, de n'importe quelle unité — la température d'une pièce sous son radiateur, le % de batterie de la voiture sur le chargeur… Affichée à côté de la valeur (même quand l'appareil est éteint), mise en forme par Home Assistant (unité, langue).
- **Dans l'orbe** : nouveau contenu « Info supplémentaire » (`orb: info`). Aussi pour la maison et les sources.
- **Fond personnalisable** (Apparence → *Fond*) : celui du thème, une couleur unie ou une image (`/local/…`), avec un curseur pour l'assombrir et garder la lisibilité.

🇬🇧
- **Extra info on every orb**: any sensor, in any unit — a room's temperature under its heater, the car's battery % on the charger… Shown next to the value (even when the device is idle), formatted by Home Assistant (unit, language).
- **Inside the orb**: new "Extra info" content (`orb: info`). Also for the home and the sources.
- **Custom background** (Appearance → *Background*): the theme's, a solid colour or an image (`/local/…`), with a slider to darken it and keep things readable.

## 1.9.0 — Couleurs des sources · Source colours

🙏 Merci à @tmerigout pour l'idée des couleurs import / export · Thanks to @tmerigout for the import / export colour idea!

🇫🇷
- **Réseau : une couleur à l'import, une autre à l'export** (violet par défaut) — l'orbe, son faisceau et ses particules changent de couleur selon le sens.
- **Batterie : une couleur en décharge, une autre en charge**, et **couleur du solaire** au choix. Réglage dans le panneau de chaque source (bouton pour revenir à la couleur par défaut).
- **Maison aux couleurs de ses sources** (option, Apparence → *Couleur de la maison*) : bandes verticales solaire · réseau · batterie, dans l'ordre des orbes, proportionnelles à ce que chacune fournit, avec des transitions douces. Par défaut, la maison garde la couleur du thème.

🇬🇧
- **Grid: one colour when importing, another when exporting** (purple by default) — the orb, its beam and its particles change colour with the direction.
- **Battery: one colour when discharging, another when charging**, and a **solar colour** of your choice. Set in each source's panel (with a button to go back to the default colour).
- **Home in the colours of its sources** (option, Appearance → *Home colour*): vertical bands solar · grid · battery, in the order of the orbs, proportional to what each one supplies, with smooth transitions. By default, the home keeps the theme colour.

## 1.8.1 — Correctifs de l'éditeur · Editor fixes

🇫🇷
- **Plein écran** quand le navigateur le refuse : la constellation remplit toute la fenêtre de Home Assistant au lieu d'en déborder ; **Apparence**, le YAML et le panneau de réglage restent visibles.
- Le bouton YAML devient **« Copier le YAML »**.
- La barre d'édition s'adapte à la largeur de la carte (l'astuce se masque si la place manque).

🇬🇧
- **Full screen** when the browser refuses it: the constellation fills the whole Home Assistant dialog instead of overflowing it; **Appearance**, YAML and the settings panel stay visible.
- The YAML button becomes **"Copy YAML"**.
- The editing bar adapts to the card width (the tip hides when space is short).

## 1.8.0 — Éditeur de carte de Home Assistant · Home Assistant card editor

🇫🇷
- **L'édition passe dans l'éditeur de carte de Home Assistant** : mode édition du tableau de bord → **Modifier** sur la carte. La constellation s'y ouvre en mode édition, avec les mêmes outils (régler, glisser, Apparence, YAML).
- **C'est Home Assistant qui enregistre**, et uniquement cette carte : la carte ne réécrit plus le tableau de bord entier, donc plus de risque d'écraser une modification faite ailleurs en même temps.
- **Plein écran** dans l'éditeur (bouton doré « Plein écran » en haut, mis en avant quand la place manque), et sur une carte étroite le panneau de réglage s'ouvre en bas, l'orbe choisie et son **+** restant visibles au-dessus.
- Le ✏️ crayon de la carte rappelle où modifier.
- Correctif : le haut de la carte ne passe plus par-dessus l'en-tête de Home Assistant quand la page défile.

🇬🇧
- **Editing moves into the Home Assistant card editor**: dashboard edit mode → **Edit** on the card. The constellation opens there in edit mode, with the same tools (settings, drag, Appearance, YAML).
- **Home Assistant does the saving**, and only for this card: the card no longer rewrites the whole dashboard, so a change made elsewhere at the same time can no longer be overwritten.
- **Full screen** in the editor (gold “Full screen” button at the top, highlighted when space is short), and on a narrow card the settings panel opens at the bottom, keeping the selected orb and its **+** visible above.
- The card's ✏️ pencil reminds you where to edit.
- Fix: the top of the card no longer draws over the Home Assistant header when the page scrolls.

## 1.7.0 — Masquer les appareils éteints · Hide idle devices

🇫🇷
- **Masquer les appareils éteints** (Apparence) : les orbes qui ne consomment rien s'effacent en fondu et réapparaissent dès qu'elles consomment. Un circuit ne disparaît que si tous ses appareils sont éteints ; tout reste visible en édition et en zoom sur un circuit.
- **Charge de la batterie en direct depuis ses sources** : un arc part du solaire et/ou du réseau vers la batterie, sans passer par la maison ni sur les étiquettes (le solaire sert d'abord la maison, son surplus charge la batterie, le réseau complète).
- **Seuil « en marche » par départ** : réglé sur un circuit, il vaut pour tous ses appareils (2 W pour des prises, 50 W pour des radiateurs) ; chaque appareil peut garder le sien.
- **Clims et interrupteurs sans mesure** : « en marche » ne suffit plus ; si le circuit mesuré au-dessus d'eux est sous son seuil, ils sont éteints (clim en « chauffe » compresseur à l'arrêt).
- **Correctif batterie** : si le capteur de la maison compte la charge de la batterie (batterie sur prise, total calculé), la charge est retirée ; elle n'apparaît plus en double dans « Autres ».

🇬🇧
- **Hide idle devices** (Appearance): orbs drawing nothing fade out and come back as soon as they draw power. A circuit only disappears when all its devices are idle; everything stays visible in edit mode and when zoomed on a circuit.
- **Battery charged straight from its sources**: an arc runs from solar and/or the grid to the battery, bypassing the home and the labels (solar feeds the home first, its surplus charges the battery, the grid tops up).
- **"On" threshold per circuit**: set on a circuit, it applies to all its devices (2 W for sockets, 50 W for heaters); each device can keep its own.
- **Unmeasured climates and switches**: being "on" is no longer enough; if the measured circuit above them is below its threshold, they count as idle (climate "heating" with the compressor stopped).
- **Battery fix**: if the home sensor counts battery charging (plug-in battery, calculated total), the charge is removed; it no longer shows up twice in "Other".

## 1.6.0 — Champs PV et orbes à placer · PV arrays and orbs you can place

🇫🇷
- **Enfants sous une source** : plusieurs champs PV (ou batteries) en petites orbes autour du solaire, l'énergie remonte vers la source. Le **+** doré sur la source suffit.
- **Placer une orbe à la souris** : glissez-la dans le vide pour la poser où vous voulez (fini les orbes qui se chevauchent) ; ses appareils la suivent. **Position automatique** pour revenir.
- **Plusieurs capteurs dans une orbe**, directement depuis l'éditeur : « Ajouter un capteur », ils sont additionnés.

🇬🇧
- **Children under a source**: several PV arrays (or batteries) as small orbs around the solar orb, energy flowing up to the source. Just use the gold **+** on the source.
- **Place an orb with the mouse**: drag it into empty space to put it wherever you like (no more overlapping orbs); its devices follow. **Automatic position** to go back.
- **Several sensors in one orb**, right from the editor: "Add a sensor", they are added up.

## 1.5.0 — Jour, mois, année · Day, month, year

🇫🇷
- **Boutons Direct · Jour · Mois · Année** : la constellation en **kWh et en €** sur la période, avec le prix moyen réellement payé. Compteurs trouvés automatiquement (tableau Énergie de HA).
- **Orbe « Autres »** : la part que vos compteurs n'expliquent pas. **Alertes** : l'orbe pulse en rouge au-delà d'un seuil (four oublié, dépassement d'abonnement).
- **4 nouvelles langues** : allemand, espagnol, néerlandais, italien.
- **Prix du kWh** au choix : automatique, prix fixe ou entité de tarif (c€/kWh converti). **Compter à partir du** une date (bouton Maintenant). Compteurs d'énergie remplis automatiquement dans l'éditeur ; sauts aberrants de compteur ignorés.

🇬🇧
- **Live · Day · Month · Year buttons**: the constellation in **kWh and money** over the period, with the average price actually paid. Meters found automatically (HA Energy dashboard).
- **"Other" orb**: the share your meters don't account for. **Alerts**: the orb pulses red above a threshold (oven left on, going over your contracted power).
- **4 new languages**: German, Spanish, Dutch, Italian.
- **Price per kWh** of your choice: automatic, fixed price or price entity (c€/kWh converted). **Count from** a date (Now button). Energy meters filled in automatically in the editor; absurd meter jumps ignored.

## 1.4.0 — Triphasé · Three-phase

🇫🇷
- **Installations triphasées** : sélecteur **Monophasé | Triphasé** (monophasé par défaut) ; anneau à 3 phases autour du réseau avec un indicateur d'équilibrage **bon / moyen / mauvais**.
- **Phase de chaque appareil** (L1, L2, L3, triphasé ou inconnue) : pastille de couleur sur l'orbe, et équilibrage estimé même sans capteurs de phase.

🇬🇧
- **Three-phase supplies**: **Single-phase | Three-phase** selector (single-phase by default); 3-phase ring around the grid with a **good / fair / poor** balance indicator.
- **Phase of each device** (L1, L2, L3, three-phase or unknown): coloured dot on the orb, and balance estimated even without phase sensors.

## 1.3.0 — Contenu des orbes · Orb content

🇫🇷
- **Dans les orbes** : icône, image SVG/PNG, puissance, nom ou pourcentage, pour toutes ou orbe par orbe.
- **Taille des orbes** réglable et **étiquettes** au choix : complètes, nom seul ou masquées.
- Le nom de la maison se place à l'écart des faisceaux.

🇬🇧
- **Inside the orbs**: icon, SVG/PNG image, power, name or percentage, for all of them or orb by orb.
- Adjustable **orb size** and **labels** of your choice: full, name only or hidden.
- The home's name is placed away from the beams.

## 1.2.0 — Apparence et 10 thèmes · Appearance and 10 themes

🇫🇷
- **10 thèmes** : Cosmos, Sobre, Nébuleuse, Aurore boréale, Braise, Océan, Néon, Art déco, Plan d'architecte, Arctique (clair).
- **Panneau Apparence** en direct : largeur de l'ellipse (automatique selon l'écran), épaisseur des traits, visibilité des appareils éteints.

🇬🇧
- **10 themes**: Cosmos, Minimal, Nebula, Northern lights, Ember, Ocean, Neon, Art deco, Blueprint, Arctic (light).
- Live **Appearance panel**: ellipse width (automatic from the screen), line thickness, visibility of idle devices.

## 1.1.0 — Puissance estimée · Estimated power

🇫🇷
- Un interrupteur ou un thermostat peut avoir une **puissance estimée** (ex. 750 W quand il est allumé) : il compte comme une vraie mesure, sans prise connectée.

🇬🇧
- A switch or thermostat can have an **estimated power** (e.g. 750 W while on): it counts like a real measurement, no smart plug needed.

## 1.0.1 — Correctif · Fix

🇫🇷
- Le message de confirmation ne recouvre plus la barre du bas.

🇬🇧
- The confirmation message no longer covers the bottom bar.

## 1.0.0 — Première version · First release

🇫🇷
- La consommation de la maison en **constellation animée**, avec **zoom** sur chaque circuit et un **éditeur visuel** intégré. Français et anglais.

🇬🇧
- Your home's power as an **animated constellation**, with **zoom** on every circuit and a built-in **visual editor**. English and French.
