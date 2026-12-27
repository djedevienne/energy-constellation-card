<p align="center"><img src="images/icon.png" width="128" alt="Energy Constellation"></p>

# Energy Constellation

**La consommation de votre maison en constellation vivante.**
La maison brille au centre, le réseau, les panneaux solaires et la batterie l'alimentent en faisceaux de lumière, et chaque circuit, chaque appareil gravite autour : plus gros, plus lumineux et plus rapide quand il consomme davantage. Cliquez sur une orbe pour zoomer dessus.

**🇫🇷 Français** · [🇬🇧 English version](README.en.md)

![La constellation](images/constellation.gif)

- **En direct** : les orbes grossissent et s'illuminent avec la puissance, des particules circulent des sources vers la maison puis vers chaque appareil.
- **Zoom** : un clic sur une orbe, et ses circuits deviennent des cartes en verre, leurs appareils se déploient en éventail, un panneau montre les 6 dernières heures.
- **Éditeur visuel intégré** : construisez toute votre constellation sans écrire de YAML — ajoutez, déplacez, réordonnez et réglez les orbes directement dessus.
- **Jour, mois, année** : la même constellation en kWh et en euros, sur la journée, le mois ou l'année.
- **Part non mesurée et alertes** : une orbe « Autres » pour ce que vos compteurs n'expliquent pas, et une orbe qui pulse en rouge quand un appareil dépasse un seuil.
- **N'importe quel capteur** : tout ce qui est en W ou kW, plus les interrupteurs, thermostats, températures et pourcentages.
- **Aucune dépendance**, un seul fichier, en français, anglais, allemand, espagnol, néerlandais et italien.

---

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Installation](#2-installation)
3. [Ajouter la carte à un tableau de bord](#3-ajouter-la-carte-à-un-tableau-de-bord)
4. [Tutoriel : construire sa constellation avec l'éditeur](#4-tutoriel--construire-sa-constellation-avec-léditeur)
5. [Utiliser la constellation](#5-utiliser-la-constellation)
6. [Référence de la configuration](#6-référence-de-la-configuration)
7. [Comment les valeurs sont calculées](#7-comment-les-valeurs-sont-calculées)
8. [Dépannage](#8-dépannage)

---

## 1. Prérequis

- Home Assistant 2024.1 ou plus récent.
- Des **capteurs de puissance**, en W ou kW : prises connectées, compteurs d'énergie (Shelly EM, Refoss, IoTaWatt…), onduleur solaire, batterie. Plus vous en avez, plus la constellation est riche — mais deux ou trois suffisent pour commencer.
- Un compte administrateur pour utiliser l'éditeur visuel (les autres utilisateurs voient seulement la constellation).

## 2. Installation

### Option A — Marketplace / HACS (recommandé)

1. Ouvrez la **Marketplace** (HACS sur les anciennes versions de Home Assistant).
2. Cherchez **Energy Constellation** et installez-la.
   *Pas encore listée ?* Menu **⋮** → **Dépôts personnalisés**, collez `https://github.com/djedevienne/energy-constellation-card`, choisissez la catégorie **Tableau de bord** (plugin), puis installez.
3. Rechargez le navigateur (**Ctrl + F5**, ou videz le cache de l'application compagnon).

La ressource est ajoutée automatiquement.

### Option B — Manuelle

1. Téléchargez `energy-constellation-card.js` depuis la [dernière version](https://github.com/djedevienne/energy-constellation-card/releases/latest).
2. Copiez-le dans `/config/www/energy-constellation/energy-constellation-card.js` (créez le dossier).
3. **Paramètres → Tableaux de bord → ⋮ → Ressources → Ajouter une ressource** :
   - URL : `/local/energy-constellation/energy-constellation-card.js?v=1`
   - Type : **Module JavaScript**
4. Rechargez le navigateur (**Ctrl + F5**).

> Quand vous remplacez le fichier à la main, passez `?v=1` à `?v=2`, et ainsi de suite, sinon les navigateurs gardent l'ancienne version.

## 3. Ajouter la carte à un tableau de bord

La constellation a besoin de place : donnez-lui **une vue entière**.

1. Ouvrez un tableau de bord → **✏️ Modifier** → **+ Ajouter une vue**.
2. Choisissez le type de vue **Panneau (une seule carte)**, donnez-lui un nom et une icône (`mdi:creation` lui va bien), enregistrez.
3. Dans cette vue, **+ Ajouter une carte** → cherchez **Energy Constellation** → **Enregistrer**.

Vous avez une constellation de départ avec un seul circuit. La suite se passe dans l'éditeur de la carte.

> Dans une vue *Sections*, donnez à la carte toute la largeur et une hauteur, par exemple `height: 80vh`.
> Sur une tablette murale en mode kiosque, utilisez `height: 100vh` (ou `calc(100vh - 76px)` si quelque chose est au-dessus de la carte).

## 4. Tutoriel : construire sa constellation avec l'éditeur

![L'éditeur visuel en action](images/editor.gif)

*Ajouter un appareil, choisir son capteur, glisser une branche sur un autre circuit, enregistrer — sans YAML.*

### Étape 1 — Passer en mode édition

Passez le tableau de bord en mode édition (**✏️ Modifier**), puis cliquez sur **Modifier** sur la carte. L'éditeur de Home Assistant s'ouvre avec la constellation elle-même, entourée d'un cadre doré et d'une barre d'édition (le bouton doré **Plein écran**, en haut, lui donne tout l’écran : à utiliser dès que la fenêtre est petite ; sur un petit écran, le panneau de réglage s'ouvre en bas).
Rien n'est gardé avant le bouton **Enregistrer** de Home Assistant, et **Annuler** abandonne tout. Le ✏️ crayon en haut de la carte rappelle simplement où modifier.

![Mode édition](images/edit-fr.png)

### Étape 2 — Brancher les sources

Le réseau, le solaire et la batterie sont les trois orbes du haut. En mode édition, celles qui manquent sont dessinées en pointillés.
Cliquez dessus pour les régler :

| Source | Capteur à choisir | Convention de signe |
|---|---|---|
| **Réseau** | puissance réseau, en W | positif = import, négatif = export |
| **Solaire** | production solaire, en W | toujours positive |
| **Batterie** | charge en % — plus la puissance de la batterie, en W | puissance : positif = décharge vers la maison, négatif = charge |

Si votre capteur compte dans l'autre sens, cochez **Inverser le signe**.
Pas de solaire ou de batterie ? Laissez-les vides : ils ne s'afficheront pas.

**Plusieurs champs PV, plusieurs batteries ?** Sélectionnez la source et cliquez sur le **+** doré (ou **Ajouter un champ PV dessous**) : chaque champ devient une petite orbe au-delà de la source, avec son propre capteur de puissance, et l'énergie remonte de lui vers la source. Leur pourcentage est une part de la source. La source garde son propre capteur (la production totale).

```yaml
sources:
  solar:
    entity: sensor.production_solaire
    children:
      - name: Toit est
        entity: sensor.pv_est_power
      - name: Toit ouest
        entity: sensor.pv_ouest_power
```

![Réglage d'une source](images/source-fr.png)

### Étape 3 — Régler le centre

Cliquez sur la grande orbe dorée au milieu. Donnez un nom à votre maison, et si vous l'avez, un capteur de **consommation totale**.
Sans lui, le centre est la somme de vos circuits.

### Étape 4 — Ajouter vos circuits

Sélectionnez le centre : un **+ doré** apparaît à côté. Chaque clic ajoute un circuit — les grosses orbes autour de la maison (*Chauffage*, *Cuisine*, *Garage*…).

Pour chaque circuit, choisissez son **type** :

- **Mesure en watts** si vous avez un compteur sur ce circuit (une pince sur le disjoncteur, par exemple) ;
- **Groupe (somme des enfants)** sinon : le circuit vaut simplement la somme des appareils que vous mettez dessous.

Chaque circuit a sa couleur, que toute sa branche reprend. Changez-la avec **Couleur de la branche**.

### Étape 5 — Ajouter les appareils

Sélectionnez un circuit, cliquez sur son **+ doré** (ou **Ajouter un appareil dessous** dans le panneau). Une nouvelle orbe apparaît, et le panneau s'ouvre avec la recherche de capteur prête :

![Ajout d'un appareil](images/add-device-fr.png)

- Tapez quelques lettres du nom ou de l'identifiant : la liste ne montre que les capteurs en W ou kW, avec leur valeur actuelle.
- Quand vous en choisissez un, l'appareil prend son nom automatiquement (vous pouvez le changer).
- **Plusieurs capteurs pour une même orbe** (plusieurs micro-onduleurs, les deux pinces d'un circuit…) : **Ajouter un capteur** sous le premier. Ils sont additionnés (`entities:` en YAML), et chacun a sa croix pour le retirer.
- L'icône vient de l'entité ; tapez-en une autre (`mdi:fridge`, `mdi:washing-machine`…) pour la remplacer. Elles sont toutes sur [materialdesignicons.com](https://pictogrammers.com/library/mdi/).

Les appareils peuvent avoir leurs propres enfants : une pompe à chaleur avec ses unités intérieures, un circuit de prises avec ses prises connectées… aussi profond que vous voulez.

Les autres types d'appareils, dans **Type** :

| Type | Pour | L'orbe est « en marche » quand |
|---|---|---|
| Mesure en watts | tout ce qui mesure une puissance | au-delà de 5 W (réglable avec **En marche au-delà de**, par appareil ou pour tout un circuit) |
| Groupe | un ensemble d'appareils sans compteur propre | ses enfants consomment |
| Interrupteur | un relais, une prise, une lampe ou un détecteur sans mesure (avec puissance estimée en option) | il est allumé |
| Climatisation / thermostat | une clim, une unité de PAC | elle chauffe, refroidit ou déshumidifie |
| Température | un ballon d'eau chaude, un radiateur | le capteur de puissance associé dépasse 5 W |
| Pourcentage | un routeur solaire, une vitesse de pompe | au-delà de 0 % |
| Texte fixe | une note sur la carte | jamais |

**Puissance max (W)** affiche la puissance nominale à côté de la valeur (*« 1,2 kW · max 2 kW »*), pratique pour les radiateurs.

#### Pas une prise connectée par appareil ? Donnez-lui une puissance estimée

Pas besoin d'un compteur partout. Si un appareil est piloté par un **interrupteur, un relais ou un thermostat** et que vous savez ce qu'il consomme, choisissez le type **Interrupteur** ou **Climatisation / thermostat**, l'entité, et remplissez **Puissance quand il est allumé (W)** — par exemple `750` pour une pompe de piscine.

Tant qu'il est allumé, l'orbe se comporte exactement comme une vraie mesure : elle s'allume, grossit, affiche *« 750 W · estimé »*, et **sa puissance s'ajoute à son circuit** et aux pourcentages. Idéal pour les radiateurs sur relais, pompes, chaudières, clims, ou tout appareil dont on connaît la puissance sur l'étiquette.

```yaml
- name: Pompe piscine
  type: switch            # marche aussi avec light., fan., input_boolean., binary_sensor.
  entity: switch.pompe_piscine
  watts: 750
- name: Clim chambre
  type: climate           # comptée quand elle chauffe, refroidit ou déshumidifie
  entity: climate.chambre
  watts: 900
```

#### Installation triphasée : équilibrage des phases

La carte est en **monophasé par défaut** : rien de ce qui suit n'apparaît tant que vous ne l'activez pas. Basculez le sélecteur **Monophasé | Triphasé** sur *Triphasé*, dans le panneau de la **Maison** ou du **Réseau**, puis indiquez dans le panneau du Réseau les capteurs de vos 3 phases, en W ou en A (un Shelly Pro 3EM ou votre compteur les fournit souvent) :

- un **anneau à 3 arcs** (L1 orange, L2 cyan, L3 rose) entoure le réseau, chaque arc s'épaississant avec la charge de sa phase ;
- une **étiquette d'équilibrage** l'accompagne : *⚖ 12 % · bon* (vert, moins de 10 %), *moyen* (orange, 10 à 25 %), *mauvais* (rouge, au-delà) ;
- le **panneau de détail** du réseau montre chaque phase et dit laquelle porte trop : *« L1 porte 59 % de la charge »*.

Le pourcentage est l'écart maximal d'une phase à la moyenne des trois. Quand la maison consomme très peu, la carte affiche *faible charge* au lieu d'un faux verdict.

**Sur quelle phase est chaque appareil ?** Dans le panneau d'une orbe, choisissez **Phase** : L1, L2, L3, *Triphasé* (réparti sur les trois), ou *Inconnue* si vous ne savez pas : l'appareil n'est alors compté sur aucune phase et le panneau du réseau indique la part *non rattachée*. Un circuit transmet sa phase à ses appareils (sauf à ceux marqués *Inconnue*). Chaque orbe porte alors une pastille de la couleur de sa phase, et :

- **avec** les capteurs de phase, le panneau du réseau ajoute ce qu'expliquent vos appareils rattachés (*« Appareils rattachés : L1 1,46 kW · L2 1,33 kW · L3 682 W »*) ;
- **sans** capteurs de phase, l'équilibrage est **estimé** à partir de ces appareils (marqué *estimé*).

![Triphasé](images/three-phase.png)

```yaml
supply: three          # monophasé par défaut (single)
sources:
  grid:
    entity: sensor.grid_power
    phases: [sensor.l1_power, sensor.l2_power, sensor.l3_power]   # W ou A
    imbalance: { warn: 10, alert: 25 }                            # seuils en %, facultatif
nodes:
  - name: Chauffage
    phase: L1            # L1, L2, L3, tri ou unknown (inconnue)
```

#### Jour, mois, année : l'énergie et son coût

En haut de la carte, les boutons **Direct · Jour · Mois · Année** font passer la constellation de la puissance du moment (W) à l'**énergie consommée** sur la période (kWh), avec son **coût** :

- chaque orbe grossit selon ce qu'elle a consommé depuis minuit, le 1er du mois ou le 1er janvier ;
- les étiquettes montrent *« 12,4 kWh · 2,61 € »* et la part de la maison ;
- le panneau de détail ajoute le prix moyen du kWh et des barres **par heure**, **par jour** ou **par mois** ; pour le réseau et la batterie, l’export et la charge passent sous le zéro, dans leur couleur.

**Rien à configurer dans la plupart des cas.** La carte trouve toute seule le compteur d'énergie (kWh) de chaque capteur de puissance : d'abord dans le **tableau Énergie de Home Assistant**, sinon parmi les capteurs du **même appareil** (une prise Shelly ou Tuya a les deux). Le réseau, le solaire et la batterie sont repris du tableau Énergie. Un circuit sans compteur additionne les compteurs de ses appareils, et la maison vaut le bilan *réseau − export + solaire ± batterie*.

**Remplissage automatique** : en passant en mode édition (ou en choisissant un capteur de puissance), le champ **Compteur d'énergie (kWh)** de chaque appareil se remplit avec le compteur trouvé. Vérifiez, corrigez si besoin, puis **Enregistrer** pour les garder.

**Le prix du kWh** se règle dans le panneau de la **Maison**, trois choix :

- **Automatique** : le **prix moyen réellement payé** au réseau sur la période (coût ÷ kWh importés, tableau Énergie), sinon le tarif du tableau Énergie. Idéal pour heures creuses ou Tempo ;
- **Prix fixe** : un seul prix (ex. `0.2516` €/kWh), pour un abonnement sans heures creuses ;
- **Entité de tarif** : une entité qui donne le prix du kWh ; sa moyenne sur la période est utilisée (moyenne dans le temps de son historique si elle n'a pas de statistiques). Les entités en **c€/kWh** sont converties automatiquement.

**Compter à partir du** (panneau de la Maison, bouton **Maintenant**) : les vues Jour, Mois et Année ignorent tout ce qui précède cette date. Pratique si d'anciens relevés de compteur sont faux, ou pour repartir de zéro le jour où vous installez la carte.

La carte ignore aussi les **sauts aberrants** d'un compteur (un relevé qui bondit de plusieurs milliers de kWh d'un coup, après un remplacement de prise ou une remise à zéro).

La vue de départ se règle dans **Apparence → Vue au démarrage**.

```yaml
period: day              # vue au démarrage : live (défaut), day, month, year
price: 0.2516            # facultatif : nombre ou entité, sinon le prix moyen du tableau Énergie
since: '2026-12-09T08:00'  # facultatif : compter à partir de cette date
nodes:
  - name: Four
    entity: sensor.four_power
    energy: sensor.four_energy   # facultatif : trouvé automatiquement sinon
```

#### Orbe « Autres » : la part non mesurée

Cochez **Orbe « Autres »** dans le panneau de la **Maison** (`unmeasured: true`). Sous chaque circuit mesuré qui a des appareils, une orbe grise *Autres* montre ce que ces appareils n'expliquent pas : votre circuit cuisine mesure 1,3 kW, le four et le frigo 1,1 kW, *Autres* affiche les 200 W restants. Sous la maison, elle montre ce qu'aucun circuit ne mesure. Elle fonctionne aussi en kWh, sur le jour, le mois ou l'année.

#### Alertes : l'orbe pulse en rouge

Dans le panneau d'un appareil, d'un circuit, de la maison ou du réseau, remplissez **Alerte au-delà de (W)** et, si vous voulez, **Pendant (minutes)**. Quand la puissance reste au-dessus du seuil, l'orbe s'entoure d'ondes rouges, sa valeur passe en rouge avec ⚠, et le panneau de détail indique depuis combien de temps.

Exemples : le four allumé depuis plus de 2 h (`alert: 1000`, `alert_for: 120`), le réseau au-delà de votre abonnement (`alert: 6000` sur `grid`), un congélateur qui ne s'arrête plus.
### Étape 6 — Réorganiser

- **Ranger sous un autre** : faites glisser une orbe sur une autre. La cible s'entoure de turquoise avec *« Déplacer sous … »*. Relâchez pour la déplacer, avec tout ce qu'elle contient.
- **Placer à la main** : faites glisser une orbe dans le vide (*« Placer … ici »*) pour la poser où vous voulez, par exemple quand deux orbes se chevauchent. Ses appareils la suivent, et les sources se déplacent de la même façon. **Position automatique**, dans son panneau, la remet à sa place.
- **Réordonner** entre frères et sœurs : **Avant** / **Après** dans le panneau.
- **Supprimer** : **Supprimer**, puis confirmer. Le panneau indique combien d'appareils partent avec.

![Déplacer un appareil](images/move-fr.png)

### Étape 7 — Régler l'apparence

Cliquez sur **Apparence** dans la barre d'édition. Chaque réglage s'applique en direct :

| Réglage | Effet |
|---|---|
| **Largeur de l'ellipse** | *Automatique* (par défaut) étire la constellation selon l'écran — large sur un écran 21:9, plus serrée sur une tablette. Décochez pour choisir vous-même. |
| **Épaisseur des traits** | Liens et faisceaux plus fins ou plus épais. |
| **Contenu des orbes** | Ce qui s'affiche **dans** les orbes : rien, l'icône, la puissance, le nom ou le pourcentage de la maison. Chaque orbe peut avoir le sien (cliquez dessus → *Contenu de l'orbe*), y compris une **image SVG ou PNG** à vous (`/local/…`). Affiché seulement si l'orbe est assez grande. |
| **Taille des orbes** | Des orbes plus grosses, pratique avec du contenu dedans. |
| **Étiquettes** | *Nom et valeurs*, *Nom seul* ou *Masquées* (visibles au survol). |
| **Visibilité des appareils éteints** | Rend plus visibles les liens et les noms des appareils qui ne consomment rien. **Masquer les appareils éteints** les fait disparaître : ils réapparaissent dès qu’ils consomment (et toujours en édition ou en zoom sur leur circuit). Un circuit disparaît seulement si tous ses appareils sont éteints. |
| **Thème** | 10 ambiances, voir ci-dessous. Les circuits sans couleur imposée prennent la palette du thème ; le bouton *Couleurs du thème pour tous les circuits* retire les couleurs personnalisées. |

En YAML :

```yaml
appearance:
  stretch: auto      # ou un nombre entre 0.9 et 2.8
  lines: 1.6
  idle: 0.85
  hide_idle: true    # masquer les appareils éteints
  home_color: sources # maison aux couleurs de ses sources (dégradé) ; par défaut : couleur du thème
  background_image: /local/fond.jpg   # fond personnalisé (ou background_color: "#101a1c")
  background_dim: 0.35               # assombrir l'image (0 à 0.9)
  theme: nebula      # cosmos, minimal, nebula, aurora, ember, ocean, neon, artdeco, blueprint, arctic
  orb: icon          # contenu des orbes : none, icon, power, name, percent, info
  orb_scale: 1.5     # taille des orbes (0.6 à 2.5)
  labels: name       # étiquettes : all, name, none
period: live         # vue au démarrage (Apparence → Vue au démarrage) : live, day, month, year
```

Les 10 thèmes — de gauche à droite et de haut en bas : Cosmos, Sobre, Nébuleuse, Aurore boréale, Braise, Océan, Néon, Art déco, Plan d'architecte, Arctique (clair).

![Les 10 thèmes](images/themes.jpg)

### Étape 8 — Enregistrer

Cliquez sur **Enregistrer** en bas de l'éditeur de Home Assistant. C'est Home Assistant qui enregistre la carte, et elle seule : le reste du tableau de bord n'est pas touché.

> **Bouton « Copier le YAML »** : copie toute la configuration dans le presse-papiers. Pour garder une sauvegarde, partager votre disposition, ou pour les tableaux de bord en mode YAML (collez vous-même le YAML dans la carte). L'**éditeur de code** de Home Assistant reste aussi disponible.

## 5. Utiliser la constellation

- **Direct · Jour · Mois · Année** : passez de la puissance du moment à l'énergie et au coût de la période.
  En vue **Jour**, le solaire affiche la production prévue si une prévision (Forecast.Solar, Solcast…) est configurée dans le tableau Énergie. Le **gaz** et l'**eau** du tableau Énergie s'ajoutent à la barre du bas (quantité et coût), en vues Jour, Mois et Année ; un clic sur leur tuile ouvre leur fiche (barres par heure, détail par compteur, historique). Les flèches **‹ ›** passent au jour (mois, année) précédent ou suivant, et le **calendrier** de la vue Jour ouvre n’importe quel jour passé.
- **Se déplacer** : faites glisser le fond. **Zoomer** : molette ou pincement, ou les boutons **− / +**. **⛶** recadre tout.
- **Cliquer sur une orbe** qui a des enfants : la caméra s'y envole, ses circuits s'alignent en cartes et les appareils de la carte choisie se déploient en éventail. Cliquez sur une autre carte pour changer d'éventail, sur un appareil pour voir son détail.
- **Panneau de détail** : puissance en direct, part de la consommation de la maison, les 6 dernières heures (pour le réseau, l’export passe sous le zéro), nombre d'appareils en aval et combien sont en marche. **Historique** ouvre l'historique Home Assistant du capteur.
- **Revenir** : le fil d'Ariane en haut à gauche, ou la touche **Échap**.
- La barre du bas montre toujours la maison, le réseau, le solaire et la batterie d'un coup d'œil.

![Zoom sur un circuit](images/focus-fr.png)

## 6. Référence de la configuration

Tout ce que fait l'éditeur est du YAML ordinaire. Vous pouvez aussi l'écrire à la main (**✏️ Modifier le tableau de bord → ⋮ sur la carte → Modifier en YAML**).

### Carte

| Clé | Par défaut | Description |
|---|---|---|
| `supply` | `single` | `single` (monophasé) ou `three` (triphasé) |
| `title` | Constellation énergie | Titre en haut à gauche |
| `height` | hauteur de la vue | Toute hauteur CSS : `80vh`, `900px`, `calc(100vh - 76px)` |
| `language` | langue de Home Assistant | `fr`, `en`, `de`, `es`, `nl` ou `it` |
| `editable` | `true` | `false` masque le crayon (le rappel « où modifier ») |
| `period` | `live` | Vue au démarrage : `live` (puissance), `day`, `month`, `year` (énergie) |
| `period_selector` | `true` | `false` masque les boutons Direct · Jour · Mois · Année |
| `price` | prix moyen du tableau Énergie | Prix du kWh : un nombre (€/kWh) ou une entité (€/kWh ou c€/kWh) |
| `since` | — | Date `AAAA-MM-JJTHH:mm` : les vues Jour / Mois / Année ne comptent rien avant |
| `unmeasured` | `false` | `true` ajoute les orbes « Autres » (part non mesurée) |
| `appearance` | voir ci-dessous | `stretch`, `lines`, `idle`, `hide_idle`, `theme`, `home_color`, `background_color`, `background_image`, `background_dim` — le plus simple : depuis l'éditeur (**✏️ → Apparence**) |
| `link`, `link_icon`, `link_title` | — | Ajoute un bouton vers une autre vue, ex. `link: /lovelace/energie` |
| `home` | — | Le centre : `name`, `entity` (puissance totale, facultatif), `icon`, `note` |
| `sources` | — | `grid`, `solar`, `battery` (voir ci-dessous) |
| `nodes` | **obligatoire** | Les circuits, chacun avec ses `children` |

### Sources

| Clé | Description |
|---|---|
| `entity` | Capteur de puissance (réseau, solaire) ou charge en % (batterie) |
| `power` | Batterie seulement : capteur de puissance de la batterie |
| `coupling` | Batterie seulement : `dc` si les panneaux sont branchés sur la batterie (tout-en-un type Zendure SolarFlow avec entrée PV) — le solaire charge d'abord la batterie, seul le reste va à la maison |
| `solar_to_battery` | Avec `coupling: dc`, facultatif : capteur de la puissance solaire envoyée dans la batterie (sinon calculée) |
| `reserve` | Batterie : réserve minimale en %, la batterie affiche alors « réserve atteinte » au lieu de « au repos » |
| `no_export` | Solaire : `true` si l'injection est interdite — batterie pleine et pas d'export, le solaire affiche « bridé » |
| `invert` | `true` inverse le signe (réseau et batterie) |
| `phases` | Réseau triphasé : liste des capteurs de phase (W ou A) |
| `phase_names` | Noms des phases (défaut L1, L2, L3) |
| `imbalance` | Seuils d'équilibrage en %, défaut `{ warn: 10, alert: 25 }` |
| `energy` | Compteur kWh : import (réseau), production (solaire), décharge (batterie) — sinon repris du tableau Énergie |
| `energy_return` / `energy_charge` | Compteur kWh de l'export (réseau) / de la charge (batterie) |
| `color` | Couleur de la source (import pour le réseau, décharge pour la batterie), ex. `"#7DB0FF"` |
| `color_export` / `color_charge` | Couleur à l'export (réseau, violet par défaut) / en charge (batterie) : l'orbe et son faisceau changent de couleur selon le sens |
| `alert`, `alert_for` | Réseau : alerte au-delà de `alert` W, après `alert_for` minutes |
| `children` | Éléments sous la source (champs PV, batteries…) : mêmes clés que les nœuds, capteurs de puissance |
| `offset` | Position choisie à la souris : `[dx, dy]`, décalage par rapport à la place automatique |
| `name`, `icon`, `note` | Facultatifs |

### Nœuds (circuits et appareils)

| Clé | Description |
|---|---|
| `name` | **Obligatoire** |
| `entity` | Le capteur. Sans lui (et sans `entities`), le nœud est un groupe : la somme de ses enfants mesurés |
| `entities` | Une liste de capteurs de puissance à additionner |
| `type` | `power` (par défaut), `group`, `switch`, `climate`, `temperature`, `percent`, `text` |
| `icon` | `mdi:…` — par défaut, l'icône de l'entité |
| `color` | Premier niveau seulement : couleur de la branche, ex. `'#FF7C9E'` |
| `threshold` | W au-delà desquels l'appareil est « en marche » (5 par défaut). Sur un circuit, vaut pour tous ses appareils qui n'ont pas le leur (ex. 2 W sur les prises, 50 W sur les radiateurs) |
| `max` | Puissance nominale en W, affichée à côté de la valeur |
| `orb` | Contenu de cette orbe : `none`, `icon`, `image`, `power`, `name`, `percent`, `info` (remplace le réglage général) — aussi pour `home` et les sources |
| `info` | Info supplémentaire : n'importe quelle entité, de n'importe quelle unité (température d'une pièce, % de batterie de la voiture…), affichée à côté de la valeur — ou dans l'orbe avec `orb: info` ; aussi pour `home` et les sources |
| `image` | Avec `orb: image` : adresse d'un SVG ou PNG, ex. `/local/logos/four.svg` |
| `phase` | Triphasé : `L1`, `L2`, `L3`, `tri` ou `unknown` (inconnue : comptée sur aucune phase) ; hérité par les enfants |
| `watts` | Types `switch` / `climate` : puissance estimée en W quand il est allumé — comptée comme une mesure |
| `energy` | Compteur d'énergie (kWh) pour les vues Jour / Mois / Année — trouvé automatiquement s'il est absent ; aussi pour `home` |
| `alert` | Seuil d'alerte en W : l'orbe pulse en rouge au-dessus — aussi pour `home` |
| `alert_for` | Minutes au-dessus du seuil avant l'alerte (0 par défaut) |
| `power` | Type `temperature` : capteur de puissance qui indique la chauffe |
| `label` | Type `percent` : mot affiché avant la valeur |
| `value` | Type `text` : le texte |
| `note` | Texte libre, affiché dans le panneau de détail |
| `control` | Interrupteur dans la fiche pour allumer / éteindre l’appareil : une entité (`switch.…`, `light.…`, `input_boolean.…`, `fan.…`, `climate.…`) ; `control: true` reprend l’entité des types `switch` / `climate`, ou l’interrupteur de la prise connectée qui porte le capteur de puissance (même appareil). Désactivé par défaut |
| `confirm` | Avec `control` : `true` demande une deuxième touche pour confirmer (ex. congélateur) |
| `children` | Les nœuds en dessous |
| `offset` | Position choisie à la souris : `[dx, dy]`, décalage par rapport à la place automatique (les enfants suivent) |

Deux exemples complets : [`examples/minimal.yaml`](examples/minimal.yaml) et [`examples/full.yaml`](examples/full.yaml) (la maison des captures).

## 7. Comment les valeurs sont calculées

- **Groupe** (sans entité) : la somme de ses enfants qui mesurent une puissance — et, pour un enfant qui est lui-même un groupe, de ses propres enfants. Interrupteurs et thermostats ne comptent que s'ils ont une puissance estimée (`watts`) ; les températures sont affichées mais pas additionnées.
- Les **pourcentages** (*« 36 % »*) sont des parts de la valeur du centre.
- **Couleur des valeurs** : vert sous 100 W, jaune jusqu'à 500 W, orange jusqu'à 1,5 kW, rouge au-delà.
- **Taille et éclat des orbes** suivent la puissance, jusqu'à 6 kW. En Jour / Mois / Année, ils suivent l'énergie : le plus gros circuit remplit son orbe.
- **Énergie de la période** : la variation des statistiques long terme de Home Assistant depuis minuit, le 1er du mois ou le 1er janvier (les mêmes que le tableau Énergie), ou depuis `since` s'il est plus récent. Elle est additionnée heure par heure (jour par jour en Année) ; un saut de plus de 30 kWh en une heure ou 400 kWh en un jour est ignoré comme aberrant. Rafraîchie toutes les 5 minutes.
- **Coût** : kWh × prix moyen du kWh ; le prix moyen est le coût du réseau divisé par les kWh importés sur la même période.
- **Autres** : valeur du parent moins la somme de ses enfants, jamais négative.
- Un enfant peut consommer plus que son parent si vos compteurs ne sont pas d'accord : la constellation montre ce que disent les capteurs, elle ne les corrige pas.

## 8. Dépannage

| Problème | Solution |
|---|---|
| *Custom element doesn't exist: energy-constellation-card* | La ressource manque ou le navigateur a l'ancienne liste. Vérifiez **Paramètres → Tableaux de bord → Ressources**, puis **Ctrl + F5**. Dans l'application compagnon : **Paramètres → Application compagnon → Débogage → Réinitialiser le cache du frontend**. |
| Comment modifier ? | Mode édition du tableau de bord, puis **Modifier** sur la carte (administrateurs). |
| L'export s'affiche en import, la charge en décharge | Cochez **Inverser le signe** sur la source (ou `invert: true`). |
| Un appareil est toujours « en marche » | Sa veille dépasse 5 W : augmentez **En marche au-delà de** (`threshold`), sur l'appareil ou sur tout son circuit. |
| La recherche ne montre pas mon capteur | Elle ne liste que les capteurs qui correspondent au type : en W/kW pour *Mesure*, `switch.`/`light.`/`fan.` pour *Interrupteur*, `climate.` pour *Climatisation*, °C pour *Température*, % pour *Pourcentage*. |
| *pas de compteur d'énergie* en vue Jour / Mois / Année | Aucun compteur kWh trouvé pour ce capteur : choisissez-le dans **Compteur d'énergie (kWh)**, ou ajoutez l'appareil au tableau Énergie de HA. Le compteur doit avoir des statistiques (`state_class: total_increasing`). |
| Pas de coût affiché (*prix du kWh introuvable*) | Aucun prix trouvé, souvent parce que l'entité de prix du tableau Énergie est indisponible : renseignez un tarif dans le tableau Énergie de HA, ou **Prix du kWh** dans le panneau de la Maison. |
| Montants énormes en vue Année | Un compteur a eu des relevés faux par le passé, ou le coût du tableau Énergie est calculé avec un prix en c€ pris pour des €. Choisissez **Prix fixe** ou **Entité de tarif**, et/ou **Compter à partir du → Maintenant** dans le panneau de la Maison. |
| Des kWh s'affichent alors que je n'ai rien saisi | C'est voulu : les compteurs sont trouvés automatiquement (tableau Énergie ou même appareil). En mode édition, chaque appareil montre celui qui est pris ; changez-le si ce n'est pas le bon. |
| La mise à jour n'apparaît pas | Rechargez avec **Ctrl + F5** ; en installation manuelle, augmentez `?v=` dans l'URL de la ressource. |

---

Un bug, une idée ? [Ouvrez une issue](https://github.com/djedevienne/energy-constellation-card/issues).

Inspiration visuelle : le concept *Control — AI Policy Platform* publié sur Dribbble. Icônes : [Material Design Icons](https://pictogrammers.com/library/mdi/).
Licence MIT.
