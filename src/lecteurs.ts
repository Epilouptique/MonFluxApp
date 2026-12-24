// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Pages servies à la WebView du lecteur : une par plateforme, toujours le lecteur officiel
// de celle-ci. Chacune traduit les événements de son lecteur dans le même vocabulaire :
//   { type: 'etat', etat: 1 } lecture en cours · { type: 'etat', etat: 0 } vidéo terminée
//   { type: 'erreur', code }  code YouTube, ou texte destiné à l'utilisateur

import type { Video } from './types';

/**
 * Origine depuis laquelle la page du lecteur est servie. Surtout PAS youtube.com :
 * l'intégration se retrouverait sur la même origine que la page qui la contient, ce
 * qui lui permet de rediriger la WebView entière vers m.youtube.com. Symptômes
 * observés : erreur « 152-4 », titre de la page mobile visible, cadrage coupé.
 * N'importe quelle autre origine https convient, comme pour n'importe quel site.
 */
export const ORIGINE = 'https://dahu-concept.fr';

/** Une chaîne insérée dans un <script> ne doit jamais pouvoir le refermer. */
const js = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c');

const page = (corps: string): string => `<!DOCTYPE html><html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>
  html,body{margin:0;background:#000;height:100%;overflow:hidden}
  #l{width:100%;height:100%}
  /* Les API créent souvent l'iframe à une taille par défaut (640x390 pour YouTube) :
     sans cette règle, le lecteur déborde du cadre et apparaît coupé. */
  iframe,video{width:100%!important;height:100%!important;border:0;display:block}
</style>
</head><body>
<script>
  function post(m){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  function etat(n){ post({ type: 'etat', etat: n }); }
  function erreur(t){ post({ type: 'erreur', code: t }); }
</script>
${corps}
</body></html>`;

const cadre = (src: string): string =>
  `<iframe id="l" title="Lecteur vidéo" src="${src.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;

const avecParametres = (url: string, parametres: string): string =>
  `${url}${url.includes('?') ? '&' : '?'}${parametres}`;

function pageYoutube(videoId: string, lectureAuto: boolean): string {
  return page(`<div id="l"></div>
<script src="https://www.youtube.com/iframe_api"></script>
<script>
  function onYouTubeIframeAPIReady(){
    new YT.Player('l', {
      videoId: ${JSON.stringify(videoId)},
      width: '100%',
      height: '100%',
      playerVars: {
        autoplay: ${lectureAuto ? 1 : 0},
        // iOS refuse tout démarrage automatique avec son, quel que soit le réglage de
        // la WebView : la lecture ne part pas du tout et l'état « 1 » n'arrive jamais,
        // donc le passage en plein écran non plus. On démarre donc en sourdine, seul
        // cas autorisé, et onStateChange rétablit le son dès la première image.
        mute: ${lectureAuto ? 1 : 0},
        playsinline: 1,
        modestbranding: 1,
        rel: 0,
        // Doit correspondre à l'origine réelle de la page, sans quoi l'API refuse de
        // dialoguer avec l'intégration.
        origin: ${JSON.stringify(ORIGINE)},
        enablejsapi: 1,
        // 0 = ne pas activer les sous-titres par défaut. Paramètre officiel du lecteur.
        // Il ne l'emporte pas sur une préférence de compte qui force les sous-titres :
        // dans ce cas, c'est le réglage YouTube de l'utilisateur qu'il faut changer, pas
        // à l'application de supprimer la fonction pour tout le monde (voir onReady).
        cc_load_policy: 0,
        hl: 'fr',
        // Bouton de plein écran de YouTube masqué : il s'appuie sur l'API de plein
        // écran du navigateur, que WKWebView refuse à une page embarquée. Le laisser
        // visible donnerait deux commandes dont une inopérante, qui se contrediraient.
        fs: 0
      },
      events: {
        onReady: function(e){
          // Le module de sous-titres était déchargé ici, pour passer outre une
          // préférence de compte qui les active systématiquement. Retiré le 21/11/2026 :
          // les règles développeur de YouTube interdisent de modifier, ajouter ou
          // bloquer les fonctions de lecture standard, et décharger ce module retirait
          // à l'utilisateur la possibilité même d'activer les sous-titres. Le confort
          // d'un seul ne justifie pas de supprimer une fonction pour tous, et
          // cc_load_policy suffit dans le cas général. Voir docs/regles-youtube.md.
          post({ type: 'pret' });
          // Le paramètre « autoplay » de l'iframe est ignoré par WKWebView : le
          // démarrage doit être demandé explicitement à l'API, une fois le lecteur
          // prêt. Sans effet si la lecture a déjà commencé, donc inoffensif sur
          // Android, où autoplay suffisait.
          if (${lectureAuto ? 'true' : 'false'}) { try { e.target.playVideo(); } catch (x) {} }
        },
        onStateChange: function(e){
          // iOS n'autorise le démarrage automatique qu'en sourdine : on rétablit le
          // son dès que la lecture est réellement lancée.
          if (e.data === 1) {
            try { e.target.unMute(); e.target.setVolume(100); } catch (x) {}
          }
          post({ type: 'etat', etat: e.data });
        },
        onError: function(e){ post({ type: 'erreur', code: e.data }); }
      }
    });
  }
  window.onYouTubeIframeAPIReady = onYouTubeIframeAPIReady;
</script>`);
}

// Partout ci-dessous, même séquence que pour YouTube : iOS n'autorise un démarrage sans
// geste qu'en sourdine, on part donc muet et on rend le son à la première image.

function pageVimeo(lecture: string, lectureAuto: boolean): string {
  const src = avecParametres(lecture, `playsinline=1${lectureAuto ? '&autoplay=1&muted=1' : ''}`);
  return page(`${cadre(src)}
<script src="https://player.vimeo.com/api/player.js" onerror="erreur('Le lecteur Vimeo est injoignable.')"></script>
<script>
  if (window.Vimeo) {
    var p = new Vimeo.Player(document.getElementById('l')), son = ${!lectureAuto};
    p.on('playing', function(){
      if (!son) { son = true; p.setMuted(false).catch(function(){}); }
      etat(1);
    });
    p.on('ended', function(){ etat(0); });
    p.ready().catch(function(){ erreur('Le propriétaire de cette vidéo en interdit la lecture hors de Vimeo.'); });
  }
</script>`);
}

/**
 * PeerTube : protocole « jschannel » de son lecteur, parlé directement. La bibliothèque
 * officielle se charge depuis un CDN tiers ; la poignée de main tient en une réponse, et
 * éviter ce CDN évite d'y signaler chaque lecture.
 *
 * Seul lecteur à ne pas démarrer en sourdine : son API règle le volume mais ne sait pas
 * rendre le son à une vidéo coupée, qui resterait donc muette. Là où le système refuse un
 * démarrage avec son, il suffit d'appuyer sur lecture.
 */
function pagePeertube(lecture: string, lectureAuto: boolean): string {
  const hote = /^https:\/\/[^/]+/.exec(lecture)?.[0] ?? '';
  const src = avecParametres(
    lecture,
    `api=1&playsinline=1${lectureAuto ? '&autoplay=1' : ''}`,
  );
  return page(`<script>
  function envoyer(m){ document.getElementById('l').contentWindow.postMessage(JSON.stringify(m), ${js(hote)}); }
  window.addEventListener('message', function(e){
    if (e.origin !== ${js(hote)} || typeof e.data !== 'string') return;
    var m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.method === 'peertube::__ready' && m.params && m.params.type !== 'publish-reply') {
      envoyer({ method: 'peertube::__ready', params: { type: 'publish-reply', publish: [] } });
    }
    if (m.method === 'peertube::playbackStatusChange') {
      if (m.params === 'playing') etat(1);
      if (m.params === 'ended') etat(0);
    }
  });
</script>
${cadre(src)}`);
}

function pageTiktok(videoId: string, lectureAuto: boolean): string {
  const src = `https://www.tiktok.com/player/v1/${encodeURIComponent(videoId)}?rel=0&loop=0&description=1&music_info=1&autoplay=${lectureAuto ? 1 : 0}`;
  return page(`<script>
  var son = ${!lectureAuto};
  function envoyer(type){ document.getElementById('l').contentWindow.postMessage({ type: type, 'x-tiktok-player': true }, 'https://www.tiktok.com'); }
  window.addEventListener('message', function(e){
    var m = e.data;
    if (e.origin !== 'https://www.tiktok.com' || !m || !m['x-tiktok-player']) return;
    if (m.type === 'onPlayerReady' && ${lectureAuto}) { envoyer('mute'); envoyer('play'); }
    if (m.type === 'onStateChange') {
      if (m.value === 1 && !son) { son = true; envoyer('unMute'); }
      if (m.value === 1 || m.value === 0) etat(m.value);
    }
    // 3002 : démarrage automatique refusé. Il suffit d'appuyer sur lecture.
    if (m.type === 'onPlayerError' && m.value && m.value.errorCode !== 3002) {
      erreur('TikTok ne parvient pas à lire cette vidéo.');
    }
  });
</script>
${cadre(src)}`);
}

function pageFichier(lecture: string, miniature: string | null, lectureAuto: boolean): string {
  return page(`<video id="l" controls playsinline preload="metadata"></video>
<script>
  var v = document.getElementById('l'), son = ${!lectureAuto};
  v.addEventListener('playing', function(){
    if (!son) { son = true; v.muted = false; }
    etat(1);
  });
  v.addEventListener('ended', function(){ etat(0); });
  v.addEventListener('error', function(){ erreur('Ce fichier vidéo est illisible ou a été retiré.'); });
  ${miniature ? `v.poster = ${js(miniature)};` : ''}
  v.muted = ${lectureAuto};
  v.src = ${js(lecture)};
  if (${lectureAuto}) { var r = v.play(); if (r) r.catch(function(){}); }
</script>`);
}

/** Page du lecteur, ou null si la vidéo ne peut être lue que sur son site d'origine. */
export function pageLecteur(video: Video, lectureAuto: boolean): string | null {
  const id = video.id.slice(video.id.indexOf(':') + 1);
  switch (video.plateforme) {
    case 'youtube':
      return pageYoutube(video.id, lectureAuto);
    case 'dailymotion':
      // Son lecteur intégré est réservé à une offre payante : voir pageDuSite.
      return null;
    case 'tiktok':
      return pageTiktok(id, lectureAuto);
    case 'vimeo':
      return video.lecture ? pageVimeo(video.lecture, lectureAuto) : null;
    case 'peertube':
      return video.lecture ? pagePeertube(video.lecture, lectureAuto) : null;
    case 'mastodon':
    case 'bluesky':
    case 'archive':
    case 'rss':
      return video.lecture ? pageFichier(video.lecture, video.miniature, lectureAuto) : null;
    default:
      return null;
  }
}

/**
 * Page publique de la vidéo, à afficher telle quelle dans l'application quand la plateforme
 * n'offre pas de lecteur intégrable. Rien n'y est ajouté, masqué ni bloqué : ce serait
 * contraire aux conditions de Dailymotion (6.6 et 6.7).
 */
export function pageDuSite(video: Video): string | null {
  return video.plateforme === 'dailymotion' && /^https:\/\/www\.dailymotion\.com\//.test(video.url ?? '')
    ? video.url
    : null;
}

/** Navigation permise dans la page d'un site : la sienne. Le reste part au navigateur. */
export const resteSurLeSite = (url: string): boolean =>
  /^(about:|https:\/\/([a-z0-9-]+\.)*dailymotion\.com\/)/i.test(url);

/**
 * Le lecteur de Dailymotion annonce ses états à la page qui le contient. On se contente de
 * les écouter, pour marquer la vidéo comme vue et revenir à la liste avant que la suivante
 * ne s'enchaîne. « video_end » ne concerne que la vidéo, jamais la publicité qui la précède.
 * Si ces messages changent un jour, la lecture marche encore : seul le retour se perd.
 */
export const ECOUTE_DU_SITE = `(function(){
  function post(n){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'etat', etat: n })); }
  window.addEventListener('message', function(e){
    if (e.origin !== 'https://geo.dailymotion.com') return;
    var m = e.data;
    if (typeof m === 'string') { try { m = JSON.parse(m); } catch (x) { return; } }
    if (!m) return;
    if (m.event === 'playing') post(1);
    if (m.event === 'video_end') post(0);
  });
})(); true;`;

/** Vrai si la vidéo ne se lit que sur son site : autant l'y ouvrir dès l'appui. */
export function seulementAilleurs(video: Video): boolean {
  return video.plateforme !== 'youtube' && pageLecteur(video, false) == null && pageDuSite(video) == null;
}

/** Page publique de la vidéo, pour le partage et l'ouverture hors de l'application. */
export function adressePublique(video: Video): string {
  if (video.plateforme === 'youtube') return `https://www.youtube.com/watch?v=${video.id}`;
  return video.url ?? video.lecture ?? ORIGINE;
}

/** Vertical ou carré : la vidéo occupe l'écran tel quel, sans quart de tour. */
export function estVerticale(video: Video): boolean {
  return video.rapport != null ? video.rapport <= 1 : video.estShort === 1;
}
