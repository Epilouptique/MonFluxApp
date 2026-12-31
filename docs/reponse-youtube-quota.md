# Réponse à YouTube API Services (demande du 29/12/2026)

YouTube réclame, sous sept jours ouvrés (viser **le 7 janvier 2027 au plus tard**), un film en
anglais montrant comment ses vidéos sont intégrées dans l'application. Suite de la demande du
07/12 : `demande-audit-youtube.md`.

## Ordre décidé par Hugo le 29/12

1. Corriger ce qui se verrait à l'écran, version **1.2.1**.
2. **Hugo l'essaie sur son Nokia.** Rien n'est publié ni envoyé avant.
3. Publier sur le Play Store. La 1.2.1, essayée avec succès, est remplacée par la **1.3.1**
   (retouches du 31/12). Hugo a suspendu toute publication : attendre son feu vert. Un mail demandant
   un délai jusqu'au 22 janvier lui est proposé.
4. Mettre le film en ligne sur YouTube en « non répertorié », coller le lien dans la réponse.
5. Répondre dans le fil du mail reçu, depuis l'adresse de contact.

## Ce que la 1.2.1 corrige

- Les boutons « Retour » et « Réduire » étaient posés sur le lecteur. YouTube interdit tout élément
  devant son lecteur, commandes comprises
  ([Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality)).
  Ils occupent maintenant un bandeau à côté de l'image.
- L'application n'affichait pas de lien vers les conditions d'utilisation de YouTube, exigé par la
  règle III.A.1 des [Developer Policies](https://developers.google.com/youtube/terms/developer-policies).
  Il est en bas des réglages, avec le lien vers la politique de confidentialité.

## Ce qui a changé depuis le formulaire du 07/12, et que la réponse signale

- `subscriptions.list` est appelé à chaque actualisation, et non plus une fois par jour ;
- d'autres plateformes ont rejoint la liste (Dailymotion, Vimeo, PeerTube...) ;
- la phrase des réglages sur la provenance des données a été retirée le 26/12 ;
- l'application est publiée sur les deux magasins.

Restent interprétables, et non corrigés : liste commune à plusieurs plateformes, vignettes YouTube
sans mention, fermeture du lecteur à la fin de la vidéo, affichage « Flux ». Voir `regles-youtube.md`.

## Le film

**Monté le 31/12/2026** : `C:\Dev\RESSOURCES\monflux\mon-flux-youtube-screencast.mp4` (3 min 22,
muet, tourné en 1.3.0). Il contient l'adresse du compte de test : ne pas le verser au dépôt.
**Réponse envoyée le 31/12/2026**, une fois la 1.3.2 en ligne sur le Play Store. En attente de YouTube.

YouTube refuse la lecture aux machines de GitHub (« confirmez que vous n'êtes pas un robot ») : la
partie importante, la lecture, **se filme sur le Nokia**, avec le compte de test et
l'enregistreur d'écran d'Android, en une seule prise de deux à trois minutes :

1. Réglages, « Tout effacer ». Lancer l'enregistrement, puis ouvrir Mon Flux sur l'accueil.
2. « Se connecter avec Google », choisir le compte de test, attendre la liste.
3. « Mes abonnements » cinq secondes, puis « Mon Flux », faire défiler lentement.
4. Ouvrir une vidéo YouTube, la laisser jouer 20 secondes. Toucher l'image : les commandes de
   YouTube apparaissent. Mettre en pause, relancer.
5. « Réduire », attendre cinq secondes, « Plein écran », puis « Retour ».
6. « Les Shorts » : en ouvrir un de YouTube, 10 secondes. Retour.
7. Réglages, descendre jusqu'aux « Conditions d'utilisation de YouTube », les ouvrir. Fin.

Les légendes anglaises s'ajoutent au montage (`tools/demo-youtube/monter.py`). Le workflow
« Démonstration YouTube » filme les autres écrans sur émulateur, vérifie que les boutons restent à
côté du lecteur, et dépose le tout sur la branche `film-youtube`.
