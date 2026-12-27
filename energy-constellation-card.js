/*!
 * Energy Constellation card for Home Assistant — custom:energy-constellation-card
 * Your home's power consumption as an animated constellation: the home in the centre, the grid, solar and battery
 * feeding it with light beams, your circuits as glowing orbs and every device orbiting around them.
 * Click an orb to zoom in: its circuits become glass cards, their devices fan out, details on the right.
 * Built-in visual editor (pencil button, admins only). No dependencies. MIT licence.
 * Documentation: README.md · Version: 1.13.0-beta.1
 *
 * Minimal configuration:
 *   type: custom:energy-constellation-card
 *   home: { entity: sensor.home_power }            # optional: without it, the sum of the circuits
 *   sources:
 *     grid:    { entity: sensor.grid_power }       # + import / - export (invert: true to flip)
 *              three-phase: phases: [sensor.l1, sensor.l2, sensor.l3] (W or A), phase_names, imbalance: { warn: 10, alert: 25 }
 *     solar:   { entity: sensor.solar_power }
 *     battery: { entity: sensor.battery_soc, power: sensor.battery_power }   # power: + discharge / - charge
 *   nodes:
 *     - name: Kitchen
 *       entity: sensor.kitchen_power               # without entity: sum of the children
 *       children:
 *         - { name: Oven, entity: sensor.oven_power }
 * Node keys: name, entity, entities, type (power|group|switch|climate|temperature|percent|text), icon, color,
 *            threshold, max, power (temperature), label (percent), value (text), note, children,
 *            watts (switch/climate: estimated W while it is on, added to its circuit).
 * Card keys: supply (single|three; single-phase by default), title, height, language (fr|en|de|es|nl|it), editable (false hides the pencil), link, link_icon, link_title,
 *            period (live|day|month|year: view at start), period_selector (false hides the Live · Day · Month · Year buttons),
 *            price (€/kWh number or price entity; default: average price paid to the grid, from the HA Energy dashboard),
 *            unmeasured (true: an "Other" orb under every measured node, for what its devices don't explain).
 * Energy keys (day / month / year views): energy on nodes, home, grid (import), solar, battery (discharge);
 *            energy_return (grid export), energy_charge (battery). Optional: found from the HA Energy dashboard or the same device.
 * Alert keys (nodes, home, grid): alert (W threshold), alert_for (minutes above it) — the orb pulses red.
 * appearance: { stretch: auto|0.9-2.8 (ellipse width), lines: 0.5-3 (line thickness), idle: 0-1 (visibility of idle
 *              devices), hide_idle: true (hide devices drawing nothing), theme: cosmos|minimal|nebula|aurora|ember|ocean|neon|artdeco|blueprint|arctic,
 *              orb: none|icon|power|name|percent (orb content), orb_scale: 0.6-2.5, labels: all|name|none }
 * Node key phase: L1|L2|L3|tri|unknown (three-phase installs; inherited by children; without phase sensors, the balance is estimated from it).
 * Node / home / source keys: orb: none|icon|image|power|name|percent (overrides appearance.orb), image: /local/x.svg — also set live from the editor (pencil → Appearance).
 * (Code comments are in French: the card was born in a French home.)
 */
let CE_PALETTE = ['#F3D36B', '#4FD6E6', '#FF7C9E', '#A88BFF', '#7FE0B0', '#FFB04A', '#5EA8FF', '#FF9F6B'];
let CE_CENTRE = '#E9C27A', CE_LINKY = '#7DB0FF', CE_SOLAIRE = '#FFB04A', CE_BATT = '#5EE6B5';
const CE_EXPORT = '#B48CFF';   // réseau à l'export par défaut (violet, comme le tableau Énergie de HA)
const CE_SANS = 'Roboto, "Segoe UI", system-ui, sans-serif', CE_MONO = '"JetBrains Mono", ui-monospace, Consolas, monospace';
const CE_NS = 'http://www.w3.org/2000/svg';

const ceRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ceMix = (h, k, t) => { const a = ceRgb(h), b = ceRgb(k); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const ceRgba = (h, a) => { const [r, g, b] = ceRgb(h); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`; };
const ceClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ceEase = (x) => 1 - Math.pow(1 - ceClamp(x, 0, 1), 3);
const ceEaseIO = (x) => { x = ceClamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
// taille / éclat d'une orbe : 6 kW = plein en direct ; en énergie, l'échelle suit le plus gros circuit (ecEch)
const cePW = (w) => Math.sqrt(ceClamp((w || 0) / (typeof ecEch === 'number' ? ecEch : 6000), 0, 1));
const ceEl = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

// ---- langue : d'après la langue de HA (option language: fr|en|de|es|nl|it pour forcer) ; le français est la langue source ----
const EC_LANGS = ['fr', 'en', 'de', 'es', 'nl', 'it'];
const ecLangue = (l) => { const c = String(l || '').slice(0, 2).toLowerCase(); return EC_LANGS.includes(c) ? c : 'en'; };
let ecLang = ecLangue(typeof navigator !== 'undefined' && navigator.language);
const EC_EN = {
  // valeurs
  'introuvable': 'not found', 'indisponible': 'unavailable', 'inconnu': 'unknown', ' produits': ' produced',
  ' · charge ': ' · charging ', ' · décharge ': ' · discharging ', ' · au repos': ' · idle', 'arrêt': 'off', 'en marche': 'on',
  ' · chauffe': ' · heating', 'en veille': 'standby', 'chauffe': 'heating', 'froid': 'cooling', 'déshumidif.': 'drying',
  'ventilation': 'fan', 'en attente': 'idle', 'auto': 'auto', 'indispo.': 'unavail.', 'à configurer': 'to configure',
  'Calcul': 'Calculated', 'Intégrale': 'Integral', 'Groupe': 'Group',
  // validation
  'il faut au moins un élément dans « nodes ».': '“nodes” needs at least one item.',
  '{a} doit avoir un « name ».': '{a} needs a “name”.',
  'type inconnu « {a} » ({b}).': 'unknown type “{a}” ({b}).',
  '« children » de {a} doit être une liste.': '“children” of {a} must be a list.',
  // interface
  'Maison': 'Home', 'Réseau': 'Grid', 'Solaire': 'Solar', 'Batterie': 'Battery', 'Circuit': 'Circuit', 'Constellation': 'Constellation',
  'Constellation énergie': 'Energy constellation', 'Autre vue': 'Other view', 'En direct': 'Live',
  'Dézoomer': 'Zoom out', 'Zoomer': 'Zoom in', 'Tout afficher': 'Fit to screen', 'Modifier la constellation': 'Edit the constellation',
  'Glisser pour déplacer · pincer pour zoomer · toucher une orbe pour l’explorer': 'Drag to pan · pinch to zoom · tap an orb to explore it',
  'Glisser pour déplacer · molette pour zoomer · cliquer une orbe pour l’explorer': 'Drag to pan · scroll to zoom · click an orb to explore it',
  ' % DE LA MAISON': ' % OF HOME', ' EN MARCHE': ' ON', ' · cliquer pour explorer': ' · click to explore',
  'Sources d’énergie': 'Energy sources', 'Fermer': 'Close', 'Historique': 'History', 'appareils en aval': 'downstream devices',
  'Explorer ce circuit': 'Explore this circuit', 'Actif': 'Active', 'En marche': 'On', 'Indisponible': 'Unavailable', 'À l’arrêt': 'Off',
  'Mesure : ': 'Measured by: ', 'Température': 'Temperature', 'État': 'State', 'Puissance en direct': 'Live power',
  'somme des circuits mesurés': 'sum of the measured circuits', 'consommation totale': 'total consumption',
  ' % de la consommation de la maison': ' % of home consumption', 'rien en ce moment': 'nothing right now',
  '6 dernières heures · max ': 'Last 6 hours · max ',
  // édition
  'Mode édition': 'Edit mode', 'Copier la config YAML': 'Copy the YAML config', 'Annuler': 'Cancel', 'Enregistrer': 'Save',
  'Toucher une orbe pour la régler · la faire glisser sur une autre pour la déplacer': 'Tap an orb to set it up · drag it onto another to move it',
  'Cliquer une orbe pour la régler · la glisser sur une autre pour la déplacer': 'Click an orb to set it up · drag it onto another to move it',
  '« {a} » déplacé sous « {b} »': '“{a}” moved under “{b}”', '« {a} » supprimé': '“{a}” deleted',
  'Nouveau circuit': 'New circuit', 'Nouvel appareil': 'New device', 'Il faut garder au moins un circuit.': 'At least one circuit is required.',
  'Rechercher une entité…': 'Search for an entity…', 'Aucune entité ne correspond.': 'No matching entity.',
  'Centre de la constellation': 'Centre of the constellation', 'Source d’énergie': 'Energy source', 'Appareil · sous {a}': 'Device · under {a}',
  'Nom': 'Name', 'Type': 'Type', 'Icône': 'Icon', 'Note': 'Note', 'Avant': 'Earlier', 'Après': 'Later', 'Supprimer': 'Delete',
  'Vide = icône de l’entité. Format mdi:nom (materialdesignicons.com).': 'Empty = the entity’s icon. Format mdi:name (materialdesignicons.com).',
  'Consommation totale (W)': 'Total consumption (W)', 'Facultatif. Vide = somme des circuits mesurés.': 'Optional. Empty = sum of the measured circuits.',
  'Ajouter un circuit': 'Add a circuit', 'Puissance réseau (W)': 'Grid power (W)', 'Production solaire (W)': 'Solar production (W)',
  'Charge de la batterie (%)': 'Battery charge (%)', 'Positif = import, négatif = export (sinon cocher « inverser »).': 'Positive = import, negative = export (otherwise tick “invert”).',
  'Puissance de la batterie (W)': 'Battery power (W)', 'Positif = décharge vers la maison, négatif = charge (sinon cocher « inverser »).': 'Positive = discharging to the home, negative = charging (otherwise tick “invert”).',
  'Inverser le signe': 'Invert the sign', 'Retirer cette source': 'Remove this source',
  'Mesure en watts': 'Power sensor (W)', 'Groupe (somme des enfants)': 'Group (sum of children)', 'Interrupteur': 'Switch',
  'Climatisation / thermostat': 'Climate / thermostat', 'Pourcentage': 'Percentage', 'Texte fixe': 'Fixed text',
  'Valeur = somme des enfants mesurés en watts ({a} capteur(s)).': 'Value = sum of the children measured in watts ({a} sensor(s)).',
  'Valeur = somme des enfants mesurés en watts. Ajoutez-lui des appareils avec le +.': 'Value = sum of the children measured in watts. Add devices to it with the +.',
  'Texte affiché': 'Displayed text', 'Capteur de puissance (W)': 'Power sensor (W)', 'Capteur de température': 'Temperature sensor', 'Capteur en %': 'Sensor in %',
  'En marche au-delà de (W)': 'On above (W)', 'Puissance max (W)': 'Max power (W)', 'Capteur qui indique la chauffe (W)': 'Sensor showing it is heating (W)',
  'Facultatif : au-delà de 5 W, l’orbe s’allume.': 'Optional: above 5 W, the orb lights up.', 'Libellé': 'Label', 'ex. routage': 'e.g. diverting',
  'Couleur de la branche': 'Branch colour', 'Ajouter un appareil dessous': 'Add a device below',
  'Confirmer (+ {a} en dessous)': 'Confirm (+ {a} below)', 'Confirmer la suppression': 'Confirm deletion',
  'Plusieurs cartes identiques dans ce tableau de bord : copiez le YAML à la place.': 'Several identical cards on this dashboard: copy the YAML instead.',
  'Carte introuvable (tableau de bord en mode YAML ?) : copiez le YAML et collez-le dans la carte.': 'Card not found (YAML-mode dashboard?): copy the YAML and paste it into the card.',
  'Constellation enregistrée': 'Constellation saved', 'Enregistrement impossible : ': 'Could not save: ',
  'Config YAML copiée dans le presse-papiers': 'YAML config copied to the clipboard', 'Copie impossible dans ce navigateur': 'Copying is not possible in this browser',
  'Déplacer sous « {a} »': 'Move under “{a}”',
  'Apparence': 'Appearance', 'Toute la constellation': 'Whole constellation', 'Automatique, selon la largeur de l’écran': 'Automatic, from the screen width',
  'Largeur de l’ellipse': 'Ellipse width', 'Écartez les orbes pour remplir un écran large, ou resserrez-les sur une tablette.': 'Spread the orbs to fill a wide screen, or bring them closer on a tablet.',
  'Épaisseur des traits': 'Line thickness', 'Visibilité des appareils éteints': 'Visibility of idle devices',
  'Rend plus visibles les liens et les noms des appareils qui ne consomment rien en ce moment.': 'Makes the links and names of devices that draw nothing right now easier to see.',
  'Thème': 'Theme', 'Cosmos': 'Cosmos', 'Sobre': 'Minimal', 'Nébuleuse': 'Nebula', 'Aurore boréale': 'Northern lights', 'Braise': 'Ember',
  'Océan': 'Ocean', 'Néon': 'Neon', 'Art déco': 'Art deco', 'Plan d’architecte': 'Blueprint', 'Arctique (clair)': 'Arctic (light)',
  '{a} circuit(s) gardent leur propre couleur.': '{a} circuit(s) keep their own colour.', 'Les circuits prennent les couleurs du thème.': 'Circuits take the theme colours.',
  'Couleurs du thème pour tous les circuits': 'Theme colours for every circuit',
  'Valeurs par défaut': 'Reset to defaults',
  'estimé': 'estimated', 'Alimentation électrique': 'Power supply', 'Monophasé': 'Single-phase', 'Triphasé': 'Three-phase',
  'Triphasé : capteurs de phase sur le réseau, anneau d’équilibrage et phase de chaque appareil.': 'Three-phase: phase sensors on the grid, balance ring and the phase of each device.', 'non rattachés': 'unassigned', 'phase inconnue': 'unknown phase', 'Inconnue (comptée sur aucune phase)': 'Unknown (counted on no phase)',
  'Laissez vide en monophasé. Un circuit transmet sa phase à ses appareils ; « Inconnue » arrête cet héritage.': 'Leave empty on single-phase. A circuit passes its phase on to its devices; “Unknown” stops this.', 'Estimé à partir des appareils rattachés à une phase.': 'Estimated from the devices assigned to a phase.',
  'Appareils rattachés : ': 'Assigned devices: ', 'triphasé': 'three-phase', 'Phase (triphasé)': 'Phase (three-phase)',
  'Non précisée (hérite du circuit)': 'Not set (inherits from the circuit)', 'Triphasé (réparti sur les 3)': 'Three-phase (split over all 3)',
  
  'bon': 'good', 'moyen': 'fair', 'mauvais': 'poor', 'faible charge': 'low load', 'Phases bien équilibrées.': 'Phases are well balanced.',
  'Charge trop faible pour juger l’équilibre.': 'Load too low to judge the balance.', 'Une phase est indisponible.': 'One phase is unavailable.',
  '{a} porte {b} % de la charge.': '{a} carries {b} % of the load.', 'Équilibrage des phases': 'Phase balance', 'Phase {a} (W ou A)': 'Phase {a} (W or A)',
  'Triphasé seulement : un anneau à 3 arcs autour du réseau et un indicateur d’équilibrage des phases.': 'Three-phase only: a 3-arc ring around the grid and a phase balance indicator.',
  'Par défaut (réglage Apparence)': 'Default (Appearance setting)', 'Rien': 'Nothing', 'Image (SVG, PNG)': 'Image (SVG, PNG)', 'Puissance': 'Power',
  'Pourcentage de la maison': 'Share of the home', 'Contenu de l’orbe': 'Orb content', 'Adresse de l’image': 'Image address', '/local/mon-image.svg': '/local/my-image.svg',
  'Un SVG ou un PNG : placez-le dans /config/www/ et indiquez /local/nom-du-fichier.': 'An SVG or PNG: put it in /config/www/ and enter /local/file-name.',
  'Rien (sphère seule)': 'Nothing (plain sphere)', 'Contenu des orbes': 'Orb content',
  'Pour toutes les orbes ; chaque orbe peut avoir le sien (cliquez dessus). Affiché seulement si l’orbe est assez grande.': 'For every orb; each orb can have its own (click it). Only shown when the orb is big enough.',
  'Taille des orbes': 'Orb size', 'Nom et valeurs': 'Name and values', 'Nom seul': 'Name only', 'Masquées (visibles au survol)': 'Hidden (shown on hover)', 'Étiquettes': 'Labels',
  ' · estimé': ' · estimated', 'Puissance quand il est allumé (W)': 'Power when on (W)', 'ex. 750': 'e.g. 750',
  'Facultatif. L’appareil compte alors comme une mesure estimée : il s’allume, grossit et s’ajoute à son circuit.': 'Optional. The device then counts as an estimated measurement: it lights up, grows and adds to its circuit.',
  // 1.5 : périodes, énergie et coût, part non mesurée, alertes
  'Direct': 'Live', 'Jour': 'Day', 'Mois': 'Month', 'Année': 'Year',
  'Énergie consommée aujourd’hui': 'Energy used today', 'Énergie consommée ce mois-ci': 'Energy used this month', 'Énergie consommée cette année': 'Energy used this year',
  'Aujourd’hui': 'Today', 'Ce mois-ci': 'This month', 'Cette année': 'This year', 'Autres': 'Other',
  'Consommation que les appareils mesurés n’expliquent pas.': 'Consumption the measured devices don’t account for.',
  'pas de compteur d’énergie': 'no energy meter', 'charge ': 'charging ', 'décharge ': 'discharging ', 'charge': 'charging', 'décharge': 'discharging',
  'Énergie': 'Energy', 'import': 'import', 'export': 'export', '{a}/kWh en moyenne': '{a}/kWh on average',
  'bilan des sources ou somme des circuits': 'balance of the sources or sum of the circuits', 'rien sur la période': 'nothing over this period',
  'Au-dessus de {a} depuis {b} min': 'Above {a} for {b} min', 'Alerte au-delà de {a}': 'Alert above {a}', 'pendant {a} min': 'for {a} min',
  'Par heure · max ': 'Per hour · max ', 'Par jour · max ': 'Per day · max ', 'Par mois · max ': 'Per month · max ',
  '« Autres » est calculée automatiquement : réglage dans le panneau de la maison.': '“Other” is calculated automatically: set it in the home panel.',
  'Vide = {a} (trouvé automatiquement).': 'Empty = {a} (found automatically).',
  'Facultatif, pour les vues Jour, Mois et Année. Vide = recherche automatique (même appareil ou tableau Énergie de HA).': 'Optional, for the Day, Month and Year views. Empty = found automatically (same device or the HA Energy dashboard).',
  'Alerte au-delà de (W)': 'Alert above (W)', 'Pendant (minutes)': 'For (minutes)', 'ex. 2500': 'e.g. 2500',
  'Facultatif. L’orbe pulse en rouge quand la puissance reste au-dessus du seuil (four oublié, dépassement d’abonnement…).': 'Optional. The orb pulses red while the power stays above the threshold (oven left on, going over your contracted power…).',
  'Énergie totale (kWh)': 'Total energy (kWh)',
  'Facultatif. Vide = bilan des sources (réseau, solaire, batterie) ou somme des circuits.': 'Optional. Empty = balance of the sources (grid, solar, battery) or sum of the circuits.',
  'ex. 0.2516 ou sensor.prix_kwh': 'e.g. 0.2516 or sensor.kwh_price', 'Prix du kWh': 'Price per kWh',
  'Facultatif. Un nombre ou une entité de prix. Vide = prix moyen payé au réseau sur la période (tableau Énergie de HA).': 'Optional. A number or a price entity. Empty = average price paid to the grid over the period (HA Energy dashboard).',
  'Orbe « Autres » : la part non mesurée': '“Other” orb: the unmeasured part',
  'Sous chaque circuit mesuré (et sous la maison), ce que ses appareils n’expliquent pas.': 'Under every measured circuit (and the home), what its devices don’t account for.',
  'Énergie importée (kWh)': 'Imported energy (kWh)', 'Énergie exportée (kWh)': 'Exported energy (kWh)', 'Énergie produite (kWh)': 'Produced energy (kWh)',
  'Énergie déchargée (kWh)': 'Discharged energy (kWh)', 'Énergie chargée (kWh)': 'Charged energy (kWh)', 'Compteur d’énergie (kWh)': 'Energy meter (kWh)',
  'Facultatif. Vide = somme des compteurs de ses appareils.': 'Optional. Empty = sum of its devices’ meters.',
  'Direct (puissance)': 'Live (power)', 'Jour (kWh)': 'Day (kWh)', 'Mois (kWh)': 'Month (kWh)', 'Année (kWh)': 'Year (kWh)', 'Vue au démarrage': 'Starting view',
  'Les boutons Direct · Jour · Mois · Année en haut de la carte changent la vue à tout moment.': 'The Live · Day · Month · Year buttons at the top of the card change the view at any time.',
  '{a} compteur(s) d’énergie remplis automatiquement : « Enregistrer » pour les garder.': '{a} energy meter(s) filled in automatically: “Save” to keep them.',
  'Automatique': 'Automatic',
  'Prix fixe': 'Fixed price',
  'Entité de tarif': 'Price entity',
  'Prix moyen réellement payé au réseau sur la période (tableau Énergie de HA), sinon son tarif. Idéal pour heures creuses ou Tempo.': 'Average price actually paid to the grid over the period (HA Energy dashboard), otherwise its tariff. Best for peak/off-peak or dynamic tariffs.',
  'Un seul prix pour tout : pour un abonnement sans heures creuses.': 'One price for everything: for a plan without off-peak hours.',
  'Une entité qui donne le prix du kWh (€/kWh ou c€/kWh) : sa moyenne sur la période est utilisée.': 'An entity giving the price per kWh (€/kWh or c€/kWh): its average over the period is used.',
  'ex. 0.2516': 'e.g. 0.2516',
  'Prix fixe (€/kWh)': 'Fixed price (€/kWh)',
  'Maintenant': 'Now',
  'Compter à partir du': 'Count from',
  'Facultatif. Les vues Jour, Mois et Année ignorent tout ce qui précède cette date : pratique si d’anciens relevés de compteur sont faux. Vide = depuis le début de la période.': 'Optional. The Day, Month and Year views ignore everything before this date: handy if old meter readings are wrong. Empty = from the start of the period.',
  'prix du kWh introuvable': 'price per kWh not found',
  ' % de « {a} »': ' % of “{a}”',
  '« {a} » placé à la main : « Position automatique » dans son panneau pour revenir.': '“{a}” placed by hand: “Automatic position” in its panel to go back.',
  'Position automatique': 'Automatic position',
  'Ajouter un champ PV dessous': 'Add a PV array below',
  'Ajouter un élément dessous': 'Add an item below',
  'Les éléments ajoutés sous une source (champs PV, batteries…) sont des capteurs de puissance : l’énergie remonte d’eux vers la source.': 'Items added under a source (PV arrays, batteries…) are power sensors: energy flows from them up to the source.',
  'Nouveau champ PV': 'New PV array',
  'Placer « {a} » ici': 'Place “{a}” here',
  'Toucher une orbe pour la régler · la faire glisser pour la placer, ou sur une autre pour la ranger dessous': 'Tap an orb to set it up · drag it to place it, or onto another to put it underneath',
  'Cliquer une orbe pour la régler · la glisser pour la placer, ou sur une autre pour la ranger dessous': 'Click an orb to set it up · drag it to place it, or onto another to put it underneath',
  'Masquer les appareils éteints': 'Hide idle devices',
  'Masqués, ils réapparaissent dès qu’ils consomment, en édition et en zoom sur leur circuit.': 'When hidden, they come back as soon as they draw power, in edit mode and when zoomed on their circuit.',
  'charge de la batterie déduite': 'battery charging deducted',
  'Vaut aussi pour tous ses appareils, sauf ceux qui ont leur propre seuil (ex. 2 W pour des prises, 50 W pour des radiateurs).': 'Also applies to all its devices, except those with their own threshold (e.g. 2 W for sockets, 50 W for heaters).',
  'Pour modifier la constellation : mode édition du tableau de bord, puis « Modifier » sur cette carte.': 'To edit the constellation: dashboard edit mode, then “Edit” on this card.',
  'Plein écran': 'Full screen', 'Quitter le plein écran': 'Exit full screen',
  'Copier le YAML': 'Copy YAML',
  'Couleur à l’import': 'Import colour', 'Couleur à l’export': 'Export colour', 'Couleur en décharge': 'Discharging colour', 'Couleur en charge': 'Charging colour', 'Couleur': 'Colour', 'Couleur par défaut': 'Default colour', 'L’orbe, son faisceau et ses particules changent de couleur selon le sens du moment.': 'The orb, its beam and its particles change colour with the current direction.', 'Couleur de la maison': 'Home colour', 'Selon les sources d’énergie (dégradé)': 'From the energy sources (gradient)', 'Couleur du thème': 'Theme colour', 'La maison prend les couleurs de ce qui l’alimente : solaire, batterie, réseau.': 'The home takes the colours of what powers it: solar, battery, grid.',
  'Info supplémentaire': 'Extra info', 'Facultatif. N’importe quel capteur, de n’importe quelle unité (température, % de batterie de la voiture…) : affiché à côté de la valeur, ou dans l’orbe avec « Contenu de l’orbe ».': 'Optional. Any sensor, in any unit (temperature, car battery %…): shown next to the value, or inside the orb with “Orb content”.',
  'Fond du thème': 'Theme background', 'Couleur unie': 'Solid colour', 'Image': 'Image', 'Fond': 'Background', 'Une image placée dans /config/www/ : indiquez /local/nom-du-fichier.jpg (ou une adresse https).': 'An image placed in /config/www/: enter /local/file-name.jpg (or an https address).', 'Assombrir l’image': 'Darken the image', 'Plus l’image est assombrie, plus les orbes et les textes ressortent.': 'The darker the image, the more the orbs and texts stand out.',
  'Panneaux solaires branchés sur la batterie': 'Solar panels connected to the battery', 'Batteries tout-en-un (ex. Zendure SolarFlow avec entrée PV) : le solaire charge d’abord la batterie, seul le reste va à la maison.': 'All-in-one batteries (e.g. Zendure SolarFlow with a PV input): solar charges the battery first, only the rest goes to the home.', 'Solaire vers la batterie (W)': 'Solar to battery (W)', 'Facultatif : la puissance solaire qui part dans la batterie, si l’intégration la fournit. Sinon, la carte la calcule.': 'Optional: the solar power going into the battery, if the integration provides it. Otherwise the card works it out.',
  ' · réserve atteinte': ' · reserve reached', 'Réserve minimale (%)': 'Minimum reserve (%)', 'Facultatif. À ce niveau, la batterie affiche « réserve atteinte » au lieu de « au repos ».': 'Optional. At this level, the battery shows “reserve reached” instead of “idle”.', 'Injection interdite (autoconsommation sans revente)': 'Export not allowed (self-consumption only)', 'Batterie pleine et pas d’export : le solaire est bridé à la consommation, la carte l’indique (« bridé ») — bon moment pour lancer un appareil.': 'Battery full and no export: solar is throttled to the consumption, the card shows it (“throttled”) — a good time to start an appliance.', 'bridé': 'throttled', 'prévus': 'forecast', 'Hier': 'Yesterday', 'Période précédente': 'Previous period', 'Période suivante': 'Next period', 'Choisir le jour': 'Pick a day', 'Tableau Énergie': 'Energy dashboard', 'Consommation': 'Consumption', '{a}/{b} en moyenne': '{a}/{b} on average', 'Allumé': 'On', 'Éteint': 'Off', 'Toucher encore pour éteindre': 'Tap again to turn off', 'Toucher encore pour allumer': 'Tap again to turn on', 'Commande refusée : ': 'Command refused: ', 'Interrupteur dans la fiche (allumer / éteindre)': 'Switch in the details panel (turn on / off)', 'Commande (interrupteur, lumière…)': 'Control (switch, light…)', 'Facultatif : un interrupteur apparaît dans la fiche de l’appareil pour l’allumer ou l’éteindre.': 'Optional: a switch appears in the device details to turn it on or off.', 'Demander une confirmation (ex. congélateur)': 'Ask for confirmation (e.g. freezer)', 'Prise connectée détectée : {a}': 'Smart plug found: {a}',
  'Gaz': 'Gas', 'Eau': 'Water',
  'Plus confortable en plein écran : bouton « Plein écran » en haut.': 'More comfortable in full screen: “Full screen” button at the top.',
  'Retirer ce capteur': 'Remove this sensor',
  'Ajouter un capteur': 'Add a sensor',
  'Capteurs de puissance (W), additionnés': 'Power sensors (W), added up',
  'L’orbe vaut la somme de ces capteurs (ex. plusieurs micro-onduleurs, les deux pinces d’un circuit).': 'The orb is the sum of these sensors (e.g. several micro-inverters, both clamps of a circuit).',
  'Plusieurs capteurs pour une même orbe ? « Ajouter un capteur » : ils sont additionnés.': 'Several sensors for one orb? “Add a sensor”: they are added up.'
};
// allemand, espagnol, néerlandais, italien (même clés que EC_EN : le texte français d'origine)
const EC_I18N = {
  de: {
    'introuvable': 'nicht gefunden', 'indisponible': 'nicht verfügbar', 'inconnu': 'unbekannt', ' produits': ' erzeugt',
    ' · charge ': ' · lädt ', ' · décharge ': ' · entlädt ', ' · au repos': ' · Ruhe', 'arrêt': 'aus', 'en marche': 'an',
    ' · chauffe': ' · heizt', 'en veille': 'Standby', 'chauffe': 'heizt', 'froid': 'kühlt', 'déshumidif.': 'entfeuchtet',
    'ventilation': 'Lüftung', 'en attente': 'Leerlauf', 'auto': 'Auto', 'indispo.': 'n. verf.', 'à configurer': 'einzurichten',
    'Calcul': 'Berechnet', 'Intégrale': 'Integral', 'Groupe': 'Gruppe',
    'il faut au moins un élément dans « nodes ».': '„nodes“ braucht mindestens einen Eintrag.',
    '{a} doit avoir un « name ».': '{a} braucht einen „name“.',
    'type inconnu « {a} » ({b}).': 'unbekannter Typ „{a}“ ({b}).',
    '« children » de {a} doit être une liste.': '„children“ von {a} muss eine Liste sein.',
    'Maison': 'Haus', 'Réseau': 'Netz', 'Solaire': 'Solar', 'Batterie': 'Batterie', 'Circuit': 'Stromkreis',
    'Constellation': 'Konstellation', 'Constellation énergie': 'Energie-Konstellation', 'Autre vue': 'Andere Ansicht', 'En direct': 'Live',
    'Dézoomer': 'Verkleinern', 'Zoomer': 'Vergrößern', 'Tout afficher': 'Alles anzeigen', 'Modifier la constellation': 'Konstellation bearbeiten',
    'Glisser pour déplacer · pincer pour zoomer · toucher une orbe pour l’explorer': 'Ziehen zum Verschieben · zwei Finger zum Zoomen · Kugel antippen zum Erkunden',
    'Glisser pour déplacer · molette pour zoomer · cliquer une orbe pour l’explorer': 'Ziehen zum Verschieben · Mausrad zum Zoomen · Kugel anklicken zum Erkunden',
    ' % DE LA MAISON': ' % DES HAUSES', ' EN MARCHE': ' AN', ' · cliquer pour explorer': ' · klicken zum Erkunden',
    'Sources d’énergie': 'Energiequellen', 'Fermer': 'Schließen', 'Historique': 'Verlauf', 'appareils en aval': 'nachgelagerte Geräte',
    'Explorer ce circuit': 'Diesen Stromkreis erkunden', 'Actif': 'Aktiv', 'En marche': 'An', 'Indisponible': 'Nicht verfügbar', 'À l’arrêt': 'Aus',
    'Mesure : ': 'Gemessen von: ', 'Température': 'Temperatur', 'État': 'Zustand', 'Puissance en direct': 'Aktuelle Leistung',
    'somme des circuits mesurés': 'Summe der gemessenen Stromkreise', 'consommation totale': 'Gesamtverbrauch',
    ' % de la consommation de la maison': ' % des Hausverbrauchs', 'rien en ce moment': 'gerade nichts', '6 dernières heures · max ': 'Letzte 6 Stunden · max ',
    'Mode édition': 'Bearbeitungsmodus', 'Copier la config YAML': 'YAML-Konfiguration kopieren', 'Annuler': 'Abbrechen', 'Enregistrer': 'Speichern',
    'Toucher une orbe pour la régler · la faire glisser sur une autre pour la déplacer': 'Kugel antippen zum Einstellen · auf eine andere ziehen zum Verschieben',
    'Cliquer une orbe pour la régler · la glisser sur une autre pour la déplacer': 'Kugel anklicken zum Einstellen · auf eine andere ziehen zum Verschieben',
    '« {a} » déplacé sous « {b} »': '„{a}“ unter „{b}“ verschoben', '« {a} » supprimé': '„{a}“ gelöscht',
    'Nouveau circuit': 'Neuer Stromkreis', 'Nouvel appareil': 'Neues Gerät', 'Il faut garder au moins un circuit.': 'Mindestens ein Stromkreis ist nötig.',
    'Rechercher une entité…': 'Entität suchen…', 'Aucune entité ne correspond.': 'Keine passende Entität.',
    'Centre de la constellation': 'Mitte der Konstellation', 'Source d’énergie': 'Energiequelle', 'Appareil · sous {a}': 'Gerät · unter {a}',
    'Nom': 'Name', 'Type': 'Typ', 'Icône': 'Symbol', 'Note': 'Notiz', 'Avant': 'Nach vorn', 'Après': 'Nach hinten', 'Supprimer': 'Löschen',
    'Vide = icône de l’entité. Format mdi:nom (materialdesignicons.com).': 'Leer = Symbol der Entität. Format mdi:name (materialdesignicons.com).',
    'Consommation totale (W)': 'Gesamtverbrauch (W)', 'Facultatif. Vide = somme des circuits mesurés.': 'Optional. Leer = Summe der gemessenen Stromkreise.',
    'Ajouter un circuit': 'Stromkreis hinzufügen', 'Puissance réseau (W)': 'Netzleistung (W)', 'Production solaire (W)': 'Solarleistung (W)',
    'Charge de la batterie (%)': 'Batterieladung (%)',
    'Positif = import, négatif = export (sinon cocher « inverser »).': 'Positiv = Bezug, negativ = Einspeisung (sonst „umkehren“ ankreuzen).',
    'Puissance de la batterie (W)': 'Batterieleistung (W)',
    'Positif = décharge vers la maison, négatif = charge (sinon cocher « inverser »).': 'Positiv = Entladen ins Haus, negativ = Laden (sonst „umkehren“ ankreuzen).',
    'Inverser le signe': 'Vorzeichen umkehren', 'Retirer cette source': 'Diese Quelle entfernen',
    'Mesure en watts': 'Leistungssensor (W)', 'Groupe (somme des enfants)': 'Gruppe (Summe der Unterelemente)', 'Interrupteur': 'Schalter',
    'Climatisation / thermostat': 'Klima / Thermostat', 'Pourcentage': 'Prozent', 'Texte fixe': 'Fester Text',
    'Valeur = somme des enfants mesurés en watts ({a} capteur(s)).': 'Wert = Summe der in Watt gemessenen Unterelemente ({a} Sensor(en)).',
    'Valeur = somme des enfants mesurés en watts. Ajoutez-lui des appareils avec le +.': 'Wert = Summe der in Watt gemessenen Unterelemente. Geräte mit dem + hinzufügen.',
    'Texte affiché': 'Angezeigter Text', 'Capteur de puissance (W)': 'Leistungssensor (W)', 'Capteur de température': 'Temperatursensor', 'Capteur en %': 'Sensor in %',
    'En marche au-delà de (W)': 'An ab (W)', 'Puissance max (W)': 'Max. Leistung (W)', 'Capteur qui indique la chauffe (W)': 'Sensor, der das Heizen anzeigt (W)',
    'Facultatif : au-delà de 5 W, l’orbe s’allume.': 'Optional: ab 5 W leuchtet die Kugel.', 'Libellé': 'Beschriftung', 'ex. routage': 'z. B. Überschuss',
    'Couleur de la branche': 'Farbe des Zweigs', 'Ajouter un appareil dessous': 'Gerät darunter hinzufügen',
    'Confirmer (+ {a} en dessous)': 'Bestätigen (+ {a} darunter)', 'Confirmer la suppression': 'Löschen bestätigen',
    'Plusieurs cartes identiques dans ce tableau de bord : copiez le YAML à la place.': 'Mehrere identische Karten auf diesem Dashboard: stattdessen das YAML kopieren.',
    'Carte introuvable (tableau de bord en mode YAML ?) : copiez le YAML et collez-le dans la carte.': 'Karte nicht gefunden (Dashboard im YAML-Modus?): YAML kopieren und in die Karte einfügen.',
    'Constellation enregistrée': 'Konstellation gespeichert', 'Enregistrement impossible : ': 'Speichern nicht möglich: ',
    'Config YAML copiée dans le presse-papiers': 'YAML-Konfiguration in die Zwischenablage kopiert', 'Copie impossible dans ce navigateur': 'Kopieren in diesem Browser nicht möglich',
    'Déplacer sous « {a} »': 'Unter „{a}“ verschieben', 'Apparence': 'Darstellung', 'Toute la constellation': 'Ganze Konstellation',
    'Automatique, selon la largeur de l’écran': 'Automatisch, nach Bildschirmbreite', 'Largeur de l’ellipse': 'Breite der Ellipse',
    'Écartez les orbes pour remplir un écran large, ou resserrez-les sur une tablette.': 'Kugeln auseinanderziehen für breite Bildschirme oder zusammenrücken auf einem Tablet.',
    'Épaisseur des traits': 'Linienstärke', 'Visibilité des appareils éteints': 'Sichtbarkeit inaktiver Geräte',
    'Rend plus visibles les liens et les noms des appareils qui ne consomment rien en ce moment.': 'Macht Linien und Namen von Geräten, die gerade nichts verbrauchen, besser sichtbar.',
    'Thème': 'Design', 'Cosmos': 'Kosmos', 'Sobre': 'Schlicht', 'Nébuleuse': 'Nebel', 'Aurore boréale': 'Polarlicht', 'Braise': 'Glut', 'Océan': 'Ozean',
    'Néon': 'Neon', 'Art déco': 'Art déco', 'Plan d’architecte': 'Bauplan', 'Arctique (clair)': 'Arktis (hell)',
    '{a} circuit(s) gardent leur propre couleur.': '{a} Stromkreis(e) behalten ihre eigene Farbe.', 'Les circuits prennent les couleurs du thème.': 'Stromkreise übernehmen die Farben des Designs.',
    'Couleurs du thème pour tous les circuits': 'Designfarben für alle Stromkreise', 'Valeurs par défaut': 'Standardwerte', 'estimé': 'geschätzt',
    'Alimentation électrique': 'Stromversorgung', 'Monophasé': 'Einphasig', 'Triphasé': 'Dreiphasig',
    'Triphasé : capteurs de phase sur le réseau, anneau d’équilibrage et phase de chaque appareil.': 'Dreiphasig: Phasensensoren am Netz, Symmetrie-Ring und Phase jedes Geräts.',
    'non rattachés': 'nicht zugeordnet', 'phase inconnue': 'Phase unbekannt', 'Inconnue (comptée sur aucune phase)': 'Unbekannt (keiner Phase zugerechnet)',
    'Laissez vide en monophasé. Un circuit transmet sa phase à ses appareils ; « Inconnue » arrête cet héritage.': 'Bei einphasig leer lassen. Ein Stromkreis gibt seine Phase an seine Geräte weiter; „Unbekannt“ beendet das.',
    'Estimé à partir des appareils rattachés à une phase.': 'Geschätzt aus den einer Phase zugeordneten Geräten.', 'Appareils rattachés : ': 'Zugeordnete Geräte: ',
    'triphasé': 'dreiphasig', 'Phase (triphasé)': 'Phase (dreiphasig)', 'Non précisée (hérite du circuit)': 'Nicht angegeben (vom Stromkreis geerbt)',
    'Triphasé (réparti sur les 3)': 'Dreiphasig (auf alle 3 verteilt)', 'bon': 'gut', 'moyen': 'mittel', 'mauvais': 'schlecht', 'faible charge': 'geringe Last',
    'Phases bien équilibrées.': 'Phasen gut ausgeglichen.', 'Charge trop faible pour juger l’équilibre.': 'Last zu gering, um die Symmetrie zu beurteilen.',
    'Une phase est indisponible.': 'Eine Phase ist nicht verfügbar.', '{a} porte {b} % de la charge.': '{a} trägt {b} % der Last.',
    'Équilibrage des phases': 'Phasensymmetrie', 'Phase {a} (W ou A)': 'Phase {a} (W oder A)',
    'Triphasé seulement : un anneau à 3 arcs autour du réseau et un indicateur d’équilibrage des phases.': 'Nur dreiphasig: ein Ring mit 3 Bögen um das Netz und eine Anzeige der Phasensymmetrie.',
    'Par défaut (réglage Apparence)': 'Standard (Einstellung Darstellung)', 'Rien': 'Nichts', 'Image (SVG, PNG)': 'Bild (SVG, PNG)', 'Puissance': 'Leistung',
    'Pourcentage de la maison': 'Anteil am Haus', 'Contenu de l’orbe': 'Inhalt der Kugel', 'Adresse de l’image': 'Bildadresse', '/local/mon-image.svg': '/local/mein-bild.svg',
    'Un SVG ou un PNG : placez-le dans /config/www/ et indiquez /local/nom-du-fichier.': 'Ein SVG oder PNG: in /config/www/ ablegen und /local/dateiname angeben.',
    'Rien (sphère seule)': 'Nichts (nur Kugel)', 'Contenu des orbes': 'Inhalt der Kugeln',
    'Pour toutes les orbes ; chaque orbe peut avoir le sien (cliquez dessus). Affiché seulement si l’orbe est assez grande.': 'Für alle Kugeln; jede Kugel kann ihren eigenen haben (anklicken). Nur sichtbar, wenn die Kugel groß genug ist.',
    'Taille des orbes': 'Kugelgröße', 'Nom et valeurs': 'Name und Werte', 'Nom seul': 'Nur Name', 'Masquées (visibles au survol)': 'Ausgeblendet (beim Überfahren sichtbar)', 'Étiquettes': 'Beschriftungen',
    ' · estimé': ' · geschätzt', 'Puissance quand il est allumé (W)': 'Leistung im eingeschalteten Zustand (W)', 'ex. 750': 'z. B. 750',
    'Facultatif. L’appareil compte alors comme une mesure estimée : il s’allume, grossit et s’ajoute à son circuit.': 'Optional. Das Gerät zählt dann als geschätzte Messung: es leuchtet, wächst und wird zu seinem Stromkreis addiert.',
    'Direct': 'Live', 'Jour': 'Tag', 'Mois': 'Monat', 'Année': 'Jahr',
    'Énergie consommée aujourd’hui': 'Heute verbrauchte Energie', 'Énergie consommée ce mois-ci': 'In diesem Monat verbrauchte Energie', 'Énergie consommée cette année': 'In diesem Jahr verbrauchte Energie',
    'Aujourd’hui': 'Heute', 'Ce mois-ci': 'Dieser Monat', 'Cette année': 'Dieses Jahr', 'Autres': 'Sonstiges',
    'Consommation que les appareils mesurés n’expliquent pas.': 'Verbrauch, den die gemessenen Geräte nicht erklären.',
    'pas de compteur d’énergie': 'kein Energiezähler', 'charge ': 'lädt ', 'décharge ': 'entlädt ', 'charge': 'lädt', 'décharge': 'entlädt',
    'Énergie': 'Energie', 'import': 'Bezug', 'export': 'Einspeisung', '{a}/kWh en moyenne': '{a}/kWh im Schnitt',
    'bilan des sources ou somme des circuits': 'Bilanz der Quellen oder Summe der Stromkreise', 'rien sur la période': 'nichts im Zeitraum',
    'Au-dessus de {a} depuis {b} min': 'Über {a} seit {b} Min.', 'Alerte au-delà de {a}': 'Alarm über {a}', 'pendant {a} min': 'für {a} Min.',
    'Par heure · max ': 'Pro Stunde · max ', 'Par jour · max ': 'Pro Tag · max ', 'Par mois · max ': 'Pro Monat · max ',
    '« Autres » est calculée automatiquement : réglage dans le panneau de la maison.': '„Sonstiges“ wird automatisch berechnet: Einstellung im Haus-Bereich.',
    'Vide = {a} (trouvé automatiquement).': 'Leer = {a} (automatisch gefunden).',
    'Facultatif, pour les vues Jour, Mois et Année. Vide = recherche automatique (même appareil ou tableau Énergie de HA).': 'Optional, für die Ansichten Tag, Monat und Jahr. Leer = automatische Suche (gleiches Gerät oder Energie-Dashboard von HA).',
    'Alerte au-delà de (W)': 'Alarm über (W)', 'Pendant (minutes)': 'Für (Minuten)', 'ex. 2500': 'z. B. 2500',
    'Facultatif. L’orbe pulse en rouge quand la puissance reste au-dessus du seuil (four oublié, dépassement d’abonnement…).': 'Optional. Die Kugel pulsiert rot, solange die Leistung über der Schwelle bleibt (vergessener Ofen, Überschreitung der Anschlussleistung…).',
    'Énergie totale (kWh)': 'Gesamtenergie (kWh)',
    'Facultatif. Vide = bilan des sources (réseau, solaire, batterie) ou somme des circuits.': 'Optional. Leer = Bilanz der Quellen (Netz, Solar, Batterie) oder Summe der Stromkreise.',
    'ex. 0.2516 ou sensor.prix_kwh': 'z. B. 0.2516 oder sensor.strompreis', 'Prix du kWh': 'Preis pro kWh',
    'Facultatif. Un nombre ou une entité de prix. Vide = prix moyen payé au réseau sur la période (tableau Énergie de HA).': 'Optional. Eine Zahl oder eine Preis-Entität. Leer = durchschnittlich ans Netz gezahlter Preis im Zeitraum (Energie-Dashboard von HA).',
    'Orbe « Autres » : la part non mesurée': 'Kugel „Sonstiges“: der nicht gemessene Anteil',
    'Sous chaque circuit mesuré (et sous la maison), ce que ses appareils n’expliquent pas.': 'Unter jedem gemessenen Stromkreis (und dem Haus): was seine Geräte nicht erklären.',
    'Énergie importée (kWh)': 'Bezogene Energie (kWh)', 'Énergie exportée (kWh)': 'Eingespeiste Energie (kWh)', 'Énergie produite (kWh)': 'Erzeugte Energie (kWh)',
    'Énergie déchargée (kWh)': 'Entladene Energie (kWh)', 'Énergie chargée (kWh)': 'Geladene Energie (kWh)', 'Compteur d’énergie (kWh)': 'Energiezähler (kWh)',
    'Facultatif. Vide = somme des compteurs de ses appareils.': 'Optional. Leer = Summe der Zähler seiner Geräte.',
    'Direct (puissance)': 'Live (Leistung)', 'Jour (kWh)': 'Tag (kWh)', 'Mois (kWh)': 'Monat (kWh)', 'Année (kWh)': 'Jahr (kWh)', 'Vue au démarrage': 'Startansicht',
    'Les boutons Direct · Jour · Mois · Année en haut de la carte changent la vue à tout moment.': 'Die Schaltflächen Live · Tag · Monat · Jahr oben auf der Karte wechseln jederzeit die Ansicht.',
    '{a} compteur(s) d’énergie remplis automatiquement : « Enregistrer » pour les garder.': '{a} Energiezähler automatisch eingetragen: „Speichern“, um sie zu behalten.',
    'Automatique': 'Automatisch',
    'Prix fixe': 'Festpreis',
    'Entité de tarif': 'Preis-Entität',
    'Prix moyen réellement payé au réseau sur la période (tableau Énergie de HA), sinon son tarif. Idéal pour heures creuses ou Tempo.': 'Im Zeitraum tatsächlich ans Netz gezahlter Durchschnittspreis (Energie-Dashboard von HA), sonst dessen Tarif. Ideal für Doppel- oder dynamische Tarife.',
    'Un seul prix pour tout : pour un abonnement sans heures creuses.': 'Ein Preis für alles: für einen Tarif ohne Niedertarifzeiten.',
    'Une entité qui donne le prix du kWh (€/kWh ou c€/kWh) : sa moyenne sur la période est utilisée.': 'Eine Entität mit dem Preis pro kWh (€/kWh oder c€/kWh): ihr Durchschnitt im Zeitraum wird verwendet.',
    'ex. 0.2516': 'z. B. 0.2516',
    'Prix fixe (€/kWh)': 'Festpreis (€/kWh)',
    'Maintenant': 'Jetzt',
    'Compter à partir du': 'Zählen ab',
    'Facultatif. Les vues Jour, Mois et Année ignorent tout ce qui précède cette date : pratique si d’anciens relevés de compteur sont faux. Vide = depuis le début de la période.': 'Optional. Die Ansichten Tag, Monat und Jahr ignorieren alles vor diesem Datum: praktisch, wenn alte Zählerstände falsch sind. Leer = ab Beginn des Zeitraums.',
    'prix du kWh introuvable': 'kWh-Preis nicht gefunden',
    ' % de « {a} »': ' % von „{a}“',
    '« {a} » placé à la main : « Position automatique » dans son panneau pour revenir.': '„{a}“ von Hand platziert: „Automatische Position“ in seinem Bereich, um zurückzukehren.',
    'Position automatique': 'Automatische Position',
    'Ajouter un champ PV dessous': 'PV-Strang darunter hinzufügen',
    'Ajouter un élément dessous': 'Element darunter hinzufügen',
    'Les éléments ajoutés sous une source (champs PV, batteries…) sont des capteurs de puissance : l’énergie remonte d’eux vers la source.': 'Elemente unter einer Quelle (PV-Stränge, Batterien…) sind Leistungssensoren: Die Energie fließt von ihnen zur Quelle.',
    'Nouveau champ PV': 'Neuer PV-Strang',
    'Placer « {a} » ici': '„{a}“ hier platzieren',
    'Toucher une orbe pour la régler · la faire glisser pour la placer, ou sur une autre pour la ranger dessous': 'Kugel antippen zum Einstellen · ziehen zum Platzieren oder auf eine andere, um sie darunter einzuordnen',
    'Cliquer une orbe pour la régler · la glisser pour la placer, ou sur une autre pour la ranger dessous': 'Kugel anklicken zum Einstellen · ziehen zum Platzieren oder auf eine andere, um sie darunter einzuordnen',
    'Masquer les appareils éteints': 'Inaktive Geräte ausblenden',
    'Masqués, ils réapparaissent dès qu’ils consomment, en édition et en zoom sur leur circuit.': 'Ausgeblendet erscheinen sie wieder, sobald sie Strom verbrauchen, im Bearbeitungsmodus und beim Zoom auf ihren Stromkreis.',
    'charge de la batterie déduite': 'Batterieladung abgezogen',
    'Vaut aussi pour tous ses appareils, sauf ceux qui ont leur propre seuil (ex. 2 W pour des prises, 50 W pour des radiateurs).': 'Gilt auch für alle seine Geräte, außer denen mit eigener Schwelle (z. B. 2 W für Steckdosen, 50 W für Heizkörper).',
    'Pour modifier la constellation : mode édition du tableau de bord, puis « Modifier » sur cette carte.': 'Zum Bearbeiten der Konstellation: Dashboard-Bearbeitungsmodus, dann „Bearbeiten“ auf dieser Karte.',
    'Plein écran': 'Vollbild', 'Quitter le plein écran': 'Vollbild beenden',
    'Copier le YAML': 'YAML kopieren',
    'Couleur à l’import': 'Farbe bei Bezug', 'Couleur à l’export': 'Farbe bei Einspeisung', 'Couleur en décharge': 'Farbe beim Entladen', 'Couleur en charge': 'Farbe beim Laden', 'Couleur': 'Farbe', 'Couleur par défaut': 'Standardfarbe', 'L’orbe, son faisceau et ses particules changent de couleur selon le sens du moment.': 'Kugel, Strahl und Partikel wechseln die Farbe je nach aktueller Richtung.', 'Couleur de la maison': 'Farbe des Hauses', 'Selon les sources d’énergie (dégradé)': 'Nach den Energiequellen (Verlauf)', 'Couleur du thème': 'Farbe des Themas', 'La maison prend les couleurs de ce qui l’alimente : solaire, batterie, réseau.': 'Das Haus nimmt die Farben dessen an, was es versorgt: Solar, Batterie, Netz.',
    'Info supplémentaire': 'Zusatzinfo', 'Facultatif. N’importe quel capteur, de n’importe quelle unité (température, % de batterie de la voiture…) : affiché à côté de la valeur, ou dans l’orbe avec « Contenu de l’orbe ».': 'Optional. Beliebiger Sensor, beliebige Einheit (Temperatur, Akkustand des Autos …): neben dem Wert angezeigt oder in der Kugel über „Inhalt der Kugel“.',
    'Fond du thème': 'Hintergrund des Themas', 'Couleur unie': 'Einfarbig', 'Image': 'Bild', 'Fond': 'Hintergrund', 'Une image placée dans /config/www/ : indiquez /local/nom-du-fichier.jpg (ou une adresse https).': 'Ein Bild in /config/www/: /local/dateiname.jpg angeben (oder eine https-Adresse).', 'Assombrir l’image': 'Bild abdunkeln', 'Plus l’image est assombrie, plus les orbes et les textes ressortent.': 'Je dunkler das Bild, desto besser heben sich Kugeln und Texte ab.',
    'Panneaux solaires branchés sur la batterie': 'Solarmodule an der Batterie angeschlossen', 'Batteries tout-en-un (ex. Zendure SolarFlow avec entrée PV) : le solaire charge d’abord la batterie, seul le reste va à la maison.': 'All-in-One-Batterien (z. B. Zendure SolarFlow mit PV-Eingang): Solar lädt zuerst die Batterie, nur der Rest geht ins Haus.', 'Solaire vers la batterie (W)': 'Solar zur Batterie (W)', 'Facultatif : la puissance solaire qui part dans la batterie, si l’intégration la fournit. Sinon, la carte la calcule.': 'Optional: die Solarleistung, die in die Batterie fließt, falls die Integration sie liefert. Sonst berechnet die Karte sie.',
    ' · réserve atteinte': ' · Reserve erreicht', 'Réserve minimale (%)': 'Mindestreserve (%)', 'Facultatif. À ce niveau, la batterie affiche « réserve atteinte » au lieu de « au repos ».': 'Optional. Auf diesem Stand zeigt die Batterie „Reserve erreicht“ statt „Ruhe“.', 'Injection interdite (autoconsommation sans revente)': 'Einspeisung nicht erlaubt (nur Eigenverbrauch)', 'Batterie pleine et pas d’export : le solaire est bridé à la consommation, la carte l’indique (« bridé ») — bon moment pour lancer un appareil.': 'Batterie voll und keine Einspeisung: Solar wird auf den Verbrauch gedrosselt, die Karte zeigt es („gedrosselt“) — ein guter Moment, ein Gerät zu starten.', 'bridé': 'gedrosselt', 'prévus': 'erwartet', 'Hier': 'Gestern', 'Période précédente': 'Vorheriger Zeitraum', 'Période suivante': 'Nächster Zeitraum', 'Choisir le jour': 'Tag wählen', 'Tableau Énergie': 'Energie-Dashboard', 'Consommation': 'Verbrauch', '{a}/{b} en moyenne': '{a}/{b} im Schnitt', 'Allumé': 'An', 'Éteint': 'Aus', 'Toucher encore pour éteindre': 'Nochmals tippen zum Ausschalten', 'Toucher encore pour allumer': 'Nochmals tippen zum Einschalten', 'Commande refusée : ': 'Befehl abgelehnt: ', 'Interrupteur dans la fiche (allumer / éteindre)': 'Schalter im Detailfenster (ein / aus)', 'Commande (interrupteur, lumière…)': 'Steuerung (Schalter, Licht…)', 'Facultatif : un interrupteur apparaît dans la fiche de l’appareil pour l’allumer ou l’éteindre.': 'Optional: Im Detailfenster erscheint ein Schalter zum Ein- und Ausschalten.', 'Demander une confirmation (ex. congélateur)': 'Bestätigung verlangen (z. B. Gefriertruhe)', 'Prise connectée détectée : {a}': 'Smarte Steckdose erkannt: {a}',
    'Gaz': 'Gas', 'Eau': 'Wasser',
    'Plus confortable en plein écran : bouton « Plein écran » en haut.': 'Im Vollbild bequemer: Schaltfläche „Vollbild“ oben.',
    'Retirer ce capteur': 'Diesen Sensor entfernen',
    'Ajouter un capteur': 'Sensor hinzufügen',
    'Capteurs de puissance (W), additionnés': 'Leistungssensoren (W), addiert',
    'L’orbe vaut la somme de ces capteurs (ex. plusieurs micro-onduleurs, les deux pinces d’un circuit).': 'Die Kugel ist die Summe dieser Sensoren (z. B. mehrere Mikro-Wechselrichter, beide Zangen eines Stromkreises).',
    'Plusieurs capteurs pour une même orbe ? « Ajouter un capteur » : ils sont additionnés.': 'Mehrere Sensoren für eine Kugel? „Sensor hinzufügen“: Sie werden addiert.'
  },
  es: {
    'introuvable': 'no encontrado', 'indisponible': 'no disponible', 'inconnu': 'desconocido', ' produits': ' producidos',
    ' · charge ': ' · cargando ', ' · décharge ': ' · descargando ', ' · au repos': ' · en reposo', 'arrêt': 'apagado', 'en marche': 'encendido',
    ' · chauffe': ' · calentando', 'en veille': 'en espera', 'chauffe': 'calentando', 'froid': 'enfriando', 'déshumidif.': 'deshumidif.',
    'ventilation': 'ventilación', 'en attente': 'inactivo', 'auto': 'auto', 'indispo.': 'no disp.', 'à configurer': 'por configurar',
    'Calcul': 'Calculado', 'Intégrale': 'Integral', 'Groupe': 'Grupo',
    'il faut au moins un élément dans « nodes ».': '«nodes» necesita al menos un elemento.',
    '{a} doit avoir un « name ».': '{a} necesita un «name».',
    'type inconnu « {a} » ({b}).': 'tipo desconocido «{a}» ({b}).',
    '« children » de {a} doit être une liste.': '«children» de {a} debe ser una lista.',
    'Maison': 'Casa', 'Réseau': 'Red', 'Solaire': 'Solar', 'Batterie': 'Batería', 'Circuit': 'Circuito',
    'Constellation': 'Constelación', 'Constellation énergie': 'Constelación de energía', 'Autre vue': 'Otra vista', 'En direct': 'En directo',
    'Dézoomer': 'Alejar', 'Zoomer': 'Acercar', 'Tout afficher': 'Ver todo', 'Modifier la constellation': 'Editar la constelación',
    'Glisser pour déplacer · pincer pour zoomer · toucher une orbe pour l’explorer': 'Arrastra para mover · pellizca para hacer zoom · toca un orbe para explorarlo',
    'Glisser pour déplacer · molette pour zoomer · cliquer une orbe pour l’explorer': 'Arrastra para mover · rueda para hacer zoom · haz clic en un orbe para explorarlo',
    ' % DE LA MAISON': ' % DE LA CASA', ' EN MARCHE': ' ENCENDIDOS', ' · cliquer pour explorer': ' · clic para explorar',
    'Sources d’énergie': 'Fuentes de energía', 'Fermer': 'Cerrar', 'Historique': 'Historial', 'appareils en aval': 'aparatos aguas abajo',
    'Explorer ce circuit': 'Explorar este circuito', 'Actif': 'Activo', 'En marche': 'Encendido', 'Indisponible': 'No disponible', 'À l’arrêt': 'Apagado',
    'Mesure : ': 'Medido por: ', 'Température': 'Temperatura', 'État': 'Estado', 'Puissance en direct': 'Potencia en directo',
    'somme des circuits mesurés': 'suma de los circuitos medidos', 'consommation totale': 'consumo total',
    ' % de la consommation de la maison': ' % del consumo de la casa', 'rien en ce moment': 'nada ahora mismo', '6 dernières heures · max ': 'Últimas 6 horas · máx ',
    'Mode édition': 'Modo edición', 'Copier la config YAML': 'Copiar la configuración YAML', 'Annuler': 'Cancelar', 'Enregistrer': 'Guardar',
    'Toucher une orbe pour la régler · la faire glisser sur une autre pour la déplacer': 'Toca un orbe para ajustarlo · arrástralo sobre otro para moverlo',
    'Cliquer une orbe pour la régler · la glisser sur une autre pour la déplacer': 'Haz clic en un orbe para ajustarlo · arrástralo sobre otro para moverlo',
    '« {a} » déplacé sous « {b} »': '«{a}» movido bajo «{b}»', '« {a} » supprimé': '«{a}» eliminado',
    'Nouveau circuit': 'Nuevo circuito', 'Nouvel appareil': 'Nuevo aparato', 'Il faut garder au moins un circuit.': 'Hace falta al menos un circuito.',
    'Rechercher une entité…': 'Buscar una entidad…', 'Aucune entité ne correspond.': 'Ninguna entidad coincide.',
    'Centre de la constellation': 'Centro de la constelación', 'Source d’énergie': 'Fuente de energía', 'Appareil · sous {a}': 'Aparato · bajo {a}',
    'Nom': 'Nombre', 'Type': 'Tipo', 'Icône': 'Icono', 'Note': 'Nota', 'Avant': 'Antes', 'Après': 'Después', 'Supprimer': 'Eliminar',
    'Vide = icône de l’entité. Format mdi:nom (materialdesignicons.com).': 'Vacío = icono de la entidad. Formato mdi:nombre (materialdesignicons.com).',
    'Consommation totale (W)': 'Consumo total (W)', 'Facultatif. Vide = somme des circuits mesurés.': 'Opcional. Vacío = suma de los circuitos medidos.',
    'Ajouter un circuit': 'Añadir un circuito', 'Puissance réseau (W)': 'Potencia de red (W)', 'Production solaire (W)': 'Producción solar (W)',
    'Charge de la batterie (%)': 'Carga de la batería (%)',
    'Positif = import, négatif = export (sinon cocher « inverser »).': 'Positivo = importación, negativo = exportación (si no, marca «invertir»).',
    'Puissance de la batterie (W)': 'Potencia de la batería (W)',
    'Positif = décharge vers la maison, négatif = charge (sinon cocher « inverser »).': 'Positivo = descarga hacia la casa, negativo = carga (si no, marca «invertir»).',
    'Inverser le signe': 'Invertir el signo', 'Retirer cette source': 'Quitar esta fuente',
    'Mesure en watts': 'Sensor de potencia (W)', 'Groupe (somme des enfants)': 'Grupo (suma de los hijos)', 'Interrupteur': 'Interruptor',
    'Climatisation / thermostat': 'Climatización / termostato', 'Pourcentage': 'Porcentaje', 'Texte fixe': 'Texto fijo',
    'Valeur = somme des enfants mesurés en watts ({a} capteur(s)).': 'Valor = suma de los hijos medidos en vatios ({a} sensor(es)).',
    'Valeur = somme des enfants mesurés en watts. Ajoutez-lui des appareils avec le +.': 'Valor = suma de los hijos medidos en vatios. Añádele aparatos con el +.',
    'Texte affiché': 'Texto mostrado', 'Capteur de puissance (W)': 'Sensor de potencia (W)', 'Capteur de température': 'Sensor de temperatura', 'Capteur en %': 'Sensor en %',
    'En marche au-delà de (W)': 'Encendido a partir de (W)', 'Puissance max (W)': 'Potencia máx. (W)', 'Capteur qui indique la chauffe (W)': 'Sensor que indica que calienta (W)',
    'Facultatif : au-delà de 5 W, l’orbe s’allume.': 'Opcional: por encima de 5 W, el orbe se ilumina.', 'Libellé': 'Etiqueta', 'ex. routage': 'p. ej. excedente',
    'Couleur de la branche': 'Color de la rama', 'Ajouter un appareil dessous': 'Añadir un aparato debajo',
    'Confirmer (+ {a} en dessous)': 'Confirmar (+ {a} debajo)', 'Confirmer la suppression': 'Confirmar la eliminación',
    'Plusieurs cartes identiques dans ce tableau de bord : copiez le YAML à la place.': 'Varias tarjetas idénticas en este panel: copia el YAML en su lugar.',
    'Carte introuvable (tableau de bord en mode YAML ?) : copiez le YAML et collez-le dans la carte.': 'Tarjeta no encontrada (¿panel en modo YAML?): copia el YAML y pégalo en la tarjeta.',
    'Constellation enregistrée': 'Constelación guardada', 'Enregistrement impossible : ': 'No se pudo guardar: ',
    'Config YAML copiée dans le presse-papiers': 'Configuración YAML copiada al portapapeles', 'Copie impossible dans ce navigateur': 'No se puede copiar en este navegador',
    'Déplacer sous « {a} »': 'Mover bajo «{a}»', 'Apparence': 'Apariencia', 'Toute la constellation': 'Toda la constelación',
    'Automatique, selon la largeur de l’écran': 'Automático, según el ancho de la pantalla', 'Largeur de l’ellipse': 'Anchura de la elipse',
    'Écartez les orbes pour remplir un écran large, ou resserrez-les sur une tablette.': 'Separa los orbes para llenar una pantalla ancha, o júntalos en una tableta.',
    'Épaisseur des traits': 'Grosor de las líneas', 'Visibilité des appareils éteints': 'Visibilidad de los aparatos apagados',
    'Rend plus visibles les liens et les noms des appareils qui ne consomment rien en ce moment.': 'Hace más visibles los enlaces y nombres de los aparatos que no consumen nada ahora.',
    'Thème': 'Tema', 'Cosmos': 'Cosmos', 'Sobre': 'Sobrio', 'Nébuleuse': 'Nebulosa', 'Aurore boréale': 'Aurora boreal', 'Braise': 'Brasa', 'Océan': 'Océano',
    'Néon': 'Neón', 'Art déco': 'Art déco', 'Plan d’architecte': 'Plano de arquitecto', 'Arctique (clair)': 'Ártico (claro)',
    '{a} circuit(s) gardent leur propre couleur.': '{a} circuito(s) conservan su propio color.', 'Les circuits prennent les couleurs du thème.': 'Los circuitos toman los colores del tema.',
    'Couleurs du thème pour tous les circuits': 'Colores del tema para todos los circuitos', 'Valeurs par défaut': 'Valores por defecto', 'estimé': 'estimado',
    'Alimentation électrique': 'Suministro eléctrico', 'Monophasé': 'Monofásico', 'Triphasé': 'Trifásico',
    'Triphasé : capteurs de phase sur le réseau, anneau d’équilibrage et phase de chaque appareil.': 'Trifásico: sensores de fase en la red, anillo de equilibrio y fase de cada aparato.',
    'non rattachés': 'sin asignar', 'phase inconnue': 'fase desconocida', 'Inconnue (comptée sur aucune phase)': 'Desconocida (no se cuenta en ninguna fase)',
    'Laissez vide en monophasé. Un circuit transmet sa phase à ses appareils ; « Inconnue » arrête cet héritage.': 'Déjalo vacío en monofásico. Un circuito transmite su fase a sus aparatos; «Desconocida» corta esa herencia.',
    'Estimé à partir des appareils rattachés à une phase.': 'Estimado a partir de los aparatos asignados a una fase.', 'Appareils rattachés : ': 'Aparatos asignados: ',
    'triphasé': 'trifásico', 'Phase (triphasé)': 'Fase (trifásico)', 'Non précisée (hérite du circuit)': 'Sin indicar (hereda del circuito)',
    'Triphasé (réparti sur les 3)': 'Trifásico (repartido en las 3)', 'bon': 'bueno', 'moyen': 'regular', 'mauvais': 'malo', 'faible charge': 'carga baja',
    'Phases bien équilibrées.': 'Fases bien equilibradas.', 'Charge trop faible pour juger l’équilibre.': 'Carga demasiado baja para juzgar el equilibrio.',
    'Une phase est indisponible.': 'Una fase no está disponible.', '{a} porte {b} % de la charge.': '{a} soporta el {b} % de la carga.',
    'Équilibrage des phases': 'Equilibrio de fases', 'Phase {a} (W ou A)': 'Fase {a} (W o A)',
    'Triphasé seulement : un anneau à 3 arcs autour du réseau et un indicateur d’équilibrage des phases.': 'Solo trifásico: un anillo de 3 arcos alrededor de la red y un indicador de equilibrio de fases.',
    'Par défaut (réglage Apparence)': 'Por defecto (ajuste Apariencia)', 'Rien': 'Nada', 'Image (SVG, PNG)': 'Imagen (SVG, PNG)', 'Puissance': 'Potencia',
    'Pourcentage de la maison': 'Porcentaje de la casa', 'Contenu de l’orbe': 'Contenido del orbe', 'Adresse de l’image': 'Dirección de la imagen', '/local/mon-image.svg': '/local/mi-imagen.svg',
    'Un SVG ou un PNG : placez-le dans /config/www/ et indiquez /local/nom-du-fichier.': 'Un SVG o PNG: colócalo en /config/www/ e indica /local/nombre-del-archivo.',
    'Rien (sphère seule)': 'Nada (solo la esfera)', 'Contenu des orbes': 'Contenido de los orbes',
    'Pour toutes les orbes ; chaque orbe peut avoir le sien (cliquez dessus). Affiché seulement si l’orbe est assez grande.': 'Para todos los orbes; cada orbe puede tener el suyo (haz clic en él). Solo se muestra si el orbe es bastante grande.',
    'Taille des orbes': 'Tamaño de los orbes', 'Nom et valeurs': 'Nombre y valores', 'Nom seul': 'Solo el nombre', 'Masquées (visibles au survol)': 'Ocultas (visibles al pasar el ratón)', 'Étiquettes': 'Etiquetas',
    ' · estimé': ' · estimado', 'Puissance quand il est allumé (W)': 'Potencia cuando está encendido (W)', 'ex. 750': 'p. ej. 750',
    'Facultatif. L’appareil compte alors comme une mesure estimée : il s’allume, grossit et s’ajoute à son circuit.': 'Opcional. El aparato cuenta entonces como una medida estimada: se ilumina, crece y se suma a su circuito.',
    'Direct': 'Directo', 'Jour': 'Día', 'Mois': 'Mes', 'Année': 'Año',
    'Énergie consommée aujourd’hui': 'Energía consumida hoy', 'Énergie consommée ce mois-ci': 'Energía consumida este mes', 'Énergie consommée cette année': 'Energía consumida este año',
    'Aujourd’hui': 'Hoy', 'Ce mois-ci': 'Este mes', 'Cette année': 'Este año', 'Autres': 'Otros',
    'Consommation que les appareils mesurés n’expliquent pas.': 'Consumo que los aparatos medidos no explican.',
    'pas de compteur d’énergie': 'sin contador de energía', 'charge ': 'carga ', 'décharge ': 'descarga ', 'charge': 'carga', 'décharge': 'descarga',
    'Énergie': 'Energía', 'import': 'importación', 'export': 'exportación', '{a}/kWh en moyenne': '{a}/kWh de media',
    'bilan des sources ou somme des circuits': 'balance de las fuentes o suma de los circuitos', 'rien sur la période': 'nada en el periodo',
    'Au-dessus de {a} depuis {b} min': 'Por encima de {a} desde hace {b} min', 'Alerte au-delà de {a}': 'Alerta por encima de {a}', 'pendant {a} min': 'durante {a} min',
    'Par heure · max ': 'Por hora · máx ', 'Par jour · max ': 'Por día · máx ', 'Par mois · max ': 'Por mes · máx ',
    '« Autres » est calculée automatiquement : réglage dans le panneau de la maison.': '«Otros» se calcula automáticamente: se ajusta en el panel de la casa.',
    'Vide = {a} (trouvé automatiquement).': 'Vacío = {a} (encontrado automáticamente).',
    'Facultatif, pour les vues Jour, Mois et Année. Vide = recherche automatique (même appareil ou tableau Énergie de HA).': 'Opcional, para las vistas Día, Mes y Año. Vacío = búsqueda automática (mismo dispositivo o panel Energía de HA).',
    'Alerte au-delà de (W)': 'Alerta por encima de (W)', 'Pendant (minutes)': 'Durante (minutos)', 'ex. 2500': 'p. ej. 2500',
    'Facultatif. L’orbe pulse en rouge quand la puissance reste au-dessus du seuil (four oublié, dépassement d’abonnement…).': 'Opcional. El orbe late en rojo mientras la potencia siga por encima del umbral (horno olvidado, potencia contratada superada…).',
    'Énergie totale (kWh)': 'Energía total (kWh)',
    'Facultatif. Vide = bilan des sources (réseau, solaire, batterie) ou somme des circuits.': 'Opcional. Vacío = balance de las fuentes (red, solar, batería) o suma de los circuitos.',
    'ex. 0.2516 ou sensor.prix_kwh': 'p. ej. 0.2516 o sensor.precio_kwh', 'Prix du kWh': 'Precio del kWh',
    'Facultatif. Un nombre ou une entité de prix. Vide = prix moyen payé au réseau sur la période (tableau Énergie de HA).': 'Opcional. Un número o una entidad de precio. Vacío = precio medio pagado a la red en el periodo (panel Energía de HA).',
    'Orbe « Autres » : la part non mesurée': 'Orbe «Otros»: la parte no medida',
    'Sous chaque circuit mesuré (et sous la maison), ce que ses appareils n’expliquent pas.': 'Bajo cada circuito medido (y bajo la casa), lo que sus aparatos no explican.',
    'Énergie importée (kWh)': 'Energía importada (kWh)', 'Énergie exportée (kWh)': 'Energía exportada (kWh)', 'Énergie produite (kWh)': 'Energía producida (kWh)',
    'Énergie déchargée (kWh)': 'Energía descargada (kWh)', 'Énergie chargée (kWh)': 'Energía cargada (kWh)', 'Compteur d’énergie (kWh)': 'Contador de energía (kWh)',
    'Facultatif. Vide = somme des compteurs de ses appareils.': 'Opcional. Vacío = suma de los contadores de sus aparatos.',
    'Direct (puissance)': 'Directo (potencia)', 'Jour (kWh)': 'Día (kWh)', 'Mois (kWh)': 'Mes (kWh)', 'Année (kWh)': 'Año (kWh)', 'Vue au démarrage': 'Vista inicial',
    'Les boutons Direct · Jour · Mois · Année en haut de la carte changent la vue à tout moment.': 'Los botones Directo · Día · Mes · Año en la parte superior de la tarjeta cambian la vista en cualquier momento.',
    '{a} compteur(s) d’énergie remplis automatiquement : « Enregistrer » pour les garder.': '{a} contador(es) de energía rellenados automáticamente: «Guardar» para conservarlos.',
    'Automatique': 'Automático',
    'Prix fixe': 'Precio fijo',
    'Entité de tarif': 'Entidad de tarifa',
    'Prix moyen réellement payé au réseau sur la période (tableau Énergie de HA), sinon son tarif. Idéal pour heures creuses ou Tempo.': 'Precio medio realmente pagado a la red en el periodo (panel Energía de HA), si no, su tarifa. Ideal para tarifas con horas valle o dinámicas.',
    'Un seul prix pour tout : pour un abonnement sans heures creuses.': 'Un solo precio para todo: para una tarifa sin horas valle.',
    'Une entité qui donne le prix du kWh (€/kWh ou c€/kWh) : sa moyenne sur la période est utilisée.': 'Una entidad que da el precio del kWh (€/kWh o c€/kWh): se usa su media en el periodo.',
    'ex. 0.2516': 'p. ej. 0.2516',
    'Prix fixe (€/kWh)': 'Precio fijo (€/kWh)',
    'Maintenant': 'Ahora',
    'Compter à partir du': 'Contar desde',
    'Facultatif. Les vues Jour, Mois et Année ignorent tout ce qui précède cette date : pratique si d’anciens relevés de compteur sont faux. Vide = depuis le début de la période.': 'Opcional. Las vistas Día, Mes y Año ignoran todo lo anterior a esta fecha: útil si lecturas antiguas del contador son erróneas. Vacío = desde el inicio del periodo.',
    'prix du kWh introuvable': 'precio del kWh no encontrado',
    ' % de « {a} »': ' % de «{a}»',
    '« {a} » placé à la main : « Position automatique » dans son panneau pour revenir.': '«{a}» colocado a mano: «Posición automática» en su panel para volver.',
    'Position automatique': 'Posición automática',
    'Ajouter un champ PV dessous': 'Añadir un campo FV debajo',
    'Ajouter un élément dessous': 'Añadir un elemento debajo',
    'Les éléments ajoutés sous une source (champs PV, batteries…) sont des capteurs de puissance : l’énergie remonte d’eux vers la source.': 'Los elementos añadidos bajo una fuente (campos FV, baterías…) son sensores de potencia: la energía sube de ellos hacia la fuente.',
    'Nouveau champ PV': 'Nuevo campo FV',
    'Placer « {a} » ici': 'Colocar «{a}» aquí',
    'Toucher une orbe pour la régler · la faire glisser pour la placer, ou sur une autre pour la ranger dessous': 'Toca un orbe para ajustarlo · arrástralo para colocarlo, o sobre otro para ponerlo debajo',
    'Cliquer une orbe pour la régler · la glisser pour la placer, ou sur une autre pour la ranger dessous': 'Haz clic en un orbe para ajustarlo · arrástralo para colocarlo, o sobre otro para ponerlo debajo',
    'Masquer les appareils éteints': 'Ocultar los aparatos apagados',
    'Masqués, ils réapparaissent dès qu’ils consomment, en édition et en zoom sur leur circuit.': 'Ocultos, reaparecen en cuanto consumen, en modo edición y al hacer zoom en su circuito.',
    'charge de la batterie déduite': 'carga de la batería descontada',
    'Vaut aussi pour tous ses appareils, sauf ceux qui ont leur propre seuil (ex. 2 W pour des prises, 50 W pour des radiateurs).': 'También se aplica a todos sus aparatos, salvo los que tienen su propio umbral (p. ej. 2 W para enchufes, 50 W para radiadores).',
    'Pour modifier la constellation : mode édition du tableau de bord, puis « Modifier » sur cette carte.': 'Para editar la constelación: modo edición del panel y luego «Editar» en esta tarjeta.',
    'Plein écran': 'Pantalla completa', 'Quitter le plein écran': 'Salir de pantalla completa',
    'Copier le YAML': 'Copiar YAML',
    'Couleur à l’import': 'Color al importar', 'Couleur à l’export': 'Color al exportar', 'Couleur en décharge': 'Color en descarga', 'Couleur en charge': 'Color en carga', 'Couleur': 'Color', 'Couleur par défaut': 'Color por defecto', 'L’orbe, son faisceau et ses particules changent de couleur selon le sens du moment.': 'El orbe, su haz y sus partículas cambian de color según el sentido del momento.', 'Couleur de la maison': 'Color de la casa', 'Selon les sources d’énergie (dégradé)': 'Según las fuentes de energía (degradado)', 'Couleur du thème': 'Color del tema', 'La maison prend les couleurs de ce qui l’alimente : solaire, batterie, réseau.': 'La casa toma los colores de lo que la alimenta: solar, batería, red.',
    'Info supplémentaire': 'Información adicional', 'Facultatif. N’importe quel capteur, de n’importe quelle unité (température, % de batterie de la voiture…) : affiché à côté de la valeur, ou dans l’orbe avec « Contenu de l’orbe ».': 'Opcional. Cualquier sensor, de cualquier unidad (temperatura, % de batería del coche…): se muestra junto al valor, o dentro del orbe con «Contenido del orbe».',
    'Fond du thème': 'Fondo del tema', 'Couleur unie': 'Color liso', 'Image': 'Imagen', 'Fond': 'Fondo', 'Une image placée dans /config/www/ : indiquez /local/nom-du-fichier.jpg (ou une adresse https).': 'Una imagen en /config/www/: indica /local/nombre-del-archivo.jpg (o una dirección https).', 'Assombrir l’image': 'Oscurecer la imagen', 'Plus l’image est assombrie, plus les orbes et les textes ressortent.': 'Cuanto más oscura la imagen, más resaltan los orbes y los textos.',
    'Panneaux solaires branchés sur la batterie': 'Paneles solares conectados a la batería', 'Batteries tout-en-un (ex. Zendure SolarFlow avec entrée PV) : le solaire charge d’abord la batterie, seul le reste va à la maison.': 'Baterías todo en uno (p. ej. Zendure SolarFlow con entrada FV): el solar carga primero la batería, solo el resto va a la casa.', 'Solaire vers la batterie (W)': 'Solar hacia la batería (W)', 'Facultatif : la puissance solaire qui part dans la batterie, si l’intégration la fournit. Sinon, la carte la calcule.': 'Opcional: la potencia solar que va a la batería, si la integración la ofrece. Si no, la tarjeta la calcula.',
    ' · réserve atteinte': ' · reserva alcanzada', 'Réserve minimale (%)': 'Reserva mínima (%)', 'Facultatif. À ce niveau, la batterie affiche « réserve atteinte » au lieu de « au repos ».': 'Opcional. A este nivel, la batería muestra «reserva alcanzada» en vez de «en reposo».', 'Injection interdite (autoconsommation sans revente)': 'Inyección prohibida (autoconsumo sin venta)', 'Batterie pleine et pas d’export : le solaire est bridé à la consommation, la carte l’indique (« bridé ») — bon moment pour lancer un appareil.': 'Batería llena y sin exportación: el solar se limita al consumo, la tarjeta lo indica («limitado») — buen momento para poner un aparato.', 'bridé': 'limitado', 'prévus': 'previstos', 'Hier': 'Ayer', 'Période précédente': 'Periodo anterior', 'Période suivante': 'Periodo siguiente', 'Choisir le jour': 'Elegir el día', 'Tableau Énergie': 'Panel de energía', 'Consommation': 'Consumo', '{a}/{b} en moyenne': '{a}/{b} de media', 'Allumé': 'Encendido', 'Éteint': 'Apagado', 'Toucher encore pour éteindre': 'Toca otra vez para apagar', 'Toucher encore pour allumer': 'Toca otra vez para encender', 'Commande refusée : ': 'Orden rechazada: ', 'Interrupteur dans la fiche (allumer / éteindre)': 'Interruptor en la ficha (encender / apagar)', 'Commande (interrupteur, lumière…)': 'Control (interruptor, luz…)', 'Facultatif : un interrupteur apparaît dans la fiche de l’appareil pour l’allumer ou l’éteindre.': 'Opcional: aparece un interruptor en la ficha del aparato para encenderlo o apagarlo.', 'Demander une confirmation (ex. congélateur)': 'Pedir confirmación (p. ej. congelador)', 'Prise connectée détectée : {a}': 'Enchufe inteligente detectado: {a}',
    'Gaz': 'Gas', 'Eau': 'Agua',
    'Plus confortable en plein écran : bouton « Plein écran » en haut.': 'Más cómodo en pantalla completa: botón «Pantalla completa» arriba.',
    'Retirer ce capteur': 'Quitar este sensor',
    'Ajouter un capteur': 'Añadir un sensor',
    'Capteurs de puissance (W), additionnés': 'Sensores de potencia (W), sumados',
    'L’orbe vaut la somme de ces capteurs (ex. plusieurs micro-onduleurs, les deux pinces d’un circuit).': 'El orbe es la suma de estos sensores (p. ej. varios microinversores, las dos pinzas de un circuito).',
    'Plusieurs capteurs pour une même orbe ? « Ajouter un capteur » : ils sont additionnés.': '¿Varios sensores para un mismo orbe? «Añadir un sensor»: se suman.'
  },
  nl: {
    'introuvable': 'niet gevonden', 'indisponible': 'niet beschikbaar', 'inconnu': 'onbekend', ' produits': ' opgewekt',
    ' · charge ': ' · laadt ', ' · décharge ': ' · ontlaadt ', ' · au repos': ' · in rust', 'arrêt': 'uit', 'en marche': 'aan',
    ' · chauffe': ' · verwarmt', 'en veille': 'stand-by', 'chauffe': 'verwarmt', 'froid': 'koelt', 'déshumidif.': 'ontvocht',
    'ventilation': 'ventilatie', 'en attente': 'inactief', 'auto': 'auto', 'indispo.': 'n. besch.', 'à configurer': 'in te stellen',
    'Calcul': 'Berekend', 'Intégrale': 'Integraal', 'Groupe': 'Groep',
    'il faut au moins un élément dans « nodes ».': '‘nodes’ heeft minstens één item nodig.',
    '{a} doit avoir un « name ».': '{a} heeft een ‘name’ nodig.',
    'type inconnu « {a} » ({b}).': 'onbekend type ‘{a}’ ({b}).',
    '« children » de {a} doit être une liste.': '‘children’ van {a} moet een lijst zijn.',
    'Maison': 'Huis', 'Réseau': 'Net', 'Solaire': 'Zon', 'Batterie': 'Batterij', 'Circuit': 'Groep',
    'Constellation': 'Constellatie', 'Constellation énergie': 'Energieconstellatie', 'Autre vue': 'Andere weergave', 'En direct': 'Live',
    'Dézoomer': 'Uitzoomen', 'Zoomer': 'Inzoomen', 'Tout afficher': 'Alles tonen', 'Modifier la constellation': 'Constellatie bewerken',
    'Glisser pour déplacer · pincer pour zoomer · toucher une orbe pour l’explorer': 'Sleep om te verschuiven · knijp om te zoomen · tik op een bol om hem te verkennen',
    'Glisser pour déplacer · molette pour zoomer · cliquer une orbe pour l’explorer': 'Sleep om te verschuiven · scroll om te zoomen · klik op een bol om hem te verkennen',
    ' % DE LA MAISON': ' % VAN HET HUIS', ' EN MARCHE': ' AAN', ' · cliquer pour explorer': ' · klik om te verkennen',
    'Sources d’énergie': 'Energiebronnen', 'Fermer': 'Sluiten', 'Historique': 'Geschiedenis', 'appareils en aval': 'apparaten erachter',
    'Explorer ce circuit': 'Deze groep verkennen', 'Actif': 'Actief', 'En marche': 'Aan', 'Indisponible': 'Niet beschikbaar', 'À l’arrêt': 'Uit',
    'Mesure : ': 'Gemeten door: ', 'Température': 'Temperatuur', 'État': 'Status', 'Puissance en direct': 'Actueel vermogen',
    'somme des circuits mesurés': 'som van de gemeten groepen', 'consommation totale': 'totaal verbruik',
    ' % de la consommation de la maison': ' % van het huisverbruik', 'rien en ce moment': 'nu niets', '6 dernières heures · max ': 'Laatste 6 uur · max ',
    'Mode édition': 'Bewerkmodus', 'Copier la config YAML': 'YAML-configuratie kopiëren', 'Annuler': 'Annuleren', 'Enregistrer': 'Opslaan',
    'Toucher une orbe pour la régler · la faire glisser sur une autre pour la déplacer': 'Tik op een bol om hem in te stellen · sleep hem op een andere om hem te verplaatsen',
    'Cliquer une orbe pour la régler · la glisser sur une autre pour la déplacer': 'Klik op een bol om hem in te stellen · sleep hem op een andere om hem te verplaatsen',
    '« {a} » déplacé sous « {b} »': '‘{a}’ verplaatst onder ‘{b}’', '« {a} » supprimé': '‘{a}’ verwijderd',
    'Nouveau circuit': 'Nieuwe groep', 'Nouvel appareil': 'Nieuw apparaat', 'Il faut garder au moins un circuit.': 'Er is minstens één groep nodig.',
    'Rechercher une entité…': 'Entiteit zoeken…', 'Aucune entité ne correspond.': 'Geen passende entiteit.',
    'Centre de la constellation': 'Midden van de constellatie', 'Source d’énergie': 'Energiebron', 'Appareil · sous {a}': 'Apparaat · onder {a}',
    'Nom': 'Naam', 'Type': 'Type', 'Icône': 'Pictogram', 'Note': 'Notitie', 'Avant': 'Eerder', 'Après': 'Later', 'Supprimer': 'Verwijderen',
    'Vide = icône de l’entité. Format mdi:nom (materialdesignicons.com).': 'Leeg = pictogram van de entiteit. Formaat mdi:naam (materialdesignicons.com).',
    'Consommation totale (W)': 'Totaal verbruik (W)', 'Facultatif. Vide = somme des circuits mesurés.': 'Optioneel. Leeg = som van de gemeten groepen.',
    'Ajouter un circuit': 'Groep toevoegen', 'Puissance réseau (W)': 'Netvermogen (W)', 'Production solaire (W)': 'Zonne-opwekking (W)',
    'Charge de la batterie (%)': 'Batterijlading (%)',
    'Positif = import, négatif = export (sinon cocher « inverser »).': 'Positief = afname, negatief = teruglevering (anders ‘omkeren’ aanvinken).',
    'Puissance de la batterie (W)': 'Batterijvermogen (W)',
    'Positif = décharge vers la maison, négatif = charge (sinon cocher « inverser »).': 'Positief = ontladen naar het huis, negatief = laden (anders ‘omkeren’ aanvinken).',
    'Inverser le signe': 'Teken omkeren', 'Retirer cette source': 'Deze bron verwijderen',
    'Mesure en watts': 'Vermogenssensor (W)', 'Groupe (somme des enfants)': 'Groep (som van de onderdelen)', 'Interrupteur': 'Schakelaar',
    'Climatisation / thermostat': 'Klimaat / thermostaat', 'Pourcentage': 'Percentage', 'Texte fixe': 'Vaste tekst',
    'Valeur = somme des enfants mesurés en watts ({a} capteur(s)).': 'Waarde = som van de in watt gemeten onderdelen ({a} sensor(en)).',
    'Valeur = somme des enfants mesurés en watts. Ajoutez-lui des appareils avec le +.': 'Waarde = som van de in watt gemeten onderdelen. Voeg apparaten toe met de +.',
    'Texte affiché': 'Getoonde tekst', 'Capteur de puissance (W)': 'Vermogenssensor (W)', 'Capteur de température': 'Temperatuursensor', 'Capteur en %': 'Sensor in %',
    'En marche au-delà de (W)': 'Aan boven (W)', 'Puissance max (W)': 'Max. vermogen (W)', 'Capteur qui indique la chauffe (W)': 'Sensor die het verwarmen aangeeft (W)',
    'Facultatif : au-delà de 5 W, l’orbe s’allume.': 'Optioneel: boven 5 W licht de bol op.', 'Libellé': 'Label', 'ex. routage': 'bijv. overschot',
    'Couleur de la branche': 'Kleur van de tak', 'Ajouter un appareil dessous': 'Apparaat eronder toevoegen',
    'Confirmer (+ {a} en dessous)': 'Bevestigen (+ {a} eronder)', 'Confirmer la suppression': 'Verwijderen bevestigen',
    'Plusieurs cartes identiques dans ce tableau de bord : copiez le YAML à la place.': 'Meerdere identieke kaarten op dit dashboard: kopieer in plaats daarvan de YAML.',
    'Carte introuvable (tableau de bord en mode YAML ?) : copiez le YAML et collez-le dans la carte.': 'Kaart niet gevonden (dashboard in YAML-modus?): kopieer de YAML en plak hem in de kaart.',
    'Constellation enregistrée': 'Constellatie opgeslagen', 'Enregistrement impossible : ': 'Opslaan mislukt: ',
    'Config YAML copiée dans le presse-papiers': 'YAML-configuratie naar het klembord gekopieerd', 'Copie impossible dans ce navigateur': 'Kopiëren kan niet in deze browser',
    'Déplacer sous « {a} »': 'Verplaatsen onder ‘{a}’', 'Apparence': 'Weergave', 'Toute la constellation': 'Hele constellatie',
    'Automatique, selon la largeur de l’écran': 'Automatisch, volgens de schermbreedte', 'Largeur de l’ellipse': 'Breedte van de ellips',
    'Écartez les orbes pour remplir un écran large, ou resserrez-les sur une tablette.': 'Spreid de bollen om een breed scherm te vullen, of schuif ze samen op een tablet.',
    'Épaisseur des traits': 'Lijndikte', 'Visibilité des appareils éteints': 'Zichtbaarheid van uitgeschakelde apparaten',
    'Rend plus visibles les liens et les noms des appareils qui ne consomment rien en ce moment.': 'Maakt lijnen en namen van apparaten die nu niets verbruiken beter zichtbaar.',
    'Thème': 'Thema', 'Cosmos': 'Kosmos', 'Sobre': 'Sober', 'Nébuleuse': 'Nevel', 'Aurore boréale': 'Noorderlicht', 'Braise': 'Gloed', 'Océan': 'Oceaan',
    'Néon': 'Neon', 'Art déco': 'Art deco', 'Plan d’architecte': 'Bouwtekening', 'Arctique (clair)': 'Arctisch (licht)',
    '{a} circuit(s) gardent leur propre couleur.': '{a} groep(en) behouden hun eigen kleur.', 'Les circuits prennent les couleurs du thème.': 'Groepen nemen de kleuren van het thema over.',
    'Couleurs du thème pour tous les circuits': 'Themakleuren voor alle groepen', 'Valeurs par défaut': 'Standaardwaarden', 'estimé': 'geschat',
    'Alimentation électrique': 'Stroomaansluiting', 'Monophasé': 'Eenfase', 'Triphasé': 'Driefase',
    'Triphasé : capteurs de phase sur le réseau, anneau d’équilibrage et phase de chaque appareil.': 'Driefase: fasesensoren op het net, balansring en de fase van elk apparaat.',
    'non rattachés': 'niet toegewezen', 'phase inconnue': 'fase onbekend', 'Inconnue (comptée sur aucune phase)': 'Onbekend (op geen enkele fase meegeteld)',
    'Laissez vide en monophasé. Un circuit transmet sa phase à ses appareils ; « Inconnue » arrête cet héritage.': 'Leeg laten bij eenfase. Een groep geeft zijn fase door aan zijn apparaten; ‘Onbekend’ stopt dat.',
    'Estimé à partir des appareils rattachés à une phase.': 'Geschat op basis van de apparaten die aan een fase zijn toegewezen.', 'Appareils rattachés : ': 'Toegewezen apparaten: ',
    'triphasé': 'driefase', 'Phase (triphasé)': 'Fase (driefase)', 'Non précisée (hérite du circuit)': 'Niet ingesteld (erft van de groep)',
    'Triphasé (réparti sur les 3)': 'Driefase (verdeeld over alle 3)', 'bon': 'goed', 'moyen': 'matig', 'mauvais': 'slecht', 'faible charge': 'lage belasting',
    'Phases bien équilibrées.': 'Fasen goed in balans.', 'Charge trop faible pour juger l’équilibre.': 'Belasting te laag om de balans te beoordelen.',
    'Une phase est indisponible.': 'Een fase is niet beschikbaar.', '{a} porte {b} % de la charge.': '{a} draagt {b} % van de belasting.',
    'Équilibrage des phases': 'Fasebalans', 'Phase {a} (W ou A)': 'Fase {a} (W of A)',
    'Triphasé seulement : un anneau à 3 arcs autour du réseau et un indicateur d’équilibrage des phases.': 'Alleen driefase: een ring met 3 bogen rond het net en een indicator van de fasebalans.',
    'Par défaut (réglage Apparence)': 'Standaard (instelling Weergave)', 'Rien': 'Niets', 'Image (SVG, PNG)': 'Afbeelding (SVG, PNG)', 'Puissance': 'Vermogen',
    'Pourcentage de la maison': 'Aandeel van het huis', 'Contenu de l’orbe': 'Inhoud van de bol', 'Adresse de l’image': 'Adres van de afbeelding', '/local/mon-image.svg': '/local/mijn-afbeelding.svg',
    'Un SVG ou un PNG : placez-le dans /config/www/ et indiquez /local/nom-du-fichier.': 'Een SVG of PNG: zet hem in /config/www/ en vul /local/bestandsnaam in.',
    'Rien (sphère seule)': 'Niets (alleen de bol)', 'Contenu des orbes': 'Inhoud van de bollen',
    'Pour toutes les orbes ; chaque orbe peut avoir le sien (cliquez dessus). Affiché seulement si l’orbe est assez grande.': 'Voor alle bollen; elke bol kan zijn eigen hebben (klik erop). Alleen zichtbaar als de bol groot genoeg is.',
    'Taille des orbes': 'Grootte van de bollen', 'Nom et valeurs': 'Naam en waarden', 'Nom seul': 'Alleen naam', 'Masquées (visibles au survol)': 'Verborgen (zichtbaar bij aanwijzen)', 'Étiquettes': 'Labels',
    ' · estimé': ' · geschat', 'Puissance quand il est allumé (W)': 'Vermogen als het aan staat (W)', 'ex. 750': 'bijv. 750',
    'Facultatif. L’appareil compte alors comme une mesure estimée : il s’allume, grossit et s’ajoute à son circuit.': 'Optioneel. Het apparaat telt dan als een geschatte meting: het licht op, groeit en telt mee in zijn groep.',
    'Direct': 'Live', 'Jour': 'Dag', 'Mois': 'Maand', 'Année': 'Jaar',
    'Énergie consommée aujourd’hui': 'Vandaag verbruikte energie', 'Énergie consommée ce mois-ci': 'Deze maand verbruikte energie', 'Énergie consommée cette année': 'Dit jaar verbruikte energie',
    'Aujourd’hui': 'Vandaag', 'Ce mois-ci': 'Deze maand', 'Cette année': 'Dit jaar', 'Autres': 'Overig',
    'Consommation que les appareils mesurés n’expliquent pas.': 'Verbruik dat de gemeten apparaten niet verklaren.',
    'pas de compteur d’énergie': 'geen energiemeter', 'charge ': 'laden ', 'décharge ': 'ontladen ', 'charge': 'laden', 'décharge': 'ontladen',
    'Énergie': 'Energie', 'import': 'afname', 'export': 'teruglevering', '{a}/kWh en moyenne': 'gemiddeld {a}/kWh',
    'bilan des sources ou somme des circuits': 'balans van de bronnen of som van de groepen', 'rien sur la période': 'niets in deze periode',
    'Au-dessus de {a} depuis {b} min': 'Boven {a} sinds {b} min', 'Alerte au-delà de {a}': 'Melding boven {a}', 'pendant {a} min': 'gedurende {a} min',
    'Par heure · max ': 'Per uur · max ', 'Par jour · max ': 'Per dag · max ', 'Par mois · max ': 'Per maand · max ',
    '« Autres » est calculée automatiquement : réglage dans le panneau de la maison.': '‘Overig’ wordt automatisch berekend: instellen in het paneel van het huis.',
    'Vide = {a} (trouvé automatiquement).': 'Leeg = {a} (automatisch gevonden).',
    'Facultatif, pour les vues Jour, Mois et Année. Vide = recherche automatique (même appareil ou tableau Énergie de HA).': 'Optioneel, voor de weergaven Dag, Maand en Jaar. Leeg = automatisch zoeken (hetzelfde apparaat of het Energie-dashboard van HA).',
    'Alerte au-delà de (W)': 'Melding boven (W)', 'Pendant (minutes)': 'Gedurende (minuten)', 'ex. 2500': 'bijv. 2500',
    'Facultatif. L’orbe pulse en rouge quand la puissance reste au-dessus du seuil (four oublié, dépassement d’abonnement…).': 'Optioneel. De bol knippert rood zolang het vermogen boven de drempel blijft (vergeten oven, aansluitwaarde overschreden…).',
    'Énergie totale (kWh)': 'Totale energie (kWh)',
    'Facultatif. Vide = bilan des sources (réseau, solaire, batterie) ou somme des circuits.': 'Optioneel. Leeg = balans van de bronnen (net, zon, batterij) of som van de groepen.',
    'ex. 0.2516 ou sensor.prix_kwh': 'bijv. 0.2516 of sensor.kwh_prijs', 'Prix du kWh': 'Prijs per kWh',
    'Facultatif. Un nombre ou une entité de prix. Vide = prix moyen payé au réseau sur la période (tableau Énergie de HA).': 'Optioneel. Een getal of een prijsentiteit. Leeg = gemiddelde prijs die in de periode aan het net is betaald (Energie-dashboard van HA).',
    'Orbe « Autres » : la part non mesurée': 'Bol ‘Overig’: het niet gemeten deel',
    'Sous chaque circuit mesuré (et sous la maison), ce que ses appareils n’expliquent pas.': 'Onder elke gemeten groep (en onder het huis): wat zijn apparaten niet verklaren.',
    'Énergie importée (kWh)': 'Afgenomen energie (kWh)', 'Énergie exportée (kWh)': 'Teruggeleverde energie (kWh)', 'Énergie produite (kWh)': 'Opgewekte energie (kWh)',
    'Énergie déchargée (kWh)': 'Ontladen energie (kWh)', 'Énergie chargée (kWh)': 'Geladen energie (kWh)', 'Compteur d’énergie (kWh)': 'Energiemeter (kWh)',
    'Facultatif. Vide = somme des compteurs de ses appareils.': 'Optioneel. Leeg = som van de meters van zijn apparaten.',
    'Direct (puissance)': 'Live (vermogen)', 'Jour (kWh)': 'Dag (kWh)', 'Mois (kWh)': 'Maand (kWh)', 'Année (kWh)': 'Jaar (kWh)', 'Vue au démarrage': 'Startweergave',
    'Les boutons Direct · Jour · Mois · Année en haut de la carte changent la vue à tout moment.': 'De knoppen Live · Dag · Maand · Jaar boven aan de kaart wisselen op elk moment van weergave.',
    '{a} compteur(s) d’énergie remplis automatiquement : « Enregistrer » pour les garder.': '{a} energiemeter(s) automatisch ingevuld: ‘Opslaan’ om ze te bewaren.',
    'Automatique': 'Automatisch',
    'Prix fixe': 'Vaste prijs',
    'Entité de tarif': 'Tariefentiteit',
    'Prix moyen réellement payé au réseau sur la période (tableau Énergie de HA), sinon son tarif. Idéal pour heures creuses ou Tempo.': 'Gemiddelde prijs die in de periode echt aan het net is betaald (Energie-dashboard van HA), anders het tarief ervan. Ideaal voor dag/nacht- of dynamische tarieven.',
    'Un seul prix pour tout : pour un abonnement sans heures creuses.': 'Eén prijs voor alles: voor een contract zonder daltarief.',
    'Une entité qui donne le prix du kWh (€/kWh ou c€/kWh) : sa moyenne sur la période est utilisée.': 'Een entiteit met de prijs per kWh (€/kWh of c€/kWh): het gemiddelde over de periode wordt gebruikt.',
    'ex. 0.2516': 'bijv. 0.2516',
    'Prix fixe (€/kWh)': 'Vaste prijs (€/kWh)',
    'Maintenant': 'Nu',
    'Compter à partir du': 'Tellen vanaf',
    'Facultatif. Les vues Jour, Mois et Année ignorent tout ce qui précède cette date : pratique si d’anciens relevés de compteur sont faux. Vide = depuis le début de la période.': 'Optioneel. De weergaven Dag, Maand en Jaar negeren alles vóór deze datum: handig als oude meterstanden fout zijn. Leeg = vanaf het begin van de periode.',
    'prix du kWh introuvable': 'kWh-prijs niet gevonden',
    ' % de « {a} »': ' % van ‘{a}’',
    '« {a} » placé à la main : « Position automatique » dans son panneau pour revenir.': '‘{a}’ met de hand geplaatst: ‘Automatische positie’ in het paneel om terug te gaan.',
    'Position automatique': 'Automatische positie',
    'Ajouter un champ PV dessous': 'PV-veld eronder toevoegen',
    'Ajouter un élément dessous': 'Element eronder toevoegen',
    'Les éléments ajoutés sous une source (champs PV, batteries…) sont des capteurs de puissance : l’énergie remonte d’eux vers la source.': 'Elementen onder een bron (PV-velden, batterijen…) zijn vermogenssensoren: de energie stroomt van hen naar de bron.',
    'Nouveau champ PV': 'Nieuw PV-veld',
    'Placer « {a} » ici': '‘{a}’ hier plaatsen',
    'Toucher une orbe pour la régler · la faire glisser pour la placer, ou sur une autre pour la ranger dessous': 'Tik op een bol om hem in te stellen · sleep hem om hem te plaatsen, of op een andere om hem eronder te zetten',
    'Cliquer une orbe pour la régler · la glisser pour la placer, ou sur une autre pour la ranger dessous': 'Klik op een bol om hem in te stellen · sleep hem om hem te plaatsen, of op een andere om hem eronder te zetten',
    'Masquer les appareils éteints': 'Uitgeschakelde apparaten verbergen',
    'Masqués, ils réapparaissent dès qu’ils consomment, en édition et en zoom sur leur circuit.': 'Verborgen apparaten verschijnen weer zodra ze stroom verbruiken, in de bewerkmodus en bij inzoomen op hun groep.',
    'charge de la batterie déduite': 'batterijlading afgetrokken',
    'Vaut aussi pour tous ses appareils, sauf ceux qui ont leur propre seuil (ex. 2 W pour des prises, 50 W pour des radiateurs).': 'Geldt ook voor al zijn apparaten, behalve die met een eigen drempel (bijv. 2 W voor stopcontacten, 50 W voor radiatoren).',
    'Pour modifier la constellation : mode édition du tableau de bord, puis « Modifier » sur cette carte.': 'Om de constellatie te bewerken: bewerkmodus van het dashboard, dan ‘Bewerken’ op deze kaart.',
    'Plein écran': 'Volledig scherm', 'Quitter le plein écran': 'Volledig scherm verlaten',
    'Copier le YAML': 'YAML kopiëren',
    'Couleur à l’import': 'Kleur bij afname', 'Couleur à l’export': 'Kleur bij teruglevering', 'Couleur en décharge': 'Kleur bij ontladen', 'Couleur en charge': 'Kleur bij laden', 'Couleur': 'Kleur', 'Couleur par défaut': 'Standaardkleur', 'L’orbe, son faisceau et ses particules changent de couleur selon le sens du moment.': 'De bol, zijn straal en zijn deeltjes veranderen van kleur met de huidige richting.', 'Couleur de la maison': 'Kleur van het huis', 'Selon les sources d’énergie (dégradé)': 'Volgens de energiebronnen (verloop)', 'Couleur du thème': 'Kleur van het thema', 'La maison prend les couleurs de ce qui l’alimente : solaire, batterie, réseau.': 'Het huis krijgt de kleuren van wat het voedt: zon, batterij, net.',
    'Info supplémentaire': 'Extra info', 'Facultatif. N’importe quel capteur, de n’importe quelle unité (température, % de batterie de la voiture…) : affiché à côté de la valeur, ou dans l’orbe avec « Contenu de l’orbe ».': 'Optioneel. Elke sensor, in elke eenheid (temperatuur, accu-% van de auto…): naast de waarde getoond, of in de bol via ‘Inhoud van de bol’.',
    'Fond du thème': 'Achtergrond van het thema', 'Couleur unie': 'Effen kleur', 'Image': 'Afbeelding', 'Fond': 'Achtergrond', 'Une image placée dans /config/www/ : indiquez /local/nom-du-fichier.jpg (ou une adresse https).': 'Een afbeelding in /config/www/: vul /local/bestandsnaam.jpg in (of een https-adres).', 'Assombrir l’image': 'Afbeelding verdonkeren', 'Plus l’image est assombrie, plus les orbes et les textes ressortent.': 'Hoe donkerder de afbeelding, hoe beter bollen en teksten opvallen.',
    'Panneaux solaires branchés sur la batterie': 'Zonnepanelen op de batterij aangesloten', 'Batteries tout-en-un (ex. Zendure SolarFlow avec entrée PV) : le solaire charge d’abord la batterie, seul le reste va à la maison.': 'Alles-in-één-batterijen (bijv. Zendure SolarFlow met PV-ingang): zon laadt eerst de batterij, alleen de rest gaat naar het huis.', 'Solaire vers la batterie (W)': 'Zon naar batterij (W)', 'Facultatif : la puissance solaire qui part dans la batterie, si l’intégration la fournit. Sinon, la carte la calcule.': 'Optioneel: het zonnevermogen dat naar de batterij gaat, als de integratie het levert. Anders berekent de kaart het.',
    ' · réserve atteinte': ' · reserve bereikt', 'Réserve minimale (%)': 'Minimale reserve (%)', 'Facultatif. À ce niveau, la batterie affiche « réserve atteinte » au lieu de « au repos ».': 'Optioneel. Op dit niveau toont de batterij ‘reserve bereikt’ in plaats van ‘in rust’.', 'Injection interdite (autoconsommation sans revente)': 'Teruglevering niet toegestaan (alleen eigen verbruik)', 'Batterie pleine et pas d’export : le solaire est bridé à la consommation, la carte l’indique (« bridé ») — bon moment pour lancer un appareil.': 'Batterij vol en geen teruglevering: zon wordt begrensd tot het verbruik, de kaart toont het (‘begrensd’) — goed moment om een apparaat te starten.', 'bridé': 'begrensd', 'prévus': 'verwacht', 'Hier': 'Gisteren', 'Période précédente': 'Vorige periode', 'Période suivante': 'Volgende periode', 'Choisir le jour': 'Dag kiezen', 'Tableau Énergie': 'Energiedashboard', 'Consommation': 'Verbruik', '{a}/{b} en moyenne': '{a}/{b} gemiddeld', 'Allumé': 'Aan', 'Éteint': 'Uit', 'Toucher encore pour éteindre': 'Tik nogmaals om uit te zetten', 'Toucher encore pour allumer': 'Tik nogmaals om aan te zetten', 'Commande refusée : ': 'Opdracht geweigerd: ', 'Interrupteur dans la fiche (allumer / éteindre)': 'Schakelaar in het detailvenster (aan / uit)', 'Commande (interrupteur, lumière…)': 'Bediening (schakelaar, lamp…)', 'Facultatif : un interrupteur apparaît dans la fiche de l’appareil pour l’allumer ou l’éteindre.': 'Optioneel: in het detailvenster verschijnt een schakelaar om het apparaat aan of uit te zetten.', 'Demander une confirmation (ex. congélateur)': 'Om bevestiging vragen (bijv. vriezer)', 'Prise connectée détectée : {a}': 'Slimme stekker gevonden: {a}',
    'Gaz': 'Gas', 'Eau': 'Water',
    'Plus confortable en plein écran : bouton « Plein écran » en haut.': 'Prettiger op volledig scherm: knop ‘Volledig scherm’ bovenaan.',
    'Retirer ce capteur': 'Deze sensor verwijderen',
    'Ajouter un capteur': 'Sensor toevoegen',
    'Capteurs de puissance (W), additionnés': 'Vermogenssensoren (W), opgeteld',
    'L’orbe vaut la somme de ces capteurs (ex. plusieurs micro-onduleurs, les deux pinces d’un circuit).': 'De bol is de som van deze sensoren (bijv. meerdere micro-omvormers, beide klemmen van een groep).',
    'Plusieurs capteurs pour une même orbe ? « Ajouter un capteur » : ils sont additionnés.': 'Meerdere sensoren voor één bol? ‘Sensor toevoegen’: ze worden opgeteld.'
  },
  it: {
    'introuvable': 'non trovato', 'indisponible': 'non disponibile', 'inconnu': 'sconosciuto', ' produits': ' prodotti',
    ' · charge ': ' · in carica ', ' · décharge ': ' · in scarica ', ' · au repos': ' · a riposo', 'arrêt': 'spento', 'en marche': 'acceso',
    ' · chauffe': ' · riscalda', 'en veille': 'standby', 'chauffe': 'riscalda', 'froid': 'raffredda', 'déshumidif.': 'deumidif.',
    'ventilation': 'ventilazione', 'en attente': 'inattivo', 'auto': 'auto', 'indispo.': 'non disp.', 'à configurer': 'da configurare',
    'Calcul': 'Calcolato', 'Intégrale': 'Integrale', 'Groupe': 'Gruppo',
    'il faut au moins un élément dans « nodes ».': '«nodes» richiede almeno un elemento.',
    '{a} doit avoir un « name ».': '{a} richiede un «name».',
    'type inconnu « {a} » ({b}).': 'tipo sconosciuto «{a}» ({b}).',
    '« children » de {a} doit être une liste.': '«children» di {a} deve essere un elenco.',
    'Maison': 'Casa', 'Réseau': 'Rete', 'Solaire': 'Solare', 'Batterie': 'Batteria', 'Circuit': 'Circuito',
    'Constellation': 'Costellazione', 'Constellation énergie': 'Costellazione energia', 'Autre vue': 'Altra vista', 'En direct': 'In diretta',
    'Dézoomer': 'Riduci', 'Zoomer': 'Ingrandisci', 'Tout afficher': 'Mostra tutto', 'Modifier la constellation': 'Modifica la costellazione',
    'Glisser pour déplacer · pincer pour zoomer · toucher une orbe pour l’explorer': 'Trascina per spostare · pizzica per lo zoom · tocca una sfera per esplorarla',
    'Glisser pour déplacer · molette pour zoomer · cliquer une orbe pour l’explorer': 'Trascina per spostare · rotellina per lo zoom · fai clic su una sfera per esplorarla',
    ' % DE LA MAISON': ' % DELLA CASA', ' EN MARCHE': ' ACCESI', ' · cliquer pour explorer': ' · clic per esplorare',
    'Sources d’énergie': 'Fonti di energia', 'Fermer': 'Chiudi', 'Historique': 'Cronologia', 'appareils en aval': 'apparecchi a valle',
    'Explorer ce circuit': 'Esplora questo circuito', 'Actif': 'Attivo', 'En marche': 'Acceso', 'Indisponible': 'Non disponibile', 'À l’arrêt': 'Spento',
    'Mesure : ': 'Misurato da: ', 'Température': 'Temperatura', 'État': 'Stato', 'Puissance en direct': 'Potenza in diretta',
    'somme des circuits mesurés': 'somma dei circuiti misurati', 'consommation totale': 'consumo totale',
    ' % de la consommation de la maison': ' % del consumo della casa', 'rien en ce moment': 'niente al momento', '6 dernières heures · max ': 'Ultime 6 ore · max ',
    'Mode édition': 'Modalità modifica', 'Copier la config YAML': 'Copia la configurazione YAML', 'Annuler': 'Annulla', 'Enregistrer': 'Salva',
    'Toucher une orbe pour la régler · la faire glisser sur une autre pour la déplacer': 'Tocca una sfera per impostarla · trascinala su un’altra per spostarla',
    'Cliquer une orbe pour la régler · la glisser sur une autre pour la déplacer': 'Fai clic su una sfera per impostarla · trascinala su un’altra per spostarla',
    '« {a} » déplacé sous « {b} »': '«{a}» spostato sotto «{b}»', '« {a} » supprimé': '«{a}» eliminato',
    'Nouveau circuit': 'Nuovo circuito', 'Nouvel appareil': 'Nuovo apparecchio', 'Il faut garder au moins un circuit.': 'Serve almeno un circuito.',
    'Rechercher une entité…': 'Cerca un’entità…', 'Aucune entité ne correspond.': 'Nessuna entità corrispondente.',
    'Centre de la constellation': 'Centro della costellazione', 'Source d’énergie': 'Fonte di energia', 'Appareil · sous {a}': 'Apparecchio · sotto {a}',
    'Nom': 'Nome', 'Type': 'Tipo', 'Icône': 'Icona', 'Note': 'Nota', 'Avant': 'Prima', 'Après': 'Dopo', 'Supprimer': 'Elimina',
    'Vide = icône de l’entité. Format mdi:nom (materialdesignicons.com).': 'Vuoto = icona dell’entità. Formato mdi:nome (materialdesignicons.com).',
    'Consommation totale (W)': 'Consumo totale (W)', 'Facultatif. Vide = somme des circuits mesurés.': 'Facoltativo. Vuoto = somma dei circuiti misurati.',
    'Ajouter un circuit': 'Aggiungi un circuito', 'Puissance réseau (W)': 'Potenza di rete (W)', 'Production solaire (W)': 'Produzione solare (W)',
    'Charge de la batterie (%)': 'Carica della batteria (%)',
    'Positif = import, négatif = export (sinon cocher « inverser »).': 'Positivo = prelievo, negativo = immissione (altrimenti spunta «inverti»).',
    'Puissance de la batterie (W)': 'Potenza della batteria (W)',
    'Positif = décharge vers la maison, négatif = charge (sinon cocher « inverser »).': 'Positivo = scarica verso la casa, negativo = carica (altrimenti spunta «inverti»).',
    'Inverser le signe': 'Inverti il segno', 'Retirer cette source': 'Rimuovi questa fonte',
    'Mesure en watts': 'Sensore di potenza (W)', 'Groupe (somme des enfants)': 'Gruppo (somma dei figli)', 'Interrupteur': 'Interruttore',
    'Climatisation / thermostat': 'Climatizzatore / termostato', 'Pourcentage': 'Percentuale', 'Texte fixe': 'Testo fisso',
    'Valeur = somme des enfants mesurés en watts ({a} capteur(s)).': 'Valore = somma dei figli misurati in watt ({a} sensore/i).',
    'Valeur = somme des enfants mesurés en watts. Ajoutez-lui des appareils avec le +.': 'Valore = somma dei figli misurati in watt. Aggiungi apparecchi con il +.',
    'Texte affiché': 'Testo visualizzato', 'Capteur de puissance (W)': 'Sensore di potenza (W)', 'Capteur de température': 'Sensore di temperatura', 'Capteur en %': 'Sensore in %',
    'En marche au-delà de (W)': 'Acceso oltre (W)', 'Puissance max (W)': 'Potenza max (W)', 'Capteur qui indique la chauffe (W)': 'Sensore che indica il riscaldamento (W)',
    'Facultatif : au-delà de 5 W, l’orbe s’allume.': 'Facoltativo: oltre 5 W la sfera si illumina.', 'Libellé': 'Etichetta', 'ex. routage': 'es. surplus',
    'Couleur de la branche': 'Colore del ramo', 'Ajouter un appareil dessous': 'Aggiungi un apparecchio sotto',
    'Confirmer (+ {a} en dessous)': 'Conferma (+ {a} sotto)', 'Confirmer la suppression': 'Conferma l’eliminazione',
    'Plusieurs cartes identiques dans ce tableau de bord : copiez le YAML à la place.': 'Più schede identiche in questa plancia: copia invece lo YAML.',
    'Carte introuvable (tableau de bord en mode YAML ?) : copiez le YAML et collez-le dans la carte.': 'Scheda non trovata (plancia in modalità YAML?): copia lo YAML e incollalo nella scheda.',
    'Constellation enregistrée': 'Costellazione salvata', 'Enregistrement impossible : ': 'Impossibile salvare: ',
    'Config YAML copiée dans le presse-papiers': 'Configurazione YAML copiata negli appunti', 'Copie impossible dans ce navigateur': 'Copia non possibile in questo browser',
    'Déplacer sous « {a} »': 'Sposta sotto «{a}»', 'Apparence': 'Aspetto', 'Toute la constellation': 'Tutta la costellazione',
    'Automatique, selon la largeur de l’écran': 'Automatica, in base alla larghezza dello schermo', 'Largeur de l’ellipse': 'Larghezza dell’ellisse',
    'Écartez les orbes pour remplir un écran large, ou resserrez-les sur une tablette.': 'Allarga le sfere per riempire uno schermo ampio, o avvicinale su un tablet.',
    'Épaisseur des traits': 'Spessore delle linee', 'Visibilité des appareils éteints': 'Visibilità degli apparecchi spenti',
    'Rend plus visibles les liens et les noms des appareils qui ne consomment rien en ce moment.': 'Rende più visibili i collegamenti e i nomi degli apparecchi che ora non consumano nulla.',
    'Thème': 'Tema', 'Cosmos': 'Cosmo', 'Sobre': 'Sobrio', 'Nébuleuse': 'Nebulosa', 'Aurore boréale': 'Aurora boreale', 'Braise': 'Brace', 'Océan': 'Oceano',
    'Néon': 'Neon', 'Art déco': 'Art déco', 'Plan d’architecte': 'Progetto', 'Arctique (clair)': 'Artico (chiaro)',
    '{a} circuit(s) gardent leur propre couleur.': '{a} circuito/i mantengono il proprio colore.', 'Les circuits prennent les couleurs du thème.': 'I circuiti prendono i colori del tema.',
    'Couleurs du thème pour tous les circuits': 'Colori del tema per tutti i circuiti', 'Valeurs par défaut': 'Valori predefiniti', 'estimé': 'stimato',
    'Alimentation électrique': 'Alimentazione elettrica', 'Monophasé': 'Monofase', 'Triphasé': 'Trifase',
    'Triphasé : capteurs de phase sur le réseau, anneau d’équilibrage et phase de chaque appareil.': 'Trifase: sensori di fase sulla rete, anello di bilanciamento e fase di ogni apparecchio.',
    'non rattachés': 'non assegnati', 'phase inconnue': 'fase sconosciuta', 'Inconnue (comptée sur aucune phase)': 'Sconosciuta (non conteggiata su alcuna fase)',
    'Laissez vide en monophasé. Un circuit transmet sa phase à ses appareils ; « Inconnue » arrête cet héritage.': 'Lascia vuoto in monofase. Un circuito trasmette la sua fase ai suoi apparecchi; «Sconosciuta» interrompe questa eredità.',
    'Estimé à partir des appareils rattachés à une phase.': 'Stimato dagli apparecchi assegnati a una fase.', 'Appareils rattachés : ': 'Apparecchi assegnati: ',
    'triphasé': 'trifase', 'Phase (triphasé)': 'Fase (trifase)', 'Non précisée (hérite du circuit)': 'Non indicata (eredita dal circuito)',
    'Triphasé (réparti sur les 3)': 'Trifase (ripartito sulle 3)', 'bon': 'buono', 'moyen': 'medio', 'mauvais': 'scarso', 'faible charge': 'carico basso',
    'Phases bien équilibrées.': 'Fasi ben bilanciate.', 'Charge trop faible pour juger l’équilibre.': 'Carico troppo basso per giudicare il bilanciamento.',
    'Une phase est indisponible.': 'Una fase non è disponibile.', '{a} porte {b} % de la charge.': '{a} porta il {b} % del carico.',
    'Équilibrage des phases': 'Bilanciamento delle fasi', 'Phase {a} (W ou A)': 'Fase {a} (W o A)',
    'Triphasé seulement : un anneau à 3 arcs autour du réseau et un indicateur d’équilibrage des phases.': 'Solo trifase: un anello a 3 archi attorno alla rete e un indicatore di bilanciamento delle fasi.',
    'Par défaut (réglage Apparence)': 'Predefinito (impostazione Aspetto)', 'Rien': 'Niente', 'Image (SVG, PNG)': 'Immagine (SVG, PNG)', 'Puissance': 'Potenza',
    'Pourcentage de la maison': 'Percentuale della casa', 'Contenu de l’orbe': 'Contenuto della sfera', 'Adresse de l’image': 'Indirizzo dell’immagine', '/local/mon-image.svg': '/local/mia-immagine.svg',
    'Un SVG ou un PNG : placez-le dans /config/www/ et indiquez /local/nom-du-fichier.': 'Un SVG o PNG: mettilo in /config/www/ e indica /local/nome-del-file.',
    'Rien (sphère seule)': 'Niente (solo la sfera)', 'Contenu des orbes': 'Contenuto delle sfere',
    'Pour toutes les orbes ; chaque orbe peut avoir le sien (cliquez dessus). Affiché seulement si l’orbe est assez grande.': 'Per tutte le sfere; ogni sfera può avere il suo (fai clic su di essa). Mostrato solo se la sfera è abbastanza grande.',
    'Taille des orbes': 'Dimensione delle sfere', 'Nom et valeurs': 'Nome e valori', 'Nom seul': 'Solo nome', 'Masquées (visibles au survol)': 'Nascoste (visibili al passaggio)', 'Étiquettes': 'Etichette',
    ' · estimé': ' · stimato', 'Puissance quand il est allumé (W)': 'Potenza quando è acceso (W)', 'ex. 750': 'es. 750',
    'Facultatif. L’appareil compte alors comme une mesure estimée : il s’allume, grossit et s’ajoute à son circuit.': 'Facoltativo. L’apparecchio conta allora come misura stimata: si illumina, cresce e si somma al suo circuito.',
    'Direct': 'Diretta', 'Jour': 'Giorno', 'Mois': 'Mese', 'Année': 'Anno',
    'Énergie consommée aujourd’hui': 'Energia consumata oggi', 'Énergie consommée ce mois-ci': 'Energia consumata questo mese', 'Énergie consommée cette année': 'Energia consumata quest’anno',
    'Aujourd’hui': 'Oggi', 'Ce mois-ci': 'Questo mese', 'Cette année': 'Quest’anno', 'Autres': 'Altro',
    'Consommation que les appareils mesurés n’expliquent pas.': 'Consumo che gli apparecchi misurati non spiegano.',
    'pas de compteur d’énergie': 'nessun contatore di energia', 'charge ': 'carica ', 'décharge ': 'scarica ', 'charge': 'carica', 'décharge': 'scarica',
    'Énergie': 'Energia', 'import': 'prelievo', 'export': 'immissione', '{a}/kWh en moyenne': '{a}/kWh in media',
    'bilan des sources ou somme des circuits': 'bilancio delle fonti o somma dei circuiti', 'rien sur la période': 'niente nel periodo',
    'Au-dessus de {a} depuis {b} min': 'Sopra {a} da {b} min', 'Alerte au-delà de {a}': 'Allarme oltre {a}', 'pendant {a} min': 'per {a} min',
    'Par heure · max ': 'All’ora · max ', 'Par jour · max ': 'Al giorno · max ', 'Par mois · max ': 'Al mese · max ',
    '« Autres » est calculée automatiquement : réglage dans le panneau de la maison.': '«Altro» è calcolato automaticamente: si imposta nel pannello della casa.',
    'Vide = {a} (trouvé automatiquement).': 'Vuoto = {a} (trovato automaticamente).',
    'Facultatif, pour les vues Jour, Mois et Année. Vide = recherche automatique (même appareil ou tableau Énergie de HA).': 'Facoltativo, per le viste Giorno, Mese e Anno. Vuoto = ricerca automatica (stesso dispositivo o plancia Energia di HA).',
    'Alerte au-delà de (W)': 'Allarme oltre (W)', 'Pendant (minutes)': 'Per (minuti)', 'ex. 2500': 'es. 2500',
    'Facultatif. L’orbe pulse en rouge quand la puissance reste au-dessus du seuil (four oublié, dépassement d’abonnement…).': 'Facoltativo. La sfera pulsa in rosso finché la potenza resta sopra la soglia (forno dimenticato, potenza contrattuale superata…).',
    'Énergie totale (kWh)': 'Energia totale (kWh)',
    'Facultatif. Vide = bilan des sources (réseau, solaire, batterie) ou somme des circuits.': 'Facoltativo. Vuoto = bilancio delle fonti (rete, solare, batteria) o somma dei circuiti.',
    'ex. 0.2516 ou sensor.prix_kwh': 'es. 0.2516 o sensor.prezzo_kwh', 'Prix du kWh': 'Prezzo del kWh',
    'Facultatif. Un nombre ou une entité de prix. Vide = prix moyen payé au réseau sur la période (tableau Énergie de HA).': 'Facoltativo. Un numero o un’entità di prezzo. Vuoto = prezzo medio pagato alla rete nel periodo (plancia Energia di HA).',
    'Orbe « Autres » : la part non mesurée': 'Sfera «Altro»: la parte non misurata',
    'Sous chaque circuit mesuré (et sous la maison), ce que ses appareils n’expliquent pas.': 'Sotto ogni circuito misurato (e sotto la casa), ciò che i suoi apparecchi non spiegano.',
    'Énergie importée (kWh)': 'Energia prelevata (kWh)', 'Énergie exportée (kWh)': 'Energia immessa (kWh)', 'Énergie produite (kWh)': 'Energia prodotta (kWh)',
    'Énergie déchargée (kWh)': 'Energia scaricata (kWh)', 'Énergie chargée (kWh)': 'Energia caricata (kWh)', 'Compteur d’énergie (kWh)': 'Contatore di energia (kWh)',
    'Facultatif. Vide = somme des compteurs de ses appareils.': 'Facoltativo. Vuoto = somma dei contatori dei suoi apparecchi.',
    'Direct (puissance)': 'Diretta (potenza)', 'Jour (kWh)': 'Giorno (kWh)', 'Mois (kWh)': 'Mese (kWh)', 'Année (kWh)': 'Anno (kWh)', 'Vue au démarrage': 'Vista iniziale',
    'Les boutons Direct · Jour · Mois · Année en haut de la carte changent la vue à tout moment.': 'I pulsanti Diretta · Giorno · Mese · Anno in cima alla scheda cambiano la vista in qualsiasi momento.',
    '{a} compteur(s) d’énergie remplis automatiquement : « Enregistrer » pour les garder.': '{a} contatore/i di energia compilati automaticamente: «Salva» per conservarli.',
    'Automatique': 'Automatico',
    'Prix fixe': 'Prezzo fisso',
    'Entité de tarif': 'Entità di tariffa',
    'Prix moyen réellement payé au réseau sur la période (tableau Énergie de HA), sinon son tarif. Idéal pour heures creuses ou Tempo.': 'Prezzo medio realmente pagato alla rete nel periodo (plancia Energia di HA), altrimenti la sua tariffa. Ideale per tariffe a fasce o dinamiche.',
    'Un seul prix pour tout : pour un abonnement sans heures creuses.': 'Un solo prezzo per tutto: per un contratto senza fasce orarie.',
    'Une entité qui donne le prix du kWh (€/kWh ou c€/kWh) : sa moyenne sur la période est utilisée.': 'Un’entità che fornisce il prezzo del kWh (€/kWh o c€/kWh): si usa la sua media nel periodo.',
    'ex. 0.2516': 'es. 0.2516',
    'Prix fixe (€/kWh)': 'Prezzo fisso (€/kWh)',
    'Maintenant': 'Adesso',
    'Compter à partir du': 'Conta dal',
    'Facultatif. Les vues Jour, Mois et Année ignorent tout ce qui précède cette date : pratique si d’anciens relevés de compteur sont faux. Vide = depuis le début de la période.': 'Facoltativo. Le viste Giorno, Mese e Anno ignorano tutto ciò che precede questa data: utile se vecchie letture del contatore sono errate. Vuoto = dall’inizio del periodo.',
    'prix du kWh introuvable': 'prezzo del kWh non trovato',
    ' % de « {a} »': ' % di «{a}»',
    '« {a} » placé à la main : « Position automatique » dans son panneau pour revenir.': '«{a}» posizionato a mano: «Posizione automatica» nel suo pannello per tornare.',
    'Position automatique': 'Posizione automatica',
    'Ajouter un champ PV dessous': 'Aggiungi un campo FV sotto',
    'Ajouter un élément dessous': 'Aggiungi un elemento sotto',
    'Les éléments ajoutés sous une source (champs PV, batteries…) sont des capteurs de puissance : l’énergie remonte d’eux vers la source.': 'Gli elementi aggiunti sotto una sorgente (campi FV, batterie…) sono sensori di potenza: l’energia risale da loro verso la sorgente.',
    'Nouveau champ PV': 'Nuovo campo FV',
    'Placer « {a} » ici': 'Posiziona «{a}» qui',
    'Toucher une orbe pour la régler · la faire glisser pour la placer, ou sur une autre pour la ranger dessous': 'Tocca una sfera per impostarla · trascinala per posizionarla, o su un’altra per metterla sotto',
    'Cliquer une orbe pour la régler · la glisser pour la placer, ou sur une autre pour la ranger dessous': 'Fai clic su una sfera per impostarla · trascinala per posizionarla, o su un’altra per metterla sotto',
    'Masquer les appareils éteints': 'Nascondi gli apparecchi spenti',
    'Masqués, ils réapparaissent dès qu’ils consomment, en édition et en zoom sur leur circuit.': 'Nascosti, ricompaiono appena consumano, in modalità modifica e con lo zoom sul loro circuito.',
    'charge de la batterie déduite': 'carica della batteria dedotta',
    'Vaut aussi pour tous ses appareils, sauf ceux qui ont leur propre seuil (ex. 2 W pour des prises, 50 W pour des radiateurs).': 'Vale anche per tutti i suoi apparecchi, tranne quelli con una propria soglia (es. 2 W per le prese, 50 W per i radiatori).',
    'Pour modifier la constellation : mode édition du tableau de bord, puis « Modifier » sur cette carte.': 'Per modificare la costellazione: modalità modifica della dashboard, poi «Modifica» su questa scheda.',
    'Plein écran': 'Schermo intero', 'Quitter le plein écran': 'Esci da schermo intero',
    'Copier le YAML': 'Copia YAML',
    'Couleur à l’import': 'Colore in prelievo', 'Couleur à l’export': 'Colore in immissione', 'Couleur en décharge': 'Colore in scarica', 'Couleur en charge': 'Colore in carica', 'Couleur': 'Colore', 'Couleur par défaut': 'Colore predefinito', 'L’orbe, son faisceau et ses particules changent de couleur selon le sens du moment.': 'La sfera, il suo fascio e le sue particelle cambiano colore secondo il verso del momento.', 'Couleur de la maison': 'Colore della casa', 'Selon les sources d’énergie (dégradé)': 'Secondo le fonti di energia (sfumatura)', 'Couleur du thème': 'Colore del tema', 'La maison prend les couleurs de ce qui l’alimente : solaire, batterie, réseau.': 'La casa prende i colori di ciò che la alimenta: solare, batteria, rete.',
    'Info supplémentaire': 'Info aggiuntiva', 'Facultatif. N’importe quel capteur, de n’importe quelle unité (température, % de batterie de la voiture…) : affiché à côté de la valeur, ou dans l’orbe avec « Contenu de l’orbe ».': 'Facoltativo. Qualsiasi sensore, di qualsiasi unità (temperatura, % batteria dell’auto…): mostrato accanto al valore, o nella sfera con «Contenuto della sfera».',
    'Fond du thème': 'Sfondo del tema', 'Couleur unie': 'Colore unico', 'Image': 'Immagine', 'Fond': 'Sfondo', 'Une image placée dans /config/www/ : indiquez /local/nom-du-fichier.jpg (ou une adresse https).': 'Un’immagine in /config/www/: indica /local/nome-del-file.jpg (o un indirizzo https).', 'Assombrir l’image': 'Scurisci l’immagine', 'Plus l’image est assombrie, plus les orbes et les textes ressortent.': 'Più l’immagine è scura, più sfere e testi risaltano.',
    'Panneaux solaires branchés sur la batterie': 'Pannelli solari collegati alla batteria', 'Batteries tout-en-un (ex. Zendure SolarFlow avec entrée PV) : le solaire charge d’abord la batterie, seul le reste va à la maison.': 'Batterie tutto-in-uno (es. Zendure SolarFlow con ingresso FV): il solare carica prima la batteria, solo il resto va alla casa.', 'Solaire vers la batterie (W)': 'Solare verso la batteria (W)', 'Facultatif : la puissance solaire qui part dans la batterie, si l’intégration la fournit. Sinon, la carte la calcule.': 'Facoltativo: la potenza solare che va nella batteria, se l’integrazione la fornisce. Altrimenti la scheda la calcola.',
    ' · réserve atteinte': ' · riserva raggiunta', 'Réserve minimale (%)': 'Riserva minima (%)', 'Facultatif. À ce niveau, la batterie affiche « réserve atteinte » au lieu de « au repos ».': 'Facoltativo. A questo livello, la batteria mostra «riserva raggiunta» invece di «a riposo».', 'Injection interdite (autoconsommation sans revente)': 'Immissione vietata (solo autoconsumo)', 'Batterie pleine et pas d’export : le solaire est bridé à la consommation, la carte l’indique (« bridé ») — bon moment pour lancer un appareil.': 'Batteria piena e nessuna immissione: il solare è limitato al consumo, la scheda lo indica («limitato») — buon momento per avviare un apparecchio.', 'bridé': 'limitato', 'prévus': 'previsti', 'Hier': 'Ieri', 'Période précédente': 'Periodo precedente', 'Période suivante': 'Periodo successivo', 'Choisir le jour': 'Scegli il giorno', 'Tableau Énergie': 'Dashboard energia', 'Consommation': 'Consumo', '{a}/{b} en moyenne': '{a}/{b} in media', 'Allumé': 'Acceso', 'Éteint': 'Spento', 'Toucher encore pour éteindre': 'Tocca di nuovo per spegnere', 'Toucher encore pour allumer': 'Tocca di nuovo per accendere', 'Commande refusée : ': 'Comando rifiutato: ', 'Interrupteur dans la fiche (allumer / éteindre)': 'Interruttore nella scheda (accendi / spegni)', 'Commande (interrupteur, lumière…)': 'Comando (interruttore, luce…)', 'Facultatif : un interrupteur apparaît dans la fiche de l’appareil pour l’allumer ou l’éteindre.': 'Facoltativo: nella scheda dell’apparecchio compare un interruttore per accenderlo o spegnerlo.', 'Demander une confirmation (ex. congélateur)': 'Chiedi conferma (es. congelatore)', 'Prise connectée détectée : {a}': 'Presa smart rilevata: {a}',
    'Gaz': 'Gas', 'Eau': 'Acqua',
    'Plus confortable en plein écran : bouton « Plein écran » en haut.': 'Più comodo a schermo intero: pulsante «Schermo intero» in alto.',
    'Retirer ce capteur': 'Rimuovi questo sensore',
    'Ajouter un capteur': 'Aggiungi un sensore',
    'Capteurs de puissance (W), additionnés': 'Sensori di potenza (W), sommati',
    'L’orbe vaut la somme de ces capteurs (ex. plusieurs micro-onduleurs, les deux pinces d’un circuit).': 'La sfera è la somma di questi sensori (es. più microinverter, le due pinze di un circuito).',
    'Plusieurs capteurs pour une même orbe ? « Ajouter un capteur » : ils sont additionnés.': 'Più sensori per una sfera? «Aggiungi un sensore»: vengono sommati.'
  }
};
// autres langues : tables EC_I18N (plus bas) ; ce qui manque retombe sur l'anglais
function ecT(s, v) {
  let r = s;
  if (ecLang !== 'fr') {
    const L = ecLang !== 'en' && typeof EC_I18N !== 'undefined' ? EC_I18N[ecLang] : null;
    if (L && L[s] !== undefined) r = L[s];
    else if (EC_EN[s] !== undefined) r = EC_EN[s];
    if (r === s && s && /[a-zà-ÿ]/i.test(s) && EC_EN[s] === undefined && typeof window !== 'undefined') (window.__ecManque = window.__ecManque || new Set()).add(s);
    if (L && L[s] === undefined && EC_EN[s] !== undefined && typeof window !== 'undefined') (window.__ecManqueL = window.__ecManqueL || new Set()).add(s);
  }
  if (v) Object.keys(v).forEach((k) => { r = r.split('{' + k + '}').join(v[k]); });
  return r;
}

// ---- valeurs (lecture des entités, sans dépendance) ----
// mode d'affichage : 'live' = puissance (W) ; 'day' | 'month' | 'year' = énergie de la période (n.w porte alors des Wh)
let ecMode = 'live', ecEch = 6000;
const ecVirg = (t) => (ecLang === 'en' ? t : t.replace('.', ','));
const ecFE = (wh) => {
  const k = Math.abs(wh) / 1000;
  if (k >= 100 && k < 10000) return Math.round(k).toLocaleString(EC_LOC[ecLang]) + ' kWh';
  const t = k < 1 ? Math.round(wh) + ' Wh' : k < 100 ? k.toFixed(1) + ' kWh' : (k / 1000).toFixed(1) + ' MWh';
  return ecVirg(t);
};
const ecFW = (w) => (ecMode !== 'live' ? ecFE(w) : ecVirg(Math.abs(w) >= 1000 ? (w / 1000).toFixed(2) + ' kW' : Math.round(w) + ' W'));
const ecFN = (v, d = 1) => ecVirg(v.toFixed(d));
const EC_LOC = { fr: 'fr-FR', en: 'en-GB', de: 'de-DE', es: 'es-ES', nl: 'nl-NL', it: 'it-IT' };
const ecFC = (v, cur, dec) => {
  const k = dec != null ? dec : v < 100 ? 2 : 0;
  try { return new Intl.NumberFormat(EC_LOC[ecLang], { style: 'currency', currency: cur || 'EUR', minimumFractionDigits: Math.min(k, 2), maximumFractionDigits: k }).format(v); } catch (e) { return ecVirg(v.toFixed(k)) + ' ' + (cur || '€'); }
};
const EC_CLIM = { heat: 'chauffe', cool: 'froid', dry: 'déshumidif.', fan_only: 'ventilation', auto: 'auto', heat_cool: 'auto', off: 'arrêt' };
const EC_ACT = { heating: 'chauffe', cooling: 'froid', drying: 'déshumidif.', fan: 'ventilation', idle: 'en attente' };
const EC_HEAT = [[100, '#4CC38A'], [500, '#E8C547'], [1500, '#F2913B'], [Infinity, '#FF5A4E']];
// intégration d'origine de l'entité → libellé affiché « Mesure : … »
const EC_PROTO = {
  calc: ['Calcul', '#A3AEB8'], shelly: ['Shelly', '#5AA2FF'], zha: ['Zigbee ZHA', '#4CC38A'], mqtt: ['MQTT · Zigbee2MQTT', '#3CC4C4'],
  zwave_js: ['Z-Wave', '#A88BEA'], matter: ['Matter', '#E57BB2'], thread: ['Thread', '#E57BB2'], homekit_controller: ['HomeKit', '#E57BB2'],
  modbus: ['Modbus', '#A3AEB8'], template: ['Template', '#A3AEB8'], integration: ['Intégrale', '#A3AEB8'], group: ['Groupe', '#A3AEB8'],
  enphase_envoy: ['Enphase Envoy', '#F2A63B'], esphome: ['ESPHome', '#A3AEB8'], tplink: ['TP-Link', '#A3AEB8'], tuya: ['Tuya', '#A3AEB8'],
  refoss_rpc: ['Refoss', '#FF8A3D'], refoss: ['Refoss', '#FF8A3D'], gree: ['Gree', '#D2A86A'], zendure_ha: ['Zendure', '#7FD3F0']
};

function ecLire(hass, e) {
  const s = hass.states[e];
  if (!s) return { down: true, txt: ecT('introuvable') };
  const v = parseFloat(s.state);
  if (isNaN(v)) return { down: true, txt: s.state === 'unavailable' ? ecT('indisponible') : (s.state === 'unknown' ? ecT('inconnu') : s.state), s };
  const u = s.attributes.unit_of_measurement;
  return { v: u === 'kW' ? v * 1000 : (u === 'MW' ? v * 1e6 : v), s };
}

// ---- triphasé : charge de chaque phase et équilibrage ----
// déséquilibre = écart maximal d'une phase à la moyenne / moyenne (définition usuelle) ; faible charge = pas de verdict
const EC_PH_COUL = ['#FFB04A', '#4FD6E6', '#FF7C9E'];
const EC_PH_NIV = { ok: ['#4CC38A', 'bon'], warn: ['#F2A63B', 'moyen'], alert: ['#E2626B', 'mauvais'], low: ['#8FA3A0', 'faible charge'], down: ['#8FA3A0', 'indisponible'] };
// vals : charge de chaque phase (W ou A) ; est : estimation à partir des appareils rattachés (phase:)
function ecJuger(vals, amp, nd, est) {
  const ab = vals.map((v) => (v == null ? null : Math.abs(v)));
  const res = { vals, ab, amp, est: !!est, noms: Array.isArray(nd.phn) && nd.phn.length ? nd.phn : vals.map((_, i) => 'L' + (i + 1)), niveau: 'down', imb: null, imax: -1, part: 0 };
  if (ab.some((v) => v == null)) return res;
  const moy = ab.reduce((x, y) => x + y, 0) / ab.length, tot = moy * ab.length;
  let imax = 0; ab.forEach((v, i) => { if (v > ab[imax]) imax = i; });
  res.imax = imax; res.part = tot > 0 ? Math.round(ab[imax] / tot * 100) : 0;
  if (moy < (amp ? 0.7 : 150)) { res.niveau = 'low'; return res; }
  res.imb = Math.round(Math.max(...ab.map((v) => Math.abs(v - moy))) / moy * 100);
  const S = nd.phs || {}, warn = Number(S.warn) > 0 ? Number(S.warn) : 10, alert = Number(S.alert) > 0 ? Number(S.alert) : 25;
  res.niveau = res.imb < warn ? 'ok' : res.imb < alert ? 'warn' : 'alert';
  return res;
}
function ecPhases(hass, nd) {
  if (!Array.isArray(nd.ph) || nd.ph.length < 2) return null;
  const lus = nd.ph.map((e) => ecLire(hass, e));
  const u0 = (hass.states[nd.ph[0]] && hass.states[nd.ph[0]].attributes.unit_of_measurement) || '', amp = /^m?A$/.test(u0);
  return ecJuger(lus.map((x) => (x.down ? null : (x.s && x.s.attributes.unit_of_measurement === 'mA' ? x.v / 1000 : x.v))), amp, nd);
}
// phase d'un appareil : L1/L2/L3 (ou 1/2/3) → 0/1/2 ; tri = appareil triphasé, réparti sur les trois
function ecPhaseNorm(v) {
  if (v == null || v === '') return undefined;
  const s = String(v).trim().toLowerCase();
  if (['tri', 'all', '3p', 'l1l2l3', 'l1+l2+l3', 'triphase', 'triphasé', 'three-phase'].includes(s)) return 'tri';
  if (['unknown', 'inconnue', 'inconnu', '?', 'none'].includes(s)) return 'unk';
  const m = s.match(/^l?([123])$/); return m ? Number(m[1]) - 1 : undefined;
}
// répartition par phase des appareils rattachés : un nœud compte ce que ses enfants n'expliquent pas, sur sa phase
function ecRepartition(M) {
  const w = [0, 0, 0]; let ok = false, nr = 0;
  const ajoute = (p, x) => { if (!(x > 0)) return; if (p === undefined || p === 'unk') nr += x; else if (p === 'tri') w.forEach((_, i) => { w[i] += x / 3; }); else w[p] += x; };
  const rec = (n, h) => {
    const p = n.phOwn !== undefined ? n.phOwn : h;
    if (n.phOwn !== undefined && n.phOwn !== 'unk') ok = true;
    const ks = n.kids.filter((k) => !k.virt);
    if (ks.length) { const sk = ks.reduce((s, k) => s + (k.w || 0), 0); ajoute(p, Math.max(0, (n.w || 0) - sk)); ks.forEach((k) => rec(k, p)); }
    else ajoute(p, n.w || 0);
  };
  M.centre.kids.forEach((k) => { if (!k.virt) rec(k, undefined); });
  return ok ? { w, nr } : null;
}
const ecEsc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

// « allumé » pour une puissance estimée : on/off des interrupteurs et détecteurs, chauffe/froid des thermostats
function ecAllume(hass, e, k) {
  const s = hass.states[e];
  if (!s || s.state === 'unavailable' || s.state === 'unknown' || s.state === 'off') return false;
  if (k === 'clim') { const act = s.attributes.hvac_action; return act ? !['idle', 'off'].includes(act) : true; }
  return s.state === 'on';
}

function ecEvaluer(hass, nd) {
  const r = nd.e ? ecLire(hass, nd.e) : null;
  const down = (x) => ({ v: x.txt, s: 'down' });
  const sg = nd.inv ? -1 : 1;
  switch (nd.k) {
    case 'net': {
      const ph = ecPhases(hass, nd);
      if (r.down) return Object.assign(down(r), { ph });
      const v = r.v * sg;
      if (v > 5) return { v: ecT('import') + ' ' + ecFW(v), s: 'live', w: v, ph };
      if (v < -5) return { v: ecT('export') + ' ' + ecFW(-v), s: 'live', exp: true, w: -v, rev: true, ph };
      return { v: '0 W', s: 'idle', ph };
    }
    case 'prod': return r.down ? down(r) : { v: ecFW(r.v) + ecT(' produits'), s: r.v > 5 ? 'live' : 'idle', w: r.v, rev: true };
    case 'batt': {
      if (r.down) return down(r);
      const soc = Math.round(r.v) + ' %', pc = r.v;
      // réserve minimale (reserve: %) : la batterie ne descend pas plus bas
      const repos = nd.rsv != null && pc <= nd.rsv + 0.5 ? ecT(' · réserve atteinte') : ecT(' · au repos');
      if (!nd.pw) return { v: nd.rsv != null && pc <= nd.rsv + 0.5 ? soc + repos : soc, s: 'idle', soc: pc };
      const p = ecLire(hass, nd.pw);
      if (p.down) return { v: soc, s: 'idle', soc: pc };
      const v = p.v * sg;
      if (v < -20) return { v: soc + ecT(' · charge ') + ecFW(-v), s: 'live', w: -v, soc: pc };
      if (v > 20) return { v: soc + ecT(' · décharge ') + ecFW(v), s: 'live', w: v, rev: true, soc: pc };
      return { v: soc + repos, s: 'idle', soc: pc };
    }
    case 'sum': {
      const xs = (nd.es || []).map((e) => ecLire(hass, e)).filter((x) => !x.down);
      // appareils à puissance estimée (watts:) : comptés quand ils sont allumés
      const vs = (nd.vs || []).filter((x) => hass.states[x.e]);
      if (!xs.length && !vs.length) return (nd.es || []).length ? { v: ecT('indisponible'), s: 'down' } : { v: '—', s: 'idle' };
      const t = Math.max(0, xs.reduce((a, x) => a + x.v, 0) + vs.reduce((a, x) => a + (ecAllume(hass, x.e, x.k) ? x.w : 0), 0));
      return { v: ecFW(t), s: t > (nd.on || 5) ? 'live' : 'idle', w: t };
    }
    case 'rad': return r.down ? down(r) : { v: (r.v > (nd.on || 5) ? ecFW(r.v) : ecT('arrêt')) + ' · max ' + ecFW(nd.max), s: r.v > (nd.on || 5) ? 'live' : 'idle', w: r.v };
    case 'sw': {
      const s = hass.states[nd.e];
      if (!s || s.state === 'unavailable') return { v: ecT('indisponible'), s: 'down' };
      if (s.state !== 'on') return { v: ecT('arrêt'), s: 'idle' };
      return nd.watts ? { v: ecFW(nd.watts) + ecT(' · estimé'), s: 'live', w: nd.watts } : { v: ecT('en marche'), s: 'live' };
    }
    case 'temp': {
      if (r.down) return down(r);
      const l = nd.lw ? ecLire(hass, nd.lw) : null, chauffe = l && !l.down && l.v > 5;
      return { v: ecFN(r.v) + ' °C' + (chauffe ? ecT(' · chauffe') : ''), s: chauffe ? 'live' : 'idle' };
    }
    case 'pct': return r.down ? down(r) : (r.v > 0 ? { v: (nd.label ? nd.label + ' ' : '') + Math.round(r.v) + ' %', s: 'live' } : { v: ecT('en veille'), s: 'idle' });
    case 'clim': {
      const s = hass.states[nd.e];
      if (!s || s.state === 'unavailable' || s.state === 'unknown') return { v: ecT('indisponible'), s: 'down' };
      if (s.state === 'off') return { v: ecT('arrêt'), s: 'idle' };
      const a = s.attributes, act = a.hvac_action ? EC_ACT[a.hvac_action] : null;
      const cons = a.temperature != null ? ' · ' + ecFN(Number(a.temperature)) + ' °C' : '';
      const marche = ecAllume(hass, nd.e, 'clim');
      if (nd.watts && marche) return { v: ecFW(nd.watts) + ecT(' · estimé') + ' · ' + ecT(act || EC_CLIM[s.state] || s.state), s: 'live', w: nd.watts };
      return { v: ecT(act || EC_CLIM[s.state] || s.state) + cons, s: marche ? 'live' : 'idle' };
    }
    case 'txt': return { v: nd.v || '', s: 'idle' };
    default: {
      if (r.down) return down(r);
      const on = r.v > (nd.on || 5);
      return { v: ecFW(r.v), s: on ? 'live' : 'idle', w: r.v };
    }
  }
}

// interface attendue par le reste de la carte (même forme que l'ancien window.SchemaElectrique)
const EC = { evaluer: ecEvaluer, fW: ecFW, PROTO: EC_PROTO, heat: (w) => EC_HEAT.find(([m]) => w * 6000 / ecEch < m)[1] };

// ---- énergie par période (jour / mois / année) : statistiques long terme de HA ----
// compteur d'énergie d'un capteur de puissance : clé energy:, sinon le tableau Énergie de HA (stat_rate → stat_consumption),
// sinon un capteur d'énergie du même appareil dont l'identifiant ressemble le plus à celui de la puissance
const ecEstEnergie = (s) => !!s && (s.attributes.device_class === 'energy' || ['Wh', 'kWh', 'MWh'].includes(s.attributes.unit_of_measurement));
function ecCompteur(hass, P, e) {
  if (!e) return null;
  if (P && P.rate && P.rate[e]) return P.rate[e];
  const R = hass.entities || {}, x = R[e], dev = x && x.device_id;
  if (!dev) return null;
  const base = e.replace(/^[^.]+\./, '').replace(/_(power|puissance|w|active_power|current_consumption)$/i, '');
  let best = null, bs = -Infinity;
  Object.keys(R).forEach((id) => {
    if (id === e || R[id].device_id !== dev || !id.startsWith('sensor.')) return;
    const s = hass.states[id];
    // jamais l'énergie renvoyée / injectée / produite, ni un coût
    if (!ecEstEnergie(s) || /cost|compensation|return|export|inject|produc|feed/i.test(id)) return;
    const b = id.slice(7); let k = 0; while (k < b.length && k < base.length && b[k] === base[k]) k++;
    // un compteur cumulé plutôt qu'un compteur du jour / du mois
    if (/this_month|this_week|this_year|today|daily|month|week|year|_jour|_mois|_semaine|_annee/i.test(id)) k -= 30;
    if (s.attributes.state_class === 'total_increasing' || s.attributes.state_class === 'total') k += 2;
    if (k > bs) { bs = k; best = id; }
  });
  return best;
}
// prix d'une entité en €/kWh (une entité en c€/kWh ou ct/kWh est divisée par 100)
const ecPrixUnite = (s, v) => (/^\s*(c€|ct|cts|cent|c\s)/i.test((s && s.attributes.unit_of_measurement) || '') ? v / 100 : v);
// prix moyen d'une entité de tarif sur la période (moyenne de ses statistiques), sinon sa valeur actuelle
async function ecPrixEntite(hass, e, deb, finP) {
  const s = hass.states[e];
  let v = null;
  try {
    const r = await hass.callWS({ type: 'recorder/statistic_during_period', statistic_id: e, fixed_period: { start_time: deb.toISOString(), end_time: (finP || new Date()).toISOString() }, types: ['mean'] });
    if (r && r.mean != null && isFinite(r.mean)) v = r.mean;
  } catch (er) { v = null; }
  // sans statistiques (pas de state_class) : moyenne pondérée par le temps, tirée de l'historique
  if (v == null) {
    try {
      const fin = (finP || new Date()).getTime(), t0 = deb.getTime();
      const res = await hass.callWS({ type: 'history/history_during_period', start_time: deb.toISOString(), end_time: new Date(fin).toISOString(),
        entity_ids: [e], minimal_response: true, no_attributes: true, significant_changes_only: false });
      const pts = ((res && res[e]) || []).map((q) => [Math.max(t0, q.lu != null ? q.lu * 1000 : Date.parse(q.last_updated || q.last_changed)), parseFloat(q.s != null ? q.s : q.state)]);
      let som = 0, duree = 0;
      pts.forEach((p, i) => {
        const t1 = i + 1 < pts.length ? pts[i + 1][0] : fin;
        if (!isNaN(p[0]) && isFinite(p[1]) && t1 > p[0]) { som += p[1] * (t1 - p[0]); duree += t1 - p[0]; }
      });
      if (duree > 0) v = som / duree;
    } catch (er) { v = null; }
  }
  if (v == null && s && isFinite(parseFloat(s.state))) v = parseFloat(s.state);
  return v == null ? null : ecPrixUnite(s, v);
}
// lecture du tableau Énergie : correspondances puissance → énergie, sources, prix
async function ecPrefs(hass) {
  const P = { rate: {}, grid: { imp: [], exp: [], cost: [], prix: null, prixE: null }, solar: [], bdis: [], bchg: [], prev: [], gaz: [], eau: [] };
  let p;
  try { p = await hass.callWS({ type: 'energy/get_prefs' }); } catch (e) { return P; }
  ((p && p.device_consumption) || []).forEach((d) => { if (d.stat_rate && d.stat_consumption) P.rate[d.stat_rate] = d.stat_consumption; });
  ((p && p.energy_sources) || []).forEach((s) => {
    if (s.type === 'grid') {
      (s.flow_from || [s]).forEach((f) => {
        if (!f.stat_energy_from) return;
        P.grid.imp.push(f.stat_energy_from);
        const ce = f.stat_cost || (f.entity_energy_price || f.number_energy_price != null ? f.stat_energy_from + '_cost' : null);
        if (ce) P.grid.cost.push(ce);
        if (f.number_energy_price != null) P.grid.prix = Number(f.number_energy_price);
        if (f.entity_energy_price) P.grid.prixE = f.entity_energy_price;
      });
      (s.flow_to || (s.stat_energy_to ? [s] : [])).forEach((f) => { if (f.stat_energy_to) P.grid.exp.push(f.stat_energy_to); });
    } else if (s.type === 'solar' && s.stat_energy_from) {
      P.solar.push(s.stat_energy_from); if (s.stat_rate) P.rate[s.stat_rate] = s.stat_energy_from;
      (s.config_entry_solar_forecast || []).forEach((e) => { if (!P.prev.includes(e)) P.prev.push(e); });
    }
    else if (s.type === 'battery') { if (s.stat_energy_from) P.bdis.push(s.stat_energy_from); if (s.stat_energy_to) P.bchg.push(s.stat_energy_to); }
    else if ((s.type === 'gas' || s.type === 'water') && s.stat_energy_from) {
      const ce = s.stat_cost || (s.entity_energy_price || s.number_energy_price != null ? s.stat_energy_from + '_cost' : null);
      P[s.type === 'gas' ? 'gaz' : 'eau'].push({ id: s.stat_energy_from, cout: ce });
    }
  });
  return P;
}
const EC_PER = { day: 'day', month: 'month', year: 'year' };
const EC_PER_LIB = { day: 'Aujourd’hui', month: 'Ce mois-ci', year: 'Cette année' };
// début de la période (minuit, 1er du mois, 1er janvier) qui contient ref (par défaut maintenant), ou since: s'il est plus récent
function ecDebut(per, since, ref) {
  const n = ref || new Date();
  let d = per === 'day' ? new Date(n.getFullYear(), n.getMonth(), n.getDate()) : per === 'month' ? new Date(n.getFullYear(), n.getMonth(), 1) : new Date(n.getFullYear(), 0, 1);
  const s = since ? new Date(since) : null;
  if (s && !isNaN(s) && s > d && s < n) d = s;
  return d;
}
// fin de la période qui contient ref : début de la suivante, ou maintenant pour la période en cours
function ecFinP(per, ref) {
  const n = new Date();
  if (!ref) return n;
  const f = per === 'day' ? new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + 1) : per === 'month' ? new Date(ref.getFullYear(), ref.getMonth() + 1, 1) : new Date(ref.getFullYear() + 1, 0, 1);
  return f < n ? f : n;
}
// libellé de la période : « Aujourd'hui »… pour la période en cours, sinon la date
function ecLibP(per, ref) {
  if (!ref) return ecT(EC_PER_LIB[per]);
  const L = EC_LOC[ecLang];
  if (per === 'day') {
    const hier = new Date(); hier.setDate(hier.getDate() - 1);
    if (ref.toDateString() === hier.toDateString()) return ecT('Hier');
    return ref.toLocaleDateString(L, { weekday: 'short', day: 'numeric', month: 'short', year: ref.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }
  return per === 'month' ? ref.toLocaleDateString(L, { month: 'long', year: 'numeric' }) : String(ref.getFullYear());
}
// gaz et eau : nom, icône, couleur ; unités de volume reconnues
const EC_GE = { gaz: ['Gaz', 'mdi:fire', '#FF8A4C'], eau: ['Eau', 'mdi:water', '#4FC3F7'] };
const EC_VOL = ['m³', 'L', 'mL', 'ft³', 'gal', 'CCF', 'MCF'];
// unité de chaque compteur : les compteurs de même nature (volume ou énergie) sont lus dans l'unité du premier, pour s'additionner
function ecUnitesGE(hass, L, k) {
  const U = {};
  const m = L.map((x) => {
    const s = hass.states[x.id], u0 = (s && s.attributes.unit_of_measurement) || (k === 'gaz' ? 'm³' : 'L'), cl = EC_VOL.includes(u0) ? 'volume' : 'energy';
    if (!U[cl]) U[cl] = u0;
    return { id: x.id, cout: x.cout, u: U[cl], cl, nom: (s && s.attributes.friendly_name) || x.id };
  });
  return { m, U };
}
// quantité de gaz / d'eau : l'eau en m³ sous 1 m³ passe en litres
function ecFGE(v, u, k) {
  if (v == null) return '—';
  if (k === 'eau' && u === 'm³' && v < 1) { v *= 1000; u = 'L'; }
  return ecVirg(v >= 100 ? String(Math.round(v)) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + ' ' + u;
}
// variation des statistiques sur la période (kWh pour l'énergie, monnaie pour un coût ; null si inconnue).
// Additionnée heure par heure (vue Jour) ou jour par jour : un saut de compteur absurde (remise à zéro, valeur aberrante)
// est ignoré au lieu de fausser tout le total ; la fin de l'heure en cours vient des statistiques courtes.
const EC_SAUT = { hour: 30, day: 400 };
async function ecVariations(hass, ids, per, since, libre, ref, U) {
  U = U || { energy: 'kWh' };
  const V = {};
  if (!ids.length) return V;
  const deb = ecDebut(per, since, ref), pas = per === 'day' ? 'hour' : 'day', cap = libre ? Infinity : EC_SAUT[pas];
  // période passée (ref) : jusqu'à sa fin, sans la fin d'heure en cours
  const h0 = ref ? ecFinP(per, ref) : new Date(); if (!ref) h0.setMinutes(0, 0, 0);
  let rows = {};
  try { rows = await hass.callWS({ type: 'recorder/statistics_during_period', start_time: deb.toISOString(), end_time: h0.toISOString(), statistic_ids: ids, period: pas, types: ['change'], units: U }) || {}; } catch (e) { rows = {}; }
  await Promise.all(ids.map(async (id) => {
    let t = 0, ok = false;
    (rows[id] || []).forEach((q) => { if (q.change == null) return; ok = true; if (q.change >= 0 && q.change <= cap) t += q.change; });
    if (ref) { V[id] = ok ? t : null; return; }
    try {
      const r = await hass.callWS({ type: 'recorder/statistic_during_period', statistic_id: id, fixed_period: { start_time: (h0 > deb ? h0 : deb).toISOString(), end_time: new Date().toISOString() }, types: ['change'], units: U });
      if (r && r.change != null) { ok = true; if (r.change >= 0 && (libre || r.change <= EC_SAUT.hour)) t += r.change; }
    } catch (e) { /* statistique absente */ }
    V[id] = ok ? t : null;
  }));
  return V;
}

// ---- modèle : construit depuis la config de la carte ----
const EC_TYPES = { power: 'w', group: 'w', switch: 'sw', climate: 'clim', temperature: 'temp', percent: 'pct', text: 'txt' };
const EC_TYPES_ED = [['power', 'Mesure en watts'], ['group', 'Groupe (somme des enfants)'], ['switch', 'Interrupteur'], ['climate', 'Climatisation / thermostat'],
  ['temperature', 'Température'], ['percent', 'Pourcentage'], ['text', 'Texte fixe']];
const EC_ICO = { w: 'mdi:flash', sw: 'mdi:toggle-switch-outline', clim: 'mdi:thermostat', temp: 'mdi:thermometer', pct: 'mdi:percent', txt: 'mdi:information-outline', sum: 'mdi:sitemap-outline' };

function ecValider(cfg) {
  if (!cfg || !Array.isArray(cfg.nodes) || !cfg.nodes.length) throw new Error('energy-constellation-card: ' + ecT('il faut au moins un élément dans « nodes ».'));
  const voir = (l, ch) => l.forEach((d, i) => {
    if (!d || typeof d !== 'object' || !d.name) throw new Error('energy-constellation-card: ' + ecT('{a} doit avoir un « name ».', { a: ch + '[' + i + ']' }));
    if (d.type && !EC_TYPES[d.type]) throw new Error('energy-constellation-card: ' + ecT('type inconnu « {a} » ({b}).', { a: d.type, b: d.name }));
    if (d.children) { if (!Array.isArray(d.children)) throw new Error('energy-constellation-card: ' + ecT('« children » de {a} doit être une liste.', { a: d.name })); voir(d.children, d.name + '.children'); }
  });
  voir(cfg.nodes, 'nodes');
  Object.keys(cfg.sources || {}).forEach((k) => {
    const c = cfg.sources[k] && cfg.sources[k].children;
    if (c === undefined) return;
    if (!Array.isArray(c)) throw new Error('energy-constellation-card: ' + ecT('« children » de {a} doit être une liste.', { a: 'sources.' + k }));
    voir(c, 'sources.' + k + '.children');
  });
}

// config propre pour l'enregistrement : sans champs vides, type en premier
function ecNettoyer(cfg) {
  const net = (v) => {
    if (Array.isArray(v)) return v.map(net).filter((x) => x !== undefined);
    if (v && typeof v === 'object') {
      const o = {};
      Object.keys(v).forEach((k) => {
        if (k === 'type' && v[k] === 'power') return;   // type par défaut : inutile dans le YAML
        const x = net(v[k]); if (x === undefined || (Array.isArray(x) && !x.length)) return; o[k] = x;
      });
      return Object.keys(o).length ? o : undefined;
    }
    if (v === '' || v === null || v === undefined || (typeof v === 'number' && isNaN(v))) return undefined;
    return v;
  };
  const c = net(cfg) || {};
  const S = c.sources || {};
  Object.keys(S).forEach((k) => { if (!S[k].entity) delete S[k]; });
  if (c.sources && !Object.keys(c.sources).length) delete c.sources;
  const { type, ...reste } = c;
  return Object.assign({ type: type || 'custom:energy-constellation-card' }, reste);
}

function ecYaml(v, ind = '') {
  const sc = (x) => {
    if (typeof x === 'number' || typeof x === 'boolean') return String(x);
    const s = String(x);
    return /^[A-Za-z_][\w./ -]*$/.test(s) && !/^(true|false|null|yes|no|on|off|y|n|~)$/i.test(s) && s.trim() === s ? s : JSON.stringify(s);
  };
  if (Array.isArray(v)) {
    return v.map((x) => (x && typeof x === 'object' ? ind + '- ' + ecYaml(x, ind + '  ').slice(ind.length + 2) : ind + '- ' + sc(x))).join('\n');
  }
  return Object.keys(v).map((k) => {
    const x = v[k];
    if (x && typeof x === 'object') return Array.isArray(x) && !x.length ? ind + k + ': []' : ind + k + ':\n' + ecYaml(x, ind + '  ');
    return ind + k + ': ' + sc(x);
  }).join('\n');
}

const ecSansAccent = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// filtres de la recherche d'entités, selon ce qu'on attend
const EC_FILTRES = {
  power: (s) => ['W', 'kW'].includes(s.attributes.unit_of_measurement) || s.attributes.device_class === 'power',
  switch: (s) => /^(switch|input_boolean|light|fan|binary_sensor)\./.test(s.entity_id),
  control: (s) => /^(switch|input_boolean|light|fan|climate|humidifier|water_heater|media_player)\./.test(s.entity_id),
  climate: (s) => /^(climate|water_heater)\./.test(s.entity_id),
  temperature: (s) => s.attributes.device_class === 'temperature' || s.attributes.unit_of_measurement === '°C',
  percent: (s) => s.attributes.unit_of_measurement === '%',
  phase: (s) => ['W', 'kW', 'A', 'mA'].includes(s.attributes.unit_of_measurement) || ['power', 'current'].includes(s.attributes.device_class),
  energy: ecEstEnergie,
  price: (s) => /\/\s*(kWh|MWh|Wh)$/.test(s.attributes.unit_of_measurement || '') || s.attributes.device_class === 'monetary'
};
// alerte (alert: seuil en W, alert_for: minutes au-dessus avant d'alerter)
// orbe de tête : la maison, ou la source dont dépend un enfant de source
const ecRacine = (n) => { let p = n; while (p.par) p = p.par; return p; };
const ecAlerte = (d) => (d && Number(d.alert) > 0 ? { w: Number(d.alert), min: Number(d.alert_for) > 0 ? Number(d.alert_for) : 0 } : undefined);

// edit : mode édition (sources absentes dessinées en fantômes à configurer).
// Chaque noeud garde d (son objet de config) et list (le tableau qui le contient), pour l'éditeur.
// prise connectée : l'interrupteur (switch, sinon light) du même appareil que le capteur de puissance, hors réglages (LED, verrouillage…)
function ecPrise(hass, e) {
  const E = hass && hass.entities, dv = E && e && E[e] && E[e].device_id;
  if (!dv) return null;
  const c = Object.keys(E).filter((id) => E[id].device_id === dv && /^(switch|light)\./.test(id) && !E[id].hidden && !E[id].entity_category);
  return c.find((id) => id.startsWith('switch.')) || c[0] || null;
}
function ceModele(cfg, hass, edit) {
  const aPhase = (l) => (l || []).some((d) => (d.phase != null && d.phase !== '') || aPhase(d.children));
  const g0 = (cfg.sources || {}).grid || {};
  const tri = cfg.supply === 'three' || (cfg.supply !== 'single' && ((Array.isArray(g0.phases) && g0.phases.some(Boolean)) || aPhase(cfg.nodes)));
  const plat = (e) => { const x = hass.entities && hass.entities[e]; const p = x && x.platform; if (p && !EC_PROTO[p]) EC_PROTO[p] = [p, '#A3AEB8']; return p || 'calc'; };
  const icone = (e, k) => { const s = e && hass.states[e]; return (s && s.attributes.icon) || EC_ICO[k] || 'mdi:flash'; };
  const mesures = (n) => n.kids.flatMap((c) => (c.k === 'sum' ? c.es : c.e && (c.k === 'w' || c.k === 'rad') ? [c.e] : []));
  // puissances estimées (watts:) des interrupteurs / thermostats, ajoutées aux sommes des groupes
  const estimees = (n) => n.kids.flatMap((c) => (c.k === 'sum' ? c.vs || [] : c.e && c.watts && (c.k === 'sw' || c.k === 'clim') ? [{ e: c.e, w: c.watts, k: c.k }] : []));
  const build = (d, par, dep, hue, list) => {
    let k = EC_TYPES[d.type || 'power'] || 'w';
    if (k === 'w' && d.max) k = 'rad';
    const n = { name: String(d.name), e: d.entity, inf: d.info, k, ctl: d.control === true ? ((k === 'sw' || k === 'clim') && d.entity && !/^binary_sensor\./.test(d.entity) ? d.entity : k === 'w' ? ecPrise(hass, d.entity || (d.entities || [])[0]) : null) : (typeof d.control === 'string' && d.control ? d.control : null), cfm: d.confirm === true, note: d.note, on: Number(d.threshold) > 0 ? Number(d.threshold) : par && par.on, max: d.max, lw: d.power, label: d.label, v: d.value, orb: EC_ORB.includes(d.orb) ? d.orb : undefined, img: d.image, pw0: 0, par, dep, hue, d, list };
    n.path = (par && par.path ? par.path + '/' : '') + n.name; n.en = d.energy; n.alr = ecAlerte(d);
    if (Number(d.watts) > 0) n.watts = Number(d.watts);
    n.phOwn = tri ? ecPhaseNorm(d.phase) : undefined; n.phi = n.phOwn === 'unk' ? undefined : n.phOwn !== undefined ? n.phOwn : par && par.phi;
    n.kids = (d.children || []).map((c) => build(c, n, dep + 1, hue, d.children));
    if (d.entities) { n.k = 'sum'; n.es = [].concat(d.entities).filter(Boolean); n.e = undefined; }
    else if (!d.entity && k === 'w') { n.k = 'sum'; n.es = mesures(n); n.vs = estimees(n); }
    n.p = n.k === 'sum' ? 'calc' : plat(n.e);
    n.icon = d.icon || icone(n.e, n.k);
    n.kind = dep === 1 || n.kids.length ? 'hub' : 'leaf';
    return n;
  };
  const h = cfg.home || {};
  const centre = { inf: h.info, name: h.name || ecT('Maison'), titre: h.name || ecT('Maison'), icon: h.icon || 'mdi:home-lightning-bolt', note: h.note, orb: EC_ORB.includes(h.orb) ? h.orb : undefined, img: h.image, pw0: 0, par: null, dep: 0, hue: CE_CENTRE, kind: 'centre', d: h, path: '', en: h.energy, alr: ecAlerte(h) };
  centre.kids = (cfg.nodes || []).map((d, i) => build(d, centre, 1, /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : CE_PALETTE[i % CE_PALETTE.length], cfg.nodes));
  if (h.entity) { centre.e = h.entity; centre.k = 'w'; centre.p = plat(h.entity); } else { centre.k = 'sum'; centre.es = mesures(centre); centre.vs = estimees(centre); centre.p = 'calc'; }
  const src = [], S = cfg.sources || {};
  const mk = (slot, nom, ico, k, hue0, deg) => {
    // color : couleur de la source (import, production, décharge) ; color_export / color_charge : l'autre sens
    const hx = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : null), d = S[slot];
    const hue = (d && hx(d.color)) || hue0, hue2 = (d && hx(slot === 'grid' ? d.color_export : slot === 'battery' ? d.color_charge : null)) || (slot === 'grid' ? CE_EXPORT : hue);
    const base = { pw0: 0, par: null, dep: 0, hue, hue0: hue, hue2, kind: 'source', kids: [], ang: deg * Math.PI / 180, slot, k };
    if (d && d.entity) {
      const s = Object.assign(base, { inf: d.info, dc: slot === 'battery' && d.coupling === 'dc', rsv: slot === 'battery' && Number(d.reserve) > 0 ? Number(d.reserve) : null, noexp: slot === 'solar' && d.no_export === true, s2b: slot === 'battery' && d.coupling === 'dc' ? d.solar_to_battery : undefined, name: d.name || ecT(nom), icon: d.icon || ico, e: d.entity, pw: d.power, inv: !!d.invert, ph: tri && Array.isArray(d.phases) ? d.phases.filter(Boolean) : undefined, phn: d.phase_names, phs: d.imbalance, note: d.note, orb: EC_ORB.includes(d.orb) ? d.orb : undefined, img: d.image, p: plat(d.entity), d, path: 'src:' + slot, en: d.energy, en2: d.energy_return || d.energy_charge, alr: slot === 'grid' ? ecAlerte(d) : undefined });
      // enfants d'une source (champs PV, batteries…) : petites orbes au-delà de la source, l'énergie remonte vers elle
      if (Array.isArray(d.children)) s.kids = d.children.map((c) => { const k = build(c, s, 2, hue, d.children); k.kind = k.kids.length ? 'hub' : 'leaf'; return k; });
      src.push(s);
    } else if (edit) src.push(Object.assign(base, { name: ecT(nom), icon: ico, ghost: true, p: 'calc', d: d || {} }));
  };
  mk('grid', 'Réseau', 'mdi:transmission-tower', 'net', CE_LINKY, -90);
  mk('solar', 'Solaire', 'mdi:solar-power-variant', 'prod', CE_SOLAIRE, -136);
  mk('battery', 'Batterie', 'mdi:home-battery', 'batt', CE_BATT, -44);
  // part non mesurée (unmeasured: true) : une orbe « Autres » sous chaque nœud mesuré qui a des enfants,
  // et sous la maison si elle est mesurée ou si un réseau est configuré (bilan des sources)
  if (cfg.unmeasured) {
    const autres = (n) => {
      n.kids.forEach(autres);
      const mesure = n.kind === 'centre' ? (n.k !== 'sum' || src.some((s) => s.k === 'net')) : ['w', 'rad'].includes(n.k);
      // seulement si des enfants mesurent une puissance (sinon « Autres » vaudrait tout le parent : ballon et sa sonde, PAC et ses thermostats…)
      if (!mesure || !n.kids.some((k) => ['w', 'rad', 'sum'].includes(k.k) || k.watts)) return;
      n.kids.push({ name: ecT('Autres'), virt: true, k: 'other', kind: n.dep === 0 ? 'hub' : 'leaf', kids: [], par: n, dep: n.dep + 1, hue: '#9AA7B0', icon: 'mdi:help-circle-outline',
        p: 'calc', pw0: 0, path: (n.path ? n.path + '/' : '') + '\u0000autres', phi: n.phi, note: ecT('Consommation que les appareils mesurés n’expliquent pas.') });
    };
    autres(centre);
  }
  const all = [centre];
  const walk = (n) => n.kids.forEach((c) => { all.push(c); walk(c); });
  walk(centre);
  const sk = [];
  src.forEach((s) => s.kids.forEach((c) => { const w = (n) => { n.sk = true; sk.push(n); n.kids.forEach(w); }; w(c); }));
  const tous = all.concat(src, sk);
  tous.forEach((n, i) => { n.seed = i * 1.37; });
  // ordre de dessin : feuilles, petits noeuds, départs, sources, centre
  const rang = (n) => (n.kind === 'centre' ? 9 : n.kind === 'source' ? 8 : n.dep === 1 ? 7 : n.kids.length ? 6 - n.dep * 0.1 : 1);
  return { centre, src, all: tous, ordre: tous.slice().sort((a, b) => rang(a) - rang(b)), tri };
}

// ---- disposition radiale (monde) : ellipse aplatie, départs en éventail sous les sources ----
const CE_KX = 1.32, CE_KY = 0.8, CE_RAY = [0, 250, 455, 630, 780];

// ---- thèmes : fond, couleurs (centre, sources, palette des circuits), teintes du dessin et effets ----
// ink / link / star / orbit : « r,g,b » ; fx : étoiles, halos, particules, couronnes, faisceaux lumineux
const EC_FX_TOUT = { stars: true, glow: true, particles: true, spikes: true, beams: true };
const EC_FX_RIEN = { stars: false, glow: false, particles: false, spikes: false, beams: false };
const EC_THEMES = {
  cosmos: { nom: 'Cosmos', bg: 'radial-gradient(ellipse 75% 65% at 50% 40%,#23443f 0%,#15302f 34%,#0c1819 66%,#060a0b 100%)',
    ink: '255,255,255', link: '200,228,220', star: '190,240,225', orbit: '150,225,210', centre: '#E9C27A', grid: '#7DB0FF', solar: '#FFB04A', batt: '#5EE6B5',
    palette: ['#F3D36B', '#4FD6E6', '#FF7C9E', '#A88BFF', '#7FE0B0', '#FFB04A', '#5EA8FF', '#FF9F6B'], fx: EC_FX_TOUT, vig: true, gold: '#E9C27A', teal: '#4FE0C8' },
  minimal: { nom: 'Sobre', bg: 'var(--ha-card-background,var(--card-background-color,#1c1f22))', inkHA: true,
    ink: '255,255,255', link: '160,175,185', star: '0,0,0', orbit: '150,165,175', centre: '#E9C27A', grid: '#7DB0FF', solar: '#FFB04A', batt: '#5EE6B5',
    palette: ['#F3D36B', '#4FD6E6', '#FF7C9E', '#A88BFF', '#7FE0B0', '#FFB04A', '#5EA8FF', '#FF9F6B'], fx: EC_FX_RIEN, vig: false, gold: '#E9C27A', teal: '#4FE0C8' },
  nebula: { nom: 'Nébuleuse', bg: 'radial-gradient(ellipse 75% 65% at 50% 40%,#3a1f4f 0%,#24123a 35%,#120a22 68%,#07040e 100%)',
    ink: '255,255,255', link: '225,200,240', star: '255,190,230', orbit: '220,170,240', centre: '#FFD38A', grid: '#8FA8FF', solar: '#FF9E6B', batt: '#7EF0D0',
    palette: ['#FF8AD8', '#B18CFF', '#7FB2FF', '#FFC07A', '#7EF0D0', '#FF7C9E', '#D7A6FF', '#9EE6FF'], fx: EC_FX_TOUT, vig: true, gold: '#F3B8FF', teal: '#C79BFF' },
  aurora: { nom: 'Aurore boréale', bg: 'radial-gradient(ellipse 55% 30% at 28% 12%,rgba(60,255,170,.20),transparent 70%),radial-gradient(ellipse 45% 28% at 74% 8%,rgba(80,160,255,.18),transparent 70%),linear-gradient(180deg,#07241f 0%,#0a1a2e 45%,#050b14 100%)',
    ink: '255,255,255', link: '190,240,225', star: '200,255,235', orbit: '120,240,200', centre: '#C8FFE8', grid: '#6FB7FF', solar: '#FFD36B', batt: '#5CFFB0',
    palette: ['#5CFFB0', '#6FD8FF', '#B98CFF', '#FFE27A', '#FF8FB1', '#7AFFE4', '#8FB4FF', '#C6FF7A'], fx: EC_FX_TOUT, vig: true, gold: '#8CFFD0', teal: '#6FD8FF' },
  ember: { nom: 'Braise', bg: 'radial-gradient(ellipse 75% 65% at 50% 45%,#3d1c10 0%,#2a120a 35%,#160805 68%,#080302 100%)',
    ink: '255,245,235', link: '240,205,180', star: '255,180,120', orbit: '255,150,90', centre: '#FFC861', grid: '#FFB38A', solar: '#FFD25A', batt: '#9BE07A',
    palette: ['#FF6B3D', '#FFB13D', '#FF3D5E', '#FFD86B', '#E8875A', '#FF9A8A', '#F2C14E', '#C9503B'], fx: EC_FX_TOUT, vig: true, gold: '#FFB061', teal: '#FF8A5C' },
  ocean: { nom: 'Océan', bg: 'radial-gradient(ellipse 75% 65% at 50% 35%,#0f3a5c 0%,#0a2742 35%,#061628 68%,#020a14 100%)',
    ink: '240,250,255', link: '180,220,245', star: '170,230,255', orbit: '120,200,255', centre: '#E8F6FF', grid: '#9FB8FF', solar: '#FFC46B', batt: '#3EF0C8',
    palette: ['#3EC8FF', '#3EF0C8', '#7F9CFF', '#9AF0FF', '#5E8BFF', '#B5FFF0', '#4FD6E6', '#2FA8FF'], fx: EC_FX_TOUT, vig: true, gold: '#9BE7FF', teal: '#3EF0C8' },
  neon: { nom: 'Néon', bg: 'radial-gradient(ellipse 80% 70% at 50% 45%,#2a0f45 0%,#170828 40%,#0a0414 70%,#030106 100%)',
    ink: '255,255,255', link: '255,130,235', star: '255,150,240', orbit: '0,240,255', centre: '#FFE14D', grid: '#00E5FF', solar: '#FFB800', batt: '#39FF14',
    palette: ['#FF2BD6', '#00E5FF', '#FFE14D', '#9D4DFF', '#39FF14', '#FF6B2B', '#2BFFD6', '#FF4D6D'], fx: EC_FX_TOUT, vig: true, gold: '#FF2BD6', teal: '#00E5FF' },
  artdeco: { nom: 'Art déco', bg: 'radial-gradient(ellipse 75% 65% at 50% 40%,#1d1a14 0%,#12100c 45%,#080706 100%)',
    ink: '250,240,220', link: '220,200,160', star: '230,200,140', orbit: '200,170,110', centre: '#E8C77A', grid: '#D8D2C4', solar: '#F2B544', batt: '#B8D8B0',
    palette: ['#E8C77A', '#C9A55A', '#F3E3B5', '#B08A4A', '#D9B96E', '#A58E62', '#F0D8A0', '#8E7342'], fx: EC_FX_TOUT, vig: true, gold: '#E8C77A', teal: '#CDB27A' },
  blueprint: { nom: 'Plan d’architecte', bg: 'linear-gradient(rgba(255,255,255,.07) 1px,transparent 1px) 0 0/32px 32px,linear-gradient(90deg,rgba(255,255,255,.07) 1px,transparent 1px) 0 0/32px 32px,radial-gradient(ellipse at 50% 45%,#1a4a82 0%,#123a6b 55%,#0c2a50 100%)',
    ink: '255,255,255', link: '220,235,255', star: '0,0,0', orbit: '220,235,255', centre: '#EAF3FF', grid: '#BFD9FF', solar: '#FFD27A', batt: '#A8F0D0',
    palette: ['#FFFFFF', '#BFD9FF', '#FFD27A', '#A8F0D0', '#FFB3B3', '#D6C2FF', '#9EE7FF', '#F5F5A0'], fx: { stars: false, glow: false, particles: true, spikes: false, beams: false }, vig: false, gold: '#FFFFFF', teal: '#BFD9FF' },
  arctic: { nom: 'Arctique (clair)', bg: 'radial-gradient(ellipse 75% 65% at 50% 40%,#ffffff 0%,#eef4fa 45%,#d9e4ee 100%)', clair: true,
    ink: '30,45,60', link: '70,100,130', star: '0,0,0', orbit: '90,120,150', centre: '#E0A63A', grid: '#3A7BD5', solar: '#F08C1A', batt: '#1FAE7A',
    palette: ['#E0A63A', '#1FA4C9', '#E0507A', '#7A5CE0', '#2FB585', '#F07A2A', '#3A7BD5', '#C94FB0'], fx: EC_FX_RIEN, vig: false, gold: '#C98A1E', teal: '#1F8FB0' }
};
// thème actif (global, comme la langue) : réappliqué par la carte avant de dessiner ou de construire
let ecTh = EC_THEMES.cosmos;
function ecTheme(id) {
  ecTh = EC_THEMES[id] || EC_THEMES.cosmos;
  CE_CENTRE = ecTh.centre; CE_LINKY = ecTh.grid; CE_SOLAIRE = ecTh.solar; CE_BATT = ecTh.batt; CE_PALETTE = ecTh.palette;
  return ecTh;
}

// ---- contenu des orbes : icônes MDI (chemin SVG lu sur un ha-icon caché) et images (SVG/PNG) mises en cache ----
const EC_ORB = ['none', 'icon', 'image', 'power', 'name', 'percent', 'info'];
const EC_ICO_CACHE = new Map(), EC_IMG_CACHE = new Map();
function ecIcone(nom) {
  if (!nom) return null;
  const e = EC_ICO_CACHE.get(nom);
  if (e) return e.p;
  if (!customElements.get('ha-icon')) return null;           // HA pas encore prêt : on réessaiera
  const ent = { p: null }; EC_ICO_CACHE.set(nom, ent);
  let box = document.getElementById('ec-icones');
  if (!box) { box = document.createElement('div'); box.id = 'ec-icones'; box.style.cssText = 'position:fixed;left:-9999px;top:0;width:24px;height:24px;overflow:hidden;pointer-events:none'; document.body.append(box); }
  const el = document.createElement('ha-icon'); el.setAttribute('icon', nom); box.append(el);
  let essais = 0;
  const lire = () => {
    const sv = el.shadowRoot && el.shadowRoot.querySelector('ha-svg-icon');
    let d = sv && (sv.path || (sv.shadowRoot && sv.shadowRoot.querySelector('path') && sv.shadowRoot.querySelector('path').getAttribute('d')));
    if (!d) { const p = el.querySelector('path'); d = p && p.getAttribute('d'); }
    if (d) { ent.p = new Path2D(d); el.remove(); } else if (essais++ < 40) setTimeout(lire, 150); else el.remove();
  };
  setTimeout(lire, 30);
  return null;
}
function ecImage(url) {
  if (!url) return null;
  let e = EC_IMG_CACHE.get(url);
  if (!e) { e = { im: new Image(), ok: false }; e.im.onload = () => { e.ok = e.im.naturalWidth > 0; }; e.im.src = url; EC_IMG_CACHE.set(url, e); }
  return e.ok ? e.im : null;
}

// apparence (appearance:) : largeur de l'ellipse, épaisseur des traits, visibilité des éléments éteints, thème
function ecApparence(cfg) {
  const a = (cfg && cfg.appearance) || {};
  const num = (v, d, lo, hi) => (v !== '' && v != null && Number.isFinite(Number(v)) ? ceClamp(Number(v), lo, hi) : d);
  return {
    stretch: a.stretch === undefined || a.stretch === 'auto' ? 'auto' : num(a.stretch, CE_KX, 0.9, 2.8),
    lines: num(a.lines, 1, 0.5, 3), idle: num(a.idle, 0, 0, 1), hideIdle: a.hide_idle === true, theme: EC_THEMES[a.theme] ? a.theme : 'cosmos',
    orb: EC_ORB.includes(a.orb) ? a.orb : 'none', orbScale: num(a.orb_scale, 1, 0.6, 2.5),
    labels: ['all', 'name', 'none'].includes(a.labels) ? a.labels : 'all',
    homeColor: a.home_color === 'sources' ? 'sources' : 'theme',
    // fond personnalisé : couleur unie ou image (background_dim : 0 à 0.9, assombrissement de l'image)
    bgColor: /^#[0-9a-f]{6}$/i.test(a.background_color || '') ? a.background_color : null,
    bgImage: typeof a.background_image === 'string' && a.background_image.trim() ? a.background_image.trim() : null,
    bgDim: num(a.background_dim, 0.35, 0, 0.9)
  };
}

// kx : étirement horizontal de l'ellipse (1.32 = rendu d'origine ; « auto » l'adapte à la largeur, voir _etirer)
function ceDisposer(M, kx = CE_KX, brut) {
  M.kx = kx;
  const poids = (n) => (n.kids.length ? n.kids.reduce((a, c) => a + poids(c), 0) : 1);
  const pose = (n, r) => { n.wx = Math.cos(n.ang) * r * kx; n.wy = Math.sin(n.ang) * r * CE_KY; };
  const ray = (d) => (CE_RAY[d] !== undefined ? CE_RAY[d] : 780 + (d - 4) * 140);
  const placer = (n, a0, a1) => {
    n.ang = (a0 + a1) / 2;
    pose(n, ray(n.dep));
    if (!n.kids.length) return;
    const ws = n.kids.map((c) => (n.dep === 0 ? Math.max(4, poids(c)) : poids(c)));
    const tot = ws.reduce((a, b) => a + b, 0);
    let a = a0;
    n.kids.forEach((c, i) => { const da = (a1 - a0) * ws[i] / tot; placer(c, a, a + da); a += da; });
    // feuilles nombreuses : une sur deux décalée vers l'extérieur, pour aérer
    const fl = n.kids.filter((c) => !c.kids.length && c.dep > 1);
    if (fl.length >= 4) fl.forEach((c, i) => { if (i % 2) pose(c, ray(c.dep) + 64); });
  };
  const deg = Math.PI / 180;
  M.centre.wx = 0; M.centre.wy = 0;
  placer(M.centre, 208 * deg, -28 * deg);
  M.centre.wx = 0; M.centre.wy = 0;
  M.src.forEach((n) => pose(n, 345));
  // enfants des sources : en éventail au-delà de la source, dans sa direction
  const placerS = (n, a0, a1) => {
    n.ang = (a0 + a1) / 2; pose(n, 345 + 165 * (n.dep - 1));
    if (!n.kids.length) return;
    const ws = n.kids.map(poids), tot = ws.reduce((a, b) => a + b, 0);
    let a = a0;
    n.kids.forEach((c, i) => { const da = (a1 - a0) * ws[i] / tot; placerS(c, a, a + da); a += da; });
  };
  M.src.forEach((s) => {
    if (!s.kids.length) return;
    const ouv = Math.min(80, 17 * poids(s)) * deg, a0 = s.ang - ouv / 2, tot = s.kids.reduce((a, c) => a + poids(c), 0);
    let a = a0;
    s.kids.forEach((c) => { const da = ouv * poids(c) / tot; placerS(c, a, a + da); a += da; });
  });
  // positions choisies à la souris (offset: [dx, dy], dx à l'échelle de l'étirement) : l'orbe emmène ses enfants
  const decaler = (n, ox, oy) => {
    const o = !n.virt && n.d && Array.isArray(n.d.offset) ? n.d.offset : null;
    if (o) { ox += (Number(o[0]) || 0) * kx; oy += Number(o[1]) || 0; }
    n.wx += ox; n.wy += oy;
    n.kids.forEach((k) => decaler(k, ox, oy));
  };
  if (!brut) M.centre.kids.forEach((k) => decaler(k, 0, 0));
  if (!brut) M.src.forEach((s) => decaler(s, 0, 0));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  M.all.forEach((n) => { x0 = Math.min(x0, n.wx); x1 = Math.max(x1, n.wx); y0 = Math.min(y0, n.wy); y1 = Math.max(y1, n.wy); });
  M.bornes = { x0: x0 - 150, x1: x1 + 150, y0: y0 - 60, y1: y1 + 70 };
}

const CE_CSS = `
:host{display:block;height:calc(100vh - var(--header-height,56px));
  --ink:#E6EEEC;--muted:#8FA3A0;--gold:#E9C27A;--teal:#4FE0C8;--line:rgba(140,220,205,.16)}
/* plein écran pendant l'édition (API Fullscreen, ou à défaut une couche fixe) */
:host(:fullscreen){position:fixed;inset:0;z-index:9999;width:100vw;height:100vh!important;background:#050b0c}
/* repli sans API Fullscreen : remplit le bloc qui le contient (la fenêtre de HA la rogne à sa taille) */
:host(.plein){position:fixed;inset:0;z-index:9999;width:auto;height:auto!important;background:#050b0c}
/* carte étroite (éditeur de HA, téléphone) : le panneau de réglage passe en bas */
.wrap.etroit .det{left:8px;right:8px;top:auto;bottom:8px;width:auto;height:min(56%,520px);border-radius:18px;padding:16px 16px 14px}
.wrap.etroit .det.off{transform:translateY(30px)}
*{box-sizing:border-box}
[hidden]{display:none!important}
.wrap{position:relative;height:100%;overflow:hidden;isolation:isolate;color:var(--ink);font-family:${CE_SANS};font-size:13px;user-select:none;-webkit-user-select:none;
  background:radial-gradient(ellipse 75% 65% at 50% 40%,#23443f 0%,#15302f 34%,#0c1819 66%,#060a0b 100%)}
.wrap::after{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,transparent 55%,rgba(0,0,0,.55))}
/* thème sobre : fond uni du thème Home Assistant, sans vignette */
/* thèmes : fond posé en ligne par _appliquerTheme ; novig = sans vignette ; light = thème clair */
.wrap.novig::after{display:none}
.wrap.light .ttl b,.wrap.light .ftitle b{color:#1E2D3C;text-shadow:none}
.wrap.light .ttl span,.wrap.light .hint{color:#5A6B7C}
.wrap.moyen .ebar .tip{display:none}
.ed input[type=range]{padding:0;height:26px;accent-color:#E9C27A;background:none;border:0;box-shadow:none}
.ed .rg{display:flex;align-items:center;gap:10px}
.ed .rg output{font:12px ${CE_MONO};color:var(--ink);min-width:46px;text-align:right}
canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
canvas.drag{cursor:grabbing} canvas.hov{cursor:pointer}
.wrap.foc canvas{cursor:default}
.head{position:absolute;left:20px;top:14px;z-index:5;display:flex;align-items:center;gap:12px}
.logo{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;color:var(--gold);
  background:linear-gradient(145deg,rgba(233,194,122,.28),rgba(233,194,122,.04));border:1px solid rgba(233,194,122,.38);box-shadow:0 0 18px rgba(233,194,122,.18)}
.logo ha-icon{--mdc-icon-size:20px}
.ttl b{display:block;font-size:15px;font-weight:600;letter-spacing:.2px}
.ttl span{font:11px ${CE_MONO};color:var(--muted);display:inline-flex;align-items:center;gap:6px}
.ttl span i{width:7px;height:7px;border-radius:50%;background:#4CC38A;box-shadow:0 0 8px #4CC38A}
.crumbs{position:absolute;left:20px;top:62px;z-index:5;display:flex;align-items:center;gap:4px;flex-wrap:wrap;opacity:0;transform:translateY(-6px);transition:opacity .35s,transform .35s;pointer-events:none}
.wrap.foc .crumbs{opacity:1;transform:none;pointer-events:auto}
.crumbs button{background:rgba(10,22,23,.6);border:1px solid var(--line);color:var(--muted);border-radius:8px;padding:5px 10px;font:inherit;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
.crumbs button:hover{color:var(--ink);border-color:rgba(140,220,205,.35)}
.crumbs ha-icon{--mdc-icon-size:15px}
.crumbs .sep{color:rgba(143,163,160,.5);font-size:12px}
.crumbs .cur{color:var(--gold);font-size:12.5px;font-weight:500;padding:5px 4px}
.tools{position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:5;display:flex;gap:8px}
.wrap.etroit .tools{top:58px;left:8px;right:8px;transform:none;flex-wrap:wrap;justify-content:center;gap:6px}
.grp{display:flex;background:rgba(10,22,23,.66);border:1px solid var(--line);border-radius:11px;padding:3px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 8px 20px rgba(0,0,0,.3)}
.grp button{background:none;border:0;color:var(--ink);height:32px;min-width:34px;border-radius:8px;display:grid;place-items:center;cursor:pointer;padding:0 8px}
.grp button:hover{background:rgba(140,220,205,.1)}
.grp button.on{background:rgba(79,224,200,.15);color:var(--teal);box-shadow:inset 0 0 0 1px rgba(79,224,200,.35)}
.grp ha-icon{--mdc-icon-size:19px}
.grp button:disabled{opacity:.3;cursor:default;background:none}
.navc{position:relative;width:34px;height:32px;display:grid;place-items:center;border-radius:8px;color:var(--ink)}
.navc:hover{background:rgba(140,220,205,.1)}
.navc input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0;margin:0;color-scheme:dark}
button:focus-visible{outline:2px solid var(--teal);outline-offset:2px}
.kpi{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:4;display:flex;border-radius:18px;
  background:linear-gradient(180deg,rgba(32,62,59,.74),rgba(9,18,19,.86));border:1px solid var(--line);
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 24px 60px rgba(0,0,0,.5);transition:opacity .45s,transform .45s}
.kpi::before{content:'';position:absolute;left:10%;right:10%;top:-1px;height:1px;background:linear-gradient(90deg,transparent,var(--teal),transparent);opacity:.8}
.kpi>div{padding:12px 24px;min-width:150px}
.kpi>div+div{border-left:1px solid rgba(140,220,205,.1)}
.kpi small{display:block;font-size:12px;color:var(--muted);margin-bottom:5px}
.kpi b{font:600 19px ${CE_MONO};display:flex;align-items:center;gap:8px;white-space:nowrap;color:#fff}
.kpi b em{font-style:normal;font-size:12px;color:var(--muted);font-weight:400}
.kpi ha-icon{--mdc-icon-size:18px;color:var(--c)}
.wrap.foc .kpi{opacity:0;transform:translate(-50%,24px);pointer-events:none}
.hint{position:absolute;left:20px;bottom:16px;z-index:3;font-size:11px;color:rgba(143,163,160,.7);transition:opacity .4s}
.wrap.foc .hint{opacity:0}
/* panneau de détail */
.det{position:absolute;right:16px;top:64px;bottom:16px;width:360px;z-index:6;border-radius:22px;padding:22px 22px 20px;overflow:auto;
  background:linear-gradient(160deg,rgba(40,76,72,.8),rgba(12,25,26,.92) 52%);border:1px solid var(--line);
  backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 30px 70px rgba(0,0,0,.55);
  display:flex;flex-direction:column;gap:14px;transition:opacity .35s,transform .35s;scrollbar-width:thin}
.det.off{opacity:0;transform:translateX(30px);pointer-events:none}
.det .x{position:absolute;right:12px;top:12px;background:none;border:0;color:var(--muted);cursor:pointer;padding:4px;border-radius:8px}
.det .x:hover{color:var(--ink);background:rgba(255,255,255,.06)}
.cat{display:flex;align-items:center;gap:8px;color:var(--c);font-size:13px;padding-right:30px}
.cat ha-icon{--mdc-icon-size:22px;filter:drop-shadow(0 0 6px var(--c))}
.det h2{margin:-4px 0 0;font-size:23px;font-weight:500;line-height:1.2;color:#fff}
.stat{display:flex;align-items:center;gap:10px;justify-content:space-between;border:1px solid var(--line);border-radius:13px;padding:10px 12px;background:rgba(0,0,0,.16)}
.badge{display:inline-block;font-size:11px;padding:2px 8px;border-radius:6px;border:1px solid currentColor;background:color-mix(in srgb,currentColor 12%,transparent)}
.badge.live{color:#4CC38A} .badge.idle{color:#8FA3A0} .badge.down{color:#E2626B}
.stat small{display:block;color:var(--muted);font-size:11.5px;margin-top:5px}
.btn{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);color:var(--ink);border-radius:10px;padding:7px 12px;font:inherit;font-size:12.5px;cursor:pointer;display:inline-flex;gap:6px;align-items:center;white-space:nowrap}
.gem{display:grid;gap:8px;margin-top:14px}
.gm{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
.gm>div{flex:1;min-width:0;display:grid;gap:2px}
.gm span{font-size:13px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gm b{font-size:12.5px;color:var(--muted);font-weight:500}
.det .ctl{display:flex;align-items:center;gap:10px;margin-top:12px;padding:10px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);transition:background .2s,border-color .2s}
.det .ctl ha-icon{--mdc-icon-size:22px;color:var(--muted)}
.det .ctl span{flex:1;min-width:0;text-align:left;font-size:14px;font-weight:600;color:var(--ink)}
.det .ctl.on{border-color:rgba(var(--hr),.5);background:rgba(var(--hr),.1)}
.det .ctl.on ha-icon{color:var(--c)}
.det .ctl.att{border-color:rgba(255,143,143,.7);background:rgba(255,120,120,.1)}
.det .ctl.att span{color:#ffb4b4;font-weight:500;font-size:13px}
.tg{position:relative;width:46px;height:26px;border-radius:13px;border:0;background:rgba(255,255,255,.18);cursor:pointer;padding:0;flex:none;transition:background .2s}
.tg i{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .2s;box-shadow:0 1px 3px rgba(0,0,0,.4)}
.ctl.on .tg{background:var(--c)}
.ctl.on .tg i{left:23px}
.tg:disabled{opacity:.35;cursor:default}
.btn:hover{background:rgba(255,255,255,.1)}
.btn ha-icon{--mdc-icon-size:16px}
.btn.gold{border-color:rgba(233,194,122,.55);color:var(--gold);background:rgba(233,194,122,.08);align-self:flex-start}
.big{border-radius:15px;padding:14px 16px 12px;background:linear-gradient(135deg,rgba(var(--hr),.22),rgba(0,0,0,.28) 72%);border:1px solid rgba(var(--hr),.3)}
.big small{color:var(--muted);font-size:12px}
.big .v{font:600 36px ${CE_MONO};letter-spacing:-1px;margin-top:4px;color:#fff;line-height:1.1;word-break:break-word}
.big .d{font-size:12px;color:var(--muted);margin-top:2px}
.spark{display:block;width:100%;height:48px;margin-top:12px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tile{border-radius:13px;padding:12px 14px;background:rgba(0,0,0,.18);border:1px solid rgba(140,220,205,.1)}
.tile b{font:600 22px ${CE_MONO};display:block;color:#fff}
.tile small{color:var(--muted);font-size:11.5px}
.note{font-size:12.5px;line-height:1.55;color:var(--muted);margin:0}
.ph{border:1px solid var(--line);border-radius:13px;padding:10px 12px;background:rgba(0,0,0,.16);display:flex;flex-direction:column;gap:7px}
.ph .phh{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--muted)}
.ph .phh b{font:600 12px ${CE_MONO}}
.ph .phr{display:grid;grid-template-columns:28px 1fr 74px;gap:8px;align-items:center;font-size:12px}
.ph .phr i{height:7px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden}
.ph .phr em{display:block;height:100%;border-radius:4px}
.ph .phr b{font:600 11.5px ${CE_MONO};text-align:right}
.ph p{margin:0;font-size:11.5px;color:var(--muted)}
.ent{font:11px ${CE_MONO};color:rgba(143,163,160,.75);word-break:break-all;margin:0}
/* calque de zoom */
.foc-l{position:absolute;inset:0;z-index:3;pointer-events:none;transition:opacity .35s}
.foc-l.out{opacity:0}
.foc-l>button,.foc-l>div{pointer-events:auto}
.foc-l>svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.fp{fill:none;stroke:rgba(190,232,222,.3);stroke-width:1.1;stroke-dasharray:1;stroke-dashoffset:1;animation:ce-draw 1s cubic-bezier(.4,0,.2,1) forwards}
.fp.sel{stroke:rgba(233,194,122,.9);stroke-width:1.6;filter:drop-shadow(0 0 4px rgba(233,194,122,.7))}
.ff{fill:none;stroke-linecap:round;stroke-dasharray:1.2 5;opacity:.85;animation:ce-flow 1.2s linear infinite}
@keyframes ce-draw{to{stroke-dashoffset:0}}
@keyframes ce-flow{to{stroke-dashoffset:-6.2}}
.ftitle{position:absolute;transform:translate(-50%,-100%);text-align:center;pointer-events:none;white-space:nowrap;animation:ce-fade .7s .2s ease both}
.ftitle b{display:block;font-size:22px;font-weight:600;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.6)}
.ftitle span{font:600 16px ${CE_MONO}}
.fsub{position:absolute;transform:translateX(-50%);pointer-events:none;display:flex;gap:6px;animation:ce-fade .7s .3s ease both}
.fsub span{font:600 11px ${CE_MONO};padding:3px 8px;border-radius:6px;background:rgba(6,14,15,.75);border:1px solid rgba(255,255,255,.09);color:#cfe7e1}
@keyframes ce-fade{from{opacity:0;transform:translate(-50%,-100%) translateY(8px)}}
.fsub{animation-name:ce-fade2}
@keyframes ce-fade2{from{opacity:0}}
.orbbtn{position:absolute;border-radius:50%;background:none;border:0;cursor:pointer;padding:0}
.card{position:absolute;border-radius:13px;padding:8px 14px 8px 17px;text-align:left;color:var(--ink);font:inherit;cursor:pointer;overflow:hidden;
  background:linear-gradient(135deg,rgba(42,76,73,.62),rgba(11,23,24,.8));border:1px solid rgba(140,220,205,.17);
  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 10px 26px rgba(0,0,0,.35);
  display:flex;flex-direction:column;justify-content:center;gap:1px;opacity:0;animation:ce-cin .6s cubic-bezier(.2,.8,.2,1) forwards;transition:box-shadow .3s,border-color .3s,filter .3s}
.card::before{content:'';position:absolute;left:0;top:24%;bottom:24%;width:3px;border-radius:0 3px 3px 0;background:var(--h);box-shadow:0 0 8px var(--h)}
.card::after{content:'';position:absolute;right:-40px;top:-50px;width:200px;height:130px;pointer-events:none;background:radial-gradient(closest-side,rgba(var(--hr),var(--ga,0)),transparent)}
.card:hover{border-color:rgba(140,220,205,.4)}
.card .l1{display:flex;align-items:center;gap:8px;position:relative;z-index:1}
.card ha-icon{--mdc-icon-size:18px;color:var(--h);flex:none}
.card .v{font:600 20px ${CE_MONO};color:#fff;white-space:nowrap}
.card .pc{margin-left:auto;font:11px ${CE_MONO};color:var(--muted);white-space:nowrap}
.card .n{font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative;z-index:1}
.card.mini .v{font-size:15px} .card.mini .n{font-size:11px}
.card.idle{filter:saturate(.35) brightness(.78)}
.card.sel{border-color:rgba(233,194,122,.9);box-shadow:0 0 0 1px rgba(233,194,122,.45),0 0 34px rgba(233,194,122,.28);
  background:linear-gradient(135deg,rgba(128,100,50,.6),rgba(30,26,16,.82));filter:none}
.card.sel .n{color:#f3e3bf}
.card.det-on{border-color:rgba(79,224,200,.7)}
.card.alerte{border-color:#FF4D4D;animation:ce-cin .6s cubic-bezier(.2,.8,.2,1) forwards,ce-alerte 1.4s ease-in-out infinite;filter:none}
.card.alerte.na{animation:ce-alerte 1.4s ease-in-out infinite!important}
.fan-i.alerte .dot{background:#FF4D4D;animation:ce-alerte 1.4s ease-in-out infinite}
.fan-i.alerte b{color:#ffb3b3}
@keyframes ce-alerte{0%,100%{box-shadow:0 0 0 1px rgba(255,77,77,.5),0 0 12px rgba(255,77,77,.25)}50%{box-shadow:0 0 0 2px rgba(255,77,77,.9),0 0 30px rgba(255,77,77,.55)}}
.grp.per button{font-size:12px;font-weight:500;color:var(--muted);padding:0 10px}
.grp.per button.on{color:var(--teal)}
.big .cost{font:600 15px ${CE_MONO};color:var(--gold);margin-top:4px}
.big .al{font-size:12px;color:#ffb3b3;margin-top:6px}
@keyframes ce-cin{from{opacity:0;transform:translateX(-28px)}to{opacity:1;transform:none}}
.na{animation:none!important;opacity:1!important}
.fp.na{stroke-dashoffset:0}
.fan-i{position:absolute;display:flex;align-items:center;gap:10px;background:none;border:0;color:var(--ink);font:inherit;cursor:pointer;padding:4px 8px 4px 6px;border-radius:9px;text-align:left;opacity:0;animation:ce-fin .55s ease forwards}
.fan-i:hover{background:rgba(255,255,255,.05)}
.fan-i .dot{width:12px;height:12px;border-radius:50%;flex:none;background:radial-gradient(circle at 35% 32%,#ffffffcc,var(--h) 46%,#000000aa);box-shadow:0 0 10px var(--h),0 0 0 3px rgba(var(--hr),.15)}
.fan-i.idle .dot{background:radial-gradient(circle at 35% 32%,#9aa7ad,#3a454b 60%);box-shadow:none}
.fan-i.down .dot{background:#E2626B;box-shadow:0 0 8px #E2626B}
.fan-i .t{display:flex;flex-direction:column;gap:3px;min-width:0}
.fan-i b{font-size:12.5px;font-weight:500;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis}
.fan-i.idle b{color:rgba(230,238,236,.6)}
.fan-i .m{display:flex;gap:6px;align-items:center}
.chip{font:600 10.5px ${CE_MONO};background:rgba(0,0,0,.38);border:1px solid rgba(255,255,255,.08);border-radius:5px;padding:1px 6px;color:var(--h);white-space:nowrap}
.bar{display:inline-flex;gap:2px} .bar i{width:7px;height:6px;border-radius:2px;background:rgba(255,255,255,.12)} .bar i.on{background:var(--h)}
.fan-i.sel b{color:var(--gold)}
.fan-i .sub{font-size:10.5px;color:var(--teal)}
@keyframes ce-fin{from{opacity:0;translate:-18px 0}to{opacity:1;translate:0 0}}
.err{position:absolute;inset:0;display:grid;place-items:center;color:var(--muted);padding:30px;text-align:center}
/* mode édition */
.wrap.edit::before{content:'';position:absolute;inset:0;z-index:2;pointer-events:none;box-shadow:inset 0 0 0 2px rgba(233,194,122,.45),inset 0 0 60px rgba(233,194,122,.12)}
.wrap.edit .tools{display:none}
.ebar{position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:7;display:flex;align-items:center;gap:10px;padding:6px 6px 6px 14px;border-radius:13px;
  background:linear-gradient(180deg,rgba(70,58,30,.82),rgba(24,20,10,.9));border:1px solid rgba(233,194,122,.45);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 14px 40px rgba(0,0,0,.45);white-space:nowrap}
.ebar .lb{font-size:12px;color:#f3e3bf;display:flex;align-items:center;gap:6px}
.ebar .lb ha-icon{--mdc-icon-size:17px;color:var(--gold)}
.ebar .tip{font-size:11.5px;color:rgba(243,227,191,.6)}
.ebar .btn.ok{background:var(--gold);color:#2a2008;border-color:var(--gold);font-weight:600}
.ebar .btn.ok:hover{background:#f3d79c}
.ebar .btn[disabled]{opacity:.45;cursor:default}
.ebar #epl.appel{animation:ecAppel 1.8s ease-in-out infinite}
@keyframes ecAppel{0%,100%{box-shadow:0 0 0 0 rgba(233,194,122,.7)}60%{box-shadow:0 0 0 9px rgba(233,194,122,0)}}
.wrap.etroit .ebar{left:12px;right:12px;transform:none;justify-content:flex-start;flex-wrap:wrap;gap:6px;padding:6px}
.wrap.etroit .ebar .tip,.wrap.etroit .ebar .lb{display:none}
.wrap.edit .kpi,.wrap.edit .hint{opacity:0;pointer-events:none}
.toast{position:absolute;left:50%;bottom:118px;transform:translateX(-50%);z-index:9;padding:9px 16px;border-radius:11px;font-size:12.5px;background:rgba(10,22,23,.92);border:1px solid var(--line);box-shadow:0 12px 30px rgba(0,0,0,.45);transition:opacity .3s}
.toast.err2{border-color:#E2626B;color:#ffc9cc}
.toast.off{opacity:0;pointer-events:none}
.ed{gap:12px}
.ed h2{font-size:20px}
.ed label{display:flex;flex-direction:column;gap:5px;font-size:11.5px;color:var(--muted)}
.ed input,.ed select,.ed textarea{font:inherit;font-size:13px;color:var(--ink);background:rgba(0,0,0,.28);border:1px solid rgba(140,220,205,.2);border-radius:9px;padding:8px 10px;outline:none;width:100%}
.ed input:focus,.ed select:focus,.ed textarea:focus{border-color:var(--teal);box-shadow:0 0 0 3px rgba(79,224,200,.14)}
.ed select option{background:#132625}
.ed textarea{resize:vertical;min-height:54px}
.ed .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ed .ico-in{display:flex;gap:8px;align-items:center}
.ed .ico-in ha-icon{--mdc-icon-size:22px;color:var(--c);flex:none}
.ed input[type=color]{padding:2px;height:36px;cursor:pointer}
.seg{display:flex;gap:0;border:1px solid rgba(140,220,205,.22);border-radius:10px;overflow:hidden;background:rgba(0,0,0,.25)}
.seg button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px 10px;border:0;background:none;color:var(--muted);font:inherit;font-size:12.5px;cursor:pointer}
.seg button+button{border-left:1px solid rgba(140,220,205,.18)}
.seg button.on{background:var(--gold);color:#2a2008;font-weight:600}
.seg button ha-icon{--mdc-icon-size:16px}
.ed .chk{flex-direction:row;align-items:center;gap:8px;font-size:12.5px;color:var(--ink)}
.ed .chk input{width:auto}
.ed .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}
.ed .btn.del{color:#ffb3b8;border-color:rgba(226,98,107,.45);background:rgba(226,98,107,.08)}
.ed .aide{font-size:11.5px;color:rgba(143,163,160,.8);line-height:1.5;margin:0}
.srch{position:relative}
.ed .multi{display:flex;flex-direction:column;gap:6px}
.ed .multi .ico-in .srch{flex:1;min-width:0}
.ed .multi .ico-in .btn{flex:none;padding:6px 8px}
.ed .multi .ico-in .btn ha-icon{--mdc-icon-size:16px;color:inherit}
.ed .multi>.btn{align-self:flex-start}
.srch .lst{position:absolute;left:0;right:0;top:100%;margin-top:4px;z-index:3;max-height:260px;overflow:auto;border-radius:11px;background:#0f201f;border:1px solid rgba(140,220,205,.28);box-shadow:0 16px 40px rgba(0,0,0,.55);scrollbar-width:thin}
.srch .it{display:grid;grid-template-columns:1fr auto;gap:1px 8px;padding:7px 10px;cursor:pointer;border-bottom:1px solid rgba(140,220,205,.07)}
.srch .it:hover,.srch .it.on{background:rgba(79,224,200,.1)}
.srch .it b{font-weight:500;font-size:12.5px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.srch .it span{font:11px ${CE_MONO};color:var(--teal);white-space:nowrap}
.srch .it small{grid-column:1/3;font:10.5px ${CE_MONO};color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.srch .vide{padding:10px;font-size:12px;color:var(--muted)}
@media (prefers-reduced-motion:reduce){.ff{animation:none}.card,.fan-i,.fp,.ftitle,.fsub{animation-duration:.01s!important}}
`;

const ceNaviguer = (p) => { history.pushState(null, '', p); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); };

class EnergyConstellationCard extends HTMLElement {
  setConfig(config) {
    ecValider(config);
    const neuf = JSON.stringify(config);
    if (this._cfgTxt === neuf) return;
    this._cfgTxt = neuf;
    this._config = config;
    // changement de config (éditeur) : on reconstruit au prochain hass
    if (this._M) { this._M = null; this._foc = null; this._dsel = null; if (this._hass) { this._build(); this._update(); } }
  }
  getCardSize() { return 12; }
  static getConfigElement() { return document.createElement('energy-constellation-card-editor'); }
  static getStubConfig() {
    return { home: {}, sources: {}, nodes: [{ name: ecT('Circuit') + ' 1' }] };
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (!this._M) { this._build(); this._update(); return; }
    if (prev && this._ents.every((e) => prev.states[e] === hass.states[e])) return;
    this._update();
  }

  _msg(t) {
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CE_CSS}</style><div class="wrap"><div class="err"></div></div>`;
    root.querySelector('.err').textContent = t;
  }

  connectedCallback() {
    if (this._M && !this._raf) this._raf = requestAnimationFrame(this._tick);
    if (!this._kb) {
      this._kb = (e) => { if (e.key === 'Escape' && this._foc) { e.stopPropagation(); this._remonter(); } };
      window.addEventListener('keydown', this._kb);
    }
  }

  disconnectedCallback() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
    if (this._kb) { window.removeEventListener('keydown', this._kb); this._kb = null; }
    if (this._fsL) { document.removeEventListener('fullscreenchange', this._fsL); this._fsL = null; }
    this.classList.remove('plein');
  }

  _build() {
    this._S = EC;
    this._edit = false; this._draft = null; this._esel = null; this._drag = null;
    const cfg = this._config || {};
    const lg = cfg.language || (this._hass.locale && this._hass.locale.language) || this._hass.language || ecLang;
    ecLang = ecLangue(lg);
    // période affichée : direct (W) ou énergie du jour / mois / année (period: pour la vue de départ)
    if (!this._per) this._per = EC_PER[cfg.period] ? cfg.period : 'live';
    this._E = null;
    if (!this._prefsP && this._hass.callWS) this._prefsP = ecPrefs(this._hass).then((P) => { this._P = P; if (this._per !== 'live' && this._M) this._update(); return P; });
    this._ap = ecApparence(cfg);
    ecTheme(this._ap.theme);
    const M = ceModele(cfg, this._hass);
    ceDisposer(M);   // provisoire : _taille() l'ajuste à la largeur une fois la carte mesurée
    this._M = M;
    this._ents = [...new Set(M.all.flatMap((n) => [n.e, n.pw, n.lw, n.inf, n.s2b, n.ctl, ...(n.es || [])].filter(Boolean)))];
    if (this._hote) this.style.height = 'min(72vh, 760px)';
    else if (cfg.height || cfg.hauteur) this.style.height = cfg.height || cfg.hauteur;
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    const tactile = matchMedia('(pointer: coarse)').matches;
    root.innerHTML = `<style>${CE_CSS}</style>
      <div class="wrap" id="wrap">
        <canvas id="cv"></canvas>
        <div class="foc-l" id="foc"></div>
        <div class="head">
          <div class="logo"><ha-icon icon="mdi:creation"></ha-icon></div>
          <div class="ttl"><b id="titre"></b><span><i></i><span id="maj">${ecT('En direct')}</span></span></div>
        </div>
        <div class="crumbs" id="crumbs"></div>
        <div class="tools">
          <div class="grp per" id="per">${[['live', 'Direct'], ['day', 'Jour'], ['month', 'Mois'], ['year', 'Année']].map(([p, l]) => `<button type="button" data-p="${p}">${ecT(l)}</button>`).join('')}</div>
          <div class="grp nav" id="nav" hidden><button type="button" id="navp" title="${ecT('Période précédente')}"><ha-icon icon="mdi:chevron-left"></ha-icon></button><span class="navc" id="navc" title="${ecT('Choisir le jour')}"><ha-icon icon="mdi:calendar-month-outline"></ha-icon><input type="date" id="navi" aria-label="${ecT('Choisir le jour')}"></span><button type="button" id="navs" title="${ecT('Période suivante')}"><ha-icon icon="mdi:chevron-right"></ha-icon></button></div>
          <div class="grp" id="vues">
            <button type="button" class="on" title="${ecT('Constellation')}"><ha-icon icon="mdi:creation"></ha-icon></button>
            <button type="button" id="arbre"><ha-icon></ha-icon></button>
          </div>
          <div class="grp">
            <button type="button" id="zo" title="${ecT('Dézoomer')}"><ha-icon icon="mdi:minus"></ha-icon></button>
            <button type="button" id="zi" title="${ecT('Zoomer')}"><ha-icon icon="mdi:plus"></ha-icon></button>
          </div>
          <div class="grp"><button type="button" id="fit" title="${ecT('Tout afficher')}"><ha-icon icon="mdi:fit-to-screen-outline"></ha-icon></button></div>
          <div class="grp" id="edg"><button type="button" id="edb" title="${ecT('Modifier la constellation')}"><ha-icon icon="mdi:pencil-outline"></ha-icon></button></div>
        </div>
        <div class="ebar" id="ebar" hidden>
          <span class="lb"><ha-icon icon="mdi:pencil"></ha-icon>${ecT('Mode édition')}</span>
          <span class="tip" id="etip"></span>
          <button type="button" class="btn ok appel" id="epl" title="${ecT('Plein écran')}"><ha-icon icon="mdi:fullscreen"></ha-icon><span>${ecT('Plein écran')}</span></button>
          <button type="button" class="btn" id="eap"><ha-icon icon="mdi:palette-outline"></ha-icon>${ecT('Apparence')}</button>
          <button type="button" class="btn" id="eyaml" title="${ecT('Copier la config YAML')}"><ha-icon icon="mdi:content-copy"></ha-icon>${ecT('Copier le YAML')}</button>
          <button type="button" class="btn" id="eann">${ecT('Annuler')}</button>
          <button type="button" class="btn ok" id="eok">${ecT('Enregistrer')}</button>
        </div>
        <div class="toast off" id="toast"></div>
        <div class="det ed off" id="edp"></div>
        <div class="kpi" id="kpi"></div>
        <div class="hint">${ecT(tactile ? 'Glisser pour déplacer · pincer pour zoomer · toucher une orbe pour l’explorer' : 'Glisser pour déplacer · molette pour zoomer · cliquer une orbe pour l’explorer')}</div>
        <div class="det off" id="det"></div>
      </div>`;
    const $ = (id) => root.getElementById(id);
    this.$ = $;
    $('titre').textContent = cfg.title || ecT('Constellation énergie');
    // édition : dans l'éditeur de carte de HA (getConfigElement), c'est HA qui enregistre la carte.
    // Sur le tableau de bord, le crayon (administrateurs, sauf editable: false) explique seulement où modifier.
    const admin = !!(this._hass && this._hass.user && this._hass.user.is_admin);
    $('edg').hidden = !!this._hote || !admin || cfg.editable === false;
    $('eann').hidden = $('eok').hidden = true;
    $('epl').hidden = !this._hote;
    $('epl').addEventListener('click', () => this._pleinEcran());
    $('edb').addEventListener('click', () => this._toast(ecT('Pour modifier la constellation : mode édition du tableau de bord, puis « Modifier » sur cette carte.')));
    $('eyaml').addEventListener('click', () => this._edYaml());
    $('eap').addEventListener('click', () => this._edApparence());
    $('per').querySelectorAll('button').forEach((b) => {
      b.title = ecT({ live: 'Puissance en direct', day: 'Énergie consommée aujourd’hui', month: 'Énergie consommée ce mois-ci', year: 'Énergie consommée cette année' }[b.dataset.p]);
      b.addEventListener('click', () => this._periode(b.dataset.p));
    });
    if (cfg.period_selector === false) $('per').hidden = true;
    $('navp').addEventListener('click', () => this._decaler(-1));
    $('navs').addEventListener('click', () => this._decaler(1));
    $('navi').addEventListener('click', (e) => { try { e.target.showPicker(); } catch (er) { /* le navigateur ouvre son propre sélecteur */ } });
    $('navi').addEventListener('change', (e) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(e.target.value || ''); if (m) this._allerA(new Date(+m[1], m[2] - 1, +m[3], 12)); });
    this._perBtns();
    $('etip').textContent = ecT(tactile ? 'Toucher une orbe pour la régler · la faire glisser pour la placer, ou sur une autre pour la ranger dessous' : 'Cliquer une orbe pour la régler · la glisser pour la placer, ou sur une autre pour la ranger dessous');
    // link: chemin d'une autre vue (bouton à côté de la constellation), link_icon / link_title facultatifs
    if (!cfg.link) $('vues').hidden = true;
    else {
      $('arbre').title = cfg.link_title || ecT('Autre vue');
      $('arbre').querySelector('ha-icon').setAttribute('icon', cfg.link_icon || 'mdi:sitemap-outline');
      $('arbre').addEventListener('click', () => ceNaviguer(cfg.link));
    }
    this._cv = $('cv');
    this._ctx = this._cv.getContext('2d');
    this._rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._s = 0.7; this._tx = 0; this._ty = 0; this._gA = 1; this._fk = 0; this._user = false;
    this._t0 = performance.now();
    this._stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 0.3 + Math.random() * 1.1, a: 0.04 + Math.random() * 0.22, v: 0.002 + Math.random() * 0.006, ph: Math.random() * 6 }));
    this._hist = new Map();
    this._kpi();
    this._pointeurs();
    this._tick = (t) => this._frame(t);
    new ResizeObserver(() => this._taille()).observe($('wrap'));
    this._taille();
    if (this.isConnected && !this._raf) this._raf = requestAnimationFrame(this._tick);
    if (this._hote) {
      this._editer(true);
      // éditeur de HA souvent étroit : on invite au plein écran
      if (this._W && this._W < 900 && !this.classList.contains('plein') && !this._estFs())
        setTimeout(() => { const go = () => { if (!this._estFs() && !this.classList.contains('plein')) this._toast(ecT('Plus confortable en plein écran : bouton « Plein écran » en haut.')); }; if (this.$('toast').classList.contains('off')) go(); else setTimeout(go, 3000); }, 700);
    }
  }

  _taille() {
    const w = this.$('wrap'), W = w.clientWidth, H = w.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this._W = W; this._H = H; this._dpr = dpr;
    w.classList.toggle('etroit', W < 720); w.classList.toggle('moyen', W < 1300);
    this._cv.width = Math.round(W * dpr); this._cv.height = Math.round(H * dpr);
    if (!this._foc) this._etirer(this._M);
    if (this._foc) {
      const { ax, ay } = this._ancre(), n = this._foc;
      this._tw = null; this._tx = ax - n.wx * this._s; this._ty = ay - n.wy * this._s;
      this._renderFocus(false);
    } else if (!this._user) this._ajuster(false);
  }

  // largeur de l'ellipse : fixe (appearance.stretch) ou « auto », calculée pour que la constellation
  // ait les proportions de la zone disponible (plus large sur un écran 21:9, plus serrée sur une tablette)
  _etirer(M) {
    const A = this._ap || ecApparence({});
    let kx = A.stretch;
    if (kx === 'auto') {
      const W0 = this._W, H0 = this._H;
      if (!W0 || !H0) { ceDisposer(M); return; }
      ceDisposer(M, 1, true);
      const B = M.bornes, xw = B.x1 - B.x0 - 300, h = B.y1 - B.y0;
      const W = this._edit && W0 > 1000 ? W0 - 392 : W0, aw = W - 40, ah = H0 - 64 - (this._edit ? 24 : 104);
      kx = xw > 0 && ah > 0 ? ceClamp((aw / ah * h - 300) / xw, 1.05, 2.4) : CE_KX;
    }
    ceDisposer(M, kx);
    this._appliquerTheme();
  }

  // thème : fond, vignette, mode clair, accents ; « Sobre » reprend la couleur du texte du thème Home Assistant
  _appliquerTheme() {
    const A = this._ap || ecApparence({}), T = ecTheme(A.theme), w = this.$('wrap');
    const base = A.bgColor || T.bg;
    if (A.bgImage) {
      const vo = `rgba(0,0,0,${A.bgDim.toFixed(2)})`;
      w.style.background = `linear-gradient(${vo},${vo}), url(${JSON.stringify(A.bgImage)}) center / cover no-repeat, ${base}`;
    } else w.style.background = base;
    w.classList.toggle('novig', !T.vig);
    w.classList.toggle('light', !!T.clair);
    w.style.setProperty('--gold', T.gold); w.style.setProperty('--teal', T.teal);
    if (T.inkHA) {
      const tx = getComputedStyle(this).getPropertyValue('--primary-text-color').trim();
      const m = tx.match(/^#([0-9a-f]{6})$/i), r = tx.match(/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/i);
      T.ink = m ? ceRgb('#' + m[1]).join(',') : r ? [r[1], r[2], r[3]].join(',') : '255,255,255';
    }
  }

  // cadrage de toute la constellation (place réservée en haut pour les outils, en bas pour les chiffres)
  _ajuster(anim) {
    const B = this._M.bornes, H = this._H;
    // en édition, le panneau de réglage occupe la droite sur grand écran
    const W = this._edit && this._W > 1000 ? this._W - 392 : this._W;
    if (!W) return;
    const haut = 64, bas = this._edit ? 24 : 104, bw = B.x1 - B.x0, bh = B.y1 - B.y0;
    const s = ceClamp(Math.min((W - 40) / bw, (H - haut - bas) / bh), 0.3, 1.3);
    const tx = W / 2 - (B.x0 + bw / 2) * s, ty = haut + (H - haut - bas) / 2 - (B.y0 + bh / 2) * s;
    if (anim) this._camera(s, tx, ty, 600);
    else { this._tw = null; this._s = s; this._tx = tx; this._ty = ty; }
  }

  _camera(s, tx, ty, dur) { this._tw = { s0: this._s, x0: this._tx, y0: this._ty, s, tx, ty, t0: performance.now(), dur }; }

  _ancre() {
    const pan = this._W > 1000 ? 392 : 0, Aw = this._W - pan;
    return { Aw, ax: ceClamp(Aw * 0.15, 110, 250) + 30, ay: this._H * 0.53 };
  }

  // ---------- valeurs ----------
  // variables globales de rendu (langue, mode, échelle) : plusieurs cartes peuvent cohabiter sur la page
  _mode() { ecMode = this._per || 'live'; ecEch = ecMode === 'live' ? 6000 : (this._ech || 1); }

  _update() {
    const hass = this._hass, S = this._S;
    this._mode();
    const live = ecMode === 'live';
    this._M.all.forEach((n) => {
      let r;
      if (n.ghost) r = { v: ecT('à configurer'), s: 'idle' };
      else if (n.virt) r = { v: '', s: 'idle' };
      else try { r = S.evaluer(hass, n); } catch (e) { r = { v: 'erreur', s: 'down' }; }
      n.res = r || { v: '', s: 'idle' };
      n.live = n.res.s === 'live';
      n.w = n.live && n.res.w > 0 ? n.res.w : 0;
    });
    const Mx = this._M;
    // clim ou interrupteur « en marche » sans mesure propre : si le circuit mesuré au-dessus est sous son seuil,
    // l'appareil ne consomme rien en réalité (ex. clim en « chauffe » à l'arrêt du compresseur) → éteint
    if (live) Mx.all.forEach((n) => {
      if (!n.live || (n.k !== 'clim' && n.k !== 'sw')) return;
      let p = n.par;
      while (p && p.kind !== 'centre' && p.kind !== 'source' && !(p.k === 'w' || p.k === 'rad' || (p.k === 'sum' && p.d && p.d.entities))) p = p.par;
      if (!p || p.kind === 'centre' || p.kind === 'source' || !p.res || p.res.s !== 'idle') return;
      n.live = false; n.w = 0; n.res = Object.assign({}, n.res, { s: 'idle', w: 0 });
    });
    if (live) this._bilan(); else this._energie();
    this._flux = live ? this._repartir() : null;
    this._brider(live);
    if (ecMode === 'day') this._prevoir();
    if (!live) Mx.src.forEach((s) => { s.wc = null; });
    this._teintes();
    // orbes « Autres » : ce que le parent mesure et que ses enfants n'expliquent pas
    Mx.all.forEach((n) => {
      if (!n.virt) return;
      const P = n.par, conn = P.res && P.res.s !== 'down' && (live || P._wh != null);
      // appareils sous leur seuil : comptés quand même (sinon leur veille passerait dans « Autres »)
      const brut = (k) => (k.virt ? 0 : k.res && k.res.s !== 'down' && k.res.w > 0 ? k.res.w : k.w || 0);
      const w = conn ? Math.max(0, (P.res && P.res.w > 0 ? P.res.w : P.w || 0) - P.kids.reduce((s, k) => s + brut(k), 0)) : 0;
      n.res = !conn ? { v: '—', s: 'idle' } : { v: S.fW(w), s: w > (live ? P.on || 5 : 10) ? 'live' : 'idle', w };
      n.live = n.res.s === 'live'; n.w = n.live ? w : 0;
      if (!live && this._E && this._E.prix != null) n.cout = n.w / 1000 * this._E.prix;
    });
    // alertes : début du dépassement mémorisé, l'alerte se déclenche après alert_for minutes (vérifié à chaque image)
    const now = Date.now(); this._alT = this._alT || new Map();
    if (live) Mx.all.forEach((n) => { if (!n.alr) return; if (n.w > n.alr.w) { if (!this._alT.has(n.path)) this._alT.set(n.path, now); } else this._alT.delete(n.path); });
    const rep = live && Mx.tri ? ecRepartition(Mx) : null;
    this._tri = !!Mx.tri && live;
    if (rep) {
      const g = Mx.src.find((s) => s.k === 'net') || Mx.centre;
      if (g.res) { if (!g.res.ph) g.res.ph = ecJuger(rep.w, false, g, true); g.res.ph.app = rep.w; g.res.ph.nr = rep.nr; }
    }
    if (!live) Mx.all.forEach((n) => { if (n.res) delete n.res.ph; });
    const heure = new Date().toLocaleTimeString(EC_LOC[ecLang], { hour: '2-digit', minute: '2-digit' });
    if (live) this.$('maj').textContent = ecT('En direct') + ' · ' + heure;
    else {
      const C = Mx.centre, E = this._E;
      this.$('maj').textContent = ecLibP(ecMode, this._ref) + (C.w > 0 ? ' · ' + ecFE(C.w) : '') + (E && E.prix != null && C.cout != null ? ' · ' + ecFC(C.cout, E.cur) : E && E.t ? ' · ' + ecT('prix du kWh introuvable') : '') + ' · ' + heure;
    }
    this._kpiMaj();
    if (this._foc && performance.now() - this._focT > 1600) this._renderFocus(false);
    if (this._dsel) this._detail(this._dsel, true);
  }

  // ---------- périodes (énergie) ----------
  _perBtns() {
    const per = this._per || 'live';
    this.$('per').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.p === per));
    // ‹ › : période précédente / suivante, et calendrier en vue Jour
    const nav = this.$('nav');
    nav.hidden = per === 'live' || this.$('per').hidden;
    if (nav.hidden) return;
    this.$('navs').disabled = !this._ref;
    this.$('navc').hidden = per !== 'day';
    const i = this.$('navi'), j = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    i.max = j(new Date()); i.value = j(this._ref || new Date());
  }

  // date affichée en vues Jour / Mois / Année : null = période en cours
  _allerA(d) {
    const per = this._per;
    if (per === 'live') return;
    const ref = d && ecDebut(per, null, d) < ecDebut(per) ? d : null;
    if ((ref ? ref.getTime() : 0) === (this._ref ? this._ref.getTime() : 0)) return;
    this._ref = ref; this._perBtns();
    this._charger(true);
    this._update();
  }

  _decaler(s) {
    const per = this._per, b = this._ref || new Date();
    this._allerA(per === 'day' ? new Date(b.getFullYear(), b.getMonth(), b.getDate() + s, 12) : per === 'month' ? new Date(b.getFullYear(), b.getMonth() + s, 1, 12) : new Date(b.getFullYear() + s, 0, 1, 12));
  }

  _periode(p) {
    if (!EC_PER[p] && p !== 'live') return;
    if (p === this._per) return;
    if (this._edit) this._editer(false);
    this._per = p;
    // la date choisie suit le changement de vue (le 15 nov. → novembre) ; la période en cours redevient « null »
    if (this._ref && (p === 'live' || ecDebut(p, null, this._ref) >= ecDebut(p))) this._ref = null;
    this._perBtns();
    const rk = this._ref ? this._ref.getTime() : 0;
    if (p !== 'live' && (!this._E || this._E.per !== p || this._E.rk !== rk)) this._charger(true);
    this._update();
    if (this._foc) this._renderFocus(false);
    if (this._dsel) this._detail(this._dsel);
  }

  // compteurs d'énergie d'un nœud (n.st ; sources : n.st = import / production / décharge, n.st2 = export / charge)
  _resoudre(n) {
    const hass = this._hass, P = this._P || { rate: {}, grid: { imp: [], exp: [], cost: [] }, solar: [], bdis: [], bchg: [] };
    const L = (v) => [].concat(v || []).filter(Boolean);
    n.st = []; n.st2 = [];
    if (n.virt || n.ghost) return;
    if (n.kind === 'source') {
      const c = ecCompteur(hass, P, n.e);
      n.st = L(n.en).length ? L(n.en) : n.k === 'net' ? P.grid.imp : n.k === 'prod' ? (P.solar.length ? P.solar : L(c)) : n.k === 'batt' ? P.bdis : [];
      n.st2 = L(n.en2).length ? L(n.en2) : n.k === 'net' ? P.grid.exp : n.k === 'batt' ? P.bchg : [];
    } else if (L(n.en).length) n.st = L(n.en);
    else if (n.e && (['w', 'rad'].includes(n.k) || n.kind === 'centre')) n.st = L(ecCompteur(hass, P, n.e));
    else if (n.k === 'sum' && n.d && n.d.entities) { const cs = (n.es || []).map((e) => ecCompteur(hass, P, e)); n.st = cs.length && cs.every(Boolean) ? cs : []; }
  }

  async _charger(force) {
    const per = this._per, ref = this._ref || null, rk = ref ? ref.getTime() : 0;
    if (per === 'live' || !this._hass.callWS) return;
    if (this._chg) { this._chgRe = true; return; }
    if (!force && this._E && this._E.per === per && this._E.rk === rk && Date.now() - this._E.t < 300000) return;
    this._chg = true;
    try {
      const hass = this._hass;
      if (!this._P) this._P = await (this._prefsP || ecPrefs(hass));
      const P = this._P, ids = new Set(P.grid.cost);
      this._M.all.forEach((n) => { this._resoudre(n); n.st.concat(n.st2).forEach((i) => ids.add(i)); });
      const cfg = this._config || {}, deb = ecDebut(per, cfg.since, ref), finP = ref ? ecFinP(per, ref) : null;
      const V = await ecVariations(hass, [...ids], per, cfg.since, false, ref);
      // prix du kWh : price: (nombre, ou entité de tarif = sa moyenne sur la période) ;
      // sinon automatique : prix moyen payé au réseau (coût / import du tableau Énergie), s'il est plausible, puis le tarif du tableau Énergie
      const ok = (p) => p != null && isFinite(p) && p > 0.005 && p < 3;
      const cp = cfg.price;
      let prix = null, src = 'auto';
      if (cp != null && cp !== '') { src = isFinite(Number(cp)) ? 'fixe' : 'entite'; prix = src === 'fixe' ? Number(cp) : await ecPrixEntite(hass, cp, deb, finP); }
      else {
        const imp = P.grid.imp.reduce((a, i) => a + (V[i] || 0), 0), cs = P.grid.cost.map((i) => V[i]).filter((v) => v != null);
        const moy = cs.length && imp > 0.05 ? cs.reduce((a, b) => a + b, 0) / imp : null;
        if (ok(moy)) prix = moy;
        else if (P.grid.prixE) { prix = await ecPrixEntite(hass, P.grid.prixE, deb, finP); src = 'entite'; }
        if (!ok(prix) && P.grid.prix != null) { prix = P.grid.prix; src = 'fixe'; }
      }
      // gaz et eau (tableau Énergie) : total de la période et son coût, pour la barre du bas
      const ge = {};
      for (const k of ['gaz', 'eau']) {
        const L = P[k] || [];
        if (!L.length) continue;
        const { m, U } = ecUnitesGE(hass, L, k);
        const W = await ecVariations(hass, m.flatMap((x) => [x.id, x.cout].filter(Boolean)), per, cfg.since, true, ref, U);
        const ms = m.map((x) => ({ id: x.id, nom: x.nom, u: x.u, cl: x.cl, v: W[x.id], c: x.cout && W[x.cout] != null ? W[x.cout] : null }));
        // total : compteurs de même nature que le premier (on n'additionne pas des m³ et des kWh)
        const vs = ms.filter((x) => x.cl === ms[0].cl && x.v != null), cs = ms.filter((x) => x.c != null);
        const c1 = vs.filter((x) => x.c != null);
        if (vs.length) ge[k] = { v: vs.reduce((a, x) => a + x.v, 0), u: ms[0].u, U, c: cs.length ? cs.reduce((a, x) => a + x.c, 0) : null, c1: c1.length === vs.length ? c1.reduce((a, x) => a + x.c, 0) : null, m: ms };
      }
      this._E = { per, rk, t: Date.now(), V, ge, prix: ok(prix) ? prix : null, src, deb, cur: (hass.config && hass.config.currency) || 'EUR' };
    } finally { this._chg = false; }
    if (this._chgRe) { this._chgRe = false; if (this._per !== per || (this._ref ? this._ref.getTime() : 0) !== rk) { this._charger(true); return; } }
    if (this._per === per && (this._ref ? this._ref.getTime() : 0) === rk) { this._update(); if (this._foc) this._renderFocus(false); if (this._dsel) this._detail(this._dsel); }
  }

  // mode énergie : n.w = Wh de la période ; un nœud sans compteur additionne ses enfants
  _energie() {
    const E = this._E, M = this._M, per = this._per, S = this._S;
    if (!E || E.per !== per) {
      M.all.forEach((n) => { n.res = { v: '…', s: 'idle' }; n.live = false; n.w = 0; n._wh = null; n.cout = null; });
      this._charger(); return;
    }
    if (Date.now() - E.t > 300000) this._charger();
    let manque = false;
    const somme = (l) => { let t = 0, ok = false; (l || []).forEach((i) => { if (!(i in E.V)) manque = true; else if (E.V[i] != null) { t += E.V[i]; ok = true; } }); return ok ? Math.max(0, t) * 1000 : null; };
    const calc = (n) => {
      n.kids.forEach((k) => { if (!k.virt) calc(k); });
      if (n.st === undefined) this._resoudre(n);
      let wh = somme(n.st);
      if (wh == null && n.kind === 'centre') {
        const sv = (k) => M.src.find((s) => s.k === k), g = sv('net'), so = sv('prod'), b = sv('batt');
        if (g && g._wh != null) wh = Math.max(0, g._wh - (g._wh2 || 0) + (so && so._wh || 0) + (b && b._wh || 0) - (b && b._wh2 || 0));
      }
      if (wh == null) { const ks = n.kids.filter((k) => !k.virt && k._wh != null); if (ks.length) wh = ks.reduce((a, k) => a + k._wh, 0); }
      n._wh = wh;
    };
    M.src.forEach((s) => { if (s.st === undefined) this._resoudre(s); s._wh = somme(s.st); s._wh2 = somme(s.st2); });
    calc(M.centre);
    M.src.forEach((s) => s.kids.forEach(calc));
    if (manque) this._charger(true);
    const prix = E.prix;
    M.all.forEach((n) => {
      if (n.virt || n.ghost) return;
      n.cout = null;
      if (n.kind === 'source') {
        const a = n._wh, b = n._wh2;
        if (a == null && b == null) { n.res = { v: ecT('pas de compteur d’énergie'), s: 'idle' }; n.live = false; n.w = 0; return; }
        const A = a || 0, B = b || 0;
        let r;
        if (n.k === 'net') r = B > A ? { v: ecT('export') + ' ' + ecFE(B) + (A ? ' · ' + ecT('import') + ' ' + ecFE(A) : ''), w: B, exp: true, rev: true } : { v: ecT('import') + ' ' + ecFE(A) + (B ? ' · ' + ecT('export') + ' ' + ecFE(B) : ''), w: A };
        else if (n.k === 'prod') r = { v: ecFE(A) + ecT(' produits'), w: A, rev: true };
        else r = B > A ? { v: ecT('charge ') + ecFE(B) + (A ? ecT(' · décharge ') + ecFE(A) : ''), w: B } : { v: ecT('décharge ') + ecFE(A) + (B ? ecT(' · charge ') + ecFE(B) : ''), w: A, rev: true };
        r.s = r.w > 10 ? 'live' : 'idle';
        n.res = r; n.live = r.s === 'live'; n.w = n.live ? r.w : 0;
        if (n.k === 'net' && prix != null) n.cout = A / 1000 * prix;
        return;
      }
      if (n._wh == null) {
        if (['temp', 'pct', 'txt'].includes(n.k)) { n.live = false; n.w = 0; if (n.res) n.res.s = 'idle'; return; }
        n.res = { v: '—', s: 'idle' }; n.live = false; n.w = 0; return;
      }
      n.res = { v: ecFE(n._wh), s: n._wh > 10 ? 'live' : 'idle', w: n._wh };
      n.live = n.res.s === 'live'; n.w = n.live ? n._wh : 0;
      if (prix != null && !n.sk) n.cout = n._wh / 1000 * prix;
    });
    // échelle : le plus gros circuit remplit son orbe
    this._ech = Math.max(1, ...M.centre.kids.map((k) => (k.virt ? 0 : k.w || 0)), (M.centre.w || 0) * 0.35);
    ecEch = this._ech;
  }

  // direct, maison non mesurée + part non mesurée : la maison vaut le bilan des sources (réseau + solaire + batterie)
  // maison mesurée : si son capteur compte la charge de la batterie (batterie sur prise, total calculé…),
  // la charge est retirée, sinon elle apparaîtrait deux fois (faisceau vers la batterie + orbes « Autres »)
  _bilan() {
    const M = this._M, C = M.centre;
    const sv = (k) => M.src.find((s) => s.k === k), g = sv('net');
    if (!g || !g.res || g.res.s === 'down') return;
    const so = sv('prod'), b = sv('batt');
    const t = (g.res.exp ? -g.w : g.w) + (so && so.live ? so.w : 0) + (b && b.live ? (b.res.rev ? b.w : -b.w) : 0);
    C.bInc = false;
    if (C.k !== 'sum') {
      if (C.live && b && b.live && !b.res.rev && b.w >= 200 && C.w - t > 0.6 * b.w) {
        const w = Math.max(0, C.w - b.w);
        C.w = w; C.bInc = true; C.res = Object.assign({}, C.res, { v: ecFW(w), w });
      }
      return;
    }
    if (!(this._config || {}).unmeasured) return;
    if (t > C.w) { C.w = t; C.live = true; C.res = { v: ecFW(t), s: 'live', w: t }; }
  }

  // direct, batterie en charge : d'où vient la charge ? Batterie sur prise (AC) : le solaire sert d'abord la maison,
  // son surplus va à la batterie, le réseau complète. Batterie tout-en-un (coupling: dc, panneaux branchés dessus) :
  // le solaire va d'abord à la batterie (ou la valeur de solar_to_battery), le reste à la maison.
  // n.wc = part de chaque source qui va vraiment à la maison.
  _repartir() {
    const M = this._M, C = M.centre, sv = (k) => M.src.find((s) => s.k === k), g = sv('net'), so = sv('prod'), b = sv('batt');
    M.src.forEach((s) => { s.wc = null; });
    if (!b || !b.live || b.res.rev || !(b.w > 20)) return null;
    const c = b.w, exp = !!(g && g.live && g.res.exp);
    const S = so && so.live ? so.w : 0, G = g && g.live && !exp ? g.w : 0, H = C.w || 0;
    let sb = exp || b.dc ? Math.min(c, S) : Math.min(c, Math.max(0, S - H));
    if (b.dc && b.s2b) { const m = ecLire(this._hass, b.s2b); if (!m.down) sb = ceClamp(m.v, 0, Math.min(c, S)); }
    const gb = Math.min(G, c - sb);
    if (!b.dc && sb + gb < c - 20) sb = Math.min(S, c - gb);       // mesure de la maison imprécise : on complète par le solaire
    b.wc = 0;
    if (g && !exp) g.wc = Math.max(0, G - gb);
    if (so) so.wc = Math.max(0, S - sb);
    const l = [];
    if (so && sb > 20) l.push({ a: so, w: sb });
    if (g && gb > 20) l.push({ a: g, w: gb });
    return l.length ? { b, l } : null;
  }

  // solaire bridé (no_export: true) : injection interdite, batterie pleine (ou absente), pas d'export,
  // la batterie ne charge plus → l'onduleur limite les panneaux à la consommation : bon moment pour lancer un appareil
  _brider(live) {
    const M = this._M, sv = (k) => M.src.find((s) => s.k === k), g = sv('net'), so = sv('prod'), b = sv('batt');
    if (so) so.brid = false;
    if (!live || !so || !so.noexp || !so.live || !g || !g.res || g.res.s === 'down') return;
    const pleine = !b || (b.res && b.res.soc != null && b.res.soc >= 97 && !(b.live && !b.res.rev && b.w > 50));
    const sansExport = !g.live || (!g.res.exp && g.w < 80) || (g.res.exp && g.w < 30);
    so.brid = pleine && sansExport;
  }

  // prévision solaire du jour (Forecast.Solar, Solcast… configurés dans le tableau Énergie), relue toutes les 30 min
  _prevoir() {
    const P = this._P;
    if (!P || !P.prev || !P.prev.length || !this._hass.callWS) return;
    if (this._prevT && Date.now() - this._prevT < 1800000) return;
    this._prevT = Date.now();
    this._hass.callWS({ type: 'energy/solar_forecast' }).then((r) => {
      const d0 = new Date(); d0.setHours(0, 0, 0, 0); const d1 = d0.getTime() + 86400000;
      let wh = 0, ok = false;
      P.prev.forEach((e) => { const h = r && r[e] && r[e].wh_hours; if (!h) return; ok = true; Object.keys(h).forEach((k) => { const t = Date.parse(k); if (t >= d0.getTime() && t < d1) wh += Number(h[k]) || 0; }); });
      this._prevWh = ok ? wh : null;
    }, () => { this._prevWh = null; });
  }

  // couleurs du moment : réseau à l'export / batterie en charge (hue2), et maison aux couleurs de ce qui l'alimente
  _teintes() {
    const M = this._M, C = M.centre, sv = (k) => M.src.find((s) => s.k === k), g = sv('net'), so = sv('prod'), b = sv('batt');
    M.src.forEach((s) => { if (s.hue0) s.hue = s.hue0; });
    if (g && g.live && g.res.exp) g.hue = g.hue2;
    if (b && b.live && !b.res.rev) b.hue = b.hue2;
    C.mixT = null;
    if (!this._ap || this._ap.homeColor === 'theme') return;
    const H = C.w || 0;
    const G = g && g.live && !g.res.exp ? (g.wc != null ? g.wc : g.w) : 0;
    const B = b && b.live && b.res.rev ? b.w : 0;
    const Sx = so && so.live ? (so.wc != null ? so.wc : so.w) : 0;
    const Sh = H > 0 ? Math.min(Sx, Math.max(0, H - G - B)) : Sx;
    const parts = [[so, Sh, 0], [g, G, 1], [b, B, 2]].filter(([n, w]) => n && w > 0);
    const tot = parts.reduce((a, p) => a + p[1], 0);
    if (tot > 0) C.mixT = parts.map(([n, w, o]) => ({ c: n.hue, f: w / tot, o }));
  }

  // couleurs de la maison, lissées d'une image à l'autre : { hue (moyenne), segs [{c, f}] }
  _mixCentre() {
    const T = this._M.centre.mixT, D = this._mixD || (this._mixD = new Map());
    if (!T) { D.clear(); return null; }
    const cible = new Map(T.map((s) => [s.c, s]));
    cible.forEach((s, c) => { if (!D.has(c)) D.set(c, { c, f: D.size ? 0 : s.f, o: s.o }); });
    D.forEach((d, c) => { const s = cible.get(c); d.f += ((s ? s.f : 0) - d.f) * (this._rm ? 1 : 0.06); if (s) d.o = s.o; if (!s && d.f < 0.004) D.delete(c); });
    const segs = [...D.values()].filter((d) => d.f > 0.004).sort((a, z) => a.o - z.o), tot = segs.reduce((a, d) => a + d.f, 0);
    if (!tot) return null;
    const rgb = [0, 0, 0];
    segs.forEach((d) => { d.n = d.f / tot; ceRgb(d.c).forEach((v, i) => { rgb[i] += v * d.n; }); });
    return { hue: '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''), segs: segs.map((d) => ({ c: d.c, f: d.n })) };
  }

  // alerte active : au-dessus du seuil depuis au moins alert_for minutes (direct seulement)
  _alarme(n) {
    if (!n.alr || ecMode !== 'live' || !this._alT) return false;
    const t0 = this._alT.get(n.path);
    return t0 != null && Date.now() - t0 >= n.alr.min * 60000;
  }

  _court(n) {
    const r = n.res || {};
    if (this._alarme(n)) return '⚠ ' + this._S.fW(n.w);
    if (n.kind === 'source') return (r.v || '') + (ecMode !== 'live' && n.cout != null ? ' · ' + ecFC(n.cout, this._E.cur) : '');
    if (n.w > 0) return this._S.fW(n.w) + (ecMode !== 'live' && n.cout != null && n.cout >= 0.005 ? ' · ' + ecFC(n.cout, this._E.cur) : '');
    return String(r.v || '').split(' · ')[0];
  }

  _couleur(n) {
    const r = n.res || {};
    if (this._alarme(n)) return '#FF4D4D';
    if (n.virt) return r.s === 'live' ? '#B8C4CC' : '#8FA3A0';
    if (r.s === 'down') return '#E2626B';
    if (r.s !== 'live') return '#8FA3A0';
    if (n.kind === 'source') return n.k === 'prod' ? CE_SOLAIRE : n.k === 'batt' ? CE_BATT : (r.exp ? '#F2A63B' : this._S.heat(n.w || 1));
    return n.w > 0 ? this._S.heat(n.w) : '#4CC38A';
  }

  _pct(n) { const T = (n.sk ? ecRacine(n) : this._M.centre).w; return n.w > 0 && T > 0 ? Math.round(n.w / T * 100) : null; }

  _kpi() {
    const M = this._M, src = (k) => M.src.find((n) => n.k === k);
    this._kp = [
      { nom: ecT('Maison'), ico: 'mdi:home-lightning-bolt', c: CE_CENTRE, n: M.centre },
      { nom: ecT('Réseau'), ico: 'mdi:transmission-tower', c: CE_LINKY, n: src('net') },
      { nom: ecT('Solaire'), ico: 'mdi:solar-power-variant', c: CE_SOLAIRE, n: src('prod') },
      { nom: ecT('Batterie'), ico: 'mdi:home-battery', c: CE_BATT, n: src('batt') }
    ].filter((k) => k.n);
    const box = this.$('kpi');
    this._kp.forEach((k) => {
      const d = ceEl('div'); d.style.setProperty('--c', k.c);
      d.innerHTML = '<small></small><b><ha-icon></ha-icon><span></span><em></em></b>';
      d.querySelector('small').textContent = k.nom;
      d.querySelector('ha-icon').setAttribute('icon', k.ico);
      d.style.cursor = 'pointer';
      d.addEventListener('click', () => (k.n.kind === 'centre' ? this._focus(k.n) : this._detail(k.n)));
      k.v = d.querySelector('span'); k.em = d.querySelector('em');
      box.append(d);
    });
  }

  _kpiMaj() {
    (this._kp || []).forEach((k) => {
      const n = k.n, r = n.res || {};
      let v = n.w > 0 ? this._S.fW(n.w) : '0 W', em = '';
      if (n.k === 'net') { v = n.w > 0 ? this._S.fW(n.w) : '0 W'; em = n.live ? ecT(r.exp ? 'export' : 'import') : ''; if (r.ph && r.ph.imb != null) em += (em ? ' · ' : '') + '⚖ ' + r.ph.imb + ' %'; }
      if (n.k === 'batt') { const p = String(r.v || '').split(' · '); v = p[0] || '—'; em = p[1] || ''; }
      if (ecMode !== 'live') {
        if (!(n.w > 0)) v = n._wh == null && n._wh2 == null ? '—' : '0 kWh';
        if (n.k === 'net') em = n.live ? ecT(r.exp ? 'export' : 'import') : '';
        if (n.k === 'batt') { v = n.w > 0 ? this._S.fW(n.w) : '—'; em = n.live ? ecT(r.rev ? 'décharge' : 'charge') : ''; }
        if (n.cout != null) em = (em ? em + ' · ' : '') + ecFC(n.cout, this._E.cur);
      }
      if (this._alarme(n)) em = '⚠ ' + em;
      if (r.s === 'down') { v = '—'; em = ecT('indispo.'); }
      k.v.textContent = v; k.em.textContent = em;
    });
    this._kpiGE();
  }

  // gaz et eau : seulement en vues Jour / Mois / Année, s'ils sont dans le tableau Énergie (pas de puissance en direct)
  _kpiGE() {
    const ge = ecMode !== 'live' && this._E && this._E.ge, box = this.$('kpi');
    this._kpx = this._kpx || {};
    Object.keys(EC_GE).forEach((k) => {
      const [nom, ico, c] = EC_GE[k], x = ge && ge[k];
      let d = this._kpx[k];
      if (!x) { if (d) d.hidden = true; return; }
      if (!d || !d.isConnected) {
        d = ceEl('div'); d.style.setProperty('--c', c); d.style.cursor = 'pointer';
        d.innerHTML = '<small></small><b><ha-icon></ha-icon><span></span><em></em></b>';
        d.querySelector('small').textContent = ecT(nom); d.querySelector('ha-icon').setAttribute('icon', ico);
        d.addEventListener('click', () => this._detail(this._geN(k)));
        box.append(d); this._kpx[k] = d;
      }
      d.hidden = false;
      d.querySelector('span').textContent = ecFGE(x.v, x.u, k);
      d.querySelector('em').textContent = x.c != null ? ecFC(x.c, this._E.cur) : '';
    });
  }

  // fiche gaz / eau (objet stable par ressource, pour que la fiche ouverte suive les mises à jour)
  _geN(k) { this._gen = this._gen || {}; return this._gen[k] || (this._gen[k] = { ge: k }); }

  _detailGE(n, maj) {
    this._mode();
    const k = n.ge, x = ecMode !== 'live' && this._E && this._E.ge && this._E.ge[k];
    if (!x) { if (this._dsel === n) this._fermer(); return; }
    this._dsel = n;
    const pk = 'ge:' + ecMode + ':' + (this._ref ? this._ref.getTime() : 0);
    if (maj && this._dPer !== pk) maj = false;
    this._dPer = pk;
    const d = this.$('det'), [nom, ico, c] = EC_GE[k], cur = this._E.cur;
    if (!maj) {
      d.innerHTML = `<button class="x" type="button" title="${ecT('Fermer')}"><ha-icon icon="mdi:close"></ha-icon></button>
        <div class="cat"><ha-icon></ha-icon><span>${ecT('Tableau Énergie')}</span></div><h2></h2>
        <div class="big"><small></small><div class="v"></div><div class="cost"></div><svg class="spark" preserveAspectRatio="none"></svg><div class="d sp"></div></div>
        <div class="gem"></div>`;
      d.querySelector('.x').addEventListener('click', () => this._fermer());
      const st = x.m.filter((m) => m.cl === x.m[0].cl).map((m) => m.id);
      this._barresP(st, c, false, (v) => ecFGE(v, x.u, k), () => this._dsel === n, x.U);
    }
    d.style.setProperty('--c', c);
    d.style.setProperty('--hr', ceRgb(c).join(','));
    d.querySelector('.cat ha-icon').setAttribute('icon', ico);
    d.querySelector('h2').textContent = ecT(nom);
    d.querySelector('.big small').textContent = ecT('Consommation') + ' · ' + (ecLang === 'de' || this._ref ? ecLibP(ecMode, this._ref) : ecLibP(ecMode).toLowerCase());
    d.querySelector('.big .v').textContent = ecFGE(x.v, x.u, k);
    const co = d.querySelector('.big .cost');
    co.hidden = x.c == null;
    const pm = x.c1 != null && x.v > 0 ? x.c1 / x.v : null;
    if (!co.hidden) co.textContent = ecFC(x.c, cur) + (pm != null ? ' · ' + ecT('{a}/{b} en moyenne', { a: ecFC(pm, cur, pm < 0.1 ? 4 : 2), b: x.u }) : '');
    // un compteur par ligne : sa quantité, son coût et son historique
    const gm = d.querySelector('.gem');
    gm.innerHTML = '';
    x.m.forEach((m) => {
      const r = ceEl('div', 'gm');
      r.innerHTML = `<div><span></span><b></b></div><button class="btn hist" type="button">${ecT('Historique')}<ha-icon icon="mdi:chevron-right"></ha-icon></button>`;
      r.querySelector('span').textContent = m.nom;
      r.querySelector('b').textContent = ecFGE(m.v, m.u, k) + (m.c != null ? ' · ' + ecFC(m.c, cur) : '');
      r.querySelector('button').addEventListener('click', () => this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: m.id }, bubbles: true, composed: true })));
      gm.append(r);
    });
    d.classList.remove('off');
  }

  // ---------- rendu canvas ----------
  _frame(now) {
    this._raf = requestAnimationFrame(this._tick);
    if (!this._W || !this._M.centre.res) return;
    this._mode();
    const ctx = this._ctx, W = this._W, H = this._H, t = this._rm ? 0 : now / 1000;
    if (this._tw) {
      const w = this._tw, k = ceEaseIO((now - w.t0) / w.dur);
      this._s = w.s0 + (w.s - w.s0) * k; this._tx = w.x0 + (w.tx - w.x0) * k; this._ty = w.y0 + (w.ty - w.y0) * k;
      if (k >= 1) this._tw = null;
    }
    this._gA += ((this._foc ? 0.1 : 1) - this._gA) * 0.09;
    this._fk += ((this._foc ? 1 : 0) - this._fk) * 0.09;
    ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // poussière d'étoiles (pas dans le thème sobre)
    const AP = this._ap || ecApparence({}), T = ecTheme(AP.theme), sobre = !T.fx.beams;
    if (T.fx.stars) this._stars.forEach((p) => {
      const y = ((p.y + t * p.v * 0.2) % 1) * H, a = p.a * (0.6 + 0.4 * Math.sin(t * 0.8 + p.ph));
      ctx.fillStyle = `rgba(${ecTh.star},${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x * W, y, p.r, 0, 6.283); ctx.fill();
    });

    const M = this._M, C = M.centre, s = this._s, intro = (now - this._t0) / 1000, zs = ceClamp(s, 0.6, 1.7);
    // « Masquer les appareils éteints » : l'orbe s'efface en fondu (sauf en édition, en zoom sur son circuit,
    // indisponible ou en alerte) ; un circuit ne disparaît que si tous ses appareils sont éteints. Places inchangées.
    const cache = AP.hideIdle && !this._edit, memo = new Map();
    const masque = (n) => {
      if (!cache || n.kind === 'centre' || n.kind === 'source' || n.ghost || n.k === 'txt') return false;
      if (memo.has(n)) return memo.get(n);
      let m = !n.live && !(n.res && n.res.s === 'down') && !this._alarme(n);
      if (m && this._fn) for (let q = n.par; q; q = q.par) if (q === this._fn) { m = false; break; }
      if (m && n.kids.length) m = n.kids.every(masque);
      memo.set(n, m); return m;
    };
    M.all.forEach((n) => {
      n.vis = n.vis == null ? 1 : n.vis + ((masque(n) ? 0 : 1) - n.vis) * 0.08;
      const p = n.kind === 'source' ? ceEase((intro - 0.55) / 1) : ceEase((intro - 0.1 - n.dep * 0.2) / 1.1);
      n.ip = p;
      n.sx = this._tx + n.wx * s * p; n.sy = this._ty + n.wy * s * p;
      const cible = n.w > 0 ? cePW(n.w) : (n.live ? 0.12 : 0);
      n.pw0 += (cible - n.pw0) * 0.06;
      if (n.kind === 'source') { const c2 = n.wc != null ? cePW(n.wc) : n.pw0; n.pc = n.pc == null ? c2 : n.pc + (c2 - n.pc) * 0.06; }
      let R = n.kind === 'centre' ? 48 : n.kind === 'source' ? 23 : n.dep === 1 ? 19 + 18 * n.pw0 : n.kids.length ? 12 + 12 * n.pw0 : (n.live ? 6.5 + 7 * n.pw0 : 5);
      R *= zs * (n.kind === 'centre' ? 1 : AP.orbScale);
      if (n === this._fn) R += (60 - R) * this._fk;
      n.sr = R * (0.25 + 0.75 * p);
      n.al = ceClamp(p * 1.5, 0, 1) * (n === this._fn ? Math.max(this._gA, this._fk) : this._gA) * (n.vis < 0.02 ? 0 : n.vis);
    });
    const gA = this._gA;

    // orbites
    if (gA > 0.02) {
      ctx.save(); ctx.setLineDash([2, 7]); ctx.lineWidth = 1;
      [1, 2, 3].forEach((d) => {
        const r = CE_RAY[d] * s * ceEase((intro - 0.2 * d) / 1.2);
        if (r <= 0) return;
        ctx.strokeStyle = `rgba(${ecTh.orbit},${((ecTh.clair ? 0.18 : 0.07) * gA).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(C.sx, C.sy, r * M.kx, r * CE_KY, 0, 0, 6.283); ctx.stroke();
      });
      ctx.restore();
    }

    // liens : épaisseur (lines) et visibilité des éléments éteints (idle) réglables dans « Apparence »
    const L = AP.lines, I = AP.idle;
    ctx.lineCap = 'round';
    const faisceau = (n) => {
      const a = Math.min(n.al, C.al);
      if (a < 0.01) return;
      const kb = 0.5 + 0.5 * L;
      // source qui charge la batterie : le faisceau vers la maison ne porte que la part qui y va (n.wc)
      const pw = n.pc != null ? n.pc : n.pw0, actif = n.live && (n.w > 0 || n.kind === 'source') && !(n.wc != null && n.wc < 20);
      if (sobre && actif) { ctx.strokeStyle = ceRgba(n.hue, 0.85 * a); ctx.lineWidth = (1.4 + 4 * pw) * L; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(n.sx, n.sy); ctx.lineTo(C.sx, C.sy); ctx.stroke(); }
      else if (actif) this._beam(n.sx, n.sy, C.sx, C.sy, (0.7 + 1.4 * pw) * kb, (1.6 + 10 * Math.max(pw, 0.1)) * kb, n.hue, a);
      else { ctx.strokeStyle = `rgba(${ecTh.link},${((0.13 + 0.32 * I) * a).toFixed(3)})`; ctx.lineWidth = L; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(n.sx, n.sy); ctx.lineTo(C.sx, C.sy); ctx.stroke(); }
    };
    M.src.forEach(faisceau);
    C.kids.forEach(faisceau);
    // charge de la batterie : arc direct depuis le solaire et/ou le réseau, sans passer par la maison
    const F = this._flux;
    if (F) F.l.forEach((l) => { l.Q = this._arcQ(l.a, F.b); this._arcFlux(l.a, F.b, l.w, sobre, L, l.Q); });
    M.all.forEach((n) => {
      if (n.dep < 2 || n.al < 0.01) return;
      const P = n.par, a = Math.min(n.al, P.al);
      ctx.beginPath(); ctx.moveTo(P.sx, P.sy); ctx.lineTo(n.sx, n.sy);
      if (n.live) {
        ctx.setLineDash([3, 5]); ctx.lineDashOffset = (n.sk ? 1 : -1) * t * (16 + 34 * n.pw0);
        ctx.strokeStyle = ceRgba(n.hue, (0.7 + 0.25 * I) * a); ctx.lineWidth = (1 + 1.8 * n.pw0) * L;
      } else {
        ctx.setLineDash(I > 0.5 ? [3, 5] : [1.5, 4.5]); ctx.lineDashOffset = 0;
        ctx.strokeStyle = `rgba(${ecTh.link},${((0.24 + 0.36 * I) * a).toFixed(3)})`; ctx.lineWidth = L;
      }
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // particules : l'énergie circule des sources vers la maison, puis vers chaque appareil
    if (!this._rm && T.fx.particles) {
      ctx.globalCompositeOperation = 'lighter';
      M.src.forEach((n) => {
        if (!n.live || n.al < 0.05 || (n.wc != null && n.wc < 20)) return;
        const r = n.res, w = n.wc != null ? n.wc : n.w || 200;
        const sortant = (n.k === 'net' && r.exp) || (n.k === 'batt' && !r.rev);
        if (sortant) this._parts(C, n, w, n.hue, t, n.seed, n.al); else this._parts(n, C, w, n.hue, t, n.seed, n.al);
      });
      if (F) F.l.forEach((l) => this._arcParts(l.a, F.b, l.w, t, l.Q || this._arcQ(l.a, F.b)));
      M.all.forEach((n) => { if (n.dep >= 1 && n.live && n.w > 0 && n.al > 0.05) { if (n.sk) this._parts(n, n.par, n.w, n.hue, t, n.seed, Math.min(n.al, n.par.al)); else this._parts(n.par, n, n.w, n.hue, t, n.seed, Math.min(n.al, n.par.al)); } });
      ctx.globalCompositeOperation = 'source-over';
    }

    // orbes
    this._hits = [];
    M.ordre.forEach((n) => { if (n !== this._fn) this._orbe(n, t); });
    if (this._fn) this._orbe(this._fn, t);

    // étiquettes (masquées en mode zoom, remplacées par le calque HTML)
    if (gA > 0.3) M.ordre.forEach((n) => this._etiq(n));
    if (this._edit) this._edDessin(t);
  }

  _beam(ax, ay, bx, by, wa, wb, hue, a) {
    const c = this._ctx, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, li = ceMix(hue, '#ffffff', 0.45);
    c.globalCompositeOperation = 'lighter';
    const poly = (k, al) => {
      c.beginPath();
      c.moveTo(ax + nx * wa * k, ay + ny * wa * k); c.lineTo(bx + nx * wb * k, by + ny * wb * k);
      c.lineTo(bx - nx * wb * k, by - ny * wb * k); c.lineTo(ax - nx * wa * k, ay - ny * wa * k); c.closePath();
      const g = c.createLinearGradient(ax, ay, bx, by);
      g.addColorStop(0, ceRgba(hue, 0.05 * al)); g.addColorStop(0.45, ceRgba(hue, 0.35 * al)); g.addColorStop(1, ceRgba(li, al));
      c.fillStyle = g; c.fill();
    };
    poly(3.2, 0.14 * a); poly(1, 0.6 * a);
    const g = c.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, ceRgba(li, 0.1 * a)); g.addColorStop(1, ceRgba('#ffffff', 0.75 * a));
    c.strokeStyle = g; c.lineWidth = 0.9; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    c.globalCompositeOperation = 'source-over';
  }

  _parts(A, B, w, hue, t, seed, a) {
    const c = this._ctx, pw = cePW(w), L = Math.hypot(B.sx - A.sx, B.sy - A.sy);
    if (L < 4) return;
    const nb = ceClamp(Math.round(2 + Math.sqrt(w) / 7), 2, 10), v = (55 + 160 * pw) / L, li = ceMix(hue, '#ffffff', 0.6);
    const rad = 1.3 + 1.7 * pw;
    for (let i = 0; i < nb; i++) {
      const f = (t * v + i / nb + seed) % 1, x = A.sx + (B.sx - A.sx) * f, y = A.sy + (B.sy - A.sy) * f, al = Math.sin(f * Math.PI) * a;
      c.fillStyle = ceRgba(hue, 0.22 * al); c.beginPath(); c.arc(x, y, rad * 3.2, 0, 6.283); c.fill();
      c.fillStyle = ceRgba(li, 0.95 * al); c.beginPath(); c.arc(x, y, rad, 0, 6.283); c.fill();
    }
  }

  // arc source → batterie, bombé vers l'extérieur (à l'écart de la maison)
  // la courbure est choisie pour ne traverser aucune étiquette (sources et circuits), en gardant la précédente si elle convient
  _arcQ(A, B) {
    const C = this._M.centre, mx = (A.sx + B.sx) / 2, my = (A.sy + B.sy) / 2, D = Math.hypot(B.sx - A.sx, B.sy - A.sy);
    let dx = mx - C.sx, dy = my - C.sy, d = Math.hypot(dx, dy);
    if (d < 20) { const ux = B.sx - A.sx, uy = B.sy - A.sy, u = Math.hypot(ux, uy) || 1; dx = -uy / u; dy = ux / u; d = 1; }
    const Qk = (k) => ({ x: mx + dx / d * k * D, y: my + dy / d * k * D });
    const boites = this._M.src.concat(this._M.centre.kids).filter((n) => n.al > 0.1).map((n) => this._boite(n));
    // note d'une courbure (plus bas = mieux) : étiquettes traversées, passage près de la maison, sortie de l'écran
    const pres = 0.6 * Math.min(Math.hypot(A.sx - C.sx, A.sy - C.sy), Math.hypot(B.sx - C.sx, B.sy - C.sy));
    const note = (k) => {
      const Q = Qk(k);
      let s = Math.abs(k - 0.3) * 4;
      for (let i = 1; i < 40; i++) {
        const f = i / 40, e = 1 - f, x = e * e * A.sx + 2 * e * f * Q.x + f * f * B.sx, y = e * e * A.sy + 2 * e * f * Q.y + f * f * B.sy;
        if (x < 4 || y < 4 || x > this._W - 4 || y > this._H - 4) s += 3;
        if (Math.hypot(x - C.sx, y - C.sy) < pres) s += 2;
        if (Math.hypot(x - A.sx, y - A.sy) < A.sr + 3 || Math.hypot(x - B.sx, y - B.sy) < B.sr + 3) continue;
        for (const b of boites) if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) s += 5;
      }
      return s;
    };
    let best = 0.3, bn = Infinity;
    for (const k of [0.3, 0.42, 0.55, 0.7, 0.85, 1, 0.18, 0.08, -0.15, -0.3]) { const n = note(k); if (n < bn) { bn = n; best = k; } }
    // on garde la courbure précédente si elle reste presque aussi bonne (pas de sauts d'une image à l'autre) ;
    // rien n'est mémorisé pendant l'animation d'ouverture
    this._arcK = this._arcK || {};
    const cle = A.path + '>' + B.path, k0 = this._arcK[cle];
    if (k0 != null && note(k0) <= bn + 3) best = k0;
    if (A.ip >= 1 && B.ip >= 1) this._arcK[cle] = best;
    return Qk(best);
  }

  // rectangle approximatif de l'étiquette d'une orbe (nom + pastilles), comme la dessine _etiq
  _boite(n) {
    const c = this._ctx, C = this._M.centre, side = n.sx < C.sx - 6 ? -1 : 1;
    const x = n.sx + side * (n.sr + 13 + (n.kind === 'hub' ? n.sr * 0.25 : 0));
    c.font = `600 ${n.dep === 1 || n.kind === 'source' ? 15 : 12.5}px ${CE_SANS}`;
    let w = c.measureText(n.name || '').width;
    c.font = `600 11px ${CE_MONO}`;
    w = Math.max(w, c.measureText(this._court(n) || '').width + 12 + (n.kind === 'hub' ? 50 : 0)) + 6;
    return side > 0 ? [x - 4, n.sy - 24, x + w, n.sy + 21] : [x - w, n.sy - 24, x + 4, n.sy + 21];
  }

  _arcFlux(A, B, w, sobre, L, Q) {
    const c = this._ctx, a = Math.min(A.al, B.al);
    if (a < 0.01) return;
    const pw = cePW(w), g = c.createLinearGradient(A.sx, A.sy, B.sx, B.sy);
    const trace = () => { c.beginPath(); c.moveTo(A.sx, A.sy); c.quadraticCurveTo(Q.x, Q.y, B.sx, B.sy); c.stroke(); };
    c.save(); c.setLineDash([]); c.lineCap = 'round';
    if (sobre) {
      g.addColorStop(0, ceRgba(A.hue, 0.85 * a)); g.addColorStop(1, ceRgba(B.hue, 0.85 * a));
      c.strokeStyle = g; c.lineWidth = (1.2 + 3 * pw) * L; trace();
    } else {
      c.globalCompositeOperation = 'lighter';
      g.addColorStop(0, ceRgba(A.hue, 0.16 * a)); g.addColorStop(1, ceRgba(B.hue, 0.16 * a));
      c.strokeStyle = g; c.lineWidth = (5 + 12 * pw) * (0.5 + 0.5 * L); trace();
      const g2 = c.createLinearGradient(A.sx, A.sy, B.sx, B.sy);
      g2.addColorStop(0, ceRgba(ceMix(A.hue, '#ffffff', 0.35), 0.75 * a)); g2.addColorStop(1, ceRgba(ceMix(B.hue, '#ffffff', 0.35), 0.75 * a));
      c.strokeStyle = g2; c.lineWidth = (0.9 + 1.6 * pw) * L; trace();
    }
    c.restore();
  }

  _arcParts(A, B, w, t, Q) {
    const c = this._ctx, a = Math.min(A.al, B.al);
    if (a < 0.05) return;
    const pw = cePW(w), L = Math.hypot(B.sx - A.sx, B.sy - A.sy) * 1.1;
    if (L < 4) return;
    const nb = ceClamp(Math.round(2 + Math.sqrt(w) / 7), 2, 10), v = (55 + 160 * pw) / L, rad = 1.3 + 1.7 * pw;
    for (let i = 0; i < nb; i++) {
      const f = (t * v + i / nb + A.seed) % 1, e = 1 - f, x = e * e * A.sx + 2 * e * f * Q.x + f * f * B.sx, y = e * e * A.sy + 2 * e * f * Q.y + f * f * B.sy;
      const hue = ceMix(A.hue, B.hue, f), al = Math.sin(f * Math.PI) * a;
      c.fillStyle = ceRgba(hue, 0.22 * al); c.beginPath(); c.arc(x, y, rad * 3.2, 0, 6.283); c.fill();
      c.fillStyle = ceRgba(ceMix(hue, '#ffffff', 0.6), 0.95 * al); c.beginPath(); c.arc(x, y, rad, 0, 6.283); c.fill();
    }
  }

  _orbe(n, t) {
    const c = this._ctx, x = n.sx, y = n.sy, R = n.sr, a = n.al;
    if (a < 0.01 || R < 0.5) return;
    const vivant = n.live || n.kind === 'centre';
    const down = n.res && n.res.s === 'down';
    // maison : aux couleurs de ses sources du moment (dégradé si plusieurs)
    const mix = n.kind === 'centre' && !down ? this._mixCentre() : null;
    const hue = down ? '#C9535B' : mix ? mix.hue : vivant ? n.hue : ceMix(n.hue, '#56636B', 0.72);
    const pw = n.kind === 'centre' ? Math.max(0.35, n.pw0) : n.pw0, light = ceMix(hue, '#ffffff', 0.6);
    const foc = n === this._fn && this._fk > 0.05;
    c.save();
    const fx = ecTh.fx;
    // halo (selon le thème)
    if (vivant && fx.glow) {
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(x, y, R * 0.6, x, y, R * (2.3 + 1.4 * pw));
      g.addColorStop(0, ceRgba(hue, (0.3 + 0.25 * pw) * a)); g.addColorStop(1, ceRgba(hue, 0));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R * (2.3 + 1.4 * pw), 0, 6.283); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    // couronne « onde » : des épines dont l'amplitude suit la puissance
    if (n.kind !== 'leaf' && R > 9 && fx.spikes) {
      const nb =Math.round(ceClamp(R * 2.4, 56, 150)), r0 = R * 1.14, amp = R * (vivant ? 0.1 + 0.62 * pw : 0.07);
      c.beginPath();
      for (let i = 0; i < nb; i++) {
        const an = i / nb * 6.283 + t * 0.04, nz = 0.5 + 0.5 * Math.sin(i * 1.93 + n.seed + t * 2.2) * Math.cos(i * 0.71 - t * 1.6 + n.seed);
        const r1 = r0 + amp * (0.2 + 0.8 * nz) + 0.8;
        c.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); c.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1);
      }
      c.strokeStyle = ceRgba(light, (vivant ? 0.55 : 0.22) * a); c.lineWidth = R > 30 ? 1.1 : 0.9; c.stroke();
    }
    // anneaux en rotation (centre et orbe zoomée)
    if (n.kind === 'centre' || foc) {
      c.lineWidth = 1;
      c.setLineDash([2, 6]); c.lineDashOffset = t * 8; c.strokeStyle = ceRgba(light, 0.32 * a);
      c.beginPath(); c.arc(x, y, R * 1.95, 0, 6.283); c.stroke();
      c.setLineDash([14, 10, 2, 10]); c.lineDashOffset = -t * 5; c.strokeStyle = ceRgba(light, 0.18 * a);
      c.beginPath(); c.arc(x, y, R * 2.2, 0, 6.283); c.stroke();
      c.setLineDash([]);
    }
    // sphère
    if (mix && mix.segs.length > 1) {
      // bandes verticales, dans l'ordre des orbes au-dessus : solaire à gauche, réseau au centre, batterie à droite ; puis le modelé
      const lg = c.createLinearGradient(x - R, y, x + R, y);
      let acc = 0;
      mix.segs.forEach((s, i) => {
        if (i === 0) lg.addColorStop(0, ceRgba(s.c, a));
        lg.addColorStop(ceClamp(acc + s.f / 2, 0, 1), ceRgba(s.c, a));
        acc += s.f;
        if (i === mix.segs.length - 1) lg.addColorStop(1, ceRgba(s.c, a));
      });
      c.fillStyle = lg; c.beginPath(); c.arc(x, y, R, 0, 6.283); c.fill();
      const sh = c.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.05, x, y, R * 1.05);
      sh.addColorStop(0, `rgba(255,255,255,${(0.6 * a).toFixed(3)})`); sh.addColorStop(0.42, 'rgba(255,255,255,0)');
      sh.addColorStop(0.85, `rgba(0,0,0,${(0.45 * a).toFixed(3)})`); sh.addColorStop(1, `rgba(0,0,0,${(0.72 * a).toFixed(3)})`);
      c.fillStyle = sh; c.beginPath(); c.arc(x, y, R, 0, 6.283); c.fill();
    } else {
      const g = c.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.05, x, y, R * 1.05);
      g.addColorStop(0, ceRgba(ceMix(hue, '#ffffff', 0.78), a)); g.addColorStop(0.42, ceRgba(hue, a));
      g.addColorStop(0.85, ceRgba(ceMix(hue, '#000000', 0.5), a)); g.addColorStop(1, ceRgba(ceMix(hue, '#000000', 0.75), a));
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 6.283); c.fill();
    }
    c.strokeStyle = `rgba(255,255,255,${(0.2 * a).toFixed(3)})`; c.lineWidth = 1; c.stroke();
    if (R > 6) {
      const sg = c.createRadialGradient(x - R * 0.32, y - R * 0.42, 0, x - R * 0.32, y - R * 0.42, R * 0.42);
      sg.addColorStop(0, `rgba(255,255,255,${(0.55 * a).toFixed(3)})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sg; c.beginPath(); c.arc(x - R * 0.32, y - R * 0.42, R * 0.42, 0, 6.283); c.fill();
    }
    if (down) { c.strokeStyle = ceRgba('#E2626B', 0.8 * a); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, R + 3, 0, 6.283); c.stroke(); }
    // alerte : halo rouge et deux ondes qui s'élargissent (même dans les thèmes sans effets)
    if (this._alarme(n)) {
      const tt = this._rm ? 0.3 : (performance.now() / 1000) % 1.4 / 1.4;
      const gr = c.createRadialGradient(x, y, R * 0.8, x, y, R * 2.6);
      gr.addColorStop(0, ceRgba('#FF3B3B', (0.45 + 0.2 * Math.sin(tt * 6.283)) * a)); gr.addColorStop(1, ceRgba('#FF3B3B', 0));
      c.fillStyle = gr; c.beginPath(); c.arc(x, y, R * 2.6, 0, 6.283); c.fill();
      [0, 0.5].forEach((o) => {
        const k = (tt + o) % 1;
        c.strokeStyle = ceRgba('#FF4D4D', (1 - k) * 0.9 * a); c.lineWidth = 2.2;
        c.beginPath(); c.arc(x, y, R + 4 + k * R * 1.4, 0, 6.283); c.stroke();
      });
    }
    c.restore();
    this._contenu(n, x, y, R, a, hue, vivant);
    if (n.res && n.res.ph) this._anneauPhases(n.res.ph, x, y, R, a);
    if (this._tri && n.phi !== undefined && n.kind !== 'centre' && n.kind !== 'source' && a > 0.1) {
      const c = this._ctx, rp = ceClamp(R * 0.24, 2.6, 5), cols = n.phi === 'tri' ? EC_PH_COUL : [EC_PH_COUL[n.phi]];
      cols.forEach((col, i) => {
        const an = -0.785 + (i - (cols.length - 1) / 2) * 0.42, px = x + Math.cos(an) * (R + rp * 0.6), py = y + Math.sin(an) * (R + rp * 0.6);
        c.beginPath(); c.arc(px, py, rp, 0, 6.283); c.fillStyle = ceRgba(col, 0.95 * a); c.fill();
        c.lineWidth = 1; c.strokeStyle = `rgba(0,0,0,${(0.45 * a).toFixed(3)})`; c.stroke();
      });
    }
    if (a > 0.3 || n === this._fn) this._hits.push({ n, x, y, r: Math.max(R + 6, 12) });
  }

  // triphasé : un arc par phase autour de l'orbe réseau, épaisseur et éclat selon la charge de la phase
  _anneauPhases(P, x, y, R, a) {
    const c = this._ctx, k = P.ab.length, mx = Math.max(...P.ab.map((v) => v || 0), 1e-9), pas = 6.2832 / k, span = pas - 0.22;
    c.save(); c.lineCap = 'round';
    P.ab.forEach((v, i) => {
      const a0 = -1.5708 + i * pas - span / 2, q = v == null ? 0 : v / mx;
      c.strokeStyle = ceRgba(EC_PH_COUL[i % 3], (v == null ? 0.18 : 0.35 + 0.6 * q) * a);
      c.lineWidth = 1.5 + 5 * q;
      c.beginPath(); c.arc(x, y, R + 8 + c.lineWidth / 2, a0, a0 + span); c.stroke();
    });
    c.restore();
  }

  // contenu de l'orbe (orb: icon | image | power | name | percent | none), si elle est assez grande pour rester lisible
  _contenu(n, x, y, R, a, hue, vivant) {
    const AP = this._ap || ecApparence({});
    const mode = n.orb || AP.orb;
    if (!mode || mode === 'none' || R < 9 || a < 0.05) return;
    const c = this._ctx, al = a * (vivant ? 1 : 0.65);
    const [r, g, b] = ceRgb(hue), clair = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72;
    const coul = clair ? `rgba(22,34,43,${(0.85 * al).toFixed(3)})` : `rgba(255,255,255,${(0.95 * al).toFixed(3)})`;
    c.save();
    if (mode === 'icon') {
      const p = ecIcone(n.icon);
      if (p) {
        const s = R * 1.15;
        c.translate(x - s / 2, y - s / 2); c.scale(s / 24, s / 24);
        c.shadowColor = clair ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.55)'; c.shadowBlur = 3;
        c.fillStyle = coul; c.fill(p);
      }
    } else if (mode === 'image') {
      const im = ecImage(n.img);
      if (im) {
        const s = R * 1.55, k = Math.min(s / im.naturalWidth, s / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
        c.beginPath(); c.arc(x, y, R * 0.92, 0, 6.283); c.clip();
        c.globalAlpha = al; c.drawImage(im, x - w / 2, y - h / 2, w, h);
      }
    } else {
      let t = mode === 'power' ? (n.w > 0 ? EC.fW(n.w) : (n.res && n.res.s === 'down' ? '—' : '0 W'))
        : mode === 'percent' ? (n.kind === 'centre' ? '100 %' : (this._pct(n) !== null ? this._pct(n) + ' %' : ''))
        : mode === 'info' ? (this._info(n) || '')
        : (n.titre || n.name);
      if (mode === 'power' && n.k === 'batt') t = String((n.res && n.res.v) || '').split(' · ')[0];
      if (!t) { c.restore(); return; }
      let fs = Math.min(R * 0.62, 26);
      c.font = `700 ${fs}px ${mode === 'name' ? CE_SANS : CE_MONO}`;
      const lim = R * 1.7, mw = c.measureText(t).width;
      if (mw > lim) { fs = Math.max(7, fs * lim / mw); c.font = `700 ${fs}px ${mode === 'name' ? CE_SANS : CE_MONO}`; }
      if (fs < 7.5) { c.restore(); return; }
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = clair ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.7)'; c.shadowBlur = 4;
      c.fillStyle = coul; c.fillText(t, x, y + fs * 0.04);
    }
    c.restore();
  }

  _txt(s, x, y, font, col, align) {
    const c = this._ctx; c.font = font; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle';
    c.fillText(s, x, y);
  }

  // info supplémentaire (info:) : n'importe quelle entité, mise en forme par HA (unité, langue)
  _info(n) {
    const s = n.inf && this._hass && this._hass.states[n.inf];
    if (!s || s.state === 'unavailable' || s.state === 'unknown') return null;
    try { if (this._hass.formatEntityState) return this._hass.formatEntityState(s); } catch (e) { /* ancien HA */ }
    const v = Number(s.state), u = s.attributes.unit_of_measurement;
    return (Number.isFinite(v) && s.state.trim() !== '' ? ecVirg(String(Math.round(v * 10) / 10)) : s.state) + (u ? ' ' + u : '');
  }

  // pastilles alignées sur une ligne, dans l'ordre de lecture, côté droit ou gauche de l'orbe
  _rangee(items, x, y, side, a) {
    const c = this._ctx; c.font = `600 11px ${CE_MONO}`;
    const L = items.map((it) => c.measureText(it[0]).width + 12), tot = L.reduce((s, w) => s + w, 0) + 5 * (items.length - 1);
    let xx = side < 0 ? x - tot : x;
    items.forEach((it, i) => { this._chip(it[0], xx, y, it[1], 'left', a * (it[2] || 1)); xx += L[i] + 5; });
  }

  _chip(s, x, y, col, align, a) {
    const c = this._ctx; c.font = `600 11px ${CE_MONO}`;
    const w = c.measureText(s).width + 12, h = 18, x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    c.globalAlpha = a;
    c.fillStyle = 'rgba(6,14,15,.8)'; c.beginPath();
    if (c.roundRect) c.roundRect(x0, y - h / 2, w, h, 5); else c.rect(x0, y - h / 2, w, h);
    c.fill(); c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = col; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, x0 + 6, y + 0.5);
    c.globalAlpha = 1;
    return [x0, x0 + w];
  }

  _etiq(n) {
    const a = n.al * ceClamp((this._gA - 0.3) / 0.5, 0, 1), C = this._M.centre;
    if (a < 0.05 || n === this._fn && this._fk > 0.2) return;
    if (n.kind === 'centre') {
      const labC = (this._ap && this._ap.labels) || 'all';
      if (labC === 'none' && this._hov !== n) return;
      // nom de la maison : placé dans la direction la plus libre (loin des faisceaux), de préférence en bas
      const angs = this._M.src.concat(C.kids).filter((k) => k.al > 0.05).map((k) => Math.atan2(k.sy - n.sy, k.sx - n.sx));
      const ecart = (u, v) => { const d = Math.abs(u - v) % 6.2832; return d > 3.1416 ? 6.2832 - d : d; };
      const note = (u) => (angs.length ? Math.min(...angs.map((v) => ecart(u, v))) : 3.14) - 0.25 * ecart(u, 1.5708) / 3.1416;
      let best = this._angM != null ? this._angM : 1.5708, bs = note(best);
      for (let k = 0; k < 36; k++) { const u = k * 0.17453; const s = note(u); if (s > bs + 0.06) { best = u; bs = s; } }
      this._angM = best;
      const cs = Math.cos(best), sn = Math.sin(best), d = n.sr * 1.3 + 30;
      const px = n.sx + cs * d, py = n.sy + sn * d;
      const al = cs > 0.35 ? 'left' : cs < -0.35 ? 'right' : 'center';
      const y = sn > 0.35 ? py + 6 : sn < -0.35 ? py - 32 : py - 12;
      this._txt(n.titre || ecT('Maison'), px, y, `600 17px ${CE_SANS}`, `rgba(${ecTh.ink},${(0.96 * a).toFixed(3)})`, al);
      if (labC === 'all' || this._hov === n) {
        const inf = this._info(n);
        this._chip(this._court(n), px, y + 22, CE_CENTRE, al, a);
        if (inf) this._chip(inf, px, y + 44, '#CFE7E1', al, a * 0.85);
      }
      return;
    }
    const side = n.sx < C.sx - 6 ? -1 : 1, al = side < 0 ? 'right' : 'left';
    const x = n.sx + side * (n.sr + (n.kind === 'leaf' ? 8 : 13) + (n.kind === 'hub' ? n.sr * 0.25 : 0));
    const hov = this._hov === n, zoom = this._s >= 1.05;
    // étiquettes : all = nom + valeurs ; name = nom seul ; none = rien (sauf au survol)
    const lab = (this._ap && this._ap.labels) || 'all';
    if (lab === 'none' && !hov) return;
    const chips = lab === 'all' || hov;
    if (n.kind === 'leaf') {
      // appareil éteint : nom seul, en discret (sinon il passe inaperçu, ex. le four)
      const inf = chips ? this._info(n) : null;
      if (!(hov || zoom || n.live || n.res.s === 'down' || this._alarme(n))) {
        // appareil éteint : nom discret, et son info (ex. température du radiateur) en retrait
        if (!inf) { this._txt(n.name, x, n.sy, `500 10.5px ${CE_SANS}`, `rgba(${ecTh.ink},${((0.38 + 0.32 * ((this._ap && this._ap.idle) || 0)) * a).toFixed(3)})`, al); return; }
        this._txt(n.name, x, n.sy - 9, `500 10.5px ${CE_SANS}`, `rgba(${ecTh.ink},${((0.38 + 0.32 * ((this._ap && this._ap.idle) || 0)) * a).toFixed(3)})`, al);
        this._rangee([[inf, '#CFE7E1', 0.7]], x, n.sy + 9, side, a);
        return;
      }
      this._txt(n.name, x, n.sy - 9, `500 11.5px ${CE_SANS}`, `rgba(${ecTh.ink},${((n.live || hov ? 0.9 : 0.6) * a).toFixed(3)})`, al);
      if (chips) this._rangee([[this._court(n), this._couleur(n)]].concat(inf ? [[inf, '#CFE7E1', 0.85]] : []), x, n.sy + 9, side, a);
      return;
    }
    const grand = n.dep === 1 || n.kind === 'source';
    const fs = grand ? 15 : 12.5;
    this._txt(n.name, x, n.sy - 10, `600 ${fs}px ${CE_SANS}`, `rgba(${ecTh.ink},${((n.live || grand ? 0.96 : 0.6) * a).toFixed(3)})`, al);
    // puissance puis part de la maison, dans cet ordre de lecture des deux côtés
    const p = n.kind === 'hub' ? this._pct(n) : null, pt = p !== null ? p + ' %' : null;
    if (!chips) return;
    const inf = this._info(n);
    const ext = [];
    if (n.brid) ext.push([ecT('bridé'), '#F2A63B']);
    if (n.k === 'prod' && n.kind === 'source' && ecMode === 'day' && !this._ref && this._prevWh != null) ext.push([ecFE(this._prevWh) + ' ' + ecT('prévus'), '#CFE7E1', 0.85]);
    this._rangee([[this._court(n), this._couleur(n)]].concat(pt ? [[pt, '#CFE7E1', 0.85]] : [], ext, inf ? [[inf, '#CFE7E1', 0.85]] : []), x, n.sy + 10, side, a);
    const P = n.res && n.res.ph;
    if (P && P.niveau !== 'down') { const nv = EC_PH_NIV[P.niveau]; this._chip('⚖ ' + (P.imb != null ? P.imb + ' % · ' : '') + ecT(nv[1]) + (P.est ? ' · ' + ecT('estimé') : ''), x, n.sy + 31, nv[0], al, a); }
  }

  _toucher(x, y) {
    const h = this._hits || [];
    for (let i = h.length - 1; i >= 0; i--) { const k = h[i]; if (Math.hypot(x - k.x, y - k.y) <= k.r) return k.n; }
    return null;
  }

  // ---------- interactions ----------
  _pointeurs() {
    const cv = this._cv, pts = new Map();
    let last = null, pinch = null;
    this._moved = false;
    const loc = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoomAt = (f, cx, cy) => {
      const ns = ceClamp(this._s * f, 0.25, 2.6);
      this._tx = cx - (cx - this._tx) * (ns / this._s); this._ty = cy - (cy - this._ty) * (ns / this._s); this._s = ns;
      this._tw = null; this._user = true;
    };
    const centre = () => [this._W / 2, this._H / 2];
    const zb = (f) => { if (this._foc) return; const [cx, cy] = centre(), ns = ceClamp(this._s * f, 0.25, 2.6); this._camera(ns, cx - (cx - this._tx) * (ns / this._s), cy - (cy - this._ty) * (ns / this._s), 300); this._user = true; };
    this.$('zi').addEventListener('click', () => zb(1.3));
    this.$('zo').addEventListener('click', () => zb(1 / 1.3));
    this.$('fit').addEventListener('click', () => { if (this._foc) this._sortir(); this._user = false; this._ajuster(true); });
    cv.addEventListener('wheel', (e) => { if (this._foc) return; e.preventDefault(); const [x, y] = loc(e); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, x, y); }, { passive: false });
    cv.addEventListener('pointerdown', (e) => {
      if (this._foc) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); this._moved = false;
      if (pts.size === 1) last = { x: e.clientX, y: e.clientY };
      // édition : appui sur une orbe déplaçable = début d'un glisser (sinon on déplace la vue)
      this._drag = null;
      if (this._edit && pts.size === 1) {
        const [x, y] = loc(e), n = this._plusAt(x, y) ? null : this._toucher(x, y);
        if (n && n.kind !== 'centre' && !n.virt) this._drag = { n, on: false, x, y, x0: x, y0: y, cible: null };
      }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; }
    });
    cv.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) {
        if (this._foc || e.pointerType === 'touch') return;
        const [x, y] = loc(e), n = this._toucher(x, y);
        this._hov = n; cv.classList.toggle('hov', !!n);
        return;
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), r = cv.getBoundingClientRect();
        zoomAt(d / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top); pinch.d = d; this._moved = true; return;
      }
      if (this._drag && pts.size === 1) {
        const [x, y] = loc(e), g = this._drag;
        if (!g.on && Math.hypot(x - g.x0, y - g.y0) > 7) { g.on = true; this._moved = true; cv.setPointerCapture(e.pointerId); cv.classList.add('drag'); }
        g.x = x; g.y = y;
        if (g.on) { const c = this._toucher(x, y); g.cible = c && g.n.kind !== 'source' && this._edCibleOk(g.n, c) ? c : null; }
        return;
      }
      if (last) {
        const dx = e.clientX - last.x, dy = e.clientY - last.y;
        if (!this._moved && Math.abs(dx) + Math.abs(dy) > 4) { this._moved = true; cv.classList.add('drag'); cv.setPointerCapture(e.pointerId); }
        if (this._moved) { this._tx += dx; this._ty += dy; this._tw = null; this._user = true; }
        last = { x: e.clientX, y: e.clientY };
      }
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      const clic = !this._moved && pts.size === 1 && e.type === 'pointerup';
      pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
      if (!pts.size) { last = null; cv.classList.remove('drag'); }
      const g = this._drag;
      this._drag = null;
      // glisser sur une autre orbe = ranger dessous ; dans le vide = placer l'orbe à cet endroit
      if (g && g.on) { if (e.type === 'pointerup') { if (g.cible) this._edDeplacer(g.n, g.cible); else this._edPlacer(g.n, g.x - g.x0, g.y - g.y0); } return; }
      if (clic && this._edit) {
        const [x, y] = loc(e), p = this._plusAt(x, y);
        if (p) { this._edAjouter(p); return; }
        const t = this._toucher(x, y);
        if (t && t.virt) { this._toast(ecT('« Autres » est calculée automatiquement : réglage dans le panneau de la maison.')); return; }
        this._edSel(t);
        return;
      }
      if (clic) {
        const [x, y] = loc(e), n = this._toucher(x, y);
        if (!n) { if (this._dsel) this._fermer(); return; }
        if (n.kind === 'centre' || (n.kids.length && n.kind !== 'source' && !n.sk)) this._focus(n); else this._detail(n);
      }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (!pts.size) { this._hov = null; cv.classList.remove('hov'); } });
  }

  // ---------- zoom sur une orbe ----------
  _focus(n) {
    if (!n.kids.length) { this._detail(n); return; }
    if (!this._foc) this._camSave = { s: this._s, tx: this._tx, ty: this._ty };
    if (this._fn !== n) this._fk = 0;
    this._foc = n; this._fn = n; this._focT = performance.now();
    const { ax, ay } = this._ancre();
    const s2 = ceClamp(this._camSave.s * 1.5, 0.6, 2);
    this._camera(s2, ax - n.wx * s2, ay - n.wy * s2, 950);
    const hubs = n.kids.filter((c) => c.kids.length).sort((a, b) => b.w - a.w);
    this._csel = hubs[0] || null;
    this._hov = null; this._cv.classList.remove('hov');
    this.$('wrap').classList.add('foc');
    this._renderFocus(true);
    this._detail(n);
  }

  _sortir() {
    if (!this._foc) return;
    this._foc = null; this._csel = null;
    const c = this._camSave;
    if (c) this._camera(c.s, c.tx, c.ty, 850);
    this.$('wrap').classList.remove('foc');
    const L = this.$('foc');
    L.classList.add('out');
    setTimeout(() => { if (!this._foc) { L.innerHTML = ''; L.classList.remove('out'); } }, 380);
    this._fermer();
  }

  // Échap / fil d'Ariane : remonter d'un niveau
  _remonter() {
    const n = this._foc;
    if (!n) return;
    if (n.par && n.par !== this._M.centre) this._focus(n.par); else this._sortir();
  }

  _renderFocus(anim) {
    const L = this.$('foc');
    L.classList.remove('out'); L.innerHTML = '';
    this._mode();
    const n = this._foc;
    if (!n) return;
    const { Aw, ax, ay } = this._ancre(), H = this._H, S = this._S;
    const na = anim ? '' : ' na';
    const svg = document.createElementNS(CE_NS, 'svg');
    L.append(svg);
    const chemin = (d, sel, delai, c) => {
      const p = document.createElementNS(CE_NS, 'path');
      p.setAttribute('d', d); p.setAttribute('pathLength', '1'); p.setAttribute('class', 'fp' + (sel ? ' sel' : '') + na);
      if (anim) p.style.animationDelay = delai + 's';
      svg.append(p);
      if (c.live && c.w > 0) {
        const f = document.createElementNS(CE_NS, 'path');
        f.setAttribute('d', d); f.setAttribute('pathLength', '100'); f.setAttribute('class', 'ff');
        f.style.stroke = ceMix(this._couleur(c), '#ffffff', 0.25); f.style.strokeWidth = (1.3 + 3.2 * cePW(c.w)).toFixed(1);
        f.style.animationDuration = (1.7 - cePW(c.w)).toFixed(2) + 's';
        svg.append(f);
      }
    };
    const couleurs = (e, c) => { const h = this._couleur(c); e.style.setProperty('--h', h); e.style.setProperty('--hr', ceRgb(h).join(',')); };

    // titre et chiffres de l'orbe
    const ti = ceEl('div', 'ftitle' + na);
    ti.style.left = ax + 'px'; ti.style.top = (ay - 140) + 'px';
    ti.innerHTML = '<b></b><span></span>';
    ti.firstChild.textContent = n.titre || n.name;
    ti.lastChild.textContent = this._court(n); ti.lastChild.style.color = n.kind === 'centre' ? CE_CENTRE : this._couleur(n);
    L.append(ti);
    const sub = ceEl('div', 'fsub' + na);
    sub.style.left = ax + 'px'; sub.style.top = (ay + 140) + 'px';
    const tags = [];
    const p = this._pct(n);
    if (p !== null && n.kind !== 'centre') tags.push(p + ecT(' % DE LA MAISON'));
    const fl = this._feuilles(n);
    tags.push(fl.filter((f) => f.live).length + ' / ' + fl.length + ecT(' EN MARCHE'));
    tags.forEach((x) => { const sp = ceEl('span'); sp.textContent = x; sub.append(sp); });
    L.append(sub);
    const ob = ceEl('button', 'orbbtn');
    ob.type = 'button'; ob.title = n.titre || n.name;
    Object.assign(ob.style, { left: (ax - 62) + 'px', top: (ay - 62) + 'px', width: '124px', height: '124px' });
    ob.addEventListener('click', () => this._detail(n));
    L.append(ob);

    // cartes des circuits
    const k = n.kids.length, gap = 10;
    const cw = ceClamp(Aw * 0.18, 182, 236), cx = Math.max(ax + 175, Aw * 0.35);
    const ch = ceClamp((H - 150 - gap * (k - 1)) / k, 40, 70);
    const tot = k * ch + (k - 1) * gap, y0 = ceClamp(ay - tot / 2, 70, Math.max(70, H - tot - 16));
    const x0 = ax + 70;
    n.kids.forEach((c, i) => {
      const y = y0 + i * (ch + gap), cy = y + ch / 2;
      c._cy = cy; c._cr = cx + cw;
      chemin(`M${x0} ${ay} C${x0 + (cx - x0) * 0.55} ${ay} ${cx - (cx - x0) * 0.45} ${cy} ${cx} ${cy}`, c === this._csel, 0.2 + i * 0.05, c);
      const b = ceEl('button', 'card' + (c === this._csel ? ' sel' : '') + (c.live ? '' : ' idle') + (this._alarme(c) ? ' alerte' : '') + (ch < 54 ? ' mini' : '') + (c === this._dsel && c !== this._csel ? ' det-on' : '') + na);
      b.type = 'button';
      Object.assign(b.style, { left: cx + 'px', top: y + 'px', width: cw + 'px', height: ch + 'px' });
      if (anim) b.style.animationDelay = (0.3 + i * 0.06) + 's';
      couleurs(b, c);
      b.style.setProperty('--ga', c.live ? (0.22 + 0.5 * cePW(c.w)).toFixed(2) : '0');
      b.innerHTML = '<div class="l1"><ha-icon></ha-icon><span class="v"></span><span class="pc"></span></div><div class="n"></div>';
      b.querySelector('ha-icon').setAttribute('icon', c.icon);
      b.querySelector('.v').textContent = this._court(c);
      const pc = this._pct(c);
      b.querySelector('.pc').textContent = pc !== null ? pc + ' %' : '';
      b.querySelector('.n').textContent = c.name + (c.kids.length ? ' · ' + c.kids.length : '');
      b.title = c.name;
      b.addEventListener('click', () => {
        if (c.kids.length && this._csel !== c) { this._csel = c; this._dsel = c; this._renderFocus(false); this._fanAnim(); }
        this._detail(c);
      });
      L.append(b);
    });

    // éventail des appareils du circuit choisi
    const c = this._csel;
    if (c && c.kids.length && c._cr) {
      const m = c.kids.length, droite = Aw - 12, ocx = c._cr + 24;
      const Rf = Math.min(330, droite - 215 - ocx), span = Math.min(H - 140, m * 54);
      const pos = [];
      if (Rf >= 110) {
        const Th = Math.asin(ceClamp(span / 2 / Rf, 0.12, 0.97));
        for (let i = 0; i < m; i++) { const th = m === 1 ? 0 : -Th + 2 * Th * i / (m - 1); pos.push([ocx + Rf * Math.cos(th), ay + Rf * Math.sin(th)]); }
      } else {
        for (let i = 0; i < m; i++) pos.push([c._cr + 60, ay - span / 2 + (m === 1 ? span / 2 : span * i / (m - 1))]);
      }
      c.kids.forEach((f, i) => {
        const [x, y] = pos[i];
        chemin(`M${c._cr} ${c._cy} C${c._cr + 80} ${c._cy} ${x - 80} ${y} ${x} ${y}`, false, 0.45 + i * 0.04, f);
        const b = ceEl('button', 'fan-i' + (f.live ? '' : f.res.s === 'down' ? ' down' : ' idle') + (this._alarme(f) ? ' alerte' : '') + (f === this._dsel ? ' sel' : '') + na + ' fi');
        b.type = 'button';
        Object.assign(b.style, { left: (x - 12) + 'px', top: (y - 21) + 'px' });
        if (anim) b.style.animationDelay = (0.55 + i * 0.05) + 's';
        couleurs(b, f);
        const part = c.w > 0 && f.w > 0 ? Math.max(1, Math.round(f.w / c.w * 5)) : 0;
        b.innerHTML = '<span class="dot"></span><span class="t"><b></b><span class="m"><span class="chip"></span><span class="bar">' +
          [0, 1, 2, 3, 4].map((j) => `<i class="${j < part ? 'on' : ''}"></i>`).join('') + '</span></span></span>';
        b.querySelector('b').textContent = f.name;
        b.querySelector('.chip').textContent = this._court(f);
        if (f.kids.length) { const s2 = ceEl('span', 'sub'); s2.textContent = f.kids.length + ' ›'; b.querySelector('.m').append(s2); }
        b.title = f.name + (f.kids.length ? ecT(' · cliquer pour explorer') : '');
        b.addEventListener('click', () => { if (f.kids.length) this._focus(f); else { this._detail(f); this._marquer(); } });
        L.append(b);
      });
    }
    this._crumbs();
  }

  // après un changement de carte : seul l'éventail est animé
  _fanAnim() {
    const L = this.$('foc');
    const fan = [...L.querySelectorAll('.fi')];
    fan.forEach((b, i) => { b.classList.remove('na'); b.style.animationDelay = (0.05 + i * 0.04) + 's'; });
    const ps = [...L.querySelectorAll('path.fp')].slice(this._foc.kids.length);
    ps.forEach((p, i) => { p.classList.remove('na'); p.style.animationDelay = (i * 0.03) + 's'; });
  }

  _marquer() {
    this.$('foc').querySelectorAll('.fi').forEach((b, i) => { const f = this._csel && this._csel.kids[i]; b.classList.toggle('sel', !!f && f === this._dsel); });
  }

  _feuilles(n) { const ks = n.kids.filter((c) => !c.virt); return ks.length ? ks.flatMap((c) => this._feuilles(c)) : [n]; }

  _crumbs() {
    const box = this.$('crumbs');
    box.innerHTML = '';
    const b0 = ceEl('button');
    b0.type = 'button'; b0.innerHTML = '<ha-icon icon="mdi:arrow-left"></ha-icon>' + ecT('Constellation');
    b0.addEventListener('click', () => this._sortir());
    box.append(b0);
    const ch = [];
    for (let p = this._foc; p; p = p.par) ch.unshift(p);
    ch.forEach((p, i) => {
      const sep = ceEl('span', 'sep'); sep.textContent = '›'; box.append(sep);
      if (i === ch.length - 1) { const s = ceEl('span', 'cur'); s.textContent = p.titre || p.name; box.append(s); return; }
      const b = ceEl('button'); b.type = 'button'; b.textContent = p.titre || p.name;
      b.addEventListener('click', () => this._focus(p));
      box.append(b);
    });
  }

  // ================= ÉDITION =================
  // On travaille sur une copie (this._draft) ; le modèle est reconstruit à chaque changement,
  // et chaque changement part vers l'éditeur de carte de HA, qui enregistre la carte (bouton Enregistrer de HA).
  _editer(on) {
    if (on) {
      if (this._per !== 'live') { this._per = 'live'; this._perBtns(); }
      if (this._foc) this._sortir();
      this._fermer();
      this._draft = JSON.parse(JSON.stringify(this._config));
      this._draft.home = this._draft.home || {};
      this._draft.sources = this._draft.sources || {};
      this._draft.nodes = this._draft.nodes || [];
    } else this._draft = null;
    this._edit = !!on; this._esel = null; this._drag = null; this._prixMode = null;
    this._rebatir();
    this.$('wrap').classList.toggle('edit', this._edit);
    this.$('ebar').hidden = !this._edit;
    this.$('edb').classList.toggle('on', this._edit);
    this.$('edp').classList.add('off');
    this._edDirty(false);
    // compteurs d'énergie remplis automatiquement pour les appareils qui en ont un (visibles et modifiables ensuite)
    if (on) {
      const nb = this._edRemplir();
      if (nb) { this._edDirty(true); this._rebatir(); this._toast(ecT('{a} compteur(s) d’énergie remplis automatiquement : « Enregistrer » pour les garder.', { a: nb })); }
    }
  }

  // energy: des nœuds mesurés en watts qui n'en ont pas, d'après le tableau Énergie ou le même appareil
  _edRemplir() {
    if (!this._P || !this._draft) return 0;
    let nb = 0;
    const voir = (l) => (l || []).forEach((d) => {
      if (d.entity && !d.energy && (!d.type || d.type === 'power')) { const c = ecCompteur(this._hass, this._P, d.entity); if (c) { d.energy = c; nb++; } }
      voir(d.children);
    });
    voir(this._draft.nodes);
    Object.values(this._draft.sources || {}).forEach((s) => voir(s && s.children));
    return nb;
  }

  _rebatir() {
    const old = new Map((this._M ? this._M.all : []).map((n) => [this._cle(n), n]));
    const cfgA = this._edit ? this._draft : this._config;
    this._ap = ecApparence(cfgA);
    ecTheme(this._ap.theme);
    const M = ceModele(cfgA, this._hass, this._edit);
    this._etirer(M);
    M.all.forEach((n) => { const o = old.get(this._cle(n)); if (o) n.pw0 = o.pw0; });
    this._M = M;
    this._ents = [...new Set(M.all.flatMap((n) => [n.e, n.pw, n.lw, n.inf, n.s2b, n.ctl, ...(n.es || [])].filter(Boolean)))];
    this.$('kpi').innerHTML = ''; this._kpi();
    this._t0 = performance.now() - 6000;
    this._update();
    if (!this._user) this._ajuster(true);
  }

  _cle(n) { return n.kind === 'centre' ? 'home' : n.kind === 'source' ? 'src:' + n.slot : n.virt ? 'virt:' + n.path : n.d; }
  _edNoeud() { const k = this._esel; return k ? this._M.all.find((n) => this._cle(n) === k) || null : null; }
  _plusAt(x, y) { const p = this._plusHit; return p && Math.hypot(x - p.x, y - p.y) <= p.r ? p.n : null; }
  // chaque changement du brouillon part vers l'éditeur de HA (config-changed), regroupé sur 150 ms
  _edDirty(b) {
    this._dirty = b;
    if (!b || !this._hote || !this._draft) return;
    clearTimeout(this._edT);
    this._edT = setTimeout(() => { if (this._draft) this._hote._envoyer(ecNettoyer(this._draft)); }, 150);
  }

  _toast(msg, err) {
    const t = this.$('toast');
    t.textContent = msg; t.classList.toggle('err2', !!err); t.classList.remove('off');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.add('off'), err ? 6000 : 3000);
  }

  // après un changement : modèle reconstruit, panneau refait seulement si demandé (pour ne pas perdre la saisie)
  _edModif(panneau) {
    this._edDirty(true);
    this._rebatir();
    if (panneau) this._edPanel();
  }

  _edSel(n) {
    this._esel = n ? this._cle(n) : null;
    this._edPanel();
    this._edCadrer(n, true);
  }

  // carte étroite : le panneau occupe le bas, on amène l'orbe (et son +) dans le haut visible
  _edCadrer(n, anim) {
    if (!n || !this._W || this._W >= 720 || n.wx == null) return;
    const X = this._W / 2, Y = 64 + (this._H - Math.min(this._H * 0.56, 520) - 72) / 2, s = this._s;
    this._user = true;
    if (anim) this._camera(s, X - n.wx * s, Y - n.wy * s, 450);
    else { this._tw = null; this._tx = X - n.wx * s; this._ty = Y - n.wy * s; }
  }

  _edCibleOk(n, c) {
    // on reste du même côté : maison avec maison, enfants d'une source avec cette source
    if (c === n || c.virt || c === n.par || ecRacine(c) !== ecRacine(n)) return false;
    for (let p = c; p; p = p.par) if (p === n) return false;
    return true;
  }

  _edDeplacer(n, c) {
    const i = n.list.indexOf(n.d);
    if (i < 0) return;
    n.list.splice(i, 1);
    if (n.par && n.par.kind !== 'centre' && !n.list.length) delete n.par.d.children;
    if (c.kind === 'centre') this._draft.nodes.push(n.d);
    else { (c.d.children = c.d.children || []).push(n.d); delete n.d.color; }
    delete n.d.offset;   // nouvelle branche : position automatique
    this._esel = n.d;
    this._edModif(true);
    this._toast(ecT('« {a} » déplacé sous « {b} »', { a: n.name, b: c.titre || c.name }));
  }

  // orbe posée à la main : décalage (en unités du monde, x rapporté à l'étirement) ajouté à sa place automatique
  _edPlacer(n, dx, dy) {
    const s = this._s || 1, kx = this._M.kx || CE_KX;
    if (Math.hypot(dx, dy) < 4) return;
    const o = n.kind === 'source' ? (this._draft.sources[n.slot] = this._draft.sources[n.slot] || {}) : n.d;
    const a = Array.isArray(o.offset) ? o.offset : [0, 0];
    o.offset = [Math.round((Number(a[0]) || 0) + dx / s / kx), Math.round((Number(a[1]) || 0) + dy / s)];
    this._user = true;   // la vue ne bouge pas : seule l'orbe change de place
    this._esel = this._cle(n);
    this._edModif(true);
    this._toast(ecT('« {a} » placé à la main : « Position automatique » dans son panneau pour revenir.', { a: n.titre || n.name }));
  }

  _edAjouter(p) {
    // un circuit commence en groupe (somme de ses appareils), un appareil en mesure à choisir
    const d = p.kind === 'centre' ? { name: ecT('Nouveau circuit') } : { name: ecT(p.kind === 'source' && p.slot === 'solar' ? 'Nouveau champ PV' : 'Nouvel appareil'), type: 'power' };
    if (p.kind === 'centre') this._draft.nodes.push(d);
    else (p.d.children = p.d.children || []).push(d);
    this._esel = d;
    this._edModif(true);
    const i = this.$('edp').querySelector('.srch input');
    if (i) setTimeout(() => i.focus(), 60);
  }

  _edSuppr(n) {
    if (n.dep === 1 && this._draft.nodes.length === 1) { this._toast(ecT('Il faut garder au moins un circuit.'), true); return; }
    const i = n.list.indexOf(n.d);
    if (i < 0) return;
    n.list.splice(i, 1);
    if (n.par && n.par.kind !== 'centre' && !n.list.length) delete n.par.d.children;
    this._esel = null;
    this._edModif(true);
    this._toast(ecT('« {a} » supprimé', { a: n.name }));
  }

  _edOrdre(n, delta) {
    const i = n.list.indexOf(n.d), j = i + delta;
    if (i < 0 || j < 0 || j >= n.list.length) return;
    n.list.splice(i, 1); n.list.splice(j, 0, n.d);
    this._edModif(true);
  }

  // recherche d'entités maison (les sélecteurs de HA ne sont pas toujours chargés sur un tableau de bord)
  _edEntite(get, cle, filtre, apres) {
    const box = ceEl('div', 'srch'), inp = ceEl('input'), lst = ceEl('div', 'lst');
    inp.type = 'text'; inp.placeholder = ecT('Rechercher une entité…'); inp.value = (get()[cle]) || ''; inp.spellcheck = false;
    lst.hidden = true;
    box.append(inp, lst);
    const hass = this._hass, f = EC_FILTRES[filtre] || (() => true);
    let items = [], act = 0;
    const choisir = (id) => {
      const o = get();
      if (id) o[cle] = id; else delete o[cle];
      inp.value = id || ''; lst.hidden = true;
      if (apres) apres(id); else this._edModif(false);
    };
    const montrer = () => {
      const q = ecSansAccent(inp.value).split(/\s+/).filter(Boolean);
      items = Object.values(hass.states).filter(f).filter((s) => {
        const t = ecSansAccent(s.entity_id + ' ' + (s.attributes.friendly_name || ''));
        return q.every((m) => t.includes(m));
      }).sort((a, b) => (a.attributes.friendly_name || a.entity_id).localeCompare(b.attributes.friendly_name || b.entity_id, 'fr')).slice(0, 60);
      act = 0;
      lst.innerHTML = '';
      if (!items.length) { const v = ceEl('div', 'vide'); v.textContent = ecT('Aucune entité ne correspond.'); lst.append(v); }
      items.forEach((s, k) => {
        const it = ceEl('div', 'it' + (k === 0 ? ' on' : ''));
        it.innerHTML = '<b></b><span></span><small></small>';
        it.querySelector('b').textContent = s.attributes.friendly_name || s.entity_id;
        it.querySelector('span').textContent = s.state + (s.attributes.unit_of_measurement ? ' ' + s.attributes.unit_of_measurement : '');
        it.querySelector('small').textContent = s.entity_id;
        it.addEventListener('pointerdown', (e) => { e.preventDefault(); choisir(s.entity_id); });
        lst.append(it);
      });
      lst.hidden = false;
    };
    inp.addEventListener('focus', () => { inp.select(); montrer(); });
    inp.addEventListener('input', montrer);
    inp.addEventListener('blur', () => setTimeout(() => {
      lst.hidden = true;
      const v = inp.value.trim(), cur = get()[cle] || '';
      if (v !== cur) { if (!v) choisir(''); else if (hass.states[v]) choisir(v); else inp.value = cur; }
    }, 120));
    inp.addEventListener('keydown', (e) => {
      const els = lst.querySelectorAll('.it');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!els.length) return;
        act = (act + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length;
        els.forEach((x, k) => x.classList.toggle('on', k === act)); els[act].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') { e.preventDefault(); if (items[act]) choisir(items[act].entity_id); inp.blur(); }
      else if (e.key === 'Escape') { e.stopPropagation(); lst.hidden = true; }
    });
    return box;
  }

  _edPanel() {
    const n = this._edNoeud(), P = this.$('edp');
    if (!n) { P.classList.add('off'); return; }
    const D = this._draft;
    const src = n.kind === 'source', centre = n.kind === 'centre';
    // objet de config édité (créé à la première saisie pour une source fantôme)
    const get = centre ? () => D.home : src ? () => (D.sources[n.slot] = D.sources[n.slot] || {}) : () => n.d;
    const hue = centre ? CE_CENTRE : n.hue;
    P.style.setProperty('--c', hue);
    P.innerHTML = `<button class="x" type="button" title="${ecT('Fermer')}"><ha-icon icon="mdi:close"></ha-icon></button>
      <div class="cat"><ha-icon></ha-icon><span></span></div><h2></h2>`;
    P.querySelector('.x').addEventListener('click', () => this._edSel(null));
    P.querySelector('.cat ha-icon').setAttribute('icon', n.icon || 'mdi:flash');
    P.querySelector('.cat span').textContent = ecT(centre ? 'Centre de la constellation' : src ? 'Source d’énergie' : n.dep === 1 ? 'Circuit' : 'Appareil · sous {a}', { a: n.par && (n.par.titre || n.par.name) });
    const h2 = P.querySelector('h2');
    h2.textContent = n.titre || n.name;
    let tm;
    const plus = (el) => { P.append(el); return el; };
    const champ = (lib, el, aide) => {
      const l = ceEl('label'); l.textContent = ecT(lib); l.append(el);
      if (aide) { const a = ceEl('p', 'aide'); a.textContent = ecT(aide); l.append(a); }
      return l;
    };
    const texte = (cle, lib, ph, opts = {}) => {
      const i = ceEl(opts.multi ? 'textarea' : 'input');
      if (!opts.multi) i.type = opts.num ? 'number' : 'text';
      i.placeholder = ecT(ph || ''); i.value = get()[cle] != null ? get()[cle] : '';
      i.addEventListener('input', () => {
        const v = opts.num ? (i.value === '' ? undefined : Number(i.value)) : i.value;
        if (opts.requis && !String(v).trim()) return;
        if (v === undefined || v === '') delete get()[cle]; else get()[cle] = v;
        if (cle === 'name') h2.textContent = v;
        clearTimeout(tm); tm = setTimeout(() => this._edModif(false), 250);
      });
      return champ(lib, i, opts.aide);
    };
    const ico = () => {
      const w = ceEl('div', 'ico-in'), hi = ceEl('ha-icon'), i = ceEl('input');
      i.type = 'text'; i.placeholder = n.icon || 'mdi:flash'; i.value = get().icon || '';
      hi.setAttribute('icon', get().icon || n.icon || 'mdi:flash');
      i.addEventListener('input', () => {
        const v = i.value.trim();
        if (v) get().icon = v; else delete get().icon;
        if (!v || /^mdi:[a-z0-9-]+$/.test(v)) { hi.setAttribute('icon', v || n.icon); clearTimeout(tm); tm = setTimeout(() => this._edModif(false), 300); }
      });
      w.append(hi, i);
      return champ('Icône', w, 'Vide = icône de l’entité. Format mdi:nom (materialdesignicons.com).');
    };
    const btn = (ic, lib, cls, fn) => { const b = ceEl('button', 'btn' + (cls ? ' ' + cls : '')); b.type = 'button'; b.innerHTML = `<ha-icon icon="${ic}"></ha-icon>`; b.append(ecT(lib)); b.addEventListener('click', fn); return b; };
    // alimentation : sélecteur Monophasé | Triphasé (réglage de toute l'installation, supply:)
    const alim = () => {
      const seg = ceEl('div', 'seg');
      [['single', 'Monophasé', 'mdi:sine-wave'], ['three', 'Triphasé', 'mdi:waveform']].forEach(([v, l, ic]) => {
        const b = ceEl('button'); b.type = 'button'; b.innerHTML = `<ha-icon icon="${ic}"></ha-icon>`; b.append(ecT(l));
        b.classList.toggle('on', (v === 'three') === !!this._M.tri);
        b.addEventListener('click', () => { if ((v === 'three') === !!this._M.tri) return; D.supply = v; this._edModif(true); });
        seg.append(b);
      });
      plus(champ('Alimentation électrique', seg, 'Triphasé : capteurs de phase sur le réseau, anneau d’équilibrage et phase de chaque appareil.'));
    };
    // contenu de l'orbe (orb:) et image (image:) : réglables pour chaque orbe
    const orbe = () => {
      const s = ceEl('select');
      [['', 'Par défaut (réglage Apparence)'], ['none', 'Rien'], ['icon', 'Icône'], ['image', 'Image (SVG, PNG)'], ['power', 'Puissance'], ['name', 'Nom'], ['percent', 'Pourcentage de la maison'], ['info', 'Info supplémentaire']]
        .forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); s.append(o); });
      s.value = get().orb || '';
      s.addEventListener('change', () => { if (s.value) get().orb = s.value; else delete get().orb; this._edModif(true); });
      plus(champ('Info supplémentaire', this._edEntite(get, 'info', null, () => this._edModif(true)), 'Facultatif. N’importe quel capteur, de n’importe quelle unité (température, % de batterie de la voiture…) : affiché à côté de la valeur, ou dans l’orbe avec « Contenu de l’orbe ».'));
      plus(champ('Contenu de l’orbe', s));
      if (get().orb === 'image') plus(texte('image', 'Adresse de l’image', '/local/mon-image.svg', { aide: 'Un SVG ou un PNG : placez-le dans /config/www/ et indiquez /local/nom-du-fichier.' }));
    };
    const nommer = (id) => {
      // nom automatique depuis l'entité quand le nom est encore celui par défaut
      const o = get(), s = id && this._hass.states[id];
      if (s && (!o.name || /^(Nouvel appareil|Nouveau circuit|New device|New circuit)$/.test(o.name))) o.name = s.attributes.friendly_name || o.name;
      // capteur de puissance choisi : son compteur d'énergie est rempli aussitôt s'il en a un
      if (s && (!o.type || o.type === 'power') && this._P) { const c = ecCompteur(this._hass, this._P, id); if (c) o.energy = c; }
      this._edModif(true);
    };
    // compteur d'énergie (vues Jour / Mois / Année) : on montre ce qui serait trouvé automatiquement
    const compteur = (cle, lib, auto, vide) => {
      const a = [].concat(auto || []).filter(Boolean);
      const aide = a.length ? ecT('Vide = {a} (trouvé automatiquement).', { a: a.join(' + ') }) : ecT(vide || 'Facultatif, pour les vues Jour, Mois et Année. Vide = recherche automatique (même appareil ou tableau Énergie de HA).');
      plus(champ(lib, this._edEntite(get, cle, 'energy', () => { this._E = null; this._edModif(false); }), aide));
    };
    const autoC = (e) => (e && this._P ? ecCompteur(this._hass, this._P, e) : null);
    const alerte = () => {
      const r = plus(ceEl('div', 'row2'));
      r.append(texte('alert', 'Alerte au-delà de (W)', 'ex. 2500', { num: true }), texte('alert_for', 'Pendant (minutes)', '0', { num: true }));
      const p = plus(ceEl('p', 'aide')); p.textContent = ecT('Facultatif. L’orbe pulse en rouge quand la puissance reste au-dessus du seuil (four oublié, dépassement d’abonnement…).');
    };

    if (centre) {
      plus(texte('name', 'Nom', 'Maison', { requis: true }));
      alim();
      orbe();
      plus(champ('Consommation totale (W)', this._edEntite(get, 'entity', 'power', () => this._edModif(true)),
        'Facultatif. Vide = somme des circuits mesurés.'));
      compteur('energy', 'Énergie totale (kWh)', autoC(get().entity), 'Facultatif. Vide = bilan des sources (réseau, solaire, batterie) ou somme des circuits.');
      alerte();
      // réglages de toute la carte : prix du kWh et part non mesurée
      // tarif : automatique (tableau Énergie), prix fixe ou entité de tarif
      const pm = this._prixMode || (D.price == null || D.price === '' ? 'auto' : isFinite(Number(D.price)) ? 'fixe' : 'entite');
      const seg = ceEl('div', 'seg');
      [['auto', 'Automatique', 'mdi:auto-fix'], ['fixe', 'Prix fixe', 'mdi:cash'], ['entite', 'Entité de tarif', 'mdi:chart-timeline-variant']].forEach(([v, l, ic]) => {
        const b = ceEl('button'); b.type = 'button'; b.innerHTML = `<ha-icon icon="${ic}"></ha-icon>`; b.append(ecT(l));
        b.classList.toggle('on', v === pm);
        b.addEventListener('click', () => {
          if (v === pm) return;
          this._prixMode = v;
          if (v === 'auto' || (v === 'fixe' && !isFinite(Number(D.price))) || (v === 'entite' && isFinite(Number(D.price)))) delete D.price;
          this._E = null; this._edModif(true);
        });
        seg.append(b);
      });
      plus(champ('Prix du kWh', seg, {
        auto: 'Prix moyen réellement payé au réseau sur la période (tableau Énergie de HA), sinon son tarif. Idéal pour heures creuses ou Tempo.',
        fixe: 'Un seul prix pour tout : pour un abonnement sans heures creuses.',
        entite: 'Une entité qui donne le prix du kWh (€/kWh ou c€/kWh) : sa moyenne sur la période est utilisée.' }[pm]));
      if (pm === 'fixe') {
        const pi = ceEl('input'); pi.type = 'number'; pi.step = '0.0001'; pi.min = '0'; pi.placeholder = ecT('ex. 0.2516'); pi.value = isFinite(Number(D.price)) && D.price !== '' && D.price != null ? D.price : '';
        pi.addEventListener('input', () => { const x = Number(String(pi.value).replace(',', '.')); if (pi.value === '' || !isFinite(x)) delete D.price; else D.price = x; clearTimeout(tm); tm = setTimeout(() => { this._E = null; this._edModif(false); }, 400); });
        plus(champ('Prix fixe (€/kWh)', pi));
      } else if (pm === 'entite') {
        plus(champ('Entité de tarif', this._edEntite(() => D, 'price', 'price', () => { this._E = null; this._edModif(false); })));
      }
      // date de départ des compteurs : ce qui précède est ignoré dans les vues Jour / Mois / Année
      const dw = ceEl('div', 'ico-in'), di = ceEl('input');
      di.type = 'datetime-local'; di.value = D.since ? String(D.since).slice(0, 16) : '';
      di.addEventListener('change', () => { if (di.value) D.since = di.value; else delete D.since; this._E = null; this._edModif(false); });
      const bn = ceEl('button', 'btn'); bn.type = 'button'; bn.textContent = ecT('Maintenant');
      bn.addEventListener('click', () => { const n0 = new Date(Date.now() - new Date().getTimezoneOffset() * 60000); D.since = n0.toISOString().slice(0, 16); this._E = null; this._edModif(true); });
      dw.append(di, bn);
      plus(champ('Compter à partir du', dw, 'Facultatif. Les vues Jour, Mois et Année ignorent tout ce qui précède cette date : pratique si d’anciens relevés de compteur sont faux. Vide = depuis le début de la période.'));
      const lu = ceEl('label', 'chk'), cu = ceEl('input'); cu.type = 'checkbox'; cu.checked = !!D.unmeasured;
      cu.addEventListener('change', () => { if (cu.checked) D.unmeasured = true; else delete D.unmeasured; this._edModif(true); });
      lu.append(cu, ecT('Orbe « Autres » : la part non mesurée'));
      plus(lu);
      const au = plus(ceEl('p', 'aide')); au.textContent = ecT('Sous chaque circuit mesuré (et sous la maison), ce que ses appareils n’expliquent pas.');
      plus(texte('note', 'Note', '', { multi: true }));
      const a = plus(ceEl('div', 'acts'));
      a.append(btn('mdi:plus', 'Ajouter un circuit', 'gold', () => this._edAjouter(n)));
    } else if (src) {
      const lib = { grid: 'Puissance réseau (W)', solar: 'Production solaire (W)', battery: 'Charge de la batterie (%)' }[n.slot];
      plus(champ(lib, this._edEntite(get, 'entity', n.slot === 'battery' ? 'percent' : 'power', () => this._edModif(true)),
        n.slot === 'grid' ? 'Positif = import, négatif = export (sinon cocher « inverser »).' : ''));
      if (n.slot === 'grid') {
        alim();
      }
      if (n.slot === 'grid' && this._M.tri) {
        const arr = () => { const o = get(); if (!Array.isArray(o.phases)) o.phases = []; return o.phases; };
        const phObj = () => new Proxy({}, { get: (_, k) => arr()[+String(k).slice(1)], set: (_, k, v) => { arr()[+String(k).slice(1)] = v; return true; }, deleteProperty: (_, k) => { arr()[+String(k).slice(1)] = ''; return true; } });
        ['L1', 'L2', 'L3'].forEach((nm, i) => plus(champ(ecT('Phase {a} (W ou A)', { a: nm }), this._edEntite(phObj, 'p' + i, 'phase', () => this._edModif(false)),
          i === 0 ? 'Triphasé seulement : un anneau à 3 arcs autour du réseau et un indicateur d’équilibrage des phases.' : '')));
      }
      if (n.slot === 'battery') {
        plus(champ('Puissance de la batterie (W)', this._edEntite(get, 'power', 'power', () => this._edModif(false)), 'Positif = décharge vers la maison, négatif = charge (sinon cocher « inverser »).'));
        // batterie tout-en-un : les panneaux sont branchés sur la batterie (entrée PV en courant continu)
        const ld = ceEl('label', 'chk'), cd = ceEl('input'); cd.type = 'checkbox'; cd.checked = get().coupling === 'dc';
        cd.addEventListener('change', () => { if (cd.checked) get().coupling = 'dc'; else { delete get().coupling; delete get().solar_to_battery; } this._edModif(true); });
        ld.append(cd, ecT('Panneaux solaires branchés sur la batterie'));
        plus(ld);
        const ad = plus(ceEl('p', 'aide')); ad.textContent = ecT('Batteries tout-en-un (ex. Zendure SolarFlow avec entrée PV) : le solaire charge d’abord la batterie, seul le reste va à la maison.');
        plus(texte('reserve', 'Réserve minimale (%)', 'ex. 20', { num: true, aide: 'Facultatif. À ce niveau, la batterie affiche « réserve atteinte » au lieu de « au repos ».' }));
        if (get().coupling === 'dc') plus(champ('Solaire vers la batterie (W)', this._edEntite(get, 'solar_to_battery', 'power', () => this._edModif(false)), 'Facultatif : la puissance solaire qui part dans la batterie, si l’intégration la fournit. Sinon, la carte la calcule.'));
      }
      const P0 = this._P || { grid: {}, solar: [], bdis: [], bchg: [] };
      if (n.slot === 'grid') {
        compteur('energy', 'Énergie importée (kWh)', P0.grid.imp);
        compteur('energy_return', 'Énergie exportée (kWh)', P0.grid.exp);
        alerte();
      } else if (n.slot === 'solar') compteur('energy', 'Énergie produite (kWh)', P0.solar.length ? P0.solar : autoC(get().entity));
      else { compteur('energy', 'Énergie déchargée (kWh)', P0.bdis); compteur('energy_charge', 'Énergie chargée (kWh)', P0.bchg); }
      plus(texte('name', 'Nom', n.name));
      plus(ico());
      orbe();
      // couleurs : une par sens pour le réseau (import / export) et la batterie (décharge / charge)
      const hx = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : null);
      const defs = { grid: CE_LINKY, solar: CE_SOLAIRE, battery: CE_BATT };
      const coul = (key, lib, def, aide) => {
        const w = ceEl('div', 'ico-in'), c = ceEl('input'); c.type = 'color'; c.value = hx(get()[key]) || def;
        c.addEventListener('input', () => { get()[key] = c.value; clearTimeout(tm); tm = setTimeout(() => this._edModif(false), 120); });
        w.append(c);
        if (hx(get()[key])) {
          const r = ceEl('button', 'btn'); r.type = 'button'; r.title = ecT('Couleur par défaut'); r.innerHTML = '<ha-icon icon="mdi:restore"></ha-icon>';
          r.addEventListener('click', () => { delete get()[key]; this._edModif(true); });
          w.append(r);
        }
        plus(champ(lib, w, aide));
      };
      if (n.slot === 'grid') {
        coul('color', 'Couleur à l’import', defs.grid);
        coul('color_export', 'Couleur à l’export', CE_EXPORT, 'L’orbe, son faisceau et ses particules changent de couleur selon le sens du moment.');
      } else if (n.slot === 'battery') {
        coul('color', 'Couleur en décharge', defs.battery);
        coul('color_charge', 'Couleur en charge', hx(get().color) || defs.battery, 'L’orbe, son faisceau et ses particules changent de couleur selon le sens du moment.');
      } else coul('color', 'Couleur', defs.solar);
      if (n.slot === 'solar') {
        const lx = ceEl('label', 'chk'), cx = ceEl('input'); cx.type = 'checkbox'; cx.checked = get().no_export === true;
        cx.addEventListener('change', () => { if (cx.checked) get().no_export = true; else delete get().no_export; this._edModif(false); });
        lx.append(cx, ecT('Injection interdite (autoconsommation sans revente)'));
        plus(lx);
        const ax = plus(ceEl('p', 'aide')); ax.textContent = ecT('Batterie pleine et pas d’export : le solaire est bridé à la consommation, la carte l’indique (« bridé ») — bon moment pour lancer un appareil.');
      }
      if (n.slot !== 'solar') {
        const l = ceEl('label', 'chk'), c = ceEl('input'); c.type = 'checkbox'; c.checked = !!get().invert;
        c.addEventListener('change', () => { if (c.checked) get().invert = true; else delete get().invert; this._edModif(false); });
        l.append(c, ecT('Inverser le signe'));
        plus(l);
      }
      plus(texte('note', 'Note', '', { multi: true }));
      if (!n.ghost) {
        const a = plus(ceEl('div', 'acts'));
        a.append(btn('mdi:plus', n.slot === 'solar' ? 'Ajouter un champ PV dessous' : 'Ajouter un élément dessous', 'gold', () => this._edAjouter(n)));
        if (Array.isArray(get().offset)) a.append(btn('mdi:auto-fix', 'Position automatique', '', () => { delete get().offset; this._edModif(true); }));
        a.append(btn('mdi:close-circle-outline', 'Retirer cette source', 'del', () => { delete D.sources[n.slot]; this._edModif(true); }));
        const ai = plus(ceEl('p', 'aide')); ai.textContent = ecT('Les éléments ajoutés sous une source (champs PV, batteries…) sont des capteurs de puissance : l’énergie remonte d’eux vers la source.');
      }
    } else {
      const d = n.d;
      const typ = d.type || (d.entity || d.entities || !n.kids.length ? 'power' : 'group');
      plus(texte('name', 'Nom', '', { requis: true }));
      const sel = ceEl('select');
      EC_TYPES_ED.forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); sel.append(o); });
      sel.value = typ;
      sel.addEventListener('change', () => {
        const v = sel.value;
        if (v === 'group') { d.type = 'group'; delete d.entity; delete d.entities; }
        else if (v === 'power') delete d.type; else d.type = v;
        if (v !== typ && d.entity && v !== 'group') delete d.entity;
        if (v !== 'power') delete d.entities;
        this._edModif(true);
      });
      plus(champ('Type', sel));
      if (typ === 'group') {
        const a = ceEl('p', 'aide');
        a.textContent = n.kids.length ? ecT('Valeur = somme des enfants mesurés en watts ({a} capteur(s)).', { a: (n.es || []).length }) : ecT('Valeur = somme des enfants mesurés en watts. Ajoutez-lui des appareils avec le +.');
        plus(a);
      } else if (typ === 'text') plus(texte('value', 'Texte affiché', ''));
      else if (typ === 'power') {
        // un ou plusieurs capteurs de puissance : entity: pour un seul, entities: (additionnés) au-delà
        const liste = () => (Array.isArray(d.entities) ? d.entities.slice() : [d.entity || '']);
        const ranger = (l) => {
          if (l.length <= 1) { if (l[0]) d.entity = l[0]; else delete d.entity; delete d.entities; }
          else { d.entities = l; delete d.entity; }
        };
        const l0 = liste(), multi = l0.length > 1;
        const box = ceEl('div', 'multi');
        l0.forEach((e, i) => {
          const h = { v: e }, row = ceEl('div', 'ico-in');
          row.append(this._edEntite(() => h, 'v', 'power', (id) => {
            const l = liste(); l[i] = id || ''; ranger(l);
            if (!multi && id) nommer(id); else this._edModif(true);
            if (multi) this._edPanel();
          }));
          if (multi) {
            const x = ceEl('button', 'btn'); x.type = 'button'; x.title = ecT('Retirer ce capteur'); x.innerHTML = '<ha-icon icon="mdi:close"></ha-icon>';
            x.addEventListener('click', () => { const l = liste(); l.splice(i, 1); ranger(l); this._edModif(true); this._edPanel(); });
            row.append(x);
          }
          box.append(row);
        });
        const add = ceEl('button', 'btn'); add.type = 'button'; add.innerHTML = '<ha-icon icon="mdi:plus"></ha-icon>'; add.append(ecT('Ajouter un capteur'));
        add.addEventListener('click', () => { const l = liste(); l.push(''); d.entities = l; delete d.entity; this._edPanel(); const ins = this.$('edp').querySelectorAll('.multi .srch input'); if (ins.length) setTimeout(() => ins[ins.length - 1].focus(), 60); });
        box.append(add);
        plus(champ(multi ? 'Capteurs de puissance (W), additionnés' : 'Capteur de puissance (W)', box,
          multi ? 'L’orbe vaut la somme de ces capteurs (ex. plusieurs micro-onduleurs, les deux pinces d’un circuit).' : 'Plusieurs capteurs pour une même orbe ? « Ajouter un capteur » : ils sont additionnés.'));
      } else {
        const lib = { switch: 'Interrupteur', climate: 'Climatisation / thermostat', temperature: 'Capteur de température', percent: 'Capteur en %' }[typ];
        plus(champ(lib, this._edEntite(get, 'entity', typ, nommer)));
      }
      if (typ === 'switch' || typ === 'climate') {
        plus(texte('watts', 'Puissance quand il est allumé (W)', 'ex. 750', { num: true,
          aide: 'Facultatif. L’appareil compte alors comme une mesure estimée : il s’allume, grossit et s’ajoute à son circuit.' }));
      }
      // seuil « en marche » : hérité du circuit parent, et transmis à ses appareils
      const herite = String((n.par && n.par.on) || 5), aideS = 'Vaut aussi pour tous ses appareils, sauf ceux qui ont leur propre seuil (ex. 2 W pour des prises, 50 W pour des radiateurs).';
      if (typ === 'power') {
        const r = plus(ceEl('div', 'row2'));
        r.append(texte('threshold', 'En marche au-delà de (W)', herite, { num: true }), texte('max', 'Puissance max (W)', '', { num: true }));
        if (n.kids.some((k) => !k.virt)) { const a = plus(ceEl('p', 'aide')); a.textContent = ecT(aideS); }
      }
      if (typ === 'group') plus(texte('threshold', 'En marche au-delà de (W)', herite, { num: true, aide: aideS }));
      if (typ === 'power') compteur('energy', 'Compteur d’énergie (kWh)', autoC(d.entity));
      if (typ === 'group') compteur('energy', 'Compteur d’énergie (kWh)', null, 'Facultatif. Vide = somme des compteurs de ses appareils.');
      if (['power', 'group', 'switch', 'climate'].includes(typ)) alerte();
      // commande dans la fiche (facultatif, désactivé par défaut)
      if (['power', 'switch', 'climate'].includes(typ)) {
        // interrupteur connu : celui de l'orbe (type interrupteur / clim), ou celui de la prise connectée qui porte le capteur de puissance
        const auto = typ === 'power' ? ecPrise(this._hass, d.entity || (d.entities || [])[0]) : (!/^binary_sensor\./.test(d.entity || '') && d.entity) || null;
        if (auto && typeof d.control !== 'string') {
          const lc = ceEl('label', 'chk'), cc = ceEl('input'); cc.type = 'checkbox'; cc.checked = d.control === true;
          cc.addEventListener('change', () => { if (cc.checked) d.control = true; else { delete d.control; delete d.confirm; } this._edModif(false); this._edPanel(); });
          lc.append(cc, ecT('Interrupteur dans la fiche (allumer / éteindre)'));
          plus(lc);
          if (typ === 'power') { const a = plus(ceEl('p', 'aide')); a.textContent = ecT('Prise connectée détectée : {a}', { a: (this._hass.states[auto] && this._hass.states[auto].attributes.friendly_name) || auto }) + ' (' + auto + ')'; }
        } else {
          plus(champ('Commande (interrupteur, lumière…)', this._edEntite(get, 'control', 'control', () => { if (!d.control) delete d.confirm; this._edModif(false); this._edPanel(); }),
            'Facultatif : un interrupteur apparaît dans la fiche de l’appareil pour l’allumer ou l’éteindre.'));
        }
        if (d.control) {
          const lf = ceEl('label', 'chk'), cf = ceEl('input'); cf.type = 'checkbox'; cf.checked = d.confirm === true;
          cf.addEventListener('change', () => { if (cf.checked) d.confirm = true; else delete d.confirm; this._edModif(false); });
          lf.append(cf, ecT('Demander une confirmation (ex. congélateur)'));
          plus(lf);
        }
      }
      if (typ === 'temperature') plus(champ('Capteur qui indique la chauffe (W)', this._edEntite(get, 'power', 'power', () => this._edModif(false)), 'Facultatif : au-delà de 5 W, l’orbe s’allume.'));
      if (typ === 'percent') plus(texte('label', 'Libellé', 'ex. routage'));
      plus(ico());
      orbe();
      if (this._M.tri) {
      const sph = ceEl('select');
      [['', 'Non précisée (hérite du circuit)'], ['unknown', 'Inconnue (comptée sur aucune phase)'], ['L1', 'L1'], ['L2', 'L2'], ['L3', 'L3'], ['tri', 'Triphasé (réparti sur les 3)']].forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); sph.append(o); });
      const pn = ecPhaseNorm(d.phase); sph.value = pn === undefined ? '' : pn === 'unk' ? 'unknown' : pn === 'tri' ? 'tri' : 'L' + (pn + 1);
      sph.addEventListener('change', () => { if (sph.value) d.phase = sph.value; else delete d.phase; this._edModif(false); });
      plus(champ('Phase (triphasé)', sph, 'Laissez vide en monophasé. Un circuit transmet sa phase à ses appareils ; « Inconnue » arrête cet héritage.'));
      }
      if (n.dep === 1) {
        const c = ceEl('input'); c.type = 'color'; c.value = /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : n.hue;
        c.addEventListener('input', () => { d.color = c.value; P.style.setProperty('--c', c.value); clearTimeout(tm); tm = setTimeout(() => this._edModif(false), 120); });
        plus(champ('Couleur de la branche', c));
      }
      plus(texte('note', 'Note', '', { multi: true }));
      const a = plus(ceEl('div', 'acts'));
      if (typ !== 'text') a.append(btn('mdi:plus', 'Ajouter un appareil dessous', 'gold', () => this._edAjouter(n)));
      const i = n.list.indexOf(d);
      if (i > 0) a.append(btn('mdi:arrow-up', 'Avant', '', () => this._edOrdre(n, -1)));
      if (i < n.list.length - 1) a.append(btn('mdi:arrow-down', 'Après', '', () => this._edOrdre(n, 1)));
      if (Array.isArray(d.offset)) a.append(btn('mdi:auto-fix', 'Position automatique', '', () => { delete d.offset; this._edModif(true); }));
      const nb = this._feuilles(n).length - (n.kids.length ? 0 : 1);
      const del = btn('mdi:delete-outline', 'Supprimer', 'del', () => {
        if (!del.dataset.ok) { del.dataset.ok = '1'; del.lastChild.textContent = nb ? ecT('Confirmer (+ {a} en dessous)', { a: nb }) : ecT('Confirmer la suppression'); return; }
        this._edSuppr(n);
      });
      a.append(del);
    }
    P.classList.remove('off');
  }

  // panneau « Apparence » : réglages globaux appliqués en direct, enregistrés dans appearance:
  _edApparence() {
    this._esel = null;
    const P = this.$('edp'), D = this._draft, A0 = ecApparence(D);
    const ap = () => (D.appearance = D.appearance || {});
    const appliquer = (relayout) => {
      if (D.appearance && !Object.keys(D.appearance).length) delete D.appearance;
      this._ap = ecApparence(D);
      if (relayout) { this._etirer(this._M); if (!this._user) this._ajuster(false); }
      this._appliquerTheme();
      this._edDirty(true);
    };
    P.style.setProperty('--c', CE_CENTRE);
    P.innerHTML = `<button class="x" type="button" title="${ecT('Fermer')}"><ha-icon icon="mdi:close"></ha-icon></button>
      <div class="cat"><ha-icon icon="mdi:palette-outline"></ha-icon><span>${ecT('Toute la constellation')}</span></div><h2>${ecT('Apparence')}</h2>`;
    P.querySelector('.x').addEventListener('click', () => P.classList.add('off'));
    const champ = (lib, el, aide) => {
      const l = ceEl('label'); l.textContent = ecT(lib); l.append(el);
      if (aide) { const a = ceEl('p', 'aide'); a.textContent = ecT(aide); l.append(a); }
      P.append(l); return l;
    };
    const curseur = (min, max, pas, val, fmt, surChange) => {
      const w = ceEl('div', 'rg'), r = ceEl('input'), o = ceEl('output');
      r.type = 'range'; r.min = min; r.max = max; r.step = pas; r.value = val; o.textContent = fmt(val);
      r.addEventListener('input', () => { o.textContent = fmt(Number(r.value)); surChange(Number(r.value)); });
      w.append(r, o); return w;
    };
    // largeur de l'ellipse
    const auto = ceEl('label', 'chk'), cb = ceEl('input');
    cb.type = 'checkbox'; cb.checked = A0.stretch === 'auto';
    auto.append(cb, ecT('Automatique, selon la largeur de l’écran'));
    const larg = curseur(0.9, 2.8, 0.05, A0.stretch === 'auto' ? Math.round(this._M.kx * 100) / 100 : A0.stretch, (v) => '× ' + ecFN(v, 2), (v) => { ap().stretch = v; cb.checked = false; appliquer(true); });
    cb.addEventListener('change', () => { if (cb.checked) delete ap().stretch; else ap().stretch = Number(larg.querySelector('input').value); appliquer(true); });
    const lw = champ('Largeur de l’ellipse', larg, 'Écartez les orbes pour remplir un écran large, ou resserrez-les sur une tablette.');
    lw.insertBefore(auto, larg);
    const so = ceEl('select');
    [['none', 'Rien (sphère seule)'], ['icon', 'Icône'], ['power', 'Puissance'], ['name', 'Nom'], ['percent', 'Pourcentage de la maison'], ['info', 'Info supplémentaire']].forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); so.append(o); });
    so.value = A0.orb;
    so.addEventListener('change', () => { if (so.value === 'none') delete ap().orb; else ap().orb = so.value; appliquer(false); });
    champ('Contenu des orbes', so, 'Pour toutes les orbes ; chaque orbe peut avoir le sien (cliquez dessus). Affiché seulement si l’orbe est assez grande.');
    champ('Taille des orbes', curseur(0.6, 2.5, 0.05, A0.orbScale, (v) => '× ' + ecFN(v, 2), (v) => { if (v === 1) delete ap().orb_scale; else ap().orb_scale = v; appliquer(false); }));
    const se = ceEl('select');
    [['all', 'Nom et valeurs'], ['name', 'Nom seul'], ['none', 'Masquées (visibles au survol)']].forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); se.append(o); });
    se.value = A0.labels;
    se.addEventListener('change', () => { if (se.value === 'all') delete ap().labels; else ap().labels = se.value; appliquer(false); });
    champ('Étiquettes', se);
    const sp = ceEl('select');
    [['live', 'Direct (puissance)'], ['day', 'Jour (kWh)'], ['month', 'Mois (kWh)'], ['year', 'Année (kWh)']].forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); sp.append(o); });
    sp.value = EC_PER[D.period] ? D.period : 'live';
    sp.addEventListener('change', () => { if (sp.value === 'live') delete D.period; else D.period = sp.value; this._edDirty(true); });
    champ('Vue au démarrage', sp, 'Les boutons Direct · Jour · Mois · Année en haut de la carte changent la vue à tout moment.');    champ('Épaisseur des traits', curseur(0.5, 3, 0.1, A0.lines, (v) => '× ' + ecFN(v, 1), (v) => { if (v === 1) delete ap().lines; else ap().lines = v; appliquer(false); }));
    const mi = ceEl('label', 'chk'), mc = ceEl('input');
    mc.type = 'checkbox'; mc.checked = A0.hideIdle;
    mi.append(mc, ecT('Masquer les appareils éteints'));
    mc.addEventListener('change', () => { if (mc.checked) ap().hide_idle = true; else delete ap().hide_idle; appliquer(false); });
    const vcur = curseur(0, 1, 0.05, A0.idle, (v) => Math.round(v * 100) + ' %', (v) => { if (v === 0) delete ap().idle; else ap().idle = v; appliquer(false); });
    const vi = champ('Visibilité des appareils éteints', vcur,
      'Rend plus visibles les liens et les noms des appareils qui ne consomment rien en ce moment.');
    vi.insertBefore(mi, vcur);
    const va = ceEl('p', 'aide'); va.textContent = ecT('Masqués, ils réapparaissent dès qu’ils consomment, en édition et en zoom sur leur circuit.'); vi.append(va);
    const th = ceEl('select');
    Object.keys(EC_THEMES).forEach((v) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(EC_THEMES[v].nom); th.append(o); });
    th.value = A0.theme;
    th.addEventListener('change', () => { if (th.value === 'cosmos') delete ap().theme; else ap().theme = th.value; appliquer(false); this._rebatir(); });
    const perso = (D.nodes || []).filter((x) => x.color).length;
    champ('Thème', th, perso ? ecT('{a} circuit(s) gardent leur propre couleur.', { a: perso }) : 'Les circuits prennent les couleurs du thème.');
    const hc = ceEl('select');
    [['theme', 'Couleur du thème'], ['sources', 'Selon les sources d’énergie (dégradé)']].forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); hc.append(o); });
    hc.value = A0.homeColor;
    hc.addEventListener('change', () => { if (hc.value === 'sources') ap().home_color = 'sources'; else delete ap().home_color; appliquer(false); this._update(); });
    champ('Couleur de la maison', hc, 'La maison prend les couleurs de ce qui l’alimente : solaire, batterie, réseau.');
    // fond : celui du thème, une couleur unie ou une image (assombrie pour garder la lisibilité)
    const fm = this._fondMode || (A0.bgImage ? 'image' : A0.bgColor ? 'color' : 'theme');
    const fs = ceEl('select');
    [['theme', 'Fond du thème'], ['color', 'Couleur unie'], ['image', 'Image']].forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); fs.append(o); });
    fs.value = fm;
    fs.addEventListener('change', () => {
      this._fondMode = fs.value;
      if (fs.value !== 'color') delete ap().background_color; else ap().background_color = A0.bgColor || '#101a1c';
      if (fs.value !== 'image') { delete ap().background_image; delete ap().background_dim; }
      appliquer(false); this._edApparence();
    });
    const fc = champ('Fond', fs, fm === 'image' ? 'Une image placée dans /config/www/ : indiquez /local/nom-du-fichier.jpg (ou une adresse https).' : '');
    if (fm === 'color') {
      const c = ceEl('input'); c.type = 'color'; c.value = A0.bgColor || '#101a1c';
      c.addEventListener('input', () => { ap().background_color = c.value; appliquer(false); });
      fc.insertBefore(c, fc.querySelector('.aide'));
    } else if (fm === 'image') {
      const u = ceEl('input'); u.type = 'text'; u.placeholder = '/local/fond.jpg'; u.value = A0.bgImage || ''; u.spellcheck = false;
      u.addEventListener('change', () => { const v = u.value.trim(); if (v) ap().background_image = v; else delete ap().background_image; appliquer(false); });
      fc.insertBefore(u, fc.querySelector('.aide'));
      champ('Assombrir l’image', curseur(0, 0.9, 0.05, A0.bgDim, (v) => Math.round(v * 100) + ' %', (v) => { ap().background_dim = v; appliquer(false); }),
        'Plus l’image est assombrie, plus les orbes et les textes ressortent.');
    }
    if (perso) {
      const bc = ceEl('button', 'btn'); bc.type = 'button'; bc.innerHTML = '<ha-icon icon="mdi:palette-swatch-outline"></ha-icon>'; bc.append(ecT('Couleurs du thème pour tous les circuits'));
      bc.addEventListener('click', () => { (D.nodes || []).forEach((x) => delete x.color); this._edDirty(true); this._rebatir(); this._edApparence(); });
      const w = ceEl('div', 'acts'); w.append(bc); P.append(w);
    }
    const acts = ceEl('div', 'acts'), rz = ceEl('button', 'btn');
    rz.type = 'button'; rz.innerHTML = '<ha-icon icon="mdi:restore"></ha-icon>'; rz.append(ecT('Valeurs par défaut'));
    rz.addEventListener('click', () => { delete D.appearance; this._fondMode = null; appliquer(true); this._edApparence(); });
    acts.append(rz); P.append(acts);
    P.classList.remove('off');
  }

  // plein écran dans l'éditeur de HA : API Fullscreen si possible, sinon couche fixe (iPhone)
  // dans un shadow DOM, document.fullscreenElement désigne l'hôte extérieur : on demande à l'élément lui-même
  _estFs() { try { return this.matches(':fullscreen'); } catch (e) { return (this.getRootNode().fullscreenElement || null) === this; } }

  _pleinEcran() {
    const fs = this._estFs(), pl = this.classList.contains('plein');
    const maj = () => {
      const on = this._estFs() || this.classList.contains('plein');
      const b = this.$('epl');
      b.title = ecT(on ? 'Quitter le plein écran' : 'Plein écran');
      b.querySelector('ha-icon').setAttribute('icon', on ? 'mdi:fullscreen-exit' : 'mdi:fullscreen');
      b.querySelector('span').textContent = ecT(on ? 'Quitter le plein écran' : 'Plein écran');
      b.classList.toggle('ok', !on); b.classList.remove('appel');
      this._user = false; this._ajuster(false); this._edCadrer(this._edNoeud(), false);
    };
    if (!this._fsL) { this._fsL = () => setTimeout(maj, 60); document.addEventListener('fullscreenchange', this._fsL); }
    if (fs) { document.exitFullscreen().catch(() => {}); return; }
    if (pl) { this.classList.remove('plein'); setTimeout(maj, 60); return; }
    const repli = () => { this.classList.add('plein'); setTimeout(maj, 60); };
    if (this.requestFullscreen) this.requestFullscreen().catch(repli); else repli();
  }

  _edYaml() {
    const txt = ecYaml(ecNettoyer(this._draft || this._config)) + '\n';
    const fini = () => this._toast(ecT('Config YAML copiée dans le presse-papiers'));
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(txt).then(fini, () => this._copieSecours(txt, fini)); return; }
    this._copieSecours(txt, fini);
  }

  _copieSecours(txt, fini) {
    const t = document.createElement('textarea');
    t.value = txt; t.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.append(t); t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    t.remove();
    if (ok) fini(); else this._toast(ecT('Copie impossible dans ce navigateur'), true);
  }

  _edDessin(t) {
    const c = this._ctx, M = this._M;
    this._plusHit = null;
    c.save();
    M.src.forEach((n) => {
      if (!n.ghost || n.al < 0.1) return;
      c.setLineDash([3, 4]); c.lineDashOffset = -t * 6; c.strokeStyle = ceRgba(n.hue, 0.75 * n.al); c.lineWidth = 1.2;
      c.beginPath(); c.arc(n.sx, n.sy, n.sr + 6, 0, 6.283); c.stroke();
    });
    c.setLineDash([]);
    const n = this._edNoeud();
    if (n && n.al > 0.1) {
      c.setLineDash([5, 5]); c.lineDashOffset = -t * 12; c.strokeStyle = 'rgba(233,194,122,.95)'; c.lineWidth = 1.6;
      c.beginPath(); c.arc(n.sx, n.sy, n.sr + 7, 0, 6.283); c.stroke(); c.setLineDash([]);
      if (!n.ghost && n.k !== 'txt') {
        const ang = n.par ? Math.atan2(n.sy - n.par.sy, n.sx - n.par.sx) : -Math.PI / 4;
        const x = n.sx + Math.cos(ang) * (n.sr + 24), y = n.sy + Math.sin(ang) * (n.sr + 24);
        c.shadowColor = 'rgba(233,194,122,.8)'; c.shadowBlur = 12;
        c.fillStyle = '#E9C27A'; c.beginPath(); c.arc(x, y, 11, 0, 6.283); c.fill();
        c.shadowBlur = 0;
        c.strokeStyle = '#2a2008'; c.lineWidth = 2.2; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.moveTo(x, y - 5); c.lineTo(x, y + 5); c.stroke();
        this._plusHit = { n, x, y, r: 16 };
      }
    }
    const g = this._drag;
    if (g && g.on) {
      c.setLineDash([4, 5]); c.lineDashOffset = -t * 20; c.strokeStyle = 'rgba(233,194,122,.8)'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(g.n.sx, g.n.sy); c.lineTo(g.x, g.y); c.stroke(); c.setLineDash([]);
      c.fillStyle = ceRgba(g.n.hue, 0.65); c.beginPath(); c.arc(g.x, g.y, 10, 0, 6.283); c.fill();
      if (g.cible) {
        const k = g.cible;
        c.strokeStyle = 'rgba(79,224,200,.95)'; c.lineWidth = 2;
        c.beginPath(); c.arc(k.sx, k.sy, k.sr + 9, 0, 6.283); c.stroke();
        this._chip(ecT('Déplacer sous « {a} »', { a: k.titre || k.name }), g.x + 16, g.y - 18, '#4FE0C8', 'left', 1);
      } else this._chip(ecT('Placer « {a} » ici', { a: g.n.titre || g.n.name }), g.x + 16, g.y - 18, '#E9C27A', 'left', 0.9);
    }
    c.restore();
  }

  // ---------- panneau de détail ----------
  _detail(n, maj) {
    if (n && n.ge) return this._detailGE(n, maj);
    this._dsel = n;
    this._mode();
    const live = ecMode === 'live';
    const pk = ecMode + ':' + (this._ref ? this._ref.getTime() : 0);
    if (maj && this._dPer !== pk) maj = false;   // changement de période ou de date : panneau refait (courbe comprise)
    this._dPer = pk;
    const d = this.$('det'), S = this._S, r = n.res || {};
    const dep1 = (() => { let p = n; while (p && p.dep > 1) p = p.par; return p; })();
    const cat = n.kind === 'source' ? ecT('Sources d’énergie') : n.kind === 'centre' ? ecT('Maison') : dep1.name;
    const hue = n.kind === 'centre' ? CE_CENTRE : n.hue, col = this._couleur(n);
    if (!maj) {
      d.innerHTML = `<button class="x" type="button" title="${ecT('Fermer')}"><ha-icon icon="mdi:close"></ha-icon></button>
        <div class="cat"><ha-icon></ha-icon><span></span></div><h2></h2>
        <div class="stat"><div><span class="badge"></span><small></small></div><button class="btn hist" type="button">${ecT('Historique')}<ha-icon icon="mdi:chevron-right"></ha-icon></button></div>
        <div class="ctl" hidden><ha-icon></ha-icon><span></span><button class="tg" type="button" role="switch"><i></i></button></div>
        <div class="big"><small></small><div class="v"></div><div class="cost"></div><div class="d"></div><div class="al"></div><svg class="spark" preserveAspectRatio="none"></svg><div class="d sp"></div></div>
        <div class="ph" hidden></div>
        <div class="tiles"><div class="tile"><b class="t1"></b><small>${ecT('appareils en aval')}</small></div><div class="tile"><b class="t2"></b><small>${ecT('en marche')}</small></div></div>
        <button class="btn gold exp" type="button"><ha-icon icon="mdi:creation"></ha-icon>${ecT('Explorer ce circuit')}</button>
        <p class="note"></p><p class="ent"></p>`;
      d.querySelector('.x').addEventListener('click', () => this._fermer());
      d.querySelector('.hist').addEventListener('click', () => {
        const e = n.e || (n.es || [])[0];
        if (e) this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: e }, bubbles: true, composed: true }));
      });
      d.querySelector('.exp').addEventListener('click', () => this._focus(n));
      d.querySelector('.ctl .tg').addEventListener('click', () => this._ctlClic(n));
      this._spark(n);
    }
    d.style.setProperty('--c', hue);
    d.style.setProperty('--hr', ceRgb(hue).join(','));
    d.querySelector('.cat ha-icon').setAttribute('icon', n.kind === 'leaf' || n.kind === 'source' ? n.icon : (dep1 && dep1.icon) || n.icon);
    d.querySelector('.cat span').textContent = cat;
    d.querySelector('h2').textContent = n.titre || n.name;
    const bd = d.querySelector('.badge');
    bd.className = 'badge ' + (r.s || 'idle');
    bd.textContent = ecT(r.s === 'live' ? (n.kind === 'source' ? 'Actif' : 'En marche') : r.s === 'down' ? 'Indisponible' : 'À l’arrêt');
    const pr = S.PROTO[n.p] || S.PROTO.modbus;
    d.querySelector('.stat small').textContent = ecT('Mesure : ') + ecT(pr[0]) + (this._tri && n.kind !== 'source' ? (n.phOwn === 'unk' ? ' · ' + ecT('phase inconnue') : n.phi !== undefined ? ' · ' + (n.phi === 'tri' ? ecT('triphasé') : 'Phase L' + (n.phi + 1)) : '') : '');
    d.querySelector('.hist').hidden = !(n.e || n.es);
    // commande facultative (control:) : interrupteur dans la fiche
    const ctl = d.querySelector('.ctl');
    ctl.hidden = !n.ctl;
    if (n.ctl) this._ctlMaj(n, ctl);
    const puissance = ['w', 'sum', 'rad', 'prod', 'net', 'other'].includes(n.k) || !!n.watts;
    const nrj = !live && (n._wh != null || n.virt || n.kind === 'source');
    d.querySelector('.big small').textContent = !live ? ecT('Énergie') + ' · ' + (ecLang === 'de' || this._ref ? ecLibP(ecMode, this._ref) : ecLibP(ecMode).toLowerCase())
      : ecT(n.k === 'batt' ? 'Batterie' : n.k === 'temp' ? 'Température' : n.k === 'clim' ? 'État' : puissance ? 'Puissance en direct' : 'État');
    const v = d.querySelector('.big .v');
    v.textContent = n.kind === 'source' || (live && !puissance) ? (r.v || '—') : !live && !nrj ? ecT('pas de compteur d’énergie') : (n.w > 0 ? S.fW(n.w) : (r.s === 'down' ? '—' : live ? '0 W' : '0 kWh'));
    v.style.fontSize = v.textContent.length > 12 ? '24px' : '';
    v.style.color = r.s === 'live' ? ceMix(col, '#ffffff', 0.35) : '';
    const cost = d.querySelector('.big .cost');
    cost.hidden = live || n.cout == null;
    if (!cost.hidden) cost.textContent = ecFC(n.cout, this._E.cur) + (n.k === 'net' ? ' · ' + ecT('import') : '') + ' · ' + ecT('{a}/kWh en moyenne', { a: ecFC(this._E.prix, this._E.cur, 4) });
    const p = this._pct(n);
    d.querySelector('.big .d').textContent = n.virt ? ecT('Consommation que les appareils mesurés n’expliquent pas.') + (p !== null ? ' ' + p + ecT(' % de la consommation de la maison') : '')
      : n.kind === 'centre' ? ecT(!live ? (n.st && n.st.length ? 'consommation totale' : 'bilan des sources ou somme des circuits') : n.k === 'sum' ? 'somme des circuits mesurés' : 'consommation totale') + (live && n.bInc ? ' · ' + ecT('charge de la batterie déduite') : '')
      : p !== null && n.sk ? p + ecT(' % de « {a} »', { a: ecRacine(n).name })
      : p !== null && n.kind !== 'source' ? p + ecT(' % de la consommation de la maison') : (puissance && r.s !== 'live' && nrj !== false ? ecT(live ? 'rien en ce moment' : 'rien sur la période') : '');
    const al = d.querySelector('.big .al');
    al.hidden = !n.alr || !live;
    if (!al.hidden) {
      const t0 = this._alT && this._alT.get(n.path), mn = t0 ? Math.floor((Date.now() - t0) / 60000) : 0;
      al.textContent = this._alarme(n) ? '⚠ ' + ecT('Au-dessus de {a} depuis {b} min', { a: ecFW(n.alr.w), b: mn })
        : ecT('Alerte au-delà de {a}', { a: ecFW(n.alr.w) }) + (n.alr.min ? ' ' + ecT('pendant {a} min', { a: n.alr.min }) : '');
      al.style.color = this._alarme(n) ? '#ff8f8f' : 'var(--muted)';
    }
    const fl = n.kids.length ? this._feuilles(n) : null;
    d.querySelector('.tiles').hidden = !fl;
    if (fl) { d.querySelector('.t1').textContent = fl.length; d.querySelector('.t2').textContent = fl.filter((f) => f.live).length; }
    d.querySelector('.exp').hidden = !(n.kids.length && n !== this._foc);
    d.querySelector('.note').textContent = n.note || '';
    d.querySelector('.note').hidden = !n.note;
    d.querySelector('.ent').textContent = n.e || (n.es || []).join(' + ') || '';
    // triphasé : charge par phase et verdict d'équilibrage
    const phb = d.querySelector('.ph'), P = r.ph;
    phb.hidden = !P;
    if (P) {
      const nv = EC_PH_NIV[P.niveau], mx = Math.max(...P.ab.map((v) => v || 0), 1e-9);
      const u = (v) => (v == null ? '—' : P.amp ? ecFN(v, 1) + ' A' : ecFW(v));
      const verdict = P.niveau === 'ok' ? ecT('Phases bien équilibrées.') : P.niveau === 'low' ? ecT('Charge trop faible pour juger l’équilibre.')
        : P.niveau === 'down' ? ecT('Une phase est indisponible.') : ecT('{a} porte {b} % de la charge.', { a: P.noms[P.imax], b: P.part });
      phb.innerHTML = `<div class="phh"><span>${ecT('Équilibrage des phases')}</span><b style="color:${nv[0]}">${P.imb != null ? P.imb + ' % · ' : ''}${ecEsc(ecT(nv[1]))}</b></div>`
        + P.ab.map((v, i) => `<div class="phr"><span>${ecEsc(P.noms[i] || 'L' + (i + 1))}</span><i><em style="width:${v == null ? 0 : Math.round(v / mx * 100)}%;background:${EC_PH_COUL[i % 3]}"></em></i><b>${u(P.vals[i])}</b></div>`).join('')
        + `<p>${ecEsc(verdict)}${P.est ? ' ' + ecEsc(ecT('Estimé à partir des appareils rattachés à une phase.')) : ''}</p>`
        + (P.app ? `<p>${ecEsc(ecT('Appareils rattachés : '))}${P.app.map((v, i) => ecEsc(P.noms[i] || 'L' + (i + 1)) + ' ' + ecFW(v)).join(' · ')}${P.nr > 5 ? ' · ' + ecEsc(ecT('non rattachés')) + ' ' + ecFW(P.nr) : ''}</p>` : '');
    }
    d.classList.remove('off');
    if (!maj && this._foc) {
      this.$('foc').querySelectorAll('.card').forEach((b, i) => { const c = this._foc.kids[i]; b.classList.toggle('det-on', !!c && c === n && c !== this._csel); });
      this._marquer();
    }
  }

  // commande d'un appareil depuis sa fiche : état, icône, et confirmation en deux touches (confirm: true)
  _ctlEtat(s) { return !!s && !['off', 'unavailable', 'unknown', 'idle', 'standby', 'closed'].includes(s.state); }

  _ctlMaj(n, el) {
    const s = this._hass.states[n.ctl], dom = n.ctl.split('.')[0], on = this._ctlEtat(s), down = !s || s.state === 'unavailable';
    const att = !!(this._ctlAtt && this._ctlAtt.n === n && Date.now() < this._ctlAtt.t);
    el.classList.toggle('on', on && !down); el.classList.toggle('att', att);
    const tg = el.querySelector('.tg');
    tg.setAttribute('aria-checked', String(on)); tg.disabled = down;
    tg.title = (s && s.attributes.friendly_name) || n.ctl;
    el.querySelector('ha-icon').setAttribute('icon', (s && s.attributes.icon)
      || { light: on ? 'mdi:lightbulb-on' : 'mdi:lightbulb-outline', fan: 'mdi:fan', climate: 'mdi:thermostat', water_heater: 'mdi:water-boiler', media_player: 'mdi:cast' }[dom]
      || (on ? 'mdi:power-plug' : 'mdi:power-plug-off-outline'));
    el.querySelector('span').textContent = down ? ecT('Indisponible') : att ? ecT(on ? 'Toucher encore pour éteindre' : 'Toucher encore pour allumer') : ecT(on ? 'Allumé' : 'Éteint');
  }

  _ctlClic(n) {
    const s = this._hass.states[n.ctl];
    if (!s || s.state === 'unavailable') return;
    const on = this._ctlEtat(s), el = () => this.$('det').querySelector('.ctl');
    if (n.cfm && !(this._ctlAtt && this._ctlAtt.n === n && Date.now() < this._ctlAtt.t)) {
      this._ctlAtt = { n, t: Date.now() + 4000 };
      clearTimeout(this._ctlTm);
      this._ctlTm = setTimeout(() => { this._ctlAtt = null; if (this._dsel === n) this._ctlMaj(n, el()); }, 4100);
      this._ctlMaj(n, el());
      return;
    }
    this._ctlAtt = null; clearTimeout(this._ctlTm);
    // retour immédiat (l'état réel de HA suit, et corrige si besoin)
    const e = el(); this._ctlMaj(n, e); e.classList.toggle('on', !on); e.querySelector('span').textContent = ecT(!on ? 'Allumé' : 'Éteint');
    this._hass.callService('homeassistant', on ? 'turn_off' : 'turn_on', { entity_id: n.ctl })
      .catch((er) => { this._toast(ecT('Commande refusée : ') + ((er && er.message) || '')); if (this._dsel === n) this._ctlMaj(n, el()); });
  }

  _fermer() {
    this._dsel = null;
    this.$('det').classList.add('off');
    if (this._foc) { this.$('foc').querySelectorAll('.card').forEach((b) => b.classList.remove('det-on')); this._marquer(); }
  }

  // courbe des 6 dernières heures (48 barres de 7,5 min), depuis l'historique HA
  async _spark(n) {
    if (ecMode !== 'live') return this._sparkE(n);
    const d = this.$('det'), svg = d.querySelector('.spark'), lab = d.querySelector('.sp');
    const ents = n.k === 'sum' ? n.es : (['w', 'rad', 'prod', 'net', 'batt', 'temp'].includes(n.k) && n.e ? [n.e] : []);
    svg.innerHTML = ''; lab.textContent = '';
    if (!ents.length || !this._hass.callWS) { svg.style.display = 'none'; return; }
    svg.style.display = '';
    const cle = ents.join(',');
    let h = this._hist.get(cle);
    try {
      if (!h || Date.now() - h.t > 120000) {
        const fin = Date.now(), deb = fin - 6 * 3600e3;
        const res = await this._hass.callWS({ type: 'history/history_during_period', start_time: new Date(deb).toISOString(), end_time: new Date(fin).toISOString(),
          entity_ids: ents, minimal_response: true, no_attributes: true });
        const NB = 48, pas = (fin - deb) / NB, vals = new Array(NB).fill(0);
        let ok = false;
        ents.forEach((e) => {
          const u = this._hass.states[e] && this._hass.states[e].attributes.unit_of_measurement, f = u === 'kW' ? 1000 : 1;
          const pts = (res[e] || []).map((q) => [q.lu != null ? q.lu * 1000 : Date.parse(q.last_updated || q.last_changed), parseFloat(q.s != null ? q.s : q.state)])
            .filter((q) => !isNaN(q[0]) && !isNaN(q[1]));
          if (!pts.length) return;
          ok = true;
          let j = 0, cur = null;
          for (let b = 0; b < NB; b++) {
            const tb = deb + (b + 0.5) * pas;
            while (j < pts.length && pts[j][0] <= tb) { cur = pts[j][1]; j++; }
            if (cur !== null) vals[b] += cur * f;
          }
        });
        h = { t: Date.now(), vals: ok ? vals : null };
        this._hist.set(cle, h);
      }
    } catch (e) { h = { t: Date.now(), vals: null }; }
    if (this._dsel !== n) return;
    if (!h.vals) { svg.style.display = 'none'; return; }
    const NB = h.vals.length, col = n.kind === 'centre' ? CE_CENTRE : n.hue, op = (i) => i === NB - 1 ? 1 : (0.25 + 0.5 * i / NB).toFixed(2);
    // réseau : l'export passe sous le zéro, dans sa couleur
    if (n.k === 'net') {
      const sv = h.vals.map((x) => n.inv ? -x : x);
      if (sv.some((x) => x < -5)) {
        const m = this._barres2(svg, sv.map((x) => Math.max(0, x)), sv.map((x) => Math.max(0, -x)), NB * 6, 6, 4, 0.5, n.hue0 || col, n.hue2 || CE_EXPORT, op);
        lab.textContent = ecT('6 dernières heures · max ') + (m.p > 5 ? ecT('import') + ' ' + this._S.fW(m.p) + ' · ' : '') + ecT('export') + ' ' + this._S.fW(m.n);
        return;
      }
    }
    const vals = h.vals.map((x) => Math.abs(x)), mx = Math.max(...vals, 1);
    svg.setAttribute('viewBox', `0 0 ${NB * 6} 48`);
    svg.innerHTML = vals.map((x, i) => { const hh = Math.max(1.5, x / mx * 44); return `<rect x="${i * 6 + 0.5}" y="${48 - hh}" width="4" height="${hh}" rx="1.5" fill="${col}" opacity="${op(i)}"/>`; }).join('');
    const unite = n.k === 'batt' ? (x) => Math.round(x) + ' %' : n.k === 'temp' ? (x) => x.toFixed(1).replace('.', ',') + ' °C' : (x) => this._S.fW(x);
    lab.textContent = ecT('6 dernières heures · max ') + unite(mx);
  }

  // barres de part et d'autre d'un zéro : pos au-dessus (col), neg en dessous (col2), les deux dans le même créneau ; le zéro se place selon les deux maxima
  _barres2(svg, pos, neg, W, pas, larg, x0, col, col2, op) {
    const p = Math.max(...pos, 0), m = Math.max(...neg, 0), t = (p + m) || 1;
    const z = 2 + 44 * p / t;   // hauteur du zéro (viewBox de 48)
    const r = (i, h, y, c) => `<rect x="${(x0 + i * pas).toFixed(2)}" y="${y.toFixed(2)}" width="${larg.toFixed(2)}" height="${h.toFixed(2)}" rx="1.5" fill="${c}" opacity="${op(i)}"/>`;
    svg.setAttribute('viewBox', `0 0 ${W} 48`);
    svg.innerHTML = `<rect x="0" y="${(z - 0.25).toFixed(2)}" width="${W}" height="0.5" fill="currentColor" opacity="0.3"/>` + pos.map((x, i) => {
      const hp = x > 1e-9 ? Math.max(1.5, x / p * (z - 2)) : 0, hn = neg[i] > 1e-9 ? Math.max(1.5, neg[i] / m * (46 - z)) : 0;
      return (hp ? r(i, hp, z - hp, col) : '') + (hn ? r(i, hn, z, col2) : '');
    }).join('');
    return { p, n: m };
  }

  // énergie de la période en barres : par heure (jour), par jour (mois), par mois (année)
  async _sparkE(n) {
    const ids = (x) => (x.st === undefined && this._resoudre(x), x.st && x.st.length ? x.st : x.kids.filter((k) => !k.virt).flatMap(ids));
    const st = n.virt ? [] : ids(n);
    // réseau / batterie : l'export (la charge) passe sous le zéro, dans sa couleur
    const bi = n.kind === 'source' && (n.k === 'net' || n.k === 'batt') && n.st2 && n.st2.length;
    return this._barresP(st, bi ? n.hue0 : n.kind === 'centre' ? CE_CENTRE : n.hue, true, (x) => ecFE(x), () => this._dsel === n, undefined,
      bi ? { st: n.st2, col: n.hue2, l1: ecT(n.k === 'net' ? 'import' : 'décharge'), l2: ecT(n.k === 'net' ? 'export' : 'charge') } : null);
  }

  // barres de la période pour des statistiques : nrj = énergie (en Wh, sauts de compteur écartés), sinon quantité brute (gaz, eau) dans les unités U
  async _barresP(st, col, nrj, fmt, encore, U, neg) {
    const d = this.$('det'), svg = d.querySelector('.spark'), lab = d.querySelector('.sp'), per = ecMode;
    svg.innerHTML = ''; lab.textContent = '';
    if (!st.length || !this._hass.callWS) { svg.style.display = 'none'; return; }
    svg.style.display = '';
    const ref = this._ref || null, now = ref || new Date(), deb = ecDebut(per, (this._config || {}).since, ref), finP = ecFinP(per, ref);
    const NB = per === 'day' ? 24 : per === 'month' ? new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() : 12;
    // l'année est lue jour par jour (et regroupée par mois) pour écarter les sauts de compteur
    const pas = per === 'day' ? 'hour' : 'day';
    const st2 = neg ? neg.st.filter((i) => !st.includes(i)) : [];
    const cle = (nrj ? '' : 'q:' + JSON.stringify(U) + ':') + per + ':' + deb.getTime() + ':' + finP.getTime() + ':' + st.join(',') + (st2.length ? '|' + st2.join(',') : '');
    let h = this._hist.get(cle);
    try {
      if (!h || Date.now() - h.t > 300000) {
        const res = await this._hass.callWS({ type: 'recorder/statistics_during_period', start_time: deb.toISOString(), end_time: finP.toISOString(), statistic_ids: st.concat(st2), period: pas, types: ['change'], units: U || { energy: 'kWh' } });
        const vals = new Array(NB).fill(0), vals2 = new Array(NB).fill(0);
        let ok = false;
        st.concat(st2).forEach((i) => (res[i] || []).forEach((q) => {
          const t = new Date(typeof q.start === 'number' ? q.start : Date.parse(q.start));
          const j = per === 'day' ? t.getHours() : per === 'month' ? t.getDate() - 1 : t.getMonth();
          if (j >= 0 && j < NB && q.change != null) { ok = true; if (q.change >= 0 && (!nrj || q.change <= EC_SAUT[pas])) (st2.includes(i) ? vals2 : vals)[j] += q.change * (nrj ? 1000 : 1); }
        }));
        h = { t: Date.now(), vals: ok ? vals : null, vals2 };
        this._hist.set(cle, h);
      }
    } catch (e) { h = { t: Date.now(), vals: null }; }
    if (!encore() || ecMode !== per) return;
    if (!h.vals) { svg.style.display = 'none'; return; }
    const cur = ref ? NB : per === 'day' ? now.getHours() : per === 'month' ? now.getDate() - 1 : now.getMonth();
    const bw = 288 / NB, op = (i) => i === cur ? 1 : i > cur ? 0.15 : 0.55;
    const tete = ecT({ day: 'Par heure · max ', month: 'Par jour · max ', year: 'Par mois · max ' }[per]);
    if (st2.length && h.vals2 && h.vals2.some((x) => x > 0)) {
      const m = this._barres2(svg, h.vals, h.vals2, 288, bw, bw * 0.76, bw * 0.12, col, neg.col, op);
      lab.textContent = tete + (m.p > 0 ? neg.l1 + ' ' + fmt(m.p) + ' · ' : '') + neg.l2 + ' ' + fmt(m.n);
      return;
    }
    const vals = h.vals, mx = Math.max(...vals, nrj ? 1 : 1e-9);
    svg.setAttribute('viewBox', `0 0 288 48`);
    svg.innerHTML = vals.map((x, i) => { const hh = x > 0 ? Math.max(1.5, x / mx * 44) : 1; return `<rect x="${(i * bw + bw * 0.12).toFixed(2)}" y="${48 - hh}" width="${(bw * 0.76).toFixed(2)}" height="${hh}" rx="1.5" fill="${col}" opacity="${op(i)}"/>`; }).join('');
    lab.textContent = tete + fmt(mx);
  }
}

// Éditeur de carte de HA (⋮ → Modifier) : la constellation elle-même, en mode édition.
// Chaque changement est envoyé à HA par config-changed ; c'est HA qui enregistre cette carte, et elle seule.
class EnergyConstellationCardEditor extends HTMLElement {
  setConfig(config) {
    const t = JSON.stringify(config);
    if (t === this._dernier) return;   // notre propre changement, renvoyé par HA
    this._dernier = t; this._cfg = config;
    this._monter();
  }
  set hass(hass) {
    this._hass = hass;
    if (this._carte) this._carte.hass = hass; else this._monter();
  }
  _monter() {
    if (!this._cfg || !this._hass) return;
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
    root.querySelectorAll('p.err').forEach((x) => x.remove());
    try {
      if (!this._carte) {
        root.innerHTML = '<style>:host{display:block}energy-constellation-card{display:block;border-radius:var(--ha-card-border-radius,12px);overflow:hidden}p.err{color:var(--error-color,#db4437);margin:8px 0}</style>';
        const c = document.createElement('energy-constellation-card');
        c._hote = this;
        c.setConfig(this._cfg);
        root.append(c);
        this._carte = c;
        c.hass = this._hass;
      } else this._carte.setConfig(this._cfg);   // config changée ailleurs (éditeur de code) : on repart d'elle
    } catch (e) {
      const p = document.createElement('p'); p.className = 'err';
      p.textContent = e.message || String(e);
      root.append(p);
    }
  }
  _envoyer(cfg) {
    const out = Object.assign({ type: (this._cfg && this._cfg.type) || 'custom:energy-constellation-card' }, cfg);
    this._dernier = JSON.stringify(out); this._cfg = out;
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: out }, bubbles: true, composed: true }));
  }
}

if (!customElements.get('energy-constellation-card')) customElements.define('energy-constellation-card', EnergyConstellationCard);
if (!customElements.get('energy-constellation-card-editor')) customElements.define('energy-constellation-card-editor', EnergyConstellationCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'energy-constellation-card')) {
  window.customCards.push({ type: 'energy-constellation-card', name: 'Energy Constellation', description: 'Your home’s power as an animated constellation, with zoom on every circuit and a built-in visual editor', preview: false, documentationURL: 'https://github.com/djedevienne/energy-constellation-card' });
}
console.info('%c ENERGY-CONSTELLATION-CARD %c 1.13.0-beta.1 ', 'color:#2a2008;background:#E9C27A;font-weight:700', 'color:#E9C27A;background:#0c1819');
