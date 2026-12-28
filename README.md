# Mon Flux

Lecteur de flux vidéo, sur iPhone et Android : YouTube, Dailymotion, Vimeo, PeerTube,
Mastodon, Bluesky, Internet Archive et flux RSS vidéo. Les nouvelles vidéos des chaînes
suivies, dans l'ordre chronologique : pas de recommandations, pas de page d'accueil, pas de
Shorts sauf si on les demande.

Expo SDK 58 · React Native · TypeScript · expo-router · SQLite local · aucun serveur.

**[Télécharger l'APK](https://github.com/Epilouptique/MonFluxApp/releases/latest)** ·
**[Confidentialité et conditions d'utilisation](https://dahu-concept.fr/references/mon-flux/confidentialite/)**

Mon Flux n'est affilié à aucune des plateformes citées. YouTube est une marque de
Google LLC. L'application utilise les services API YouTube ; en l'utilisant, vous
acceptez les [conditions d'utilisation de YouTube](https://www.youtube.com/t/terms)
et votre usage est soumis à la
[politique de confidentialité de Google](https://policies.google.com/privacy).

## Démarrer

```powershell
npm install
$env:EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID="...apps.googleusercontent.com"
npx expo start --dev-client
```

La création des identifiants Google est décrite dans `docs/google-cloud.md`, les
commandes de build dans `docs/commandes-build.md`, la fiche App Store dans
`docs/app-store.md`, la fiche Play Store et le piège des signatures dans
`docs/play-store.md`, et l'étude F-Droid dans `docs/f-droid.md`. **Expo Go ne convient
pas pour ce projet** : Google refuse son URL de retour OAuth côté iOS, et il n'embarque
pas le SDK natif exigé côté Android. Il faut un build de développement.

```bat
npm run verifier      :: tsc --noEmit + eslint + jest (165 tests)
npm run lint          :: eslint seul
npm run doctor        :: expo-doctor
node tools/icones.mjs :: régénère les icônes
```

## Deux mécanismes de connexion, par contrainte de Google

Sur iOS, OAuth 2.0 + PKCE dans le navigateur. Sur Android, le SDK natif Google
Sign-In : Google ne prend plus en charge les schémas d'URI personnalisés sur cette
plateforme, ce qui condamne le flux par navigateur. `src/auth.ts` expose la même API
dans les deux cas ; le reste de l'application ignore la différence.

Conséquence pour F-Droid : la dépendance aux services Google Play rend l'application
inéligible à leur dépôt principal, et ouvrir le code n'y change rien. Détails dans
`docs/f-droid.md`.

## Installer sans passer par un magasin

Les APK sont publiés en *release* de ce dépôt. Pour une installation ponctuelle, il
suffit de télécharger le fichier et de l'ouvrir sur l'appareil.

Pour recevoir les mises à jour automatiquement,
[Obtainium](https://github.com/ImranR98/Obtainium) surveille ce dépôt : y ajouter
l'URL `https://github.com/Epilouptique/MonFluxApp`. La marche à suivre côté
publication est dans `docs/distribution-directe.md`.

## Valider la faisabilité sans iPhone

```powershell
$env:SONDE_CLIENT_ID="..."
$env:SONDE_CLIENT_SECRET="..."
npm run sonde
```

La sonde parcourt toute la chaîne — connexion Google, abonnements, flux RSS, durées —
et affiche le coût réel en quota.

## Sources prises en charge

Le bouton « + » lie un compte par plateforme et importe ses abonnements : Google pour
YouTube, nom d'utilisateur pour Dailymotion et Vimeo (abonnements publics), identifiant et
mot de passe de l'instance pour PeerTube. Mastodon, Bluesky et Internet Archive s'ajoutent un
compte ou une collection à la fois, par son nom. « Lien ou flux RSS » accepte aussi le lien d'une
chaîne, qui est alors suivie, ou d'une vidéo, qui va dans « À regarder ».

| Source | Chaîne suivie dans le flux | Vidéo seule |
| --- | --- | --- |
| YouTube | oui, par les abonnements du compte Google | — |
| Dailymotion | oui | oui |
| Vimeo | compte, chaîne ou groupe | oui |
| PeerTube | chaîne ou compte, toute instance | oui |
| Mastodon | compte, toute instance ouverte | oui |
| Bluesky | compte | oui |
| Internet Archive | collection | oui |
| Flux RSS avec fichiers vidéo (Odysee, podcasts) | oui | — |
| TikTok | non, TikTok ne publie pas de liste : le profil s'ouvre à la demande | oui |
| Flux RSS d'un compte TikTok, collé par l'utilisateur (expérimental) | oui, dans « Les Shorts » | — |

Le compte Google est facultatif. Toutes les vidéos se lisent dans l'application. Pour
Dailymotion, dont le lecteur intégré est réservé à une offre payante, c'est la page publique de
la vidéo qui s'affiche, avec ses publicités et ses suggestions.

Un flux TikTok vient toujours d'un service extérieur choisi par l'utilisateur : l'application
n'en propose ni n'en fabrique l'adresse, et ne garantit ni sa fraîcheur ni son contenu. Les
vidéos se lisent dans le lecteur officiel de TikTok.

## Écrans

| Onglet | Contenu |
| --- | --- |
| À revoir | Toutes les vidéos déjà vues, Shorts compris, la dernière regardée en tête. |
| À regarder | Vidéos enregistrées pour plus tard. |
| Flux | Au centre, sous l'icône : ce qui reste à voir. Ni vues, ni Shorts, sauf réglage « Shorts mélangés ». |
| Les Shorts | Les Shorts, isolés du flux. L'onglet disparaît avec « Shorts mélangés ». |
| Mes abonnements | Chaînes suivies, avec recherche, flux par chaîne, masquage, retrait. |

Le bouton de filtre de l'en-tête trie les listes (date, durée) et choisit les sources. Les
réglages sont derrière le bouton « ⋯ ». Leur option « Affichage » présente toutes les listes de
vidéos en lignes compactes (« Liste », par défaut) ou en grandes vignettes empilées sur toute la
largeur (« Flux »). Glisser une vignette vers la
droite l'enregistre, vers la gauche la marque comme vue. À la fin d'une vidéo, le lecteur
se ferme et la liste revient.

L'application s'utilise avec VoiceOver et TalkBack.

## Ce que fait l'application, et ce qu'elle ne fait pas

Lecture seule des abonnements. Historique de lecture gardé sur l'appareil, jamais
envoyé aux plateformes. Les vidéos sont lues dans le lecteur officiel de chacune, intact, ou
sur la page de Dailymotion pour les siennes. Pas de
notifications, pas de téléchargement, pas de lecture en arrière-plan, pas de
synchronisation entre appareils.

## D'où viennent les données

Chaque vidéo porte le nom de sa plateforme, sauf celles de YouTube ; l'écran de lecture la
nomme toujours :

| Donnée | Source | Conservation |
| --- | --- | --- |
| Liste des abonnements | API YouTube Data | 30 jours |
| Durée et format des vidéos | API YouTube Data | 30 jours |
| Nouvelles vidéos des chaînes YouTube | flux RSS publics des chaînes | 30 jours |
| Dailymotion, PeerTube, Mastodon, Bluesky, Internet Archive | API publique, sans clé | 30 jours |
| Vimeo, autres sites | flux RSS publics | 30 jours |
| Historique de lecture, « À regarder » | l'utilisateur lui-même | sans limite, local |

Les flux RSS portent l'essentiel du trafic. Les abonnements sont relus à chaque ouverture, ce
qui coûte une unité de quota par tranche de 50, plus une ou deux pour les durées : loin sous le
plafond de 10 000 par jour. Les données
venues de YouTube sont effacées de l'appareil au bout de 30 jours, comme l'exigent les
règles de l'API ; les données de lecture sont celles de l'utilisateur et restent sur
l'appareil sans limite de durée. L'analyse complète des règles développeur YouTube,
y compris les points qui restent à faire trancher, est dans `docs/regles-youtube.md`.

## Licence

MIT — voir `LICENSE`. Licence permissive choisie délibérément : la GPL est réputée
incompatible avec les conditions de l'App Store, qui imposent des restrictions d'usage
que le copyleft interdit.

© 2026 Hugo Vial-Jaime — Dahu-Concept
