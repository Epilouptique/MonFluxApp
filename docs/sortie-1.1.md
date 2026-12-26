# Sortie de la 1.1, pas à pas

Ce qui revient à Hugo, dans l'ordre. Pas avant le 1er janvier 2027 : le quota de builds EAS
gratuit est épuisé jusque-là. Textes à copier : `docs/app-store.md` (section « Version 1.1 »)
et `fastlane/metadata/android/fr-FR/`.

**À faire avant l'étape 3** : les visuels `docs/app-store` et `docs/play-store` 02 à 06 datent
d'avant les retouches du 26/12/2026 (vignettes, barre d'onglets, bouton de filtre). À régénérer
avec `tools/generateur-captures.py`, à partir des images des workflows « Captures ».

## 1. Construire

Dans un terminal, dossier `C:\Dev\MonFluxApp` :

```
eas build --platform ios --profile production
eas submit --platform ios --latest
eas build --platform android --profile production
eas submit --platform android --latest
```

À vérifier : version 1.1.0 pour les deux ; le build iOS apparaît dans TestFlight, le build
Android en test interne dans la Play Console. Rien n'est public à ce stade.

## 2. Essayer sur l'iPhone, par TestFlight

1. Mettre à jour par-dessus la 1.0 : abonnements, vidéos vues et « À regarder » conservés.
2. Bouton +, puis **Mastodon** `ChaosHof@graz.social`, **Bluesky** `bsky.app`,
   **Internet Archive** `prelinger` : la chaîne apparaît dans les abonnements.
3. Lire une vidéo de chacune : image nette (surtout Bluesky), son, puis retour à la liste à
   la fin.
4. Bouton +, **Dailymotion**, son nom d'utilisateur. Lire une vidéo : la page tient dans la
   largeur de l'écran, le consentement peut être refusé, la vidéo passe en « Vue »
   et la liste revient à la fin.
5. Lire une vidéo YouTube et un Short. Toucher le bouton en bas à droite du plein écran : la
   vidéo continue en petit, titre et boutons dessous.
6. S'abonner à une chaîne sur YouTube, tirer la liste pour actualiser : la chaîne apparaît.
7. Réglages : activer puis désactiver « Shorts mélangés », essayer partage et note (et Ko-fi
   sur Android ; il n'existe pas sur iPhone, Apple refusant ces liens).
8. Se déconnecter puis se reconnecter à Google.

Sur un téléphone Android, refaire au moins les points 1, 3, 5, 7 et 8 par le test interne.
Un défaut : s'arrêter là et le signaler, rien n'est encore parti.

## 3. App Store Connect

1. Mon Flux Vidéo → **+** à côté de « App iOS » → version `1.1.0`.
2. Remplacer description et mots-clés, coller les nouveautés.
3. Captures iPhone 6,3 pouces : supprimer les anciennes, déposer `docs/app-store/monflux-ios-01`
   à `07`, dans l'ordre.
4. Build : choisir celui de la 1.1.0.
5. Informations pour l'examen : remplacer les notes, vérifier que le compte de démonstration
   est toujours rempli.
6. Informations sur l'app → Classification par âge : publicité **oui**, accès web sans
   restriction **oui**, contenu des utilisateurs **oui**, jeux d'argent **non**. Résultat
   attendu : 16+.
7. Tarifs et disponibilité : **Chine continentale, Russie et Biélorussie décochées**.
8. Ajouter pour examen, puis envoyer.

## 4. Play Console

1. Règles → Contenu de l'application → **Public cible** : cocher **18 ans et plus** seulement.
2. Même page → **Annonces** : « Oui, mon application contient des annonces ».
3. Même page → Classification du contenu : inchangée, jeux d'argent **non**.
4. Présence sur le Play Store → Fiche principale : descriptions courte et complète, captures
   `docs/play-store/monflux-play-01` à `07`.
5. Production → Pays : **Chine, Russie et Biélorussie absentes**.
6. Test interne → promouvoir la version 1.1.0 en production, coller `changelogs/5.txt` dans les
   nouveautés, envoyer pour examen.

La publication gérée est désactivée : l'application sort dès l'approbation.

## 5. Après la sortie

Installer depuis chaque store et ouvrir une vidéo.
