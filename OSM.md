# Cartes de YOU RACING

Les données géographiques de public/assets/maps sont issues de [© OpenStreetMap et ses contributeurs](https://www.openstreetmap.org/copyright). La base géographique enrichie est proposée sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Conserver la mention, la licence et les obligations de partage à l’identique des bases dérivées lors de la redistribution. Cette licence ne s’étend pas aux modèles 3D du dépôt, dont les crédits sont conservés séparément.

## Préparation

Les 15 fichiers locaux conservent leurs polylignes, polygones et centres. Les compléments viennent de l’instance Overpass maps.mail.ru/osm/tools/overpass/api/interpreter. Le champ osmSource de chaque fichier indique la date de la base. Aucune requête Overpass pendant la conduite. Le jeu charge les cartes du serveur local et garde en mémoire la réponse par ville.

Pour reproduire la préparation, enregistrer une réponse JSON par ville sous son identifiant sans extension dans un dossier de cache. La boîte englobe le centre de la carte avec une marge de 0,00835 degré de latitude et de 0,00835 / cos(latitude) degré de longitude. Remplacer les quatre paramètres du cadre par des valeurs décimales, dans l’ordre sud, ouest, nord, est. Respecter les quotas et préférer un extrait local pour les traitements répétés.

```overpass
[out:json][timeout:45][bbox:sud,ouest,nord,est];
(
  way[highway][highway!~"^(footway|cycleway|path|steps|pedestrian|track|construction|bridleway|corridor)$"];
  way[building][~"^(height|building:levels)$"~"."];
  node[highway~"^(traffic_signals|crossing)$"];
  way[building][name];
  way[building][historic];
  way[building][heritage];
  way[building][wikidata];
  node[leisure=playground];
  way[leisure=playground];
);
out geom;
```

Lancer `python3 scripts/enrich-osm.py chemin-du-cache` depuis la racine du projet. Les sorties indiquent la ville, le nombre de segments locaux, le nombre de segments associés, ceux portant un nom, les empreintes enrichies et les nœuds de signalisation ou de traversée.

## Interprétation

- Les coordonnées sont projetées dans le repère local de la carte au décimètre. Un chemin est associé à un identifiant OSM unique lorsque tous ses segments concordent. Les sous-chemins simplifiés doivent avoir des extrémités communes et un écart transversal maximal de deux mètres. Les cas ambigus restent sans attribution.
- Les métadonnées routières en troisième position conservent les attributs disponibles et un sens de circulation relatif au tracé local. Le GPS et le trafic utilisent ce sens quand il est renseigné. Les circuits sportifs sont traités comme des parcours fermés à la circulation réglementaire. Les restrictions de changement de voie, horaires et interdictions de tourner ne sont pas exhaustives.
- Les intersections viennent des sommets communs du graphe local. Les nœuds controls localisent les feux et traversées. La position des poteaux sur le trottoir reste une approximation. Les coordonnées des monuments et commerces ne sont pas certifiées.
- buildingInfo associe des hauteurs ou niveaux aux contours concordants. Une hauteur métrique prime sur une estimation de 3,2 m par étage. Les autres volumes sont estimés. Les modèles architecturaux conservent leurs proportions et peuvent être plus petits que l’enveloppe.

- `playgrounds` conserve les positions et contours des aires de jeux importées. Les personnages ne sont ajoutés que sur les sites connus, avec vérification des dégagements. Les cartes déjà exportées doivent être réenrichies avec un cache actualisé pour activer ces données.
