# YOU RACING • Recette cumulative

Base du [cahier actualisé](YOU_RACING_DIRECTIVES_FINALES_49.txt) au commit adee528. Voir [le journal des essais](SUIVI.md). Le statut testé couvre le scénario indiqué. Les éléments sans essai concluant restent à contrôler. Pour chaque changement, actualiser la preuve et l’action suivante.

| N° | Rubrique | État | Preuve et commit | Suite |
|---|---|---|---|---|
| 01 | VITESSE ET CONDUITE (premier chantier) | Partiel | 5c9d8cb • drive-test.mjs, 24 voitures | Étalonner NOS, freinage et rapports en conduite |
| 02 | ARCHITECTURE ET MATÉRIAUX | Partiel | 81869fd • textures de vitrine en Chromium | Vérifier vitrines, occlusion et matériaux par quartier |
| 03 | VILLES COMPLÈTES | Partiel | de23521 • 15 graphes locaux | Étendre les quartiers avec sources OSM |
| 04 | RÉSEAU ROUTIER | Partiel | 1f8a2c9 • 867 boucles | Examiner ruptures et ponts, surtout Istanbul |
| 05 | SOLS | Partiel | adee528 • matériaux openCityWorld.ts | Contrôler pavés, bordures et sols à Istanbul |
| 06 | MER ET GÉOGRAPHIE | Non commencé | adee528 • NON TESTÉ | Vérifier littoraux et eau avant bateaux |
| 07 | VÉGÉTATION | Partiel | adee528 • arbres régionaux existants | Contrôler espèces et vent |
| 08 | ANIMAUX | Partiel | 8f4ae8c • chiens, chats et laisses | Vérifier laisses et démarche en ville |
| 09 | PIÉTONS | Partiel | 8f4ae8c • animations en Chromium | Mesurer les appuis sur pentes |
| 10 | VIE URBAINE | Partiel | adee528 • mobilier de terrasse | Animer clients, serveurs et parcs |
| 11 | COLLISIONS | Partiel | 59c880b • parcel-test.ts | Tester collision des groupes, fontaines et arbres |
| 12 | VÉHICULES | Partiel | 5c9d8cb • 24 modèles actifs | Évaluer les autres GLB et conducteurs |
| 13 | IDENTITÉ LOCALE DES SERVICES | Non commencé | adee528 • NON TESTÉ | Recenser livrées et sens local des services |
| 14 | EXPLORATION À PIED | Non commencé | adee528 • NON TESTÉ | Préparer sortie à pied et commandes |
| 15 | GPS | Partiel | 3872d04 et de23521 • route-access.ts | Essayer le guidage vocal et les détours |
| 16 | LIAISONS ENTRE VILLES | Non commencé | adee528 • NON TESTÉ | Liaisons fictives avec conservation de l’état |
| 17 | STREAMING ET FLUIDITÉ | Partiel | 72a648c • autoRender.ts | Mesurer mémoire et FPS sur appareil |
| 18 | CLOUDFLARE ET R2 | Partiel | 1127a1d • Wrangler local | Vérifier la preview distante |
| 19 | MENUS ET COURSE | Partiel | 0a0513b • 79 km/h en Chromium | Terminer une course par mode et vérifier récompenses |
| 20 | VALIDATION ET LIVRAISON | Partiel | 5692c03 • compilation et types | Essais sur smartphone modeste |
| 21 | APERÇUS ET PAGINATION DES CIRCUITS | Partiel | 8ecc436 • 500 SVG distincts | Synchroniser tours réels et aperçus |
| 22 | PROGRESSION FUTURE (HORS PÉRIMÈTRE ACTUEL) | Reporté | adee528 • Décision du propriétaire | Ne pas verrouiller les modèles ni étendre au monde |
| 23 | CHOIX DU VÉHICULE ET NAVIGATION ENTRE COURSES | Partiel | 0a0513b • garage-test.mjs | Essayer chaque retour après abandon |
| 24 | ADAPTATION DES VÉHICULES AU TYPE DE COURSE | Non commencé | adee528 • NON TESTÉ | Recommandations facultatives par surface |
| 25 | ORDRE OBLIGATOIRE DE SÉLECTION DU VÉHICULE | Partiel | 72a648c • choix après circuit | Vérifier tous les retours du garage |
| 26 | CONTRÔLE TRANSVERSAL ET PRÉCISIONS DES ESSAIS | Partiel | 1f8a2c9 • grilles et conduite simulée | Recette avec IA et élimination |
| 27 | MATRICE DE RECETTE AVANT LIVRAISON | Partiel | adee528 • Matrice présente | Compléter les preuves de jeu par parcours |
| 28 | BARRIÈRES ET COLLISIONS À GRANDE VITESSE | Partiel | 59c880b • balayage 300, 356 et 500 km/h | Tester les blocs en jeu |
| 29 | MOTEUR PHYSIQUE COMMUN | Partiel | 5c9d8cb • accélération mutualisée | Unifier les dégâts et l’adhérence IA |
| 30 | DÉGÂTS PROGRESSIFS ET CREVAISONS | Partiel | e6e651c • tyre-test.mjs | Vérifier déformations et tenue sur chaque surface |
| 31 | REPAIR VEHICLE | Partiel | e6e651c • limites de la zone et garage-test.mjs | Piloter aux stands et comparer temps, tours et classement |
| 32 | PANNEAUX ET LED | Non commencé | adee528 • NON TESTÉ | Contrôler les panneaux et LED en sens inverse |
| 33 | CAMÉRA COCKPIT | Partiel | cockpit-test.mjs • 16 combinaisons de dimensions | Vérifier la vue réelle de chaque GLB |
| 34 | INTÉRIEURS AUTOMOBILES | Non commencé | adee528 • NON TESTÉ | Inventorier les intérieurs et instruments |
| 35 | NAVIGATION SANS GARAGE FORCÉ | Partiel | 0a0513b • conservation testée en simulation | Retour après changement de catégorie |
| 36 | OBSTACLES FANTÔMES EN DRIFT | Partiel | 59c880b • empreinte du GLB | Piloter en Drift près des bâtiments |
| 37 | VÉRITABLE DRIFT | Partiel | 4b7f35a • drift-test.mjs | Tester glisse soutenue et enchaînements |
| 38 | COMMANDES DRIFT SIMPLIFIÉES | Partiel | 4b7f35a • accélération auto et frein prioritaire | Vérifier les conflits de touches |
| 39 | TRACÉS SCHÉMATIQUES PARTOUT | Partiel | 8ecc436 • contrôles de coordonnées | Ajouter sens et arrivée à toutes les fiches |
| 40 | NOUVEL ORDRE D'ACCUEIL (RÈGLE FINALE) | Partiel | 0a0513b • Chromium jusqu’au départ | Tester les branches alternatives |
| 41 | DÉPARTS ET RÉAPPARITIONS | Partiel | 1f8a2c9 • 5 523 grilles géométriques | Valider multijoueur et obstacles chargés |
| 42 | RALLYE | Partiel | adee528 • deux modèles Rallye actifs | Vérifier les pneus et effets de surface |
| 43 | VALIDATION GLOBALE DES COLLISIONS | Partiel | 1f8a2c9 • grid-test.ts | Charger les collisions des scènes réelles |
| 44 | PLEIN ÉCRAN ET REDIMENSIONNEMENT | Partiel | faf9e46 • rotation atelier simulée | Essayer le plein écran sur téléphone réel |
| 45 | MENU PAUSE ET RÉGLAGES | Partiel | faf9e46 • commande plein écran ajoutée | Vérifier les réglages par profil |
| 46 | QUALITÉ GRAPHIQUE AUTOMATIQUE UNIQUEMENT | Partiel | 72a648c • render-test.mjs | Étendre le contrôle aux ombres et textures |
| 47 | MENUS DÉROULANTS PARTOUT | Partiel | faf9e46 • catalogue et accordéon tactile | Généraliser les sous-menus |
| 48 | SAUVEGARDES INTERMÉDIAIRES TÉLÉCHARGEABLES | Reporté | adee528 • Remplacé par 54 | ZIP facultatif après publication vérifiée |
| 49 | LANCEMENT DIRECT DE LA COURSE, SANS SORTIE DU GARAGE (RÈGLE FINALE) | Testé | 0a0513b • départ direct Grand Prix | Contrôler les autres modes et la réparation |
| 50 | AUDIT | Partiel | adee528 • matrice et SUIVI.md | Approfondir chaque sous-point V7 |
| 51 | AUTONOMIE | Testé | 1127a1d puis 3872d04 • poursuite sans essais propriétaire | Continuer la recette autonome |
| 52 | CLOUDFLARE | Bloqué | 1127a1d • accès distant absent, local testé | Authentification Cloudflare et validation du quota |
| 53 | IMMERSION | Partiel | 8f4ae8c et 81869fd • acteurs et vitrines | Poursuivre la vie urbaine, la mer et les activités |
| 54 | SAUVEGARDES | Testé | adee528 • Historique distant grok-recovery vérifié | Comparer la référence distante après chaque lot |
| 55 | MENUS ET RECETTE | Partiel | faf9e46 • 844×390 et 390×844 | Vérifier A à J et commandes tactiles |

## Maquettes et maître V7

Les numéros renvoient aux preuves ci-dessus. Chaque groupe reste partiel sauf report explicite.

| Maquette | Contrôle associé | Prochaine vérification |
|---|---|---|
| A et I | 35, 40, 49 • parcours direct | Rejouer chaque branche et les retours |
| B et J | 21, 39 • fiche et tracé | Comparer les tours, les distances et la sélection |
| C | 26, 41 • grille | Contrôler chaque départ avec IA |
| D | 36 à 38 • drift | Enchaîner les virages au tactile |
| E | 44, 45 • pause | Tester la reprise après rotation |
| F | 47, 55 • atelier | Examiner tous les sous-menus |
| G | 17, 46 • réglage automatique | Comparer les FPS sur appareils réels |
| H | 16 • non commencé | Préserver le véhicule lors du transfert |

### Contrôles complémentaires du [maître V7](YOU_RACING_CAHIER_DES_CHARGES_MASTER_V7.txt)

- Livraison et aperçu (18, 48, 52, 54). GitHub remplace le ZIP. Aperçu Cloudflare distant bloqué.
- Accueil et identité (23, 40, 49). Contrôler le décor de New York, les couleurs et les libellés de marque.
- Catalogue et garage (12, 24, 25, 35, 47). Conserver le libre accès et vérifier kits, teintes et personnalisation par voiture.
- Conduite et NOS (01, 29, 30). Relever les vitesses par rapport, la consommation et la recharge.
- Géographie, commerces, végétation, signalisation et personnages (02 à 11, 13, 32, 53). Comparer chaque quartier et ses couches graphiques aux ressources disponibles.
- Exploration des quinze villes et mini-carte (03, 04, 15, 16). Contrôler les ruptures et les sens uniques depuis plusieurs points de départ.
- Ressources, chargement, fluidité et protection (17 à 20, 46, 52). Mesurer les chargements et rejouer les autres jeux après modification du Worker.
- Pause et validation (19, 27, 43 à 45, 55). Essais physiques sur PC et smartphone à compléter. Extension mondiale reportée (22).
