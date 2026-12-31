# Résumé technique — Mon Flux

Contexte interne. Décisions d'architecture, pièges connus, risques ouverts.

## Le problème réel du projet

Programmer la liste n'est pas difficile. La difficulté est d'obtenir une méthode
**fiable, durable et conforme** pour récupérer les abonnements et leurs nouvelles
vidéos tout en utilisant le lecteur officiel. Tout le reste découle de ce point.

## Décision centrale : solution hybride API + RSS

Trois options étaient sur la table (point 12 du cahier des charges).

| | Abonnements | Nouvelles vidéos | Quota | Verdict |
| --- | --- | --- | --- | --- |
| API seule | `subscriptions.list` | `playlistItems.list`, 1 unité **par chaîne** | ~1 unité/chaîne/synchro | Coûteux : 150 chaînes = 150 unités par ouverture |
| RSS seul | impossible (pas de flux des abonnements) | flux par chaîne, gratuit | 0 | Inapplicable : il faut connaître les identifiants de chaînes |
| **Hybride** | `subscriptions.list` (1 unité/50 chaînes) | **flux RSS publics**, gratuits | 2 à 6 unités/synchro | **Retenu** |

Conséquence : avec 10 000 unités gratuites par jour, le quota n'est plus un sujet.
`videos.list` ne sert qu'aux **durées** des vidéos encore inconnues (1 unité par lot
de 50), ce qui fait aussi office de détection des Shorts.

Limite assumée du RSS : **15 vidéos par chaîne**. Une chaîne qui publie 16 vidéos
entre deux ouvertures perd les plus anciennes. Sans conséquence pour un usage
quotidien ; à surveiller après une longue absence.

## Autres plateformes (1.1, 23/12/2026)

Règle retenue : **n'utiliser que ce que chaque plateforme publie elle-même**, sans clé,
sans compte, sans lire le contenu de ses pages. Vérifié service par service le 23/12/2026.

| Plateforme | Suivre une chaîne | Vidéo seule | Lecteur | Fin de lecture |
| --- | --- | --- | --- | --- |
| Dailymotion | API publique `api.dailymotion.com`, sans clé | oui | page publique de la vidéo | message `video_end` |
| Vimeo | flux RSS `vimeo.com/<compte>/videos/rss` | oEmbed | `player.js` officiel | `ended` |
| PeerTube | API REST de l'instance | oui | intégration de l'instance | `playbackStatusChange` |
| Mastodon | API REST de l'instance, `accounts/<id>/statuses` | oui | balise `<video>` | `ended` |
| Bluesky | API publique `public.api.bsky.app` | oui | balise `<video>`, HLS | `ended` |
| Internet Archive | recherche `advancedsearch.php` | oui | balise `<video>` | `ended` |
| RSS (Odysee, podcasts vidéo) | tout flux avec des fichiers `video/*` | — | balise `<video>` | `ended` |
| TikTok | **non** : profil officiel affiché à la demande | oEmbed | Embed Player v1 | `onStateChange` 0 |

Écartées :

- **Instagram, Facebook, X, Rumble** : ni flux ni API publique pour les vidéos d'autrui.
  Il faudrait extraire leurs pages, ce que leurs conditions interdisent.
- **Twitch** : connexion de l'utilisateur possible sans code secret, mais son lecteur exige
  400 × 300 pixels au moins, plus large que beaucoup de téléphones tenus droits.
- **Arte** : intégration permise avec son code, mais aucun flux trouvé pour suivre les nouveautés.
- **Telegram, BitChute** : conditions contraires à la lecture de leurs pages. **Nebula** :
  abonnement, et flux sans fichier vidéo.
- **TikTok dans le flux** : la Display API ne rend que les vidéos du compte connecté.
  L'intégration « Creator Profile » montre les dernières vidéos d'un compte, mais ne les
  donne pas ; lire son contenu serait de l'extraction. D'où l'écran de profil séparé.

### Flux TikTok collés par l'utilisateur (expérimental, 24/12/2026)

Des services (Open RSS, RSSHub, rss.app) lisent les profils publics et en font un flux RSS.
Leurs entrées portent un lien, une image et un texte, jamais de fichier vidéo joint.
`analyserFluxVideo` reconnaît le lien et ouvre la vidéo dans le lecteur officiel.

**Décision de Hugo : fonction gratuite, et c'est l'utilisateur qui colle l'adresse.**
L'application ne la fabrique jamais à partir d'un pseudo, et ne cite aucun service. Raison :
Open RSS interdit l'usage commercial et la redistribution dans des applications ; lire un flux
que l'utilisateur apporte est l'usage normal d'un lecteur RSS. Ne pas revenir dessus sans
accord écrit du service.

- **Date** : tirée de l'identifiant de la vidéo, celle du flux étant souvent l'heure du relevé.
- **Vignettes** : adresses signées, qui expirent en quelques jours (21 bonnes sur 48 à l'essai).
  `ImageSure` montre l'icône de la plateforme à la place, pour toutes les sources.
- **Flux vide** : un compte jamais demandé arrive vide avec `<generating>` ; on redemande deux
  fois, à 5 s d'écart. Sinon un message dit que le flux ne renvoie rien.
- **Cadence** : l'échéance annoncée (`max-age`, `Retry-After`, plafonnée à 12 h) est gardée dans
  les réglages (`echeance:<chaîne>`) et respectée même si l'utilisateur tire pour actualiser.
  Pour openrss.org, requêtes espacées de 1,5 s et application nommée, comme leur guide le demande.
- **Page de la chaîne** : montre les Shorts, sans quoi elle serait vide.

Limites mesurées sur 13 comptes chez Open RSS : 7 à jour, 3 anciens (6 à 37 jours), 3 vides ;
souvent 3 vidéos par relevé, toutes les 8 à 10 h. TikTok interdit par ailleurs l'extraction
automatisée non approuvée, et la règle 5.2.2 de l'App Store vise aussi l'affichage gratuit : en
cas de rejet, retirer la mention dans `app/ajouter.tsx` et la branche `tiktok` de
`fluxvideo.ts` suffit.

Fragilités à connaître :

- **Dailymotion** : les lectures sans clé passent par l'API historique. La v2 n'accepte
  pour l'instant que des clés privées, donc un serveur. Aucune date de fin n'est annoncée
  pour l'ancienne ; à surveiller.
- **Lecture Dailymotion par sa page publique (24/12/2026)** : depuis février 2026, toute
  intégration sans identifiant de lecteur est rejetée (403), et créer un lecteur ou une clé
  d'API est réservé à l'offre payante Edge. On affiche donc `dailymotion.com/video/<id>` dans la
  WebView, sans rien y masquer ni bloquer (conditions 6.6 et 6.7). Le lecteur annonce ses états
  à cette page par `postMessage` ; `ECOUTE_DU_SITE` les écoute pour marquer la vidéo vue et
  revenir à la liste sur `video_end`, avant l'enchaînement. Ces messages ne sont pas documentés
  pour cet usage : s'ils changent, seul le retour automatique se perd. Ne pas falsifier
  l'en-tête `Referer` pour obtenir le lecteur seul : c'est contourner leur restriction.
  Reste visible : consentement au premier lancement, publicités (dont paris sportifs),
  suggestions. Une vidéo Vimeo dont l'auteur interdit l'intégration s'ouvre, elle, hors de
  l'application (`seulementAilleurs`).
- **Bluesky** : la durée manque dans l'API, donc aucun tri des formats courts. Les comptes
  marqués `!no-unauthenticated` (visibles des seuls membres) sont refusés. La lecture HLS est
  native sur iOS et dans la WebView d'Android.
- **Mastodon** : une instance peut fermer son API publique ; on retombe alors sur le flux RSS du
  compte. Aperçu masqué si l'auteur a signalé le média comme sensible.
- **Vimeo** : l'aide en ligne dit les flux RSS abandonnés, alors qu'ils répondent. S'ils
  s'arrêtent, seul l'ajout de vidéos seules survivra.

Organisation : `liens.ts` (reconnaître une adresse, pur), `fluxvideo.ts` (analyser un flux,
pur), `sources.ts` (réseau), `lecteurs.ts` (une page HTML par lecteur, toutes ramenées aux
mêmes messages), `plateformes.ts` (noms, icônes, préfixes).

**Identifiants** : ceux de YouTube restent nus, les autres sont préfixés (`dm:`, `vm:`,
`pt:`, `tt:`, `md:`, `bs:`, `ia:`, `rss:`). Le deux-points est impossible chez YouTube : pas de collision, et
aucun état de lecture à convertir. C'est aussi ce qui permet d'effacer l'historique
YouTube seul à la déconnexion.

**Migration depuis la 1.0** : uniquement des `ALTER TABLE ADD COLUMN` dont la valeur par
défaut décrit l'ancien contenu, comparés aux colonnes présentes plutôt qu'à un numéro de
version. Testée sur une base au schéma 1.0 exact (`db.test.ts`).

**Compte Google facultatif** : l'application s'ouvre sans lui. Se déconnecter n'efface plus
que YouTube ; « Tout effacer » remet à zéro. Une panne YouTube (session, quota)
n'interrompt pas les autres sources, l'erreur est levée une fois tout enregistré.

**Colonne `suivie`** : une vidéo ajoutée par lien a besoin d'un auteur en base sans que sa
chaîne soit suivie. `suivie = 0` la cantonne à « À regarder ».

**Transactions en file** (`enTransaction`) : ajouter une chaîne pendant l'actualisation de
démarrage ouvrait une transaction dans une autre, ce que SQLite refuse.

## Comptes liés (1.1, 23/12/2026)

Coller une adresse a été jugé trop compliqué aux essais : on donne désormais un identifiant,
et l'application importe les abonnements (`comptes.ts`, un compte par plateforme).

| Plateforme | Ce qui est demandé | Source |
| --- | --- | --- |
| Dailymotion | nom d'utilisateur | `api.dailymotion.com/user/<nom>/following`, public |
| Vimeo | nom d'utilisateur | `vimeo.com/api/v2/<nom>/subscriptions.json`, public |
| PeerTube | instance, identifiant, mot de passe | API de l'instance, jeton OAuth |
| TikTok | rien ne le permet | Login Kit ne donne pas les abonnements |

- **Pourquoi pas OAuth pour Dailymotion et Vimeo** : Dailymotion exige un code secret,
  impossible à protéger dans une application. Vimeo a un mode sans secret, mais son jeton
  expire au bout d'une heure. Le nom public donne la même liste, sans mot de passe.
- **Vimeo** ne rend que les 20 dernières vidéos des comptes suivis, pas la liste de ces
  comptes : les auteurs s'ajoutent au fil des actualisations, et partent avec leurs vidéos.
  Cette ancienne API est elle aussi dite abandonnée, à surveiller comme les flux RSS.
- **PeerTube** : le mot de passe sert une fois et n'est pas conservé ; les jetons vont dans
  le Trousseau. Session refusée : les chaînes restent, la ligne demande de se reconnecter.
- **Colonne `compte`** : une chaîne importée suit son compte, une chaîne ajoutée à la main
  reste quand on le délie. Une chaîne importée se masque, elle ne se retire pas.

## Retouches d'avant sortie (1.1, 26/12/2026)

- **Abonnements relus à chaque actualisation** (`sync.ts`, `comptes.ts`). Ils ne l'étaient
  qu'une fois par jour : une chaîne suivie entre deux ouvertures pouvait rester invisible
  jusqu'au lendemain. Coût : une unité de quota par 50 abonnements. Le quota de 10 000 est commun
  à tous les utilisateurs, soit environ 2 000 ouvertures par jour ; au-delà, remettre un délai.
- **Quota atteint** : les flux RSS, gratuits, sont relevés quand même. Seule une session close
  arrête YouTube.
- **Retour au premier plan** : actualisation si la précédente a plus de 15 minutes. Avant,
  seul un vrai redémarrage de l'application en déclenchait une.
- **Désabonnement YouTube** : la chaîne disparaît à la deuxième actualisation où elle manque
  (`retirerDesabonnements`), l'API en omettant parfois une. « À regarder » est conservé.
- **Mode réduit** : le bouton du plein écran ramène au cadre en petit, titre et actions
  dessous, sans interrompre la lecture. Le plein écran automatique ne vaut qu'une fois par
  vidéo (`agrandie`) : le lecteur signale « en lecture » après chaque pause, ce qui annulait
  sinon la réduction. Le retour matériel d'Android fait de même.
- **« À revoir »** remplace « La totale ». Les vidéos y restent tant que leur cache existe :
  la purge des 30 jours imposée par YouTube s'y applique.
- **Filtre** (`BoutonFiltre.tsx`) : commun aux listes, conservé d'une ouverture à l'autre, sans
  effet sur la page d'une chaîne. On enregistre les sources écartées, pas les retenues : une source
  ajoutée plus tard apparaît d'emblée. « Récente » suit la liste : parue, gardée ou vue.
- **Shorts mélangés** : l'onglet disparaît de la barre (l'écran reste, `href: null`
  renverrait au premier onglet), le flux et les pages de chaîne
  montrent les Shorts.
- **Soutien** (`soutien.ts`) : Ko-fi est absent sur iPhone, la règle 3.1.1 de l'App Store
  imposant l'achat intégré pour les pourboires. Même choix que DoomName.
- **Provenance des données** : la phrase des réglages est retirée à la demande de Hugo. Reste
  le nom de la plateforme, sur les vignettes hors YouTube et sur tout écran de lecture. Voir
  `docs/regles-youtube.md`.

Essayé le 26/12/2026 : écrans, filtre et « Shorts mélangés » sur émulateur Android 15 ; mode
réduit sur simulateur iPhone. La correction de l'onglet affiché au moment où il disparaît est
venue après l'essai iPhone : vérifiée sur Android seulement. Sur ce même essai, le retour à la
liste en fin de vidéo Dailymotion n'est pas arrivé dans les 130 secondes : à revoir sur un vrai
iPhone. L'essai Android se relance par le workflow « Captures Android »
(`tools/captures/android.py`).

## 1.3.0 : retours du 31/12/2026

Après l'essai de la 1.2.1 sur le Nokia (Android 12).

- **Affichage** : « Flux » par défaut, interrupteur « Affichage liste » dans les réglages.
  « À regarder » et « À revoir » sont toujours en liste. Un choix déjà enregistré est conservé.
- **Liste** : une ligne sur deux a un fond un peu plus clair (`fondCarteAlt`).
- **Tri « Aléatoire »** : mélange stable, calculé en SQL à partir d'un tirage gardé en mémoire
  (`db.listerFlux`). Nouveau tirage à l'ouverture de l'application, ou en retouchant « Aléatoire ».
  `RANDOM()` aurait remélangé la liste à chaque vidéo marquée vue.
- **Partage d'une vidéo** : ajoute « Visionnée depuis Mon Flux » et l'adresse de la page. Un texte
  partagé ne peut pas porter de lien caché sous des mots : l'adresse s'écrit en entier.
- **Écran de lancement** : fond `#E0564B`, motif blanc. Même dessin pour l'icône de l'application, validé
  par Hugo le 31/12 et intégré dans la 1.3.1.
- « Dahu-Concept », en bas des réglages, ouvre dahu-concept.fr.

## Affichage « Flux » et temps de chargement (28/12/2026, après la 1.1 Android)

**Affichage** (`VignetteVideo.tsx`, réglage `affichage`) : « Flux » par défaut depuis la 1.3.0, ou « Affichage liste » ;
« Flux » montre l'image sur toute la largeur avec avatar, titre et date dessous. Un seul composant pour les deux :
accessibilité, glissement et actions restent communs.

- **Miniatures** : celle du flux RSS YouTube fait 480 points, floue en grand. On demande
  `hq720.jpg` (`miniatureLarge`), absente des vieilles vidéos (404) : `ImageSure` revient alors à
  l'ordinaire. Dailymotion reste en 360 : son adresse est signée, `/x720` répond 404.
- **Shorts** : image verticale montrée entière (`entiere`) ; rognée au format large, elle perdait
  les deux tiers.
- **Marque-page** : voisin de la zone d'ouverture, jamais dedans. Une cale transparente de la
  forme de l'image le place à hauteur du titre.
- La liste est recréée au changement d'affichage (`key`) : les hauteurs mesurées ne valent plus.

**Ce qui ralentissait l'ouverture**, trouvé à la relecture :

- Rien ne s'affichait avant la toute dernière chaîne. Les 40 chaînes actives le plus récemment
  (`chainesActives`) partent désormais pendant la lecture des abonnements, et s'affichent en
  premier. Leurs durées sont demandées avant l'affichage, sinon les Shorts traverseraient le
  flux. Coût : au pire une unité de quota de plus par ouverture.
- YouTube et les autres plateformes se relevaient l'un après l'autre : en parallèle maintenant.
- L'avancement, que rien n'affichait, redessinait tous les écrans à chaque chaîne relevée. Retiré.
- Les écritures en base allaient une ligne par requête : 50 à la fois (`insererParLots`).
- L'analyse des flux bloque l'interface ; les descriptions, deux tiers du texte, sont ôtées avant.
  Mesuré sur PC sans compilation à la volée, comme Hermes : 12 ms par chaîne, puis 7,5.
- Une relecture de la base redessinait toutes les vignettes : `reprendre` garde les objets
  inchangés et chaque ligne est mémorisée. Sa date est passée à part, pour rester juste.
- iOS redemandait chaque miniature, leurs adresses expirant en deux heures : `force-cache`.
- Les requêtes YouTube n'avaient aucun délai limite ; une seule chaîne muette pouvait bloquer
  l'actualisation. Elles passent par `charger`, comme les autres sources (15 s).

Essayé le 28/12/2026 sur émulateur Android 17, base de démonstration : les deux affichages, tous
les onglets, ouverture, marque-page, glissement, image de secours, réglage conservé au redémarrage.
Pas encore essayé : iPhone (`Captures.swift` couvre le nouvel affichage), et le relevé par vagues
avec un vrai compte Google, couvert par `sync.test.ts` seulement. Le gain n'est donc pas chronométré.

## Fin de vidéo : retour à la liste (1.1)

À l'état « terminé », l'écran se ferme, que le lancement direct soit actif ou non. Le
signal n'est pris en compte que si la lecture a réellement commencé, et une seule fois.
Conséquence sur YouTube : l'écran de recommandations de fin n'apparaît
plus ; le lecteur lui-même n'est pas modifié, c'est l'écran qui se ferme.

## Accessibilité : VoiceOver et TalkBack (1.1, 24/12/2026)

Outils communs dans `src/accessibilite.tsx`. Règles à tenir pour tout nouvel écran :

- **Jamais un bouton dans un bouton** : VoiceOver n'atteint pas le second. Dans les listes,
  la zone d'ouverture et les icônes sont voisines.
- Tout geste a son équivalent : le glissement « vue » est une action d'accessibilité.
- Tout bouton a un rôle et un libellé ; les icônes seules et les onglets n'en ont aucun par
  défaut (`tabBarAccessibilityLabel`).
- Erreurs par le composant `Erreur`, autres changements par `annoncer`.
- Lecteur d'écran actif : pas de plein écran automatique, il cacherait titre et actions.
- Fenêtres modales : bouton « Fermer » sur iOS, qui n'en propose aucun.

Essayé avec TalkBack sur émulateur (parcours, actions, liaison d'un compte, lecture Vimeo).
Sur simulateur iPhone, l'audit
d'accessibilité d'Apple et les libellés lus par VoiceOver sont relevés par le workflow
« Captures iPhone ». VoiceOver reste à essayer à l'oreille sur un vrai iPhone. À l'intérieur des lecteurs intégrés, l'accessibilité
dépend de chaque plateforme.

## Détection des Shorts — mesurée, pas devinée

L'API ne donne **aucun indicateur** distinguant un Short d'une vidéo courte. La
première version se fiait à la seule durée. La sonde a montré que cela masquait
**47 % du flux** : beaucoup de chaînes suivies (France TV, Le Monde) publient des
brèves horizontales de une à trois minutes qui ne sont pas des Shorts.

Deuxième signal trouvé : **le format**. `videos.list` avec `part=player` renvoie le
code d'intégration de la vidéo, dont les dimensions reflètent le rapport
largeur/hauteur — à condition de passer `maxHeight`, sans quoi l'iframe sort
toujours en 480×270 et l'information est perdue. Le quota se comptant **par requête
et non par partie**, ce signal ne coûte rien : même appel, même unité.

Étalonnage sur 120 vidéos réparties sur 161 chaînes réelles (`npm run sonde:shorts`),
contre une vérité terrain : `youtube.com/shorts/<id>` répond 200 pour un Short et
303 vers `/watch` sinon.

| Règle | Justesse | Masquées à tort | Shorts ratés |
| --- | --- | --- | --- |
| durée ≤ 180 s | 87,5 % | **15** | 0 |
| durée ≤ 60 s | 68,3 % | 7 | 31 |
| rapport < 1.00 seul | 95,8 % | 2 | 3 |
| rapport < 1.00 ET ≤ 180 s | 97,5 % | 0 | 3 |
| rapport < 1.00 ET ≤ 60 s | 73,3 % | 0 | 32 |
| **rapport ≤ 1.00 ET ≤ 180 s** | **100 %** | **0** | **0** |
| rapport ≤ 1.05 ET ≤ 180 s | 100 % | 0 | 0 |

Retenu : `classerShort()` dans `src/format.ts`. Les deux erreurs ne se valent pas —
un Short qui passe est une nuisance, une brève masquée est une information perdue,
donc on optimise d'abord les « masquées à tort ». En cas de doute (durée ou format
inconnus), la fonction renvoie `null` et **la vidéo reste visible**.

Le passage de `<` à `<=` vient des trois seuls désaccords restants : des Shorts
**carrés**, de rapport exactement 1.00. D'où `SEUIL_RAPPORT = 1` avec comparaison
large, qui atteint 100 % sur l'échantillon.

Tolérance à 1.05 écartée : elle donne le même résultat (aucune vidéo observée entre
1.00 et 1.05), donc elle n'apporte rien et élargit inutilement le risque de masquer
une vidéo presque carrée.

Ces chiffres valent pour les 161 chaînes suivies en novembre 2026. Si le flux change
beaucoup, `npm run sonde:shorts` refait la mesure en une minute.

**Piège de l'étalonnage** : sans en-têtes de navigateur ni cookie `CONSENT=YES+1`,
`youtube.com/shorts/<id>` renvoie 302 vers `consent.youtube.com` pour *toutes* les
vidéos. La première mesure annonçait ainsi « 0 Short réel » sur un échantillon qui en
contenait 40. `tools/diag-shorts.mjs` sert à revérifier ce comportement s'il change.

Piste écartée pour l'application : cette vérification HTTP par vidéo. Fiable, mais
une requête par vidéo, et rien ne garantit la stabilité du comportement. Elle reste
l'étalon des sondes.

## Conservation des données : 30 jours

Les règles de l'API imposent une durée de conservation limitée (30 jours en général)
pour les données issues de YouTube. D'où la séparation stricte, dans SQLite :

- `chaines`, `videos` → **cache YouTube**, purgé au-delà de 30 jours (`purgerCache`) ;
- `etats` (vue / enregistrée) → **nos données**, conservées sans limite.

Depuis la 1.1, la même règle s'applique aux autres plateformes, pour n'en avoir qu'une.

Une vidéo enregistrée dans « À regarder » échappe à la purge tant qu'elle y est, et
ses métadonnées sont rafraîchies à chaque synchronisation. L'historique, lui, survit
même quand le cache de la vidéo disparaît : il ne contient qu'un identifiant et une
date, et c'est voulu.

## Authentification

OAuth 2.0 + PKCE, client iOS sans secret, depuis l'appareil. Jeton de
rafraîchissement dans le Trousseau iOS (`expo-secure-store`,
`WHEN_UNLOCKED_THIS_DEVICE_ONLY`) ; jeton d'accès en mémoire seulement.

Pièges rencontrés :

- Google exige comme URL de retour l'**identifiant client inversé**. `app.config.js`
  le calcule depuis `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` et l'écrit dans
  `CFBundleURLTypes` : une seule valeur à gérer.
- `access_type=offline` + `prompt=consent` sont nécessaires pour récupérer un jeton
  de rafraîchissement. Sans eux, reconnexion toutes les heures.
- **Expo Go ne convient pas** : son URL de retour est refusée par Google. Il faut un
  build de développement EAS dès la phase 1.
- Écran de consentement en mode « Test » : jeton de rafraîchissement expirant au bout
  de 7 jours. **Réglé le 17/11/2026** : l'application est publiée en Production, la
  session tient donc dans la durée. La vérification Google du champ sensible
  `youtube.readonly` reste à obtenir (voir `docs/app-store.md`).

## Lecteur

Pour YouTube : IFrame Player API dans une `WebView` (WKWebView sur iOS), page HTML locale. Le lecteur
officiel est conservé : commandes, publicités et recommandations de fin restent en
place. On écoute `onStateChange` pour marquer la vidéo comme vue dès la lecture.

Quatre pièges, tous découverts sur l'appareil et tous coûteux :

1. **L'origine ne doit surtout pas être `youtube.com`.** Servie avec
   `baseUrl: https://www.youtube.com`, la page du lecteur se retrouve sur la même
   origine que l'intégration qu'elle contient, ce qui autorise celle-ci à rediriger
   la WebView entière vers `m.youtube.com`. Symptômes : erreur « 152-4 », titre du
   site mobile visible sous la vidéo, cadrage coupé, et une lecture qui se produit
   en réalité sur le site mobile. On sert donc depuis `https://dahu-concept.fr`,
   valeur reprise dans le paramètre `origin` du lecteur.
2. **L'iframe doit être forcée à 100 %** en CSS : l'API la crée en 640×390, elle
   déborde alors du cadre.
3. **La navigation hors du lecteur est interdite** (`onShouldStartLoadWithRequest`) :
   sans cela, un lien du lecteur emmène la WebView sur le site mobile. Les liens
   partent dans l'application YouTube ou Safari.
4. **Les sous-titres** : `cc_load_policy: 0` ne suffit pas quand le compte YouTube
   les impose. Il faut `unloadModule('captions')` à l'événement `onReady`.

Le son est rétabli (`unMute`) au passage en lecture : iOS n'autorise un démarrage
automatique qu'en sourdine.

### Plein écran

Celui de YouTube repose sur l'API de plein écran du navigateur, que WKWebView refuse
à une page embarquée : le bouton ne faisait rien. Il est donc masqué (`fs: 0`) —
offrir deux commandes dont une inopérante donne l'impression que l'application est
cassée — et remplacé par le nôtre, qui agrandit le cadre et le **pivote d'un quart de
tour** pour une vraie image en paysage. Faire tourner l'appareil demanderait
`expo-screen-orientation`, donc un module natif et un nouveau build. Un Short n'est
pas pivoté : il est déjà vertical.

Attention au cadre d'un Short : un `aspectRatio` 9/16 combiné à un `maxHeight` perd
ses proportions dès que le plafond s'applique, et la vidéo se retrouve réduite et
collée à gauche. La hauteur est calculée d'abord, la largeur en découle, et le cadre
est centré.

### Piège : « Lancer directement » ne marchait pas sur iOS

Constaté le 08/12/2026 sur le premier build TestFlight. Le réglage était actif, mais
appuyer sur une vidéo laissait l'écran intermédiaire affiché au lieu de passer en
lecture plein écran. Sur Android le même code fonctionnait.

Deux causes cumulées, dans la page du lecteur :

1. `playerVars.autoplay: 1` est **ignoré par WKWebView**. Le démarrage doit être
   demandé à l'API, par `playVideo()` dans `onReady`. Sans effet si la lecture a déjà
   commencé, donc le correctif ne change rien sur Android.
2. iOS n'autorise un démarrage sans geste de l'utilisateur **qu'en sourdine**. Le
   lecteur partait avec le son, donc la lecture ne partait pas du tout. `onStateChange`
   contenait déjà le `unMute()` qui rétablit le son à la première image, mais rien ne
   mettait le lecteur en sourdine au départ : la moitié de la séquence manquait.
   `mute: 1` est désormais posé en même temps qu'`autoplay`.

À retenir : le plein écran n'est pas déclenché par le réglage lui-même, mais par
l'état `1` (lecture en cours) remonté par le lecteur. Tout ce qui empêche la lecture
de démarrer empêche donc aussi le plein écran, et le symptôme visible est un écran
intermédiaire qui « reste », pas une erreur de lecture.

## Android

Ajouté le 20/11/2026. Le code est resté commun aux deux plateformes ; seules quatre
choses diffèrent réellement, et aucune n'est un détail.

**Le client OAuth.** Google lie un client Android au couple nom de paquet + empreinte
SHA-1 du certificat de signature, là où un client iOS est lié à l'identifiant de
bundle. Ce sont donc deux clients distincts, et `auth.ts` choisit selon
`Platform.OS`. L'URL de retour diffère aussi : identifiant client inversé sur iOS,
nom de paquet sur Android. D'où `scheme: ['monflux', 'fr.dahuconcept.monflux']` dans
la configuration, qui enregistre le second schéma sans écrire de filtre d'intention.

**Conséquence peu intuitive** : la même application porte trois signatures selon sa
provenance — clé EAS pour un APK installé à la main, clé de Google pour le Play Store
(Play App Signing), clé de F-Droid le cas échéant. Il faut **un client OAuth par
empreinte**. C'est la cause classique du « ça marchait en test, plus depuis le
magasin ». Détaillé dans `docs/play-store.md`.

**Le bouton retour matériel**, qui n'existe pas sur iPhone. En plein écran il réduit
au lieu de quitter l'écran, via `BackHandler`. Sans cela, le geste de retour fait
sortir brutalement de la vidéo.

**Les marges système.** Android dessine désormais sous la barre de navigation : la
barre d'onglets ajoute `insets.bottom` à sa hauteur, sinon les icônes passent derrière
la barre de gestes.

**L'icône adaptative.** Android recompose la forme lui-même à partir d'un avant-plan
et d'un arrière-plan, et rogne une zone de sécurité circulaire de 66 %. Le motif est
donc dessiné avec une marge de 28 %, sans quoi il serait amputé sur les lanceurs
ronds. Une variante monochrome sert aux thèmes dynamiques d'Android 13 et suivants.
Le tout est produit par `_generateur-monflux.py android`.

**Le mécanisme de connexion lui-même**, découvert le 21/11 en testant sur appareil.
L'application s'appuie sur `expo-auth-session`, qui ouvre le navigateur et revient par
un schéma d'URI personnalisé (`fr.dahuconcept.monflux:/oauthredirect`). Google répond
`Erreur 400 : invalid_request — Custom URI scheme is not enabled for your Android
client`.

Ce n'est pas un réglage oublié. Google juge ce mécanisme vulnérable à l'usurpation
d'application : il était désactivé par défaut sur les clients Android, et l'option
« Enable custom URI scheme » a depuis **disparu de la console**. Leur documentation est
explicite : « Custom URI schemes are no longer supported on Android and Chrome apps ».
Vérifié dans les deux interfaces de la console, l'ancienne redirigeant vers la nouvelle.

**Conséquence** : le flux par navigateur qui fonctionne sur iOS ne peut pas fonctionner
sur Android, et aucune configuration ne le rendra possible. Android doit passer par le
SDK natif Google Sign-In, qui s'authentifie via le client Android (nom de paquet +
empreinte SHA-1) sans jamais utiliser d'URL de retour. Les trois clients Android créés
restent donc nécessaires — c'est exactement ce que ce SDK consomme.

iOS n'est pas touché : les schémas personnalisés y restent la norme.

**Le thème sombre et l'écran de démarrage**, deux défauts qu'aucun test ne révèle et
qu'un appareil aurait montrés trop tard. Générer le projet natif avec
`npx expo prebuild --platform android --no-install --clean`, puis lire les fichiers
produits, les a fait apparaître tous les deux :

- `userInterfaceStyle` est ignoré sans `expo-system-ui` — `prebuild` l'écrit en clair
  dans sa sortie. Le réglage est par ailleurs passé de `automatic` à `dark` :
  l'interface est sombre en dur dans `src/theme.ts`, et annoncer `automatic` laissait
  le système composer des éléments natifs clairs par-dessus une application sombre ;
- depuis le SDK 51, la clé `splash` de la configuration n'a plus d'effet sur Android.
  `android/app/src/main/res/values/colors.xml` portait donc toujours
  `splashscreen_background` à `#FFFFFF` : l'application s'ouvrait sur un flash blanc
  avant son premier rendu. L'écran de démarrage se configure par le greffon
  `expo-splash-screen`, déclaré dans `plugins`.

Le dossier `android/` est supprimé après chaque vérification : le projet reste géré
par la configuration, pas par des fichiers natifs committés. Attention, `prebuild`
réécrit aussi les scripts de `package.json` en `expo run:*` — les remettre à la main
plutôt que par `git checkout`, qui emporterait au passage les dépendances ajoutées.

### Piège : un greffon de configuration s'exécute aussi sur EAS

`plugins/cmake-version.js` impose CMake 3.31.6 pour contourner la limite des chemins
longs de Windows. Son commentaire affirmait qu'il était « sans effet sur les builds
EAS » — c'était faux, et jamais vérifié : le greffon écrivait la contrainte dans
`build.gradle` sans condition, et le build EAS du 07/12/2026 a échoué sur
`[CXX1300] CMake '3.31.6' was not found in SDK, PATH, or by cmake.dir property`,
les serveurs EAS tournant sous Linux sans cette version.

Un greffon de configuration tourne partout où `prebuild` tourne, machine locale **et**
serveur de build. Un contournement propre à un système doit donc tester
`process.platform`. `__tests__/plugins.test.ts` vérifie désormais les deux branches
pour les deux greffons, ce qui aurait évité de perdre un build.

`plugins/cle-debug.js` est hors de cause : il ne touche que la signature de debug,
inutilisée par un build de release.

## Risques ouverts

1. **Règles développeur YouTube.** Instruit en détail dans `docs/regles-youtube.md`.
   Trois points d'exposition, et le choix hybride n'en est pas la parade : il en est le
   premier. État au 24/11/2026 :
   - *Modifications du lecteur* — **corrigé.** `unloadModule('captions')` retiré le
     21/11 : il supprimait la possibilité même d'activer les sous-titres. `fs: 0` est
     conservé et défendable, les autres paramètres sont documentés par Google.
   - *Fusion API / RSS* — **atténué.** Le guide interdit de fusionner des données API
     avec d'autres données et exige, quand elles sont présentées côte à côte, que la
     différence soit claire pour l'utilisateur. Le nom de la plateforme figure sur les
     vignettes hors YouTube et sur l'écran de lecture ; la phrase des réglages a été
     retirée le 26/12/2026. Une lecture stricte viserait la fusion elle-même :
     la question est posée franchement dans la demande d'audit.
   - *Valeur indépendante* — **ouvert.** L'argument de vente est surtout soustractif.
     C'est une question de produit, tranchée par un examinateur et non par une règle.

   Sanctions prévues : jusqu'à la fermeture du compte Google associé, la sanction
   réaliste pour un service non commercial étant la réduction ou la révocation du
   quota. Sans conséquence pour un usage personnel. La demande d'*API Compliance Audit*
   est rédigée et prête dans `docs/demande-audit-youtube.md` ; attention, cette voie
   n'est pas neutre — un audit peut échouer, et le formulaire n'a pas de file pour qui
   vient seulement poser la question.
2. **Nom et marque.** « YouTube » ne peut pas figurer dans le nom de l'application
   ni dans son icône. D'où « Mon Flux ».
3. **Compte Apple Developer** obligatoire pour installer sur l'iPhone (99 €/an).
4. **Dépendance à Google** : forte et non contournable, par construction.

## Tests

`npm run verifier` = `tsc --noEmit`, puis `eslint .`, puis `jest`. 165 tests répartis sur
les endroits où une erreur serait silencieuse et coûteuse :

- `__tests__/rss.test.ts` — analyse du flux Atom, y compris le piège du `entry` unique
  (fast-xml-parser renvoie alors un objet et non un tableau), la miniature absente et
  le flux cassé ;
- `__tests__/format.test.ts` — durées ISO 8601, distinction `null` (pas encore su) /
  `0` (vidéo supprimée), seuil des Shorts, dates relatives ;
- `__tests__/youtube.test.ts` — le réessai unique sur 401 et sa garde contre la boucle
  infinie, `quotaExceeded` distingué d'une panne ordinaire, la pagination des
  abonnements et son garde-fou, les vidéos disparues marquées à 0 ;
- `__tests__/sync.test.ts` — une chaîne suivie entre deux ouvertures apparaît dès la
  suivante, le quota atteint n'arrête pas les flux gratuits, et surtout **une réponse vide n'écrase jamais les chaînes connues**,
  ce qui protège les abonnements d'un incident réseau ;
- `__tests__/vignettes.test.ts` — une vidéo inchangée garde son objet, une vidéo modifiée non ;
- `__tests__/liens.test.ts`, `sources.test.ts` — reconnaissance des adresses, analyse des
  réponses réelles de chaque service, messages d'échec ;
- `__tests__/lecteurs.test.ts` — syntaxe des scripts servis à la WebView, où une faute
  serait muette sur l'appareil ;
- `__tests__/db.test.ts` — la migration depuis la 1.0, les combinaisons de filtres du flux et la purge à 30 jours.

### SQLite est testé sur le vrai moteur

`__tests__/outils/sqlite-memoire.ts` branche `expo-sqlite` sur `node:sqlite`, la base
SQLite embarquée dans Node. Le moteur est donc le vrai et les requêtes de `src/db.ts`
sont réellement exécutées, dialecte compris. Un simulacre de base aurait laissé passer
une faute de SQL sans broncher — c'est précisément ce qu'on voulait éviter sur la purge,
qui est une obligation des règles de l'API.

`__tests__/outils/node-sqlite.d.ts` déclare la seule part de `node:sqlite` utilisée.
Préféré à `@types/node`, qui ferait entrer les globales de Node dans le typage de
l'application, où elles n'ont rien à faire.

Comme `src/db.ts` garde sa connexion dans une variable de module, chaque test appelle
`jest.resetModules()` pour repartir d'une base vierge.

L'interface n'est pas testée : il faudrait un rendu React Native complet pour un
bénéfice faible comparé au coût.

### Linter

`eslint.config.js`, sur `eslint-config-expo`. Deux faux positifs sont désactivés avec
leur motif écrit sur place (ordre des imports et `require` dans les tests, tous deux
imposés par le fonctionnement de Jest) ; les dossiers produits par une commande
(`android/`, `ios/`, `.expo/`) sont ignorés, et `tools/` reçoit les globales Node.

Sa mise en place a révélé deux défauts réels, corrigés :

- `VignetteGlissante.tsx` construisait `new Animated.Value(0)` à chaque rendu dans un
  `useRef` ; passé en `useMemo`, l'objet n'est créé qu'une fois et React n'a plus à
  traverser une référence pendant le rendu ;
- `ListeVideos.tsx` lisait la base sans garde d'abandon : en changeant de filtre
  rapidement, une requête lancée plus tôt mais revenue plus tard réécrivait la liste
  avec le résultat de l'ancien filtre. L'effet porte désormais un drapeau d'abandon.

## Icônes

`node tools/icones.mjs` régénère `assets/` : trois barres blanches sur le rouge
`#E0564B`, icône adaptative Android et icône de la fiche Play comprises. Encodeur PNG écrit à la main (zlib seul), donc aucune dépendance de build
et aucun binaire à committer sans savoir d'où il vient. Aucun élément de marque
YouTube : interdit sur l'icône d'une application tierce.

## État au 20/11/2026

**Validation Google accordée le 20/11.** Le niveau d'accès `youtube.readonly` est
approuvé pour le projet `monflux-515013`. L'écran de consentement est en production,
type externe : le plafond de 100 utilisateurs ne s'applique pas à un niveau d'accès
sensible approuvé, et les jetons de rafraîchissement n'expirent plus à sept jours.
C'est ce qui débloque les deux magasins.

**iOS — fonctionnel sur appareil, prêt à soumettre.** L'application tourne sur
l'iPhone : connexion, synchronisation, lecteur, plein écran, Shorts, gestes de
balayage. Les visuels de magasin et les champs App Store Connect sont prêts, et plus
rien ne retient l'examen d'Apple. Détails dans `docs/verification-google.md` et
`docs/app-store.md`.

**Android — fonctionnel sur appareil depuis le 21/11.** Connexion Google, obtention du
jeton et appel à l'API YouTube vérifiés de bout en bout sur un Nokia 2.4 sous
Android 12, depuis un build compilé en local. Le compte d'essai n'était pas un
utilisateur de test, ce qui confirme au passage que la validation Google est active en
production. Son compte n'ayant aucun abonnement, c'est l'état vide qui s'affiche, et il
s'affiche correctement.

Reste deux points, dont un seul est technique :

1. **Rien n'a encore été construit par EAS avec cette authentification**, les crédits
   du mois étant épuisés jusqu'au 01/12. Les deux AAB déjà produits sont antérieurs au
   SDK natif : ils servent à fixer la clé de signature du Play Store, pas à être
   publiés. Il faudra aussi un client OAuth Android par clé de signature — celui de la
   clé EAS existe, celui de la clé de Google attend l'envoi d'un AAB. Suite des
   opérations dans `docs/play-store.md`.
2. **F-Droid suppose d'ouvrir le code** sous licence libre, dépôt public et
   compilation depuis les sources. Décision du propriétaire, pas une question
   technique. Recommandation documentée dans `docs/f-droid.md` : ne pas viser le dépôt
   officiel, et envisager IzzyOnDroid ou un APK auto-hébergé.

## État des essais de la 1.1 (23/12/2026)

Validé sur émulateur Android 17, build release : migration de la base 1.0, ajout de chaque
source, lecture avec le son puis retour à la liste pour YouTube,
TikTok, Vimeo, PeerTube et RSS, profil TikTok, retrait d'une chaîne,
réglages, « Tout effacer ». Pour les vidéos longues, la fin a été atteinte en avançant la lecture.

Pas encore essayé : iOS (premier essai par TestFlight), et la connexion Google sur ce build.

Comptes Dailymotion et Vimeo liés sur émulateur avec des comptes publics réels. PeerTube :
mauvais mot de passe refusé par une vraie instance ; la connexion réussie n'est couverte que
par des tests, faute de compte.

Trois pièges trouvés à ces essais :

- **Vimeo, image noire à 00:00** : certaines vidéos sont chiffrées (Widevine). Android
  exige `allowsProtectedMedia` sur la WebView, sinon le lecteur attend sans rien signaler.
- **PeerTube muet** : `setVolume` ne rend pas le son à une vidéo démarrée en sourdine. Ce
  lecteur démarre donc avec le son ; là où le système le refuse, il faut toucher lecture.
- **Profil TikTok inerte** : sa version mobile tente d'ouvrir l'application TikTok. La
  WebView se présente en navigateur de bureau, où chaque vidéo est un vrai lien.

### Dailymotion dans l'app, Mastodon, Bluesky, Internet Archive (24/12/2026)

Essayé sur émulateur Android 17, build release. Dailymotion : page affichée au bon format,
marquage « vue » dès la lecture, retour à la liste à la fin. Mastodon et Bluesky : ajout par
nom, lecture, retour à la liste. Internet Archive : ajout et lecture, fin non atteinte (films
longs, même page de lecture que les deux autres).

Essayé aussi sur simulateur iPhone 17 (25/12/2026, `tools/captures/Lectures.swift`, lancé par
le workflow « Captures iPhone ») : ajout par nom et par lien, lecture, marquage « vue » et
retour à la liste pour les quatre. Aucun essai sur un vrai téléphone.

- **Dailymotion, page trois fois trop large** : `aspectRatio: undefined` n'annule pas le
  16/9 posé par un style précédent. Le cadre de la page a donc son propre style.
- **Bluesky, image brouillée sur l'émulateur** : le même flux est net dans Chrome sur PC, et
  le décodeur en cause est celui de l'émulateur (`c2.goldfish.h264.decoder`). À confirmer sur
  un vrai téléphone avant la sortie de la 1.1. Image nette sur le simulateur iPhone, où le
  démarrage a pris une vingtaine de secondes : à surveiller aussi.
- **Vidéos verticales hors plein écran, trois fois trop larges** : même cause que Dailymotion,
  le 16/9 s'ajoutait au cadre vertical. Un seul cadre s'applique désormais à la fois.
- **Saisie automatisée sur iOS** : tapée d'un bloc, elle perd des lettres ; le test tape
  lettre à lettre.

`android/` est ignoré par Git et date de la 1.0 : relancer `npx expo prebuild -p android`
avant de produire l'AAB de la 1.1, sinon il portera le numéro 1.0.0.

## Page de confidentialité

Source : `docs/confidentialite.html`. En ligne : page WordPress 13927 de dahu-concept.fr
(blocs Gutenberg), à mettre à jour à la main après chaque modification du fichier.

Piège : le jeton Google n'est conservé que sur iPhone. Sur Android, Google Play services
détient la session (`src/auth.ts`). Le jeton PeerTube est stocké sur les deux systèmes.
