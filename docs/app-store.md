# App Store Connect — champs prêts à coller

## État au 09/12/2026 — fiche remplie

Tout est saisi dans App Store Connect, sauf le compte de démonstration. Quatre écarts
par rapport à ce qui était prévu plus bas, à connaître avant de relire ce document :

**Le nom « Mon Flux » est déjà pris sur l'App Store**, ainsi que « MonFlux ». Apple
impose l'unicité du nom sur tout le store, contrairement à Google Play. La fiche
s'appelle donc **« Mon Flux Vidéo »**. Sans effet sur le nom affiché sous l'icône,
qui vient de la configuration Expo et reste « Mon Flux ».

**La langue principale était l'anglais américain**, héritée de la création de la
fiche. Elle est passée en français, et une localisation française a été ajoutée.

**Les captures 1290 × 2796 ne sont plus acceptées.** App Store Connect demande
désormais 1206 × 2622 ou 1179 × 2556. Les six captures ont été redimensionnées en
1206 × 2622 — les proportions ne diffèrent que de 0,3 %, la déformation est
invisible. Les sources restent dans `C:\Dev\RESSOURCES\monflux`.

**La classification obtenue est 16+**, pas 17+ : Apple a changé son barème. Les
réponses restent celles prévues plus bas — oui à l'accès web sans restriction et au
contenu généré par les utilisateurs. S'y ajoute **oui à la publicité**, pour la même
raison que sur Play : le lecteur YouTube diffuse ses annonces dans l'application.
Détail par région : 16+ dans 173 pays, 18+ au Brésil, 15+ en Corée du Sud.

Les deux pages du site sont en ligne depuis le 09/12/2026 : la page produit
`https://dahu-concept.fr/references/mon-flux/`, déclarée comme site de l'application
dans les deux consoles, et les conditions d'utilisation
`https://dahu-concept.fr/references/mon-flux/conditions-utilisation/`, renseignées
dans Play Console. Apple applique son contrat de licence type, le champ y est donc
resté vide.

La version est réglée sur **publication manuelle** : même approuvée par Apple, elle
ne sortira pas sans action explicite. Le build 3 (correctif du lancement direct) est
attaché à la version 1.0.

## Avant toute soumission

### 1. Écran de consentement Google — publié le 17/11/2026

Fait : propriété de `dahu-concept.fr` vérifiée dans Search Console, politique de
confidentialité en ligne sur
`https://dahu-concept.fr/references/mon-flux/confidentialite/`, application publiée
en Production. Conséquence directe : **le jeton de rafraîchissement n'expire plus au
bout de 7 jours**, et n'importe quel compte Google peut se connecter.

**Ce qui reste** : `youtube.readonly` est un champ d'application sensible, et la
vérification Google proprement dite n'est pas faite. Tant qu'elle ne l'est pas,
chaque nouvel utilisateur voit un écran « Google n'a pas validé cette application »
qu'il doit contourner par « Paramètres avancés », et le nombre d'utilisateurs est
plafonné à 100.

Pour un usage personnel et pour TestFlight, c'est sans conséquence. Pour l'App Store,
c'est un risque réel : l'examinateur Apple tombera sur cet écran. Il peut passer
outre, mais il peut aussi considérer que l'application ne fonctionne pas. Deux
parades : demander la vérification Google (bouton sur la même page que la
publication ; il faut une vidéo de démonstration), ou décrire précisément le
contournement dans les notes d'examen — ce que fait le texte plus bas.

### 2. Les règles de l'API YouTube

Rappel du risque numéro un du cahier des charges, toujours ouvert : l'agrégation de
données API provenant de chaînes de propriétaires différents est restreinte, et une
application reproduisant une expérience de navigation comparable à YouTube doit
apporter une valeur indépendante significative. Le choix hybride réduit l'exposition
(les vidéos viennent de flux RSS publics, l'API ne sert qu'aux abonnements du
titulaire du compte et aux durées) sans l'annuler.

**Conclusion : TestFlight oui, dès maintenant. App Store public, pas avant d'avoir
tranché ces deux points.** Les champs ci-dessous sont prêts pour le jour où.

---

## Informations générales

| Champ | Valeur |
| --- | --- |
| Nom | `Mon Flux` |
| Sous-titre (30 car. max) | `Vos abonnements, sans le bruit` |
| Identifiant de l'offre | `fr.dahuconcept.monflux` |
| Langue principale | Français (France) |
| Catégorie principale | Photo et vidéo |
| Catégorie secondaire | Productivité |
| Droits d'auteur | `2026 Hugo Vial-Jaime — Dahu-Concept` |
| URL d'assistance | `https://dahu-concept.fr` |
| URL marketing | `https://dahu-concept.fr` |
| Politique de confidentialité | `https://dahu-concept.fr/references/mon-flux/confidentialite/` |

## Mots-clés (100 caractères, séparés par des virgules, sans espaces)

```
abonnements,chronologique,flux,rss,lecteur,sans algorithme,minimaliste,veille,shorts,vidéo
```

Le nom de l'application ne se met jamais dans les mots-clés : il est déjà indexé.

## Description

```
Mon Flux affiche les nouvelles vidéos des chaînes auxquelles vous êtes abonné, dans
l'ordre où elles ont été publiées. Rien d'autre.

Pas de page d'accueil, pas de recommandations, pas de suggestions, pas de fil sans
fin. Vous voyez ce que vous avez choisi de suivre, du plus récent au plus ancien, et
la liste se vide à mesure que vous la consultez.

CE QUE FAIT L'APPLICATION

• Récupère automatiquement vos abonnements après connexion à votre compte Google
• Classe les nouvelles vidéos par date de publication, sans intervention d'un
  algorithme de recommandation
• Masque les Shorts du flux principal et les regroupe dans un onglet à part
• Garde la trace de ce que vous avez déjà regardé
• Permet de mettre une vidéo de côté pour plus tard
• Lit les vidéos dans le lecteur YouTube officiel, intact

GESTES

Glissez une vignette vers la droite pour la garder, vers la gauche pour la marquer
comme vue. Touchez-la pour lancer la lecture en plein écran.

VOS DONNÉES RESTENT CHEZ VOUS

L'historique de lecture et la liste « à regarder » sont stockés sur votre iPhone et
ne sont jamais envoyés à YouTube ni à personne d'autre. L'application n'a aucun
serveur, aucun compte à créer et aucun traceur. Elle n'affiche aucune publicité de
son côté ; seules les annonces du lecteur YouTube officiel peuvent apparaître, comme
sur YouTube. La connexion Google sert uniquement à lire la liste de vos abonnements,
en lecture seule.

Se déconnecter supprime tout de l'appareil.

CE QU'ELLE NE FAIT PAS

Pas de notifications, pas de téléchargement, pas de lecture en arrière-plan, pas de
synchronisation entre appareils, pas de commentaires. C'est volontaire.

Mon Flux n'est pas affilié à YouTube ni à Google.
```

## Nouveautés de cette version (première version)

```
Première version.
```

## Notes pour l'examen Apple

```
L'application nécessite un compte Google disposant d'abonnements YouTube.
Un compte de démonstration est fourni ci-dessous.

IMPORTANT — Google affiche un écran d'avertissement avant la connexion, car la
vérification de notre application auprès de Google est en cours. Pour passer cet
écran : touchez « Paramètres avancés » en bas à gauche, puis « Accéder à Mon Flux
(non sécurisé) ». La connexion se déroule ensuite normalement. Cet avertissement
disparaîtra une fois la vérification Google obtenue ; il ne reflète aucun problème
de sécurité, l'application demandant uniquement un accès en lecture seule.

Si une validation en deux étapes est demandée, merci de nous contacter à
contact@dahu-concept.fr, nous la validerons en direct pendant l'examen.

L'application lit les abonnements en lecture seule (champ youtube.readonly), affiche
les nouvelles vidéos par date, et les lit dans le lecteur YouTube officiel intégré,
sans en retirer les commandes, les liens ni les publicités.
```

Identifiant et mot de passe de démonstration : à renseigner dans App Store Connect,
jamais dans ce dépôt.

## Confidentialité de l'app (questionnaire)

- Collecte de données : **Aucune donnée collectée**.
- Justification : aucun serveur, aucune analyse d'usage, aucun traceur. Les jetons
  Google restent dans le Trousseau de l'appareil, l'historique dans une base SQLite
  locale. Rien n'est transmis à Dahu-Concept.

## Classification par âge

Au questionnaire, répondre **oui** à « Accès web sans restriction » : l'application
affiche le lecteur YouTube, dont les liens mènent au web. Cette réponse porte la
classification à **17+**. Y répondre non serait une fausse déclaration, et c'est un
motif de retrait.

## Captures d'écran

6,9 pouces. Fichiers dans `docs/app-store/`, préfixés `monflux-ios-`, générés par
`tools/generateur-captures.py ios`, en 1206 × 2622. Refaites le 24/12/2026 pour la 1.1 : sept
images, dont une nouvelle, « Toutes vos plateformes ». Méthode dans `docs/play-store.md`.
Capture 01 (21/12) : sous-titre retiré, « Gratuit, sans pub ajoutée » sous le nom
(« sans pub » seul serait inexact : le lecteur YouTube peut diffuser ses annonces).

## Soumission du 21/12/2026

Version 1.0, build 3, envoyée en vérification le 21/12/2026. Publication manuelle.
Avant l'envoi : prix gratuit et disponibilité fixés (172 pays, hors Chine continentale,
Biélorussie et Russie), localisation anglaise vide supprimée (le français reste seule
langue), droits relatifs au contenu déclarés (accès à des contenus tiers, YouTube).
Validation Google : branding et accès aux données `youtube.readonly` validés.

## Version 1.3.2 — envoyée en vérification le 01/01/2027

Build iOS n° 11, depuis le commit 6bfff7f de main. La version 1.1.0 préparée le 26/12 a été
renommée 1.3.2 ; description, mots-clés, captures et notes d'examen inchangés, les nouveautés
de la 1.1 complétées par celles des 1.2 et 1.3 (affichage « Flux » par défaut, tri aléatoire,
boutons hors du lecteur, nouvelle icône, « À regarder » tenu à jour). Publication automatique
après vérification, note conservée. Les builds 4 à 8 n'ont servi qu'à TestFlight.

## Version 1.1 — jamais envoyée seule, reprise dans la 1.3.2

Textes, captures et notes d'examen saisis le 26/12/2026 dans la version 1.1.0. Reste le build, qui
portera le numéro 1.2.0 : renommer la version avant de le choisir (`docs/sortie-1.1.md`).

Publiée le 23/12/2026 : la 1.0. La 1.1 ajoute les autres plateformes ; la description plus
haut est celle de la 1.0, à remplacer par celle-ci en même temps que l'envoi du build.

Mots-clés :

```
chronologique,flux,rss,lecteur,sans algorithme,dailymotion,vimeo,peertube,mastodon,bluesky,vidéo
```

Description :

```
Mon Flux affiche les nouvelles vidéos des chaînes que vous suivez, dans l'ordre où elles ont été publiées. YouTube, Dailymotion, Vimeo, PeerTube, Mastodon, Bluesky, Internet Archive et flux RSS vidéo, dans une seule liste. Rien d'autre.

Pas de page d'accueil, pas de recommandations, pas de suggestions, pas de fil sans fin. Vous voyez ce que vous avez choisi de suivre, du plus récent au plus ancien, et la liste se vide à mesure que vous la consultez.

CE QUE FAIT L'APPLICATION

• Récupère vos abonnements YouTube après connexion à votre compte Google, facultative
• Récupère aussi vos abonnements Dailymotion, Vimeo et PeerTube, avec votre identifiant
• Suit les vidéos d'un compte Mastodon ou Bluesky, ou d'une collection Internet Archive, par son nom
• Suit n'importe quelle chaîne ou flux RSS vidéo par son lien
• Garde une vidéo TikTok pour plus tard, et ouvre le profil des comptes que vous aimez
• Expérimental : lit le flux RSS d'un compte TikTok si vous en avez un, et range ses vidéos avec les Shorts
• Classe les nouvelles vidéos par date de publication, sans algorithme de recommandation
• Indique la plateforme de chaque vidéo
• Regroupe les Shorts et formats courts dans un onglet à part, ou les mélange au flux si vous préférez
• Trie par date ou par durée, et choisit les sources à afficher
• Retrouve ce que vous avez déjà regardé, dans l'onglet « À revoir »
• Permet de mettre une vidéo de côté pour plus tard
• Lit les vidéos sans quitter l'application, dans le lecteur de chaque plateforme, puis revient à la liste
• Pour Dailymotion, affiche la page de la vidéo, avec les publicités et suggestions de ce site

GESTES

Glissez une vignette vers la droite pour la garder, vers la gauche pour la marquer comme vue. Touchez-la pour lancer la lecture en plein écran.

VOS DONNÉES RESTENT CHEZ VOUS

L'historique de lecture et la liste « à regarder » sont stockés sur votre appareil et ne sont jamais envoyés à personne. L'application n'a aucun serveur, aucun compte à créer et aucun traceur. Elle n'affiche aucune publicité de son côté ; seules les annonces des lecteurs et pages des plateformes peuvent apparaître, comme sur leurs sites. La connexion Google sert uniquement à lire la liste de vos abonnements, en lecture seule.

CE QU'ELLE NE FAIT PAS

TikTok ne publie pas la liste des nouvelles vidéos d'un compte : l'application ne peut pas les suivre d'elle-même. Avec un flux RSS que vous ajoutez, des vidéos peuvent manquer ou arriver en retard. Pas de notifications, pas de téléchargement, pas de lecture en arrière-plan, pas de synchronisation entre appareils, pas de commentaires.

Mon Flux n'est affilié à aucune des plateformes citées.
```

Nouveautés :

```
Retrouvez aussi vos abonnements Dailymotion, Vimeo et PeerTube, et les flux RSS vidéo : bouton +.
Suivez aussi Mastodon, Bluesky et Internet Archive.
Les vidéos Dailymotion se lisent dans l'application.
Gardez une vidéo TikTok pour plus tard.
Expérimental : ajoutez le flux RSS d'un compte TikTok.
Le compte Google devient facultatif.
Tri, choix des sources, Shorts mélangés au flux si vous voulez.
Onglet « À revoir » : vos vidéos déjà vues.
À la fin d'une vidéo, retour à la liste.
```

Notes d'examen, à mettre **à la place** de celles de la 1.0 (la vérification Google est
obtenue, l'écran d'avertissement n'existe plus) :

```
Le compte Google est facultatif. Pour essayer sans compte : « Continuer sans YouTube »,
puis +, Vimeo et le nom d'utilisateur « staff », ou « Lien ou flux RSS » et
https://framatube.org/c/joinpeertube.
Pour essayer avec YouTube, utilisez le compte de démonstration fourni.

Pour Dailymotion et Vimeo, le nom d'utilisateur suffit : ces abonnements sont publics.
Mastodon, Bluesky et Internet Archive : API publiques, le nom du compte ou de la collection
suffit (exemple : Internet Archive, « prelinger »).
Chaque vidéo est lue dans le lecteur de sa plateforme, sans en retirer les commandes, les
liens ni les publicités ; pour Dailymotion, l'application affiche la page publique de la
vidéo, sans la modifier.
```

Avant l'envoi :

1. `docs/confidentialite.html` en ligne sur le site : fait le 24/12/2026 au soir, avec
   Dailymotion et les nouvelles sources ; à refaire si le fichier change ;
2. les droits relatifs au contenu tiers déclarés pour YouTube valent aussi pour les autres.
3. classification par âge, revue le 24/12/2026 à cause des publicités de paris sportifs de la
   page Dailymotion : garder **oui** à la publicité et à l'accès web sans restriction, et
   **non** à « Jeux d'argent ». Apple définit ce point comme le fait de miser, ce que
   l'application ne permet pas ; un oui la passerait à 18+ et ferait demander une licence de
   paris au Brésil. La classification attendue reste 16+ ;
4. vérifier l'image d'une vidéo Bluesky sur un vrai téléphone : brouillée sur l'émulateur
   Android, nette dans Chrome sur PC et sur le simulateur iPhone. Les quatre nouvelles sources
   marchent sur ce simulateur ; reste à les essayer sur un vrai iPhone.
