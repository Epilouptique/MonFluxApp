// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Ce qui distingue les plateformes entre elles, et rien d'autre : ni réseau, ni base.
//
// Identifiants : ceux de YouTube restent nus (UC…, onze caractères), tels qu'ils sont
// déjà enregistrés sur les appareils depuis la version 1.0. Tous les autres portent un
// préfixe suivi de deux-points, caractère impossible dans un identifiant YouTube. Aucune
// collision n'est donc possible, et aucun état de lecture existant n'est à convertir.

export type Plateforme = 'youtube' | 'dailymotion' | 'vimeo' | 'peertube' | 'mastodon' | 'bluesky' | 'archive' | 'tiktok' | 'rss';

export const NOMS: Record<Plateforme, string> = {
  youtube: 'YouTube',
  dailymotion: 'Dailymotion',
  vimeo: 'Vimeo',
  peertube: 'PeerTube',
  mastodon: 'Mastodon',
  bluesky: 'Bluesky',
  archive: 'Internet Archive',
  tiktok: 'TikTok',
  rss: 'Flux RSS',
};

/** Icône affichée à la place d'un avatar ou d'une miniature absente. */
export const ICONES = {
  youtube: 'play-circle-outline',
  dailymotion: 'play-circle-outline',
  vimeo: 'logo-vimeo',
  peertube: 'play-circle-outline',
  mastodon: 'logo-mastodon',
  bluesky: 'cloud-outline',
  archive: 'library-outline',
  tiktok: 'logo-tiktok',
  rss: 'logo-rss',
} as const satisfies Record<Plateforme, string>;

export const nomPlateforme = (p: string): string => NOMS[p as Plateforme] ?? p;

/** Empreinte courte et stable (cyrb53), pour les flux dont l'identifiant est une URL. */
export function empreinte(texte: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texte.length; i += 1) {
    const c = texte.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
