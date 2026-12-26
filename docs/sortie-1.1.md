# Sortie de la 1.1, pas à pas

Ce qui revient à Hugo, dans l'ordre. Textes à copier, si besoin : `docs/app-store.md`
(section « Version 1.1 ») et `fastlane/metadata/android/fr-FR/`.

**État au 26/12/2026 au soir**, rien n'est envoyé en examen ni visible du public :

- Android 1.1.0 (code 5) construit depuis `b06c991`, build EAS
  `580fb3c0-c517-4783-aad7-cbf9da89ac87` ; pas encore déposé en test interne ;
- iOS : dernier build 1.1.0 (8) du 24/12, sans les retouches du 26/12. Quota de builds iOS
  gratuits épuisé jusqu'au 1er janvier 2027 ;
- App Store Connect : version 1.1.0 créée, textes, captures et notes d'examen enregistrés ;
- Play Console : textes et captures enregistrés **en brouillon** sur la fiche par défaut.

## 1. Construire

Dans un terminal, dossier `C:\Dev\MonFluxApp` :

```
eas submit --platform android --id 580fb3c0-c517-4783-aad7-cbf9da89ac87
```

Puis, à partir du 1er janvier :

```
git pull
eas build --platform ios --profile production
eas submit --platform ios --latest
```

`eas submit` Android vise le test interne par défaut. Rien n'est public à ce stade. Le faire
avant d'enregistrer définitivement la fiche Play : un envoi peut emporter avec lui les
modifications en attente dans la console.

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
7. Réglages : activer puis désactiver « Shorts mélangés », essayer partage et note (et Ko-fi
   sur Android ; il n'existe pas sur iPhone, Apple refusant ces liens).
8. Se déconnecter puis se reconnecter à Google.

Sur un téléphone Android, refaire au moins les points 1, 3, 5, 7 et 8 par le test interne.
Un défaut : s'arrêter là et le signaler, rien n'est encore parti.

## 3. App Store Connect

Déjà fait : version 1.1.0, description, mots-clés, nouveautés, captures 01 à 07, notes
d'examen. Vérifié le 26/12 : classification 16+, trois pays exclus.

1. Mon Flux Vidéo → 1.1.0 → Build : choisir le nouveau build de janvier, pas le n° 8.
2. Publication : réglée sur automatique après l'examen ; choisir « manuellement » pour garder
   la main.
3. Vérifier que le compte de démonstration est toujours valable.
4. « Ajouter pour vérification », puis envoyer.

## 4. Play Console

Déjà fait : textes et captures en brouillon. Vérifié le 26/12 : public cible 18 ans et plus,
annonces déclarées.

1. Accroître le nombre d'utilisateurs → Présence sur le Play Store → Fiches Play Store →
   Modifier la fiche par défaut : relire le brouillon, « Suivant », enregistrer.
2. Production → Pays : **Chine, Russie et Biélorussie absentes**.
3. Test interne → promouvoir la version 1.1.0 en production, coller `changelogs/5.txt` dans les
   nouveautés.
4. Vue d'ensemble de la publication → envoyer pour examen.

La publication gérée est désactivée : l'application sort dès l'approbation.

## 5. Après la sortie

Installer depuis chaque store et ouvrir une vidéo.
