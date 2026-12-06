/*!
 * Energy Constellation card for Home Assistant — custom:energy-constellation-card
 * Your home's power consumption as an animated constellation: the home in the centre, the grid, solar and battery
 * feeding it with light beams, your circuits as glowing orbs and every device orbiting around them.
 * Click an orb to zoom in: its circuits become glass cards, their devices fan out, details on the right.
 * Built-in visual editor (pencil button, admins only). No dependencies. MIT licence.
 * Documentation: README.md · Version: 1.4.0-beta.4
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
 * Card keys: supply (single|three; single-phase by default), title, height, language (fr|en), editable (false hides the pencil), link, link_icon, link_title.
 * appearance: { stretch: auto|0.9-2.8 (ellipse width), lines: 0.5-3 (line thickness), idle: 0-1 (visibility of idle
 *              devices), theme: cosmos|minimal|nebula|aurora|ember|ocean|neon|artdeco|blueprint|arctic,
 *              orb: none|icon|power|name|percent (orb content), orb_scale: 0.6-2.5, labels: all|name|none }
 * Node key phase: L1|L2|L3|tri|unknown (three-phase installs; inherited by children; without phase sensors, the balance is estimated from it).
 * Node / home / source keys: orb: none|icon|image|power|name|percent (overrides appearance.orb), image: /local/x.svg — also set live from the editor (pencil → Appearance).
 * (Code comments are in French: the card was born in a French home.)
 */
let CE_PALETTE = ['#F3D36B', '#4FD6E6', '#FF7C9E', '#A88BFF', '#7FE0B0', '#FFB04A', '#5EA8FF', '#FF9F6B'];
let CE_CENTRE = '#E9C27A', CE_LINKY = '#7DB0FF', CE_SOLAIRE = '#FFB04A', CE_BATT = '#5EE6B5';
const CE_SANS = 'Roboto, "Segoe UI", system-ui, sans-serif', CE_MONO = '"JetBrains Mono", ui-monospace, Consolas, monospace';
const CE_NS = 'http://www.w3.org/2000/svg';

const ceRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ceMix = (h, k, t) => { const a = ceRgb(h), b = ceRgb(k); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const ceRgba = (h, a) => { const [r, g, b] = ceRgb(h); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`; };
const ceClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ceEase = (x) => 1 - Math.pow(1 - ceClamp(x, 0, 1), 3);
const ceEaseIO = (x) => { x = ceClamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const cePW = (w) => Math.sqrt(ceClamp(w || 0, 0, 6000) / 6000);
const ceEl = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

// ---- langue : français ou anglais, d'après la langue de HA (option language: fr|en pour forcer) ----
let ecLang = /^fr/i.test((typeof navigator !== 'undefined' && navigator.language) || '') ? 'fr' : 'en';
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
  'Facultatif. L’appareil compte alors comme une mesure estimée : il s’allume, grossit et s’ajoute à son circuit.': 'Optional. The device then counts as an estimated measurement: it lights up, grows and adds to its circuit.'
};
function ecT(s, v) {
  let r = ecLang === 'en' && EC_EN[s] !== undefined ? EC_EN[s] : s;
  if (ecLang === 'en' && EC_EN[s] === undefined && s && /[a-zà-ÿ]/i.test(s) && typeof window !== 'undefined') (window.__ecManque = window.__ecManque || new Set()).add(s);
  if (v) Object.keys(v).forEach((k) => { r = r.split('{' + k + '}').join(v[k]); });
  return r;
}

// ---- valeurs (lecture des entités, sans dépendance) ----
const ecFW = (w) => { const t = Math.abs(w) >= 1000 ? (w / 1000).toFixed(2) + ' kW' : Math.round(w) + ' W'; return ecLang === 'fr' ? t.replace('.', ',') : t; };
const ecFN = (v, d = 1) => (ecLang === 'fr' ? v.toFixed(d).replace('.', ',') : v.toFixed(d));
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
    if (n.kids.length) { const sk = n.kids.reduce((s, k) => s + (k.w || 0), 0); ajoute(p, Math.max(0, (n.w || 0) - sk)); n.kids.forEach((k) => rec(k, p)); }
    else ajoute(p, n.w || 0);
  };
  M.centre.kids.forEach((k) => rec(k, undefined));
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
      if (v > 5) return { v: 'import ' + ecFW(v), s: 'live', w: v, ph };
      if (v < -5) return { v: 'export ' + ecFW(-v), s: 'live', exp: true, w: -v, rev: true, ph };
      return { v: '0 W', s: 'idle', ph };
    }
    case 'prod': return r.down ? down(r) : { v: ecFW(r.v) + ecT(' produits'), s: r.v > 5 ? 'live' : 'idle', w: r.v, rev: true };
    case 'batt': {
      if (r.down) return down(r);
      const soc = Math.round(r.v) + ' %';
      if (!nd.pw) return { v: soc, s: 'idle' };
      const p = ecLire(hass, nd.pw);
      if (p.down) return { v: soc, s: 'idle' };
      const v = p.v * sg;
      if (v < -20) return { v: soc + ecT(' · charge ') + ecFW(-v), s: 'live', w: -v };
      if (v > 20) return { v: soc + ecT(' · décharge ') + ecFW(v), s: 'live', w: v, rev: true };
      return { v: soc + ecT(' · au repos'), s: 'idle' };
    }
    case 'sum': {
      const xs = (nd.es || []).map((e) => ecLire(hass, e)).filter((x) => !x.down);
      // appareils à puissance estimée (watts:) : comptés quand ils sont allumés
      const vs = (nd.vs || []).filter((x) => hass.states[x.e]);
      if (!xs.length && !vs.length) return (nd.es || []).length ? { v: ecT('indisponible'), s: 'down' } : { v: '—', s: 'idle' };
      const t = Math.max(0, xs.reduce((a, x) => a + x.v, 0) + vs.reduce((a, x) => a + (ecAllume(hass, x.e, x.k) ? x.w : 0), 0));
      return { v: ecFW(t), s: t > 5 ? 'live' : 'idle', w: t };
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
const EC = { evaluer: ecEvaluer, fW: ecFW, PROTO: EC_PROTO, heat: (w) => EC_HEAT.find(([m]) => w < m)[1] };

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
  climate: (s) => /^(climate|water_heater)\./.test(s.entity_id),
  temperature: (s) => s.attributes.device_class === 'temperature' || s.attributes.unit_of_measurement === '°C',
  percent: (s) => s.attributes.unit_of_measurement === '%',
  phase: (s) => ['W', 'kW', 'A', 'mA'].includes(s.attributes.unit_of_measurement) || ['power', 'current'].includes(s.attributes.device_class)
};

// edit : mode édition (sources absentes dessinées en fantômes à configurer).
// Chaque noeud garde d (son objet de config) et list (le tableau qui le contient), pour l'éditeur.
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
    const n = { name: String(d.name), e: d.entity, k, note: d.note, on: d.threshold, max: d.max, lw: d.power, label: d.label, v: d.value, orb: EC_ORB.includes(d.orb) ? d.orb : undefined, img: d.image, pw0: 0, par, dep, hue, d, list };
    if (Number(d.watts) > 0) n.watts = Number(d.watts);
    n.phOwn = tri ? ecPhaseNorm(d.phase) : undefined; n.phi = n.phOwn === 'unk' ? undefined : n.phOwn !== undefined ? n.phOwn : par && par.phi;
    n.kids = (d.children || []).map((c) => build(c, n, dep + 1, hue, d.children));
    if (d.entities) { n.k = 'sum'; n.es = [].concat(d.entities); n.e = undefined; }
    else if (!d.entity && k === 'w') { n.k = 'sum'; n.es = mesures(n); n.vs = estimees(n); }
    n.p = n.k === 'sum' ? 'calc' : plat(n.e);
    n.icon = d.icon || icone(n.e, n.k);
    n.kind = dep === 1 || n.kids.length ? 'hub' : 'leaf';
    return n;
  };
  const h = cfg.home || {};
  const centre = { name: h.name || ecT('Maison'), titre: h.name || ecT('Maison'), icon: h.icon || 'mdi:home-lightning-bolt', note: h.note, orb: EC_ORB.includes(h.orb) ? h.orb : undefined, img: h.image, pw0: 0, par: null, dep: 0, hue: CE_CENTRE, kind: 'centre', d: h };
  centre.kids = (cfg.nodes || []).map((d, i) => build(d, centre, 1, /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : CE_PALETTE[i % CE_PALETTE.length], cfg.nodes));
  if (h.entity) { centre.e = h.entity; centre.k = 'w'; centre.p = plat(h.entity); } else { centre.k = 'sum'; centre.es = mesures(centre); centre.vs = estimees(centre); centre.p = 'calc'; }
  const src = [], S = cfg.sources || {};
  const mk = (slot, nom, ico, k, hue, deg) => {
    const d = S[slot], base = { pw0: 0, par: null, dep: 0, hue, kind: 'source', kids: [], ang: deg * Math.PI / 180, slot, k };
    if (d && d.entity) src.push(Object.assign(base, { name: d.name || ecT(nom), icon: d.icon || ico, e: d.entity, pw: d.power, inv: !!d.invert, ph: tri && Array.isArray(d.phases) ? d.phases.filter(Boolean) : undefined, phn: d.phase_names, phs: d.imbalance, note: d.note, orb: EC_ORB.includes(d.orb) ? d.orb : undefined, img: d.image, p: plat(d.entity), d }));
    else if (edit) src.push(Object.assign(base, { name: ecT(nom), icon: ico, ghost: true, p: 'calc', d: d || {} }));
  };
  mk('grid', 'Réseau', 'mdi:transmission-tower', 'net', CE_LINKY, -90);
  mk('solar', 'Solaire', 'mdi:solar-power-variant', 'prod', CE_SOLAIRE, -136);
  mk('battery', 'Batterie', 'mdi:home-battery', 'batt', CE_BATT, -44);
  const all = [centre];
  const walk = (n) => n.kids.forEach((c) => { all.push(c); walk(c); });
  walk(centre);
  const tous = all.concat(src);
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
const EC_ORB = ['none', 'icon', 'image', 'power', 'name', 'percent'];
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
    lines: num(a.lines, 1, 0.5, 3), idle: num(a.idle, 0, 0, 1), theme: EC_THEMES[a.theme] ? a.theme : 'cosmos',
    orb: EC_ORB.includes(a.orb) ? a.orb : 'none', orbScale: num(a.orb_scale, 1, 0.6, 2.5),
    labels: ['all', 'name', 'none'].includes(a.labels) ? a.labels : 'all'
  };
}

// kx : étirement horizontal de l'ellipse (1.32 = rendu d'origine ; « auto » l'adapte à la largeur, voir _etirer)
function ceDisposer(M, kx = CE_KX) {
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
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  M.all.forEach((n) => { x0 = Math.min(x0, n.wx); x1 = Math.max(x1, n.wx); y0 = Math.min(y0, n.wy); y1 = Math.max(y1, n.wy); });
  M.bornes = { x0: x0 - 150, x1: x1 + 150, y0: y0 - 60, y1: y1 + 70 };
}

const CE_CSS = `
:host{display:block;height:calc(100vh - var(--header-height,56px));
  --ink:#E6EEEC;--muted:#8FA3A0;--gold:#E9C27A;--teal:#4FE0C8;--line:rgba(140,220,205,.16)}
*{box-sizing:border-box}
[hidden]{display:none!important}
.wrap{position:relative;height:100%;overflow:hidden;color:var(--ink);font-family:${CE_SANS};font-size:13px;user-select:none;-webkit-user-select:none;
  background:radial-gradient(ellipse 75% 65% at 50% 40%,#23443f 0%,#15302f 34%,#0c1819 66%,#060a0b 100%)}
.wrap::after{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,transparent 55%,rgba(0,0,0,.55))}
/* thème sobre : fond uni du thème Home Assistant, sans vignette */
/* thèmes : fond posé en ligne par _appliquerTheme ; novig = sans vignette ; light = thème clair */
.wrap.novig::after{display:none}
.wrap.light .ttl b,.wrap.light .ftitle b{color:#1E2D3C;text-shadow:none}
.wrap.light .ttl span,.wrap.light .hint{color:#5A6B7C}
@media (max-width:1300px){.ebar .tip{display:none}}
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
.grp{display:flex;background:rgba(10,22,23,.66);border:1px solid var(--line);border-radius:11px;padding:3px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 8px 20px rgba(0,0,0,.3)}
.grp button{background:none;border:0;color:var(--ink);height:32px;min-width:34px;border-radius:8px;display:grid;place-items:center;cursor:pointer;padding:0 8px}
.grp button:hover{background:rgba(140,220,205,.1)}
.grp button.on{background:rgba(79,224,200,.15);color:var(--teal);box-shadow:inset 0 0 0 1px rgba(79,224,200,.35)}
.grp ha-icon{--mdc-icon-size:19px}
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
  }

  _build() {
    this._S = EC;
    this._edit = false; this._draft = null; this._esel = null; this._drag = null;
    const cfg = this._config || {};
    const lg = cfg.language || (this._hass.locale && this._hass.locale.language) || this._hass.language || ecLang;
    ecLang = /^fr/i.test(lg) ? 'fr' : 'en';
    this._ap = ecApparence(cfg);
    ecTheme(this._ap.theme);
    const M = ceModele(cfg, this._hass);
    ceDisposer(M);   // provisoire : _taille() l'ajuste à la largeur une fois la carte mesurée
    this._M = M;
    this._ents = [...new Set(M.all.flatMap((n) => [n.e, n.pw, n.lw, ...(n.es || [])].filter(Boolean)))];
    if (cfg.height || cfg.hauteur) this.style.height = cfg.height || cfg.hauteur;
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
          <button type="button" class="btn" id="eap"><ha-icon icon="mdi:palette-outline"></ha-icon>${ecT('Apparence')}</button>
          <button type="button" class="btn" id="eyaml" title="${ecT('Copier la config YAML')}"><ha-icon icon="mdi:code-braces"></ha-icon>YAML</button>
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
    // édition : administrateurs seulement, sauf editable: false
    const admin = !!(this._hass && this._hass.user && this._hass.user.is_admin);
    $('edg').hidden = !admin || cfg.editable === false;
    $('edb').addEventListener('click', () => this._editer(!this._edit));
    $('eann').addEventListener('click', () => this._editer(false));
    $('eok').addEventListener('click', () => this._edEnregistrer());
    $('eyaml').addEventListener('click', () => this._edYaml());
    $('eap').addEventListener('click', () => this._edApparence());
    $('etip').textContent = ecT(tactile ? 'Toucher une orbe pour la régler · la faire glisser sur une autre pour la déplacer' : 'Cliquer une orbe pour la régler · la glisser sur une autre pour la déplacer');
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
  }

  _taille() {
    const w = this.$('wrap'), W = w.clientWidth, H = w.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this._W = W; this._H = H; this._dpr = dpr;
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
      ceDisposer(M, 1);
      const B = M.bornes, xw = B.x1 - B.x0 - 300, h = B.y1 - B.y0;
      const W = this._edit && W0 > 1000 ? W0 - 392 : W0, aw = W - 40, ah = H0 - 64 - (this._edit ? 24 : 104);
      kx = xw > 0 && ah > 0 ? ceClamp((aw / ah * h - 300) / xw, 1.05, 2.4) : CE_KX;
    }
    ceDisposer(M, kx);
    this._appliquerTheme();
  }

  // thème : fond, vignette, mode clair, accents ; « Sobre » reprend la couleur du texte du thème Home Assistant
  _appliquerTheme() {
    const T = ecTheme((this._ap || ecApparence({})).theme), w = this.$('wrap');
    w.style.background = T.bg;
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
  _update() {
    const hass = this._hass, S = this._S;
    this._M.all.forEach((n) => {
      let r;
      if (n.ghost) r = { v: ecT('à configurer'), s: 'idle' };
      else try { r = S.evaluer(hass, n); } catch (e) { r = { v: 'erreur', s: 'down' }; }
      n.res = r || { v: '', s: 'idle' };
      n.live = n.res.s === 'live';
      n.w = n.live && n.res.w > 0 ? n.res.w : 0;
    });
    const Mx = this._M, rep = Mx.tri ? ecRepartition(Mx) : null;
    this._tri = !!Mx.tri;
    if (rep) {
      const g = Mx.src.find((s) => s.k === 'net') || Mx.centre;
      if (g.res) { if (!g.res.ph) g.res.ph = ecJuger(rep.w, false, g, true); g.res.ph.app = rep.w; g.res.ph.nr = rep.nr; }
    }
    this.$('maj').textContent = ecT('En direct') + ' · ' + new Date().toLocaleTimeString(ecLang === 'fr' ? 'fr-FR' : 'en-GB');
    this._kpiMaj();
    if (this._foc && performance.now() - this._focT > 1600) this._renderFocus(false);
    if (this._dsel) this._detail(this._dsel, true);
  }

  _court(n) {
    const r = n.res || {};
    if (n.kind === 'source') return r.v || '';
    if (n.w > 0) return this._S.fW(n.w);
    return String(r.v || '').split(' · ')[0];
  }

  _couleur(n) {
    const r = n.res || {};
    if (r.s === 'down') return '#E2626B';
    if (r.s !== 'live') return '#8FA3A0';
    if (n.kind === 'source') return n.k === 'prod' ? CE_SOLAIRE : n.k === 'batt' ? CE_BATT : (r.exp ? '#F2A63B' : this._S.heat(n.w || 1));
    return n.w > 0 ? this._S.heat(n.w) : '#4CC38A';
  }

  _pct(n) { const T = this._M.centre.w; return n.w > 0 && T > 0 ? Math.round(n.w / T * 100) : null; }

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
      if (n.k === 'net') { v = n.w > 0 ? this._S.fW(n.w) : '0 W'; em = n.live ? (r.exp ? 'export' : 'import') : ''; if (r.ph && r.ph.imb != null) em += (em ? ' · ' : '') + '⚖ ' + r.ph.imb + ' %'; }
      if (n.k === 'batt') { const p = String(r.v || '').split(' · '); v = p[0] || '—'; em = p[1] || ''; }
      if (r.s === 'down') { v = '—'; em = ecT('indispo.'); }
      k.v.textContent = v; k.em.textContent = em;
    });
  }

  // ---------- rendu canvas ----------
  _frame(now) {
    this._raf = requestAnimationFrame(this._tick);
    if (!this._W || !this._M.centre.res) return;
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
    M.all.forEach((n) => {
      const p = n.kind === 'source' ? ceEase((intro - 0.55) / 1) : ceEase((intro - 0.1 - n.dep * 0.2) / 1.1);
      n.ip = p;
      n.sx = this._tx + n.wx * s * p; n.sy = this._ty + n.wy * s * p;
      const cible = n.w > 0 ? cePW(n.w) : (n.live ? 0.12 : 0);
      n.pw0 += (cible - n.pw0) * 0.06;
      let R = n.kind === 'centre' ? 48 : n.kind === 'source' ? 23 : n.dep === 1 ? 19 + 18 * n.pw0 : n.kids.length ? 12 + 12 * n.pw0 : (n.live ? 6.5 + 7 * n.pw0 : 5);
      R *= zs * (n.kind === 'centre' ? 1 : AP.orbScale);
      if (n === this._fn) R += (60 - R) * this._fk;
      n.sr = R * (0.25 + 0.75 * p);
      n.al = ceClamp(p * 1.5, 0, 1) * (n === this._fn ? Math.max(this._gA, this._fk) : this._gA);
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
      if (sobre && n.live && (n.w > 0 || n.kind === 'source')) { ctx.strokeStyle = ceRgba(n.hue, 0.85 * a); ctx.lineWidth = (1.4 + 4 * n.pw0) * L; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(n.sx, n.sy); ctx.lineTo(C.sx, C.sy); ctx.stroke(); }
      else if (n.live && (n.w > 0 || n.kind === 'source')) this._beam(n.sx, n.sy, C.sx, C.sy, (0.7 + 1.4 * n.pw0) * kb, (1.6 + 10 * Math.max(n.pw0, 0.1)) * kb, n.hue, a);
      else { ctx.strokeStyle = `rgba(${ecTh.link},${((0.13 + 0.32 * I) * a).toFixed(3)})`; ctx.lineWidth = L; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(n.sx, n.sy); ctx.lineTo(C.sx, C.sy); ctx.stroke(); }
    };
    M.src.forEach(faisceau);
    C.kids.forEach(faisceau);
    M.all.forEach((n) => {
      if (n.dep < 2 || n.al < 0.01) return;
      const P = n.par, a = Math.min(n.al, P.al);
      ctx.beginPath(); ctx.moveTo(P.sx, P.sy); ctx.lineTo(n.sx, n.sy);
      if (n.live) {
        ctx.setLineDash([3, 5]); ctx.lineDashOffset = -t * (16 + 34 * n.pw0);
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
        if (!n.live || n.al < 0.05) return;
        const r = n.res, w = n.w || 200;
        const sortant = (n.k === 'net' && r.exp) || (n.k === 'batt' && !r.rev);
        if (sortant) this._parts(C, n, w, n.hue, t, n.seed, n.al); else this._parts(n, C, w, n.hue, t, n.seed, n.al);
      });
      M.all.forEach((n) => { if (n.dep >= 1 && n.live && n.w > 0 && n.al > 0.05) this._parts(n.par, n, n.w, n.hue, t, n.seed, Math.min(n.al, n.par.al)); });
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

  _orbe(n, t) {
    const c = this._ctx, x = n.sx, y = n.sy, R = n.sr, a = n.al;
    if (a < 0.01 || R < 0.5) return;
    const vivant = n.live || n.kind === 'centre';
    const down = n.res && n.res.s === 'down';
    const hue = down ? '#C9535B' : vivant ? n.hue : ceMix(n.hue, '#56636B', 0.72);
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
    const g = c.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.05, x, y, R * 1.05);
    g.addColorStop(0, ceRgba(ceMix(hue, '#ffffff', 0.78), a)); g.addColorStop(0.42, ceRgba(hue, a));
    g.addColorStop(0.85, ceRgba(ceMix(hue, '#000000', 0.5), a)); g.addColorStop(1, ceRgba(ceMix(hue, '#000000', 0.75), a));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 6.283); c.fill();
    c.strokeStyle = `rgba(255,255,255,${(0.2 * a).toFixed(3)})`; c.lineWidth = 1; c.stroke();
    if (R > 6) {
      const sg = c.createRadialGradient(x - R * 0.32, y - R * 0.42, 0, x - R * 0.32, y - R * 0.42, R * 0.42);
      sg.addColorStop(0, `rgba(255,255,255,${(0.55 * a).toFixed(3)})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sg; c.beginPath(); c.arc(x - R * 0.32, y - R * 0.42, R * 0.42, 0, 6.283); c.fill();
    }
    if (down) { c.strokeStyle = ceRgba('#E2626B', 0.8 * a); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, R + 3, 0, 6.283); c.stroke(); }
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
      if (labC === 'all' || this._hov === n) this._chip(this._court(n), px, y + 22, CE_CENTRE, al, a);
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
      if (!(hov || zoom || n.live || n.res.s === 'down')) { this._txt(n.name, x, n.sy, `500 10.5px ${CE_SANS}`, `rgba(${ecTh.ink},${((0.38 + 0.32 * ((this._ap && this._ap.idle) || 0)) * a).toFixed(3)})`, al); return; }
      this._txt(n.name, x, n.sy - 9, `500 11.5px ${CE_SANS}`, `rgba(${ecTh.ink},${((n.live || hov ? 0.9 : 0.6) * a).toFixed(3)})`, al);
      if (chips) this._chip(this._court(n), x, n.sy + 9, this._couleur(n), al, a);
      return;
    }
    const grand = n.dep === 1 || n.kind === 'source';
    const fs = grand ? 15 : 12.5;
    this._txt(n.name, x, n.sy - 10, `600 ${fs}px ${CE_SANS}`, `rgba(${ecTh.ink},${((n.live || grand ? 0.96 : 0.6) * a).toFixed(3)})`, al);
    // puissance puis part de la maison, dans cet ordre de lecture des deux côtés
    const p = n.kind === 'hub' ? this._pct(n) : null, pt = p !== null ? p + ' %' : null;
    let xv = x;
    if (pt && side < 0) { this._ctx.font = `600 11px ${CE_MONO}`; xv = x - this._ctx.measureText(pt).width - 12 - 5; }
    if (!chips) return;
    const b = this._chip(this._court(n), xv, n.sy + 10, this._couleur(n), al, a);
    if (pt) this._chip(pt, side > 0 ? b[1] + 5 : x, n.sy + 10, '#CFE7E1', al, a * 0.85);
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
        if (n && n.kind !== 'centre' && n.kind !== 'source') this._drag = { n, on: false, x, y, x0: x, y0: y, cible: null };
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
        if (g.on) { const c = this._toucher(x, y); g.cible = c && this._edCibleOk(g.n, c) ? c : null; }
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
      if (g && g.on) { if (g.cible && e.type === 'pointerup') this._edDeplacer(g.n, g.cible); return; }
      if (clic && this._edit) {
        const [x, y] = loc(e), p = this._plusAt(x, y);
        if (p) { this._edAjouter(p); return; }
        this._edSel(this._toucher(x, y));
        return;
      }
      if (clic) {
        const [x, y] = loc(e), n = this._toucher(x, y);
        if (!n) { if (this._dsel) this._fermer(); return; }
        if (n.kind === 'centre' || n.kids.length) this._focus(n); else this._detail(n);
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
      const b = ceEl('button', 'card' + (c === this._csel ? ' sel' : '') + (c.live ? '' : ' idle') + (ch < 54 ? ' mini' : '') + (c === this._dsel && c !== this._csel ? ' det-on' : '') + na);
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
        const b = ceEl('button', 'fan-i' + (f.live ? '' : f.res.s === 'down' ? ' down' : ' idle') + (f === this._dsel ? ' sel' : '') + na + ' fi');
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

  _feuilles(n) { return n.kids.length ? n.kids.flatMap((c) => this._feuilles(c)) : [n]; }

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
  // et « Enregistrer » remplace la carte dans la config du tableau de bord (lovelace/config/save).
  _editer(on) {
    if (on) {
      if (this._foc) this._sortir();
      this._fermer();
      this._draft = JSON.parse(JSON.stringify(this._config));
      this._draft.home = this._draft.home || {};
      this._draft.sources = this._draft.sources || {};
      this._draft.nodes = this._draft.nodes || [];
    } else this._draft = null;
    this._edit = !!on; this._esel = null; this._drag = null;
    this._rebatir();
    this.$('wrap').classList.toggle('edit', this._edit);
    this.$('ebar').hidden = !this._edit;
    this.$('edb').classList.toggle('on', this._edit);
    this.$('edp').classList.add('off');
    this._edDirty(false);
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
    this._ents = [...new Set(M.all.flatMap((n) => [n.e, n.pw, n.lw, ...(n.es || [])].filter(Boolean)))];
    this.$('kpi').innerHTML = ''; this._kpi();
    this._t0 = performance.now() - 6000;
    this._update();
    if (!this._user) this._ajuster(true);
  }

  _cle(n) { return n.kind === 'centre' ? 'home' : n.kind === 'source' ? 'src:' + n.slot : n.d; }
  _edNoeud() { const k = this._esel; return k ? this._M.all.find((n) => this._cle(n) === k) || null : null; }
  _plusAt(x, y) { const p = this._plusHit; return p && Math.hypot(x - p.x, y - p.y) <= p.r ? p.n : null; }
  _edDirty(b) { this._dirty = b; this.$('eok').disabled = !b; }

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
  }

  _edCibleOk(n, c) {
    if (c === n || c.kind === 'source' || c === n.par) return false;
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
    this._esel = n.d;
    this._edModif(true);
    this._toast(ecT('« {a} » déplacé sous « {b} »', { a: n.name, b: c.titre || c.name }));
  }

  _edAjouter(p) {
    // un circuit commence en groupe (somme de ses appareils), un appareil en mesure à choisir
    const d = p.kind === 'centre' ? { name: ecT('Nouveau circuit') } : { name: ecT('Nouvel appareil'), type: 'power' };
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
      [['', 'Par défaut (réglage Apparence)'], ['none', 'Rien'], ['icon', 'Icône'], ['image', 'Image (SVG, PNG)'], ['power', 'Puissance'], ['name', 'Nom'], ['percent', 'Pourcentage de la maison']]
        .forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); s.append(o); });
      s.value = get().orb || '';
      s.addEventListener('change', () => { if (s.value) get().orb = s.value; else delete get().orb; this._edModif(true); });
      plus(champ('Contenu de l’orbe', s));
      if (get().orb === 'image') plus(texte('image', 'Adresse de l’image', '/local/mon-image.svg', { aide: 'Un SVG ou un PNG : placez-le dans /config/www/ et indiquez /local/nom-du-fichier.' }));
    };
    const nommer = (id) => {
      // nom automatique depuis l'entité quand le nom est encore celui par défaut
      const o = get(), s = id && this._hass.states[id];
      if (s && (!o.name || /^(Nouvel appareil|Nouveau circuit|New device|New circuit)$/.test(o.name))) o.name = s.attributes.friendly_name || o.name;
      this._edModif(true);
    };

    if (centre) {
      plus(texte('name', 'Nom', 'Maison', { requis: true }));
      alim();
      orbe();
      plus(champ('Consommation totale (W)', this._edEntite(get, 'entity', 'power', () => this._edModif(true)),
        'Facultatif. Vide = somme des circuits mesurés.'));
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
      if (n.slot === 'battery') plus(champ('Puissance de la batterie (W)', this._edEntite(get, 'power', 'power', () => this._edModif(false)), 'Positif = décharge vers la maison, négatif = charge (sinon cocher « inverser »).'));
      plus(texte('name', 'Nom', n.name));
      plus(ico());
      orbe();
      if (n.slot !== 'solar') {
        const l = ceEl('label', 'chk'), c = ceEl('input'); c.type = 'checkbox'; c.checked = !!get().invert;
        c.addEventListener('change', () => { if (c.checked) get().invert = true; else delete get().invert; this._edModif(false); });
        l.append(c, ecT('Inverser le signe'));
        plus(l);
      }
      plus(texte('note', 'Note', '', { multi: true }));
      if (!n.ghost) {
        const a = plus(ceEl('div', 'acts'));
        a.append(btn('mdi:close-circle-outline', 'Retirer cette source', 'del', () => { delete D.sources[n.slot]; this._edModif(true); }));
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
        this._edModif(true);
      });
      plus(champ('Type', sel));
      if (typ === 'group') {
        const a = ceEl('p', 'aide');
        a.textContent = n.kids.length ? ecT('Valeur = somme des enfants mesurés en watts ({a} capteur(s)).', { a: (n.es || []).length }) : ecT('Valeur = somme des enfants mesurés en watts. Ajoutez-lui des appareils avec le +.');
        plus(a);
      } else if (typ === 'text') plus(texte('value', 'Texte affiché', ''));
      else {
        const lib = { power: 'Capteur de puissance (W)', switch: 'Interrupteur', climate: 'Climatisation / thermostat', temperature: 'Capteur de température', percent: 'Capteur en %' }[typ];
        plus(champ(lib, this._edEntite(get, 'entity', typ, nommer)));
      }
      if (typ === 'switch' || typ === 'climate') {
        plus(texte('watts', 'Puissance quand il est allumé (W)', 'ex. 750', { num: true,
          aide: 'Facultatif. L’appareil compte alors comme une mesure estimée : il s’allume, grossit et s’ajoute à son circuit.' }));
      }
      if (typ === 'power') {
        const r = plus(ceEl('div', 'row2'));
        r.append(texte('threshold', 'En marche au-delà de (W)', '5', { num: true }), texte('max', 'Puissance max (W)', '', { num: true }));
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
    [['none', 'Rien (sphère seule)'], ['icon', 'Icône'], ['power', 'Puissance'], ['name', 'Nom'], ['percent', 'Pourcentage de la maison']].forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); so.append(o); });
    so.value = A0.orb;
    so.addEventListener('change', () => { if (so.value === 'none') delete ap().orb; else ap().orb = so.value; appliquer(false); });
    champ('Contenu des orbes', so, 'Pour toutes les orbes ; chaque orbe peut avoir le sien (cliquez dessus). Affiché seulement si l’orbe est assez grande.');
    champ('Taille des orbes', curseur(0.6, 2.5, 0.05, A0.orbScale, (v) => '× ' + ecFN(v, 2), (v) => { if (v === 1) delete ap().orb_scale; else ap().orb_scale = v; appliquer(false); }));
    const se = ceEl('select');
    [['all', 'Nom et valeurs'], ['name', 'Nom seul'], ['none', 'Masquées (visibles au survol)']].forEach(([v, l]) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(l); se.append(o); });
    se.value = A0.labels;
    se.addEventListener('change', () => { if (se.value === 'all') delete ap().labels; else ap().labels = se.value; appliquer(false); });
    champ('Étiquettes', se);    champ('Épaisseur des traits', curseur(0.5, 3, 0.1, A0.lines, (v) => '× ' + ecFN(v, 1), (v) => { if (v === 1) delete ap().lines; else ap().lines = v; appliquer(false); }));
    champ('Visibilité des appareils éteints', curseur(0, 1, 0.05, A0.idle, (v) => Math.round(v * 100) + ' %', (v) => { if (v === 0) delete ap().idle; else ap().idle = v; appliquer(false); }),
      'Rend plus visibles les liens et les noms des appareils qui ne consomment rien en ce moment.');
    const th = ceEl('select');
    Object.keys(EC_THEMES).forEach((v) => { const o = ceEl('option'); o.value = v; o.textContent = ecT(EC_THEMES[v].nom); th.append(o); });
    th.value = A0.theme;
    th.addEventListener('change', () => { if (th.value === 'cosmos') delete ap().theme; else ap().theme = th.value; appliquer(false); this._rebatir(); });
    const perso = (D.nodes || []).filter((x) => x.color).length;
    champ('Thème', th, perso ? ecT('{a} circuit(s) gardent leur propre couleur.', { a: perso }) : 'Les circuits prennent les couleurs du thème.');
    if (perso) {
      const bc = ceEl('button', 'btn'); bc.type = 'button'; bc.innerHTML = '<ha-icon icon="mdi:palette-swatch-outline"></ha-icon>'; bc.append(ecT('Couleurs du thème pour tous les circuits'));
      bc.addEventListener('click', () => { (D.nodes || []).forEach((x) => delete x.color); this._edDirty(true); this._rebatir(); this._edApparence(); });
      const w = ceEl('div', 'acts'); w.append(bc); P.append(w);
    }
    const acts = ceEl('div', 'acts'), rz = ceEl('button', 'btn');
    rz.type = 'button'; rz.innerHTML = '<ha-icon icon="mdi:restore"></ha-icon>'; rz.append(ecT('Valeurs par défaut'));
    rz.addEventListener('click', () => { delete D.appearance; appliquer(true); this._edApparence(); });
    acts.append(rz); P.append(acts);
    P.classList.remove('off');
  }

  async _edEnregistrer() {
    const propre = ecNettoyer(this._draft);
    try { ecValider(propre); } catch (e) { this._toast(e.message, true); return; }
    const hass = this._hass, seg = location.pathname.split('/')[1] || 'lovelace';
    const url_path = seg === 'lovelace' ? null : seg;
    const ok = this.$('eok');
    ok.disabled = true;
    try {
      const conf = await hass.callWS({ type: 'lovelace/config', url_path });
      // on retrouve la carte d'origine dans la config du tableau de bord, par son contenu exact
      const cible = this._cfgTxt;
      let trouves = 0;
      const visite = (o) => {
        if (!o || typeof o !== 'object') return;
        (Array.isArray(o) ? o.map((_, i) => i) : Object.keys(o)).forEach((k) => {
          const x = o[k];
          if (x && typeof x === 'object' && !Array.isArray(x) && JSON.stringify(x) === cible) { o[k] = propre; trouves++; } else visite(x);
        });
      };
      visite(conf);
      if (trouves !== 1) {
        this._toast(ecT(trouves ? 'Plusieurs cartes identiques dans ce tableau de bord : copiez le YAML à la place.' : 'Carte introuvable (tableau de bord en mode YAML ?) : copiez le YAML et collez-le dans la carte.'), true);
        ok.disabled = false; return;
      }
      await hass.callWS({ type: 'lovelace/config/save', url_path, config: conf });
      this._config = propre; this._cfgTxt = JSON.stringify(propre);
      this._editer(false);
      this._toast(ecT('Constellation enregistrée'));
    } catch (e) {
      this._toast(ecT('Enregistrement impossible : ') + (e.message || e.code || e), true);
      ok.disabled = false;
    }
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
      if (n.kind !== 'source' && n.k !== 'txt') {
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
      } else this._chip(g.n.name, g.x + 16, g.y - 18, '#E9C27A', 'left', 0.9);
    }
    c.restore();
  }

  // ---------- panneau de détail ----------
  _detail(n, maj) {
    this._dsel = n;
    const d = this.$('det'), S = this._S, r = n.res || {};
    const dep1 = (() => { let p = n; while (p && p.dep > 1) p = p.par; return p; })();
    const cat = n.kind === 'source' ? ecT('Sources d’énergie') : n.kind === 'centre' ? ecT('Maison') : dep1.name;
    const hue = n.kind === 'centre' ? CE_CENTRE : n.hue, col = this._couleur(n);
    if (!maj) {
      d.innerHTML = `<button class="x" type="button" title="${ecT('Fermer')}"><ha-icon icon="mdi:close"></ha-icon></button>
        <div class="cat"><ha-icon></ha-icon><span></span></div><h2></h2>
        <div class="stat"><div><span class="badge"></span><small></small></div><button class="btn hist" type="button">${ecT('Historique')}<ha-icon icon="mdi:chevron-right"></ha-icon></button></div>
        <div class="big"><small></small><div class="v"></div><div class="d"></div><svg class="spark" preserveAspectRatio="none"></svg><div class="d sp"></div></div>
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
    const puissance = ['w', 'sum', 'rad', 'prod', 'net'].includes(n.k) || !!n.watts;
    d.querySelector('.big small').textContent = ecT(n.k === 'batt' ? 'Batterie' : n.k === 'temp' ? 'Température' : n.k === 'clim' ? 'État' : puissance ? 'Puissance en direct' : 'État');
    const v = d.querySelector('.big .v');
    v.textContent = n.kind === 'source' || !puissance ? (r.v || '—') : (n.w > 0 ? S.fW(n.w) : (r.s === 'down' ? '—' : '0 W'));
    v.style.fontSize = v.textContent.length > 12 ? '24px' : '';
    v.style.color = r.s === 'live' ? ceMix(col, '#ffffff', 0.35) : '';
    const p = this._pct(n);
    d.querySelector('.big .d').textContent = n.kind === 'centre' ? ecT(n.k === 'sum' ? 'somme des circuits mesurés' : 'consommation totale')
      : p !== null && n.kind !== 'source' ? p + ecT(' % de la consommation de la maison') : (puissance && r.s !== 'live' ? ecT('rien en ce moment') : '');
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

  _fermer() {
    this._dsel = null;
    this.$('det').classList.add('off');
    if (this._foc) { this.$('foc').querySelectorAll('.card').forEach((b) => b.classList.remove('det-on')); this._marquer(); }
  }

  // courbe des 6 dernières heures (48 barres de 7,5 min), depuis l'historique HA
  async _spark(n) {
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
    const vals = h.vals.map((x) => Math.abs(x)), mx = Math.max(...vals, 1), NB = vals.length, col = n.kind === 'centre' ? CE_CENTRE : n.hue;
    svg.setAttribute('viewBox', `0 0 ${NB * 6} 48`);
    svg.innerHTML = vals.map((x, i) => { const hh = Math.max(1.5, x / mx * 44); return `<rect x="${i * 6 + 0.5}" y="${48 - hh}" width="4" height="${hh}" rx="1.5" fill="${col}" opacity="${i === NB - 1 ? 1 : (0.25 + 0.5 * i / NB).toFixed(2)}"/>`; }).join('');
    const unite = n.k === 'batt' ? (x) => Math.round(x) + ' %' : n.k === 'temp' ? (x) => x.toFixed(1).replace('.', ',') + ' °C' : (x) => this._S.fW(x);
    lab.textContent = ecT('6 dernières heures · max ') + unite(mx);
  }
}

if (!customElements.get('energy-constellation-card')) customElements.define('energy-constellation-card', EnergyConstellationCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'energy-constellation-card')) {
  window.customCards.push({ type: 'energy-constellation-card', name: 'Energy Constellation', description: 'Your home’s power as an animated constellation, with zoom on every circuit and a built-in visual editor', preview: false, documentationURL: 'https://github.com/djedevienne/energy-constellation-card' });
}
console.info('%c ENERGY-CONSTELLATION-CARD %c 1.4.0-beta.4 ', 'color:#2a2008;background:#E9C27A;font-weight:700', 'color:#E9C27A;background:#0c1819');
