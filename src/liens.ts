// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Reconnaissance d'un lien collé par l'utilisateur. Module pur : aucune requête, donc
// entièrement testable. Quand l'adresse seule ne permet pas de trancher (une instance
// PeerTube, un site avec flux RSS), il le dit et c'est sources.ts qui va voir.

export type Lien =
  | { type: 'chaine'; plateforme: 'dailymotion' | 'tiktok'; ref: string }
  /** ref = chemin sur vimeo.com : « staff », « channels/staffpicks », « groups/motion ». */
  | { type: 'chaine'; plateforme: 'vimeo'; ref: string }
  | { type: 'video'; plateforme: 'dailymotion' | 'tiktok' | 'vimeo'; ref: string; url: string }
  /** Lien court (vm.tiktok.com…) : il faut suivre la redirection pour savoir. */
  | { type: 'court'; url: string }
  | { type: 'peertube'; hote: string; genre: 'c' | 'a' | 'w'; ref: string; url: string }
  /** « /@nom » et « /@nom/123 » : la forme de Mastodon, que d'autres sites emploient aussi. */
  | { type: 'mastodon'; hote: string; ref: string; statut: string | null; url: string }
  | { type: 'bluesky'; ref: string; rkey: string | null }
  | { type: 'archive'; ref: string }
  /** Ni l'un ni l'autre : flux RSS, ou page qui en annonce un. */
  | { type: 'page'; url: string }
  | { type: 'refus'; message: string };

const SANS_ACCES =
  'ne publie ni flux ni accès public à ses vidéos : aucune application ne peut les suivre proprement.';

/** Sites demandés souvent, et qui ne peuvent pas fonctionner : autant le dire tout de suite. */
const REFUS: [RegExp, string][] = [
  [
    /(^|\.)(youtube\.com|youtu\.be)$/,
    'Les chaînes YouTube viennent de ton compte : abonne-toi sur YouTube, puis actualise le flux.',
  ],
  [/(^|\.)twitch\.tv$/, 'Twitch n’est pas pris en charge pour l’instant.'],
  [/(^|\.)instagram\.com$/, `Instagram ${SANS_ACCES}`],
  [/(^|\.)(facebook\.com|fb\.watch)$/, `Facebook ${SANS_ACCES}`],
  [/(^|\.)(x\.com|twitter\.com)$/, `X ${SANS_ACCES}`],
  [/(^|\.)rumble\.com$/, `Rumble ${SANS_ACCES}`],
];

/** Pages de Dailymotion et de Vimeo qui ressemblent à un nom de chaîne sans en être un. */
const RESERVES_DM = new Set(['', 'video', 'playlist', 'search', 'feed', 'library', 'signin', 'legal', 'embed', 'partner', 'topic', 'about']);
const RESERVES_VIMEO = new Set(['', 'watch', 'search', 'categories', 'join', 'log_in', 'upgrade', 'help', 'blog', 'features', 'ondemand', 'showcase', 'album', 'manage', 'about', 'settings', 'event']);

function decouper(texte: string): { hote: string; segments: string[]; url: string } | null {
  const brut = texte.trim();
  // Les liens partagés arrivent souvent au milieu d'une phrase : on prend le premier.
  const trouve = /https?:\/\/[^\s<>"']+/i.exec(brut)?.[0] ?? (/\s/.test(brut) ? '' : brut);
  if (!trouve) return null;
  const complet = /^https?:\/\//i.test(trouve) ? trouve : `https://${trouve}`;
  const m = /^https?:\/\/([a-z0-9.-]+\.[a-z]{2,})(:\d+)?(\/[^?#]*)?(\?[^#]*)?/i.exec(complet);
  if (!m) return null;
  const segments = (m[3] ?? '')
    .split('/')
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  return {
    hote: m[1].toLowerCase(),
    segments,
    // Le HTTP en clair est refusé par iOS comme par Android : on tente toujours HTTPS.
    url: `https://${m[1].toLowerCase()}${m[2] ?? ''}${m[3] ?? '/'}${m[4] ?? ''}`,
  };
}

export function analyserLien(texte: string): Lien | null {
  const d = decouper(texte);
  if (!d) return null;
  const { hote, segments: s, url } = d;

  for (const [motif, message] of REFUS) if (motif.test(hote)) return { type: 'refus', message };

  if (hote === 'dai.ly' && s[0]) {
    return { type: 'video', plateforme: 'dailymotion', ref: s[0], url: `https://www.dailymotion.com/video/${s[0]}` };
  }
  if (/(^|\.)dailymotion\.com$/.test(hote)) {
    // Préfixe de langue facultatif : dailymotion.com/fr/france24.
    const p = s[0] && /^[a-z]{2}$/.test(s[0]) && s.length > 1 ? s.slice(1) : s;
    if (p[0] === 'video' && p[1]) {
      const id = p[1].split('_')[0];
      return { type: 'video', plateforme: 'dailymotion', ref: id, url: `https://www.dailymotion.com/video/${id}` };
    }
    const nom = p[0] === 'user' ? p[1] : p[0];
    if (nom && (p[0] === 'user' || !RESERVES_DM.has(nom))) {
      return { type: 'chaine', plateforme: 'dailymotion', ref: nom };
    }
    return { type: 'refus', message: 'Colle le lien d’une chaîne ou d’une vidéo Dailymotion.' };
  }

  if (hote === 'vm.tiktok.com' || hote === 'vt.tiktok.com') return { type: 'court', url };
  if (/(^|\.)tiktok\.com$/.test(hote)) {
    if (s[0] === 't' && s[1]) return { type: 'court', url };
    if (/^@[\w.]+$/.test(s[0] ?? '')) {
      if ((s[1] === 'video' || s[1] === 'photo') && /^\d+$/.test(s[2] ?? '')) {
        return { type: 'video', plateforme: 'tiktok', ref: s[2], url: `https://www.tiktok.com/${s[0]}/${s[1]}/${s[2]}` };
      }
      return { type: 'chaine', plateforme: 'tiktok', ref: s[0].slice(1).toLowerCase() };
    }
    return { type: 'refus', message: 'Colle le lien d’un compte ou d’une vidéo TikTok.' };
  }

  if (/(^|\.)vimeo\.com$/.test(hote)) {
    const id = s.find((x) => /^\d{5,}$/.test(x));
    // « /channels/12345 » est une chaîne au nom numérique, pas une vidéo.
    if (id && !((s[0] === 'channels' || s[0] === 'groups') && s[1] === id)) {
      // Une vidéo non répertoriée porte sa clé juste après son numéro.
      const cle = s[s.indexOf(id) + 1];
      const suffixe = cle && /^[0-9a-f]{8,}$/.test(cle) ? `/${cle}` : '';
      return { type: 'video', plateforme: 'vimeo', ref: id, url: `https://vimeo.com/${id}${suffixe}` };
    }
    if ((s[0] === 'channels' || s[0] === 'groups') && s[1]) {
      return { type: 'chaine', plateforme: 'vimeo', ref: `${s[0]}/${s[1]}` };
    }
    if (s[0] && !RESERVES_VIMEO.has(s[0])) return { type: 'chaine', plateforme: 'vimeo', ref: s[0] };
    return { type: 'refus', message: 'Colle le lien d’une chaîne ou d’une vidéo Vimeo.' };
  }

  if (hote === 'bsky.app') {
    if (s[0] === 'profile' && s[1]) {
      return { type: 'bluesky', ref: s[1], rkey: s[2] === 'post' && s[3] ? s[3] : null };
    }
    return { type: 'refus', message: 'Colle le lien d’un compte ou d’une vidéo Bluesky.' };
  }

  if (/^(www\.)?archive\.org$/.test(hote)) {
    if (['details', 'embed', 'download'].includes(s[0] ?? '') && /^[\w.-]+$/.test(s[1] ?? '')) {
      return { type: 'archive', ref: s[1] };
    }
    // « /services/collection-rss.php » et consorts restent de simples flux.
    if (s[0] !== 'services') {
      return { type: 'refus', message: 'Colle le lien d’une collection ou d’une vidéo Internet Archive.' };
    }
  }

  // PeerTube : n'importe quel nom de domaine, mais des chemins bien à lui.
  const pt = (genre: 'c' | 'a' | 'w', ref: string): Lien => ({ type: 'peertube', hote, genre, ref, url });
  if ((s[0] === 'c' || s[0] === 'video-channels') && s[1]) return pt('c', s[1]);
  if ((s[0] === 'a' || s[0] === 'accounts') && s[1]) return pt('a', s[1]);
  if (s[0] === 'w' && s[1] && s[1] !== 'p') return pt('w', s[1]);
  if (s[0] === 'videos' && (s[1] === 'watch' || s[1] === 'embed') && s[2]) return pt('w', s[2]);

  // Odysee publie un vrai flux RSS par chaîne, mais ne l'annonce pas dans ses pages.
  if (hote === 'odysee.com' && s[0]?.startsWith('@')) {
    return { type: 'page', url: `https://odysee.com/$/rss/${encodeURI(s[0])}` };
  }

  // Mastodon : n'importe quel nom de domaine, là aussi.
  if (/^@[\w.-]+(@[\w.-]+)?$/.test(s[0] ?? '') && (s.length === 1 || /^\d+$/.test(s[1]))) {
    return { type: 'mastodon', hote, ref: s[0].slice(1), statut: s[1] ?? null, url };
  }
  return { type: 'page', url };
}
