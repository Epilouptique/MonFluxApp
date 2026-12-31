# Play Store — champs prêts à coller et pièges connus

## Le piège des trois signatures

À lire avant tout le reste, parce qu'il provoque une panne que rien ne laisse prévoir.

Un client OAuth Android de Google est lié à un **couple** : nom de paquet + empreinte
SHA-1 du certificat de signature. Une empreinte différente, et la connexion Google
échoue, alors que l'application est par ailleurs identique.

Or la même application porte trois signatures différentes selon sa provenance :

| Provenance | Signée par | Empreinte |
| --- | --- | --- |
| APK installé directement (profil `preview`) | clé de téléversement générée par EAS | A |
| Play Store | **Google**, via Play App Signing | B |
| F-Droid, le cas échéant | clé de F-Droid | C |

**Il faut donc un client OAuth Android par empreinte.** C'est la cause la plus
fréquente d'un « ça marchait en test, ça ne marche plus depuis le Play Store ».

Où lire chaque empreinte :

- **A** : `eas credentials --platform android`, ou la page
  [Credentials du projet](https://expo.dev/accounts/dahuconcept/projects/monflux/credentials)
  sur expo.dev ;
- **B** : Play Console → Configuration → Intégrité de l'application → *Certificat de
  la clé de signature d'application*, après le premier dépôt ;
- **C** : publiée par F-Droid après leur première compilation.

## État au 20/11/2026

Fait :

- code compatible Android (client OAuth et URL de retour choisis selon la plateforme,
  bouton retour matériel pris en charge en plein écran, marges de la barre de gestes) ;
- icône adaptative (avant-plan, arrière-plan, monochrome pour Android 13+) ;
- icône 512×512 et bandeau 1024×500 du Play Store, dans `docs/play-store/` ;
- six captures au format 1080×1920, même dossier ;
- métadonnées `fastlane/metadata/android/fr-FR/`, utilisables aussi par IzzyOnDroid ;
- `eas.json` : APK pour `preview`, app-bundle pour `production` ;
- **chaîne de compilation validée** : l'APK `preview`
  `a6f3440d-18cc-4c7a-bba2-b15986964486` est sorti sans erreur le 20/11 à 15h44.
  Il est installable pour juger l'interface sur un appareil Android, mais la
  connexion y échouera, faute de client OAuth Android ; et il est antérieur à la
  correction de l'écran de démarrage. Ne pas en refaire un tout de suite : le build
  qui comptera est celui d'après la création du client OAuth.

## Client OAuth Android — créé le 20/11/2026

La validation OAuth de Google est **accordée** (niveau d'accès `youtube.readonly`,
projet `monflux-515013`, courriel du 20/11 au soir). L'écran de consentement est en
production, type externe : plus de plafond d'utilisateurs, plus de jeton de
rafraîchissement expirant à sept jours. La raison d'attendre a donc disparu.

Premier client créé dans la foulée :

- nom : **Mon Flux Android (cle EAS)** ;
- nom de paquet : `fr.dahuconcept.monflux` ;
- empreinte SHA-1 : `68:24:38:03:70:1B:61:8D:6C:D3:CA:FC:85:95:E7:B3:C7:79:7B:13`
  (clé d'importation EAS, lisible sur expo.dev → Credentials → Android) ;
- identifiant :
  `631781454408-fq1rq4sprvtstvkagieq0hm8vn5k1s7v.apps.googleusercontent.com`.

Enregistré dans les variables d'environnement EAS `preview` et `production` sous
`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`. Il couvre les APK installés à la main. Le
second client, celui de la clé de Google, reste à créer une fois le premier AAB
envoyé au Play Store — voir ci-dessous.

**Crédits de build EAS épuisés** pour la période, réinitialisation le 01/12/2026. Les
deux AAB déjà construits (versionCode 2 et 3) embarquent un identifiant Android vide :
ils suffisent pour établir la clé de signature de Google, pas pour tester la connexion.

**En attente** : le second client OAuth, qui dépend de l'envoi d'un AAB. Voir plus bas.

## Pourquoi le client OAuth Android a été créé tardivement

Pour mémoire, la raison du délai : la grille d'audit de Google exige que la vidéo de
démonstration montre **l'ensemble des clients OAuth du projet**, et celle qui avait été
soumise en montrait deux. En ajouter un troisième pendant l'examen l'aurait rendue
incomplète, au risque d'une reprise qui aurait retardé l'App Store autant que le Play
Store. Le coût d'attendre était faible, celui de ne pas attendre se comptait en
semaines. La validation accordée le 20/11, le client a été créé le soir même.

## Les clients OAuth et à quoi chacun sert

Fait le 21/11/2026. C'est le point le plus facile à rater du projet, et celui qui
produit le classique « ça marchait en test, plus depuis le magasin ».

Google lie un client OAuth Android au couple **nom de paquet + empreinte SHA-1**. Or
le même code produit des binaires portant des signatures différentes selon la façon
dont ils ont été construits. Il faut donc un client par signature.

| Client | Empreinte SHA-1 | Signe quoi | Où est déclaré l'identifiant |
| --- | --- | --- | --- |
| `Mon Flux Android (debug local)` | `FF:89:CB:4F:92:03:DB:4A:6D:FE:D5:73:C2:12:D3:A5:E2:F1:3F:87` | builds compilés en local (`tools\build-local.bat`) | `.env.local`, non versionné |
| `Mon Flux Android (cle EAS)` | `68:24:38:03:70:1B:61:8D:6C:D3:CA:FC:85:95:E7:B3:C7:79:7B:13` | APK construits par EAS et installés à la main | environnement EAS `preview` |
| `Mon Flux Android (cle Play Store)` | `14:A6:9F:E6:59:B8:1F:A2:E2:B0:3F:D2:93:55:A8:38:E4:7F:9A:1C` | l'application telle que distribuée par le magasin | environnement EAS `production` |
| `Mon Flux Android (cle Play Store, Android 12 et avant)` | `0A:A4:52:2F:AF:FB:3B:6B:DC:B2:14:1B:02:F8:89:6A:B2:CE:1D:1A` | la version du magasin sur Android 7 à 12 | nulle part, l'existence du client suffit |
| `Mon Flux Android (cle Play Store, Android 17 et plus)` | `A8:F2:48:91:9D:CF:3B:2C:99:5A:3F:50:60:3A:B8:5F:90:AF:B8:EF` | la version du magasin sur Android 17 et plus | nulle part, l'existence du client suffit |
| `Mon Flux Web` | — | audience du jeton d'identité exigée par le SDK natif | les trois, et `.env.local` |

**Le piège, précisément** : un AAB envoyé au Play Store est **resigné par Google**
avec sa propre clé. L'empreinte qui compte à l'exécution n'est donc pas celle d'EAS,
qui n'est que la *clé d'importation*, mais celle de la *clé de signature
d'application* générée par Google. D'où l'environnement `production` pointant vers le
troisième client et non le second.

**Le magasin signe avec trois clés, selon la version d'Android** (constaté le
31/12/2026). La clé de signature a été mise à niveau dans la Play Console : Android 7
à 12 reconnaît l'ancienne clé, Android 13 à 16 la clé classique actuelle (`14:A6…`),
Android 17 et plus la clé post-quantique. Un seul client manquant, et la connexion
Google répond `DEVELOPER_ERROR` sur ces téléphones-là uniquement : vu sur le Nokia
sous Android 12. À chaque nouvelle mise à niveau de clé, relever les empreintes dans
Play Console → Signature d'application et créer le client correspondant. Aucun build
n'est nécessaire ; la prise en compte va de cinq minutes à quelques heures.

Les variables EAS sont **une par environnement**. Attention : `eas env:set` modifie la
variable existante, et si elle est rattachée à plusieurs environnements, elle change
partout. Pour des valeurs distinctes, il faut supprimer puis recréer une variable par
environnement.

## Ce qui reste à faire

Mis à jour le 09/12/2026. Les trois points d'origine sont réglés : l'AAB versionCode 4
est construit et déployé en test interne, la connexion Google a été vérifiée depuis une
installation Play — donc avec la clé de signature de Google et le client OAuth
`...fmvdu2bl`, jamais éprouvés jusque-là — et les visuels sont complets.

Reste uniquement de la saisie dans la console :

1. **Remplir la fiche** : textes, visuels et réponses sont tous prêts (voir plus bas).
2. **Sécurité des données** et **classification du contenu** : questionnaires à
   soumettre, réponses rédigées plus bas.
3. **Promouvoir** la release du test interne vers la production, une fois la fiche
   complète et validée.

### Piège rencontré le 08/12 : le compte de service

`eas submit` a échoué deux fois de suite, avec deux causes distinctes qu'il faut traiter
dans l'ordre :

1. `HTTP 403 — Google Play Android Developer API has not been used in project…` :
   l'API n'était pas activée sur le projet Cloud du compte de service. À activer dans
   la console Google Cloud, sur **ce projet-là**, pas sur celui de l'application.
2. `The Google service account cannot submit this app` : le compte de service existait
   et pouvait parler à l'API, mais n'avait aucun droit sur l'application. À inviter dans
   **Play Console → Utilisateurs et autorisations** (niveau compte développeur, pas
   niveau application — c'est ce qui fait chercher), avec l'autorisation « Déployer les
   applications sur des canaux de test ».

La clé utilisée est celle du projet Firebase `domainwatch-7da80`, empruntée à un autre
projet. Elle fonctionne, mais une clé dédiée créée depuis **Paramètres → Accès à l'API**
serait plus propre le jour où ce projet-là bougera.

### Visuels

Rangés dans `docs/play-store/` (captures App Store dans `docs/app-store/`), générés par
`tools/generateur-captures.py`. Refaits le 24/12/2026 pour la 1.1, à partir de captures
brutes rangées dans `docs/captures-store/`, exclu du dépôt. Elles ne montrent que des chaînes
publiques, posées par `tools/captures/base.py` : sur l'émulateur Android, écran réglé en
1080 × 1920 ; pour l'iPhone, sur simulateur par le workflow « Captures iPhone ». Les AAB archivés sont
dans `builds/`, exclu aussi :

| Fichier | Format | Usage |
| --- | --- | --- |
| `play-icone-512.png` | 512×512, sans transparence | icône de la fiche |
| `play-bandeau-1024x500.png` | 1024×500 | bandeau de la fiche |
| `monflux-play-01` à `07` | 1080×1920 | captures téléphone |
| `monflux-ios-01` à `07` | 1206×2622 | captures App Store |

## Fiche Play Console

Application créée dans la Play Console le 21/11/2026 : identifiant
`4972852064536423344`, compte développeur Dahu-Concept, langue par défaut fr-FR,
gratuite. Le test interne porte depuis le 09/12/2026 l'AAB **versionCode 4**, déployé
et installé : c'est sur cette installation que la connexion Google a été validée.
L'AAB versionCode 3, envoyé en novembre uniquement pour fixer la clé de signature de
Google, n'a plus d'usage.

| Champ | Valeur |
| --- | --- |
| Nom de l'application | `Mon Flux` |
| Description courte (80 car.) | 1.1 : `Vos chaînes vidéo préférées, par ordre de parution, sans algorithme` (`fastlane/.../short_description.txt`) |
| Description complète | `fastlane/metadata/android/fr-FR/full_description.txt` |
| Catégorie | Vidéo et montage vidéo |
| Balises | lecteur vidéo, abonnements, veille |
| Courriel de contact | contact@dahu-concept.fr |
| Site web | https://dahu-concept.fr/references/mon-flux/ |
| Politique de confidentialité | https://dahu-concept.fr/references/mon-flux/confidentialite/ |
| Icône | `play-icone-512.png` |
| Bandeau | `play-bandeau-1024x500.png` |
| Captures téléphone | `monflux-play-01` à `07`, 1080×1920 |

## Sécurité des données — réponses au questionnaire

Le Play Store distingue **collecte** (les données quittent l'appareil) et **partage**
(elles sont transmises à un tiers). Mon Flux ne fait ni l'un ni l'autre.

| Question | Réponse |
| --- | --- |
| L'application collecte-t-elle des données utilisateur ? | **Non** |
| L'application partage-t-elle des données ? | **Non** |
| Les données sont-elles chiffrées en transit ? | Oui — HTTPS exclusivement |
| L'utilisateur peut-il demander la suppression de ses données ? | Oui — déconnexion ou désinstallation |

Justification à conserver si Google conteste : les données lues chez YouTube ne
transitent par aucun serveur de l'éditeur. L'appareil dialogue directement avec Google.
L'éditeur n'en reçoit aucune et n'en conserve aucune. Il n'existe aucun serveur.

Attention : ne pas déclarer l'identifiant de connexion Google comme « collecté ».
L'authentification est gérée par Google ; l'application reçoit un jeton qu'elle stocke
localement et ne transmet à personne.

## Classification du contenu

Le questionnaire portera sur la présence de contenu généré par les utilisateurs. La
réponse honnête est **oui** : l'application affiche des vidéos YouTube, que l'éditeur
ne modère pas. Comme sur l'App Store, cela élèvera la classification. Répondre non
serait une fausse déclaration, et un motif de retrait.

Prévoir aussi la déclaration d'une **URL de politique de confidentialité**, d'un
public cible (18 ans et plus, pas d'enfants) et de la présence d'annonces : l'application n'en
ajoute aucune, mais les lecteurs et la page Dailymotion en affichent.

## Commandes

```powershell
cd C:\Dev\MonFluxApp
npm run verifier
eas build --platform android --profile preview      :: APK installable directement
eas build --platform android --profile production   :: app-bundle pour le Play Store
eas submit --platform android --latest
```

`eas submit` demande un compte de service Google Play la première fois : Play Console
→ Configuration → Accès à l'API → créer un compte de service, puis lui donner les
droits de publication.

## Soumission du 21/12/2026

Release de production (AAB code de version 4) envoyée en examen le 21/12/2026.
175 pays, hors Chine, Biélorussie et Russie. Déclaration « identifiant publicitaire » :
non. Publication gérée désactivée : l'app sera en ligne dès l'approbation.

## Version 1.3.2 — envoyée en examen le 31/12/2026

AAB code 10, build EAS `3ce2420b-0cca-4b55-b162-272697bca77e`, déploiement à 100 %, pays inchangés.
Conservation des vidéos gardées : voir `docs/regles-youtube.md`. Nouveautés : `changelogs/10.txt`.
Publication Android et iPhone décidée par Hugo le 31/12.

## Version 1.3.1 — en ligne depuis le 31/12/2026

AAB code 9, build EAS `e4f677c4-b1c7-4809-9566-2f64e031885a`, déploiement à 100 %, avec la nouvelle
icône de la fiche. Publication automatique dès l'accord de Google. Pays ciblés inchangés.
Nouveautés : celles des 1.2.1 et 1.3.0 réunies, `changelogs/9.txt`. La 1.3.0 (code 8) et la 1.2.1
(code 7) n'ont connu que le test interne.

## Version 1.2.1 — en test interne depuis le 29/12/2026, pas encore publiée

AAB code 7, build EAS `f68f085d-60da-4c2a-b9df-0730a8cec37b`.
Boutons du lecteur à côté de l'image, liens légaux dans les réglages : voir
`docs/reponse-youtube-quota.md`. Nouveautés : `changelogs/7.txt`. Production seulement après
l'essai de Hugo sur son Nokia.

## Version 1.2.0 — publiée le 28/12/2026

AAB code 6, build EAS `0ced9587-f2b5-4251-afaf-65c442aa3b12`. Déploiement à 100 %,
à la demande de Hugo ; publiée par Google quelques minutes après l'envoi.
Chine, Russie et Biélorussie : non ciblées, vérifié avant l'envoi.

Affichage « Flux » et ouverture plus rapide. Nouveautés : `changelogs/6.txt`. Fiche, captures et
déclarations inchangées.

```
eas build --platform android --profile production
eas submit --platform android --latest
```

Marche suivie, valable pour les prochaines versions : après ces commandes, dans la Play
Console : test interne → version 1.2.0 → « Promouvoir la version » →
Production, coller les nouveautés, vérifier que Chine, Russie et Biélorussie restent exclues,
enregistrer, puis « Vue d'ensemble de la publication » → envoyer pour examen.

## Version 1.1 — publiée le 26/12/2026

AAB code 5, textes, captures et nouveautés. Public cible 18+, annonces et pays vérifiés.
Déclaration « éléments d'IA » : ne pas signaler (captures réelles assemblées par
`tools/generateur-captures.py`, aucune image générée).

`eas submit` dépose en test interne ; la mise en production se fait dans la console. Ne pas
modifier la console pendant l'envoi, il serait refusé (« A change was made… outside of this
Edit »).

Marche à suivre complète : `docs/sortie-1.1.md`.

Textes à jour dans `fastlane/metadata/android/fr-FR/` : description courte, description
complète, nouveautés (`changelogs/5.txt`, à renommer si le code de version diffère).
Les réponses « Sécurité des données » et « Classification du contenu » restent valables :
toujours aucun serveur, toujours du contenu de tiers non modéré. Les autres
préalables sont dans `docs/app-store.md`.

**Publicités de paris sportifs** (vues sur la page Dailymotion le 24/12/2026). Le questionnaire
de classification ne porte pas sur les publicités : « Jeux d'argent » reste à **non**. En
revanche, le règlement de Google n'admet ces publicités que si l'application ne vise pas les
moins de 18 ans. Avant l'envoi, vérifier dans la Play Console :

- public cible : **18 ans et plus** uniquement ;
- « Contient des annonces » : **oui**.

Reste un risque : Google exige aussi que chaque publicité respecte la loi du pays où elle
s'affiche. C'est Dailymotion qui les choisit, nous ne pouvons pas le garantir. Règle :
<https://support.google.com/googleplay/android-developer/answer/9877032>.
