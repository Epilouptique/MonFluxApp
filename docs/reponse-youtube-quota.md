# Réponse à YouTube API Services (demande du 29/12/2026)

YouTube réclame, sous sept jours ouvrés (viser **le 7 janvier 2027 au plus tard**), un film en
anglais montrant comment ses vidéos sont intégrées dans l'application. Suite de la demande du
07/12 : `demande-audit-youtube.md`.

## Ordre décidé par Hugo le 29/12

1. Corriger ce qui se verrait à l'écran, version **1.2.1**.
2. **Hugo l'essaie sur son Nokia.** Rien n'est publié ni envoyé avant.
3. Publier la 1.2.1 sur le Play Store.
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

## Refaire le film

Le workflow « Démonstration YouTube » filme l'application sur émulateur et dépose les plans sur la
branche `film-youtube`. Puis, avec ffmpeg et Pillow :

```
git clone -b film-youtube https://github.com/Epilouptique/MonFluxApp plans
python tools/demo-youtube/monter.py plans demo.mp4
```

L'émulateur n'a pas de compte Google : la connexion se filme sur téléphone, avec le compte de test.
Posée dans `plans/connexion.mp4` (portrait, 40 s environ), elle s'insère toute seule.
