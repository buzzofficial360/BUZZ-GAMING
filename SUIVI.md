# YOU RACING • grok-recovery
Base 1d051ac. 423 GLB distincts. Aucune suppression.
## V3 • 01, 26, 29 partiels
RacingGame.tsx et raceSettings.ts. Plafond urbain 33 m/s retiré, fiche et boîte alignées sur la conduite, accélération par puissance, masse et motricité. IA indépendante du véhicule joueur.
Node 24, node scripts/drive-test.mjs, 24 modèles de série à 30/60/120 Hz, 180 s sur ligne droite simulée, vitesse finale supérieure à 99 % de la fiche. npm run build réussi. npm run lint en échec.
NON TESTÉ en jeu, sur téléphone, avec kits, NOS, dégâts et collisions. Performances de jeu estimées, sans validation constructeur. Aucune Punto dans la sélection active.
Autres rubriques NON TESTÉES. 22 reportée.

## V4 • 02, 11, 28, 36, 43 partiels
openCityWorld.ts et parcel.ts adaptent le contour OSM au rectangle orienté du modèle GLB actif. RacingGame.tsx relie les barrières de jonction visibles au balayage existant. Tests synthétiques scripts/parcel-test.ts réussis pour rotation et franchissement frontal ou latéral à 300, 356 et 500 km/h. Build réussi. Pas de validation visuelle des villes ni des murs en Drift.

## V5 • 21, 39, 43 partiels
RacingGame.tsx remplace la limite de 60 par des pages de 12 après filtrage, ajoute les tracés urbains et retire le dessin générique du résumé. scripts/check-routes.ts vérifie coordonnées et SVG de 500 parcours auto, 500 chemins distincts dont 102 Grand Prix. Distances entre points et raccord final dans controles.tsv (numéro, style, points, minimum, maximum, fermeture en mètres). Pas de contrôle de jouabilité, tours estimés, villes NON TESTÉES.

## V6 • 23, 35, 40, 44, 46, 49 partiels
RacingGame.tsx et RaceGaragePreview.tsx ouvrent les modes avant le catalogue, départ direct et choix de conservation. Suppression des sélecteurs graphiques actifs, résolution dynamique commune autoRender.ts. coreEngine.ts écoute plein écran et orientation. Build réussi, test synthétique de baisse et remontée progressive scripts/render-test.mjs réussi. Chromium local sur npm run dev, accueil → Circuit auto → page 2 → catalogue constaté. Course après sélection, retours, personnalisation, adaptation matérielle et smartphone NON TESTÉS. 11 erreurs tsc dans les anciennes copies.

## R2 • 18 partiel
Deux GLB hors limite. Préparation et tests simulés réussis, 98 URL de véhicules et 550 autres URL selon les chemins. Voir R2.md. Accès distant et preview NON TESTÉS.

## V7 • 37, 38, 45, 47 partiels
RacingGame.tsx, drift.ts et raceWorkshop.css. Glisse selon transmission et accélération, espace et N avec touches par défaut, accélération automatique facultative, priorité frein et pause rétractable. scripts/drift-test.mjs contrôle conservation de vitesse à la rotation et contre-braquage pour trois transmissions. Build réussi. Conduite et commandes sur appareil NON TESTÉES.
Sauvegardes locales en attente de sélection du dépôt dans la connexion GitHub. Les rubriques non documentées restent à examiner et à tester.

## V8 • 04, 15, 41, 43
V3 à V7 publiées et vérifiées sur grok-recovery. Le blocage GitHub est levé.
raceGrid.ts et RacingGame.tsx espacent les départs selon la largeur et valident les obstacles après chargement en solo. La remise sur piste évite les concurrents. openCityWorld.ts restitue la direction de la rue.
Build réussi. scripts/test-racing.mjs contrôle les liaisons et 867 boucles urbaines ainsi que deux sens uniques GPS. scripts/grid-test.ts simule sept places et une remise en piste sur 500 circuits auto et 5 023 entrées ville/mode. Détail dans grilles.txt. Les modes peuvent partager un tracé. Test géométrique sans rendu, relief ni obstacles de la scène complète. Multijoueur et conduite réelle NON TESTÉS.

## Contrôle TypeScript
Les six copies historiques de RacingGame conservent leurs fonctionnalités. Validation de vinylId avant lecture et retrait de la propriété nativeAsset obsolète laissée à undefined. npm run lint réussi sur tout le projet.

## V9 • 19, 23, 35, 40, 45, 49 partiels
RacingGame.tsx et garageProfiles.ts conservent peinture, kits et réglages mécaniques par modèle, avec crédits et registre des dégâts partagés. scripts/garage-test.mjs vérifie le changement A → B → A, la conservation des crédits et la restauration des réglages. Le compte à rebours suit le temps écoulé au lieu du pas physique plafonné. L'aide clavier affiche les touches configurées.
Chromium logiciel local 900 × 540, accueil → Circuit auto → page 2 → sélection du véhicule par Entrée → Non · Jouer → départ direct → flèche haut → 79 km/h affichés → Échap → pause. Rendu logiciel très lent. Pas de mesure de vitesse maximale en jeu. Montage visuel des kits, course complète et smartphone physique NON TESTÉS. npm run lint et npm run build réussis.

## 52 • Workers
Base adee528. Configuration active wrangler.jsonc, préparation Vite et Worker commun. npm run build et simulation Wrangler 4.177.0 réussis. scripts/worker-test.mjs a vérifié les deux modèles de football octet par octet via fragments, puis R2 local, HEAD et cache 304. Aucun transfert distant, wrangler whoami non authentifié. Voir R2.md.

## 15 et 55 • Navigation
Exploration libre et GPS réunis. RacingGame.tsx et gpsGuide.ts mesurent l'écart aux segments, les distances routières et les virages, acceptent une recherche sans accents et proposent la voix facultative. Build, TypeScript, scripts/gps-test.mjs et scripts/test-racing.mjs réussis. Ouverture de la carte de Paris dans Chromium tactile émulé 844 × 390, panneau de 480 × 341,5. Voix sur appareil et guidage jusqu'à destination NON TESTÉS.

## 15 • Correction des destinations
L'essai tactile à Paris a exposé une destination inaccessible. cityStreetsAndRoutes.ts parcourt désormais les voies autorisées depuis la voiture et choisit un point accessible de chaque rue. scripts/route-access.ts valide les 1 922 choix atteignables sur 2 811 noms depuis le point le plus proche de (0,0) dans chaque ville. gps-accessible.txt donne le détail. Les autres rues restent dans la carte. Réexaminer en priorité les ruptures à Istanbul. Build et TypeScript réussis.

## 08, 09, 10, 53 • Vie urbaine
openCityWorld.ts et streetLife.ts chargent progressivement six tenues, quatre races de chiens et trois chats, avec une sélection allégée sur mobile. Les personnages passent de la marche à la course ou au repos, les chiens suivent leur maître avec une laisse attachée aux os animés. Test Chromium sur les 13 GLB du dépôt, lecture de trois animations par modèle et contrôle des bornes verticales et des quatre attaches. Hauteurs mesurées pendant la course de 1,64 m pour les adultes du test. Pas de validation visuelle de chaque rue. Compilation et vérification TypeScript réussies.

## 15 et 55 • Nouvel essai tactile
Après de23521, Chromium 844 × 390 émulé, Paris, recherche « rue », choix de la troisième proposition, apparition de Modifier GPS puis annulation et retour du bouton GPS. L’essai précédent avait échoué sur une rue inaccessible.

## 02 • Façades
fronts.ts et openCityWorld.ts ajoutent des intérieurs simulés dans les textures avec éclairage, étagères et mobilier. Enseignes localisées sur les 15 cartes. Masque d’occlusion et rugosité partagent une texture. Test Canvas Chromium sur 12 variantes jour/nuit, limites du dessin, enseignes Tokyo et Istanbul, occlusion en haut et au milieu 114/248, rugosité 24. Build et TypeScript réussis. Relief POM et vérification visuelle de chaque quartier NON TESTÉS.

## Catalogue et atelier
Menus déroulants communs, accordéon mécanique et accès au plein écran depuis la pause. Lint et build réussis. Chromium tactile simulé en 844×390 puis 390×844, filtre Rallye, ouverture de l’atelier, un seul panneau mécanique ouvert et accès à la peinture. Plein écran à contrôler sur appareil.

## Pneus et stands
Usure par roue selon masse, direction et vitesse normale du choc. État sauvegardé par voiture. Retour des stands vers la piste et réparation depuis la boucle de course avec le tarif du garage. Tests tyre-test, garage-test et drive-test, compilation et types réussis. Zone testée mathématiquement. Entrée et réparation en course à vérifier en pilotage.

## Caméra intérieure
Réglage depuis le volant du GLB, hausse limitée à 5,5 cm et recul entre 44 et 52 cm. Test géométrique de 16 cas synthétiques, lint et build. La visibilité du capot et du tableau de bord reste à examiner voiture par voiture.
