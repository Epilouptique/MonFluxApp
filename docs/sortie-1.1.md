# Sortie de la 1.1, pas à pas

**Sortie terminée le 1er janvier 2027.** La 1.3.2 est publiée sur le Play Store (31/12, code 9
puis 10) et envoyée à Apple le 1er janvier à 12 h 34 : version 1.3.2, build iOS n° 11
(`89d2d126-3fb5-414e-aea4-16e2bcd7355b`), publication automatique après vérification, note
conservée, mise à jour immédiate pour tous. Vérification annoncée sous 48 h, mail d'Apple à la
fin. Les étapes ci-dessous valent pour la prochaine sortie.

Ce qui revient à Hugo, dans l'ordre. Textes à copier, si besoin : `docs/app-store.md`
(section « Version 1.1 ») et `fastlane/metadata/android/fr-FR/`.

**État au 26/12/2026 au soir** :

- Android 1.1.0 (code 5, build EAS `580fb3c0-c517-4783-aad7-cbf9da89ac87`) et nouvelle fiche
  **publiés sur le Play Store le 26/12/2026**, sans phase de test, à la demande de Hugo ;
- iOS : dernier build 1.1.0 (8) du 24/12, sans les retouches du 26/12. Quota de builds iOS
  gratuits épuisé jusqu'au 1er janvier 2027 ;
- l'affichage « Flux » et l'ouverture accélérée (28/12) forment la **1.2.0**, Android d'abord :
  voir `docs/play-store.md`. Le build iOS de janvier portera donc aussi le numéro 1.2.0 ;
- App Store Connect : version 1.1.0 créée, textes, captures et notes d'examen enregistrés.

Essai iPhone sur simulateur du 28/12 : affichage « Flux » et réglages corrects. L'alerte
« fenêtre d'ajout Bluesky pas fermée » venait de l'essai lui-même, qui confondait la ligne
« Bluesky » et le compte ajouté du même nom ; essai corrigé le 31/12. Le voyant GitHub reste
vert même si cet essai échoue : lire le journal.

## 1. Construire

À partir du 1er janvier, dans un terminal, dossier `C:\Dev\MonFluxApp` :

```
git pull
eas build --platform ios --profile production
eas submit --platform ios --latest
```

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
   Se désabonner, actualiser deux fois : elle disparaît.
7. Réglages, Affichage : choisir « Flux », faire défiler la liste (images nettes, défilement
   fluide), puis revenir à « Liste ».
8. Réglages : activer puis désactiver « Shorts mélangés », essayer partage et note (et Ko-fi
   sur Android ; il n'existe pas sur iPhone, Apple refusant ces liens).
9. Se déconnecter puis se reconnecter à Google.

Facultatif : Hugo ne veut pas de phase de test, il est encore le seul utilisateur.

## 3. App Store Connect

Déjà fait : version 1.1.0, description, mots-clés, nouveautés, captures 01 à 07, notes
d'examen. Vérifié le 26/12 : classification 16+, trois pays exclus.

0. Renommer la version 1.1.0 en **1.2.0** (champ « Version ») : le numéro doit être celui du
   build. Ajouter aux nouveautés la première ligne de `changelogs/6.txt`.
1. Mon Flux Vidéo → 1.2.0 → Build : choisir le nouveau build de janvier, pas le n° 8.
2. Publication : réglée sur automatique après l'examen ; choisir « manuellement » pour garder
   la main.
3. Vérifier que le compte de démonstration est toujours valable.
4. « Ajouter pour vérification », puis envoyer.

## 4. Play Console

1.1.0 publiée le 26/12/2026, 1.2.0 publiée le 28/12 : `docs/play-store.md`.

## 5. Après la sortie

Installer depuis chaque store et ouvrir une vidéo.
