// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Analyse des flux RSS vidéo hors YouTube : Vimeo, Odysee, podcasts vidéo. Module pur.

import { XMLParser } from 'fast-xml-parser';
import { classerShort } from './format';
import { empreinte } from './plateformes';
import type { VideoRelevee } from './types';

/** Même profondeur que les flux YouTube : quinze vidéos par chaîne. */
export const PAR_CHAINE = 15;

// Entités laissées telles quelles puis décodées par nos soins : l'analyseur ne connaît
// que les cinq entités XML et plafonne leur nombre, ce qui fait échouer les gros flux.
// parseTagValue désactivé : une vidéo intitulée « 007 » ne doit pas devenir « 7 ».
const analyseur = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  processEntities: false,
  parseTagValue: false,
});

const ENTITES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decoder(s: string): string {
  // Deux passes : beaucoup de flux échappent deux fois (« &amp;#039; »).
  let r = s;
  for (let i = 0; i < 2; i += 1) {
    r = r.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tout, e: string) => {
      if (e[0] !== '#') return ENTITES[e.toLowerCase()] ?? tout;
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : tout;
    });
  }
  return r;
}

const LONGUEUR_TITRE = 120;

/** Titre tiré d'un message, en HTML ou en texte : son début, coupé entre deux mots. */
export function titreMessage(message: string): string {
  const lignes = decoder(message.replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]*>/g, ''))
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim());
  const debut = lignes.find(Boolean) ?? '';
  if (debut.length <= LONGUEUR_TITRE) return debut;
  return `${debut.slice(0, LONGUEUR_TITRE).replace(/\s+\S*$/, '')}…`;
}

type Noeud = Record<string, unknown>;
const liste = (v: unknown): Noeud[] =>
  (Array.isArray(v) ? v : v == null ? [] : [v]).filter((x) => typeof x === 'object') as Noeud[];
/** Texte d'une balise, qu'elle porte des attributs (« #text ») ou non. */
const texte = (v: unknown): string => {
  const brut = Array.isArray(v) ? v[0] : v;
  const t = brut && typeof brut === 'object' ? (brut as Noeud)['#text'] : brut;
  return t == null ? '' : decoder(String(t)).trim();
};
const attribut = (n: Noeud | undefined, nom: string): string => {
  const v = n?.[`@${nom}`];
  return v == null ? '' : decoder(String(v)).trim();
};

/** http:// est refusé par iOS et Android : on tente la version chiffrée. */
const chiffrer = (url: string): string => url.replace(/^http:\/\//i, 'https://');
const adresseSure = (url: string): string | null => {
  const u = chiffrer(url);
  return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : null;
};

/** itunes:duration : « 92 », « 12:05 » ou « 1:02:40 ». */
export function dureeItunes(s: string): number | null {
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(s)) return null;
  const total = s.split(':').reduce((t, x) => t * 60 + Number(x), 0);
  return total > 0 ? Math.round(total) : null;
}

export type FluxVideo = {
  titre: string;
  avatar: string | null;
  videos: Omit<VideoRelevee, 'chaineId'>[];
  /** Flux d'un compte TikTok, fabriqué par un service extérieur et collé par l'utilisateur. */
  relaisTiktok: boolean;
  /** Le service prépare encore le flux : vide pour l'instant, à redemander un peu plus tard. */
  enPreparation: boolean;
};

function dateDe(item: Noeud): number {
  const t = Date.parse(texte(item.pubDate) || texte(item['dc:date']));
  return Number.isNaN(t) ? 0 : t;
}

/** Les identifiants TikTok portent leur date de création dans leurs 32 bits de tête. */
export function dateTiktok(id: string, maintenant = Date.now()): number {
  const ms = Math.floor(Number(id) / 4294967296) * 1000;
  return ms > Date.UTC(2014, 0, 1) && ms <= maintenant ? ms : maintenant;
}

/** Rend null si le document n'est pas un flux RSS. */
export function analyserFluxVideo(xml: string, plateforme: 'vimeo' | 'rss'): FluxVideo | null {
  const doc = analyseur.parse(xml) as { rss?: { channel?: Noeud; 'ofeed:meta'?: Noeud } };
  const canal = doc.rss?.channel;
  if (!canal || typeof canal !== 'object') return null;

  const videos: FluxVideo['videos'] = [];
  const relaisTiktok =
    plateforme === 'rss' && /^https:\/\/www\.tiktok\.com\/@/.test(chiffrer(texte(canal.link)));
  for (const item of liste(canal.item)) {
    const lien = adresseSure(texte(item.link));
    const media = [...liste(item['media:content']), ...liste(item['media:group']).flatMap((g) => liste(g['media:content']))];
    const commun = {
      // Mastodon publie des messages, sans titre : leurs premiers mots en tiennent lieu.
      titre: texte(item.title) || titreMessage(texte(item.description)) || 'Sans titre',
      publieLe: dateDe(item),
      plateforme,
    };

    if (plateforme === 'vimeo') {
      const id = /clip(\d+)/.exec(texte(item.guid))?.[1] ?? /(\d{5,})\/?$/.exec(lien ?? '')?.[1];
      if (!id) continue;
      const m = media[0];
      const vignette = liste(m?.['media:thumbnail'])[0];
      const largeur = Number(attribut(vignette, 'width'));
      const hauteur = Number(attribut(vignette, 'height'));
      const rapport = largeur > 0 && hauteur > 0 ? largeur / hauteur : null;
      const dureeS = Number(attribut(m, 'duration')) || null;
      const cle = /[?&]h=([0-9a-f]+)/.exec(attribut(liste(m?.['media:player'])[0], 'url'))?.[1];
      videos.push({
        ...commun,
        id: `vm:${id}`,
        miniature: adresseSure(attribut(vignette, 'url')),
        url: `https://vimeo.com/${id}`,
        lecture: `https://player.vimeo.com/video/${id}${cle ? `?h=${cle}` : ''}`,
        dureeS,
        rapport,
        estShort: classerShort(dureeS, rapport),
      });
      continue;
    }

    // Flux TikTok collé par l'utilisateur : l'entrée ne porte qu'un lien. On l'ouvre dans le
    // lecteur officiel, et on tire la date de l'identifiant : celle du flux est souvent
    // l'heure de son relevé.
    const tiktok = /^https:\/\/www\.tiktok\.com\/@[\w.]+\/video\/(\d+)/.exec(lien ?? '');
    if (tiktok) {
      const image =
        attribut(liste(item['media:thumbnail'])[0], 'url') ||
        /(?:poster|src)="(https:[^"]+)"/.exec(texte(item.description))?.[1] ||
        '';
      videos.push({
        ...commun,
        id: `tt:${tiktok[1]}`,
        publieLe: dateTiktok(tiktok[1]),
        plateforme: 'tiktok',
        miniature: adresseSure(decoder(image)),
        url: tiktok[0],
        lecture: null,
        dureeS: null,
        rapport: 9 / 16,
        estShort: 1,
      });
      continue;
    }

    // Flux libre : on ne retient que les entrées qui portent un fichier vidéo lisible.
    // Un article de blog, un podcast audio ou un document n'ont rien à faire ici.
    const fichier = [...liste(item.enclosure), ...media].find((n) => {
      const type = attribut(n, 'type').toLowerCase();
      const adresse = attribut(n, 'url');
      if (type) return /^video\/(mp4|h264|x-m4v|webm|quicktime|mpeg4)/.test(type);
      return /\.(mp4|m4v|webm|mov)(\?|$)/i.test(adresse);
    });
    const lecture = adresseSure(attribut(fichier, 'url'));
    if (!lecture) continue;
    const vignette = [...liste(item['media:thumbnail']), ...media.flatMap((n) => liste(n['media:thumbnail']))][0];
    videos.push({
      ...commun,
      // Le guid identifie l'entrée même quand l'adresse du fichier change (jeton, CDN).
      id: `rss:${empreinte(texte(item.guid) || lecture)}`,
      miniature:
        adresseSure(attribut(vignette, 'url')) ??
        adresseSure(attribut(liste(item['itunes:image'])[0], 'href')),
      url: lien,
      lecture,
      dureeS: dureeItunes(texte(item['itunes:duration'])) ?? (Number(attribut(fichier, 'duration')) || null),
      rapport: null,
      estShort: null,
    });
  }

  videos.sort((a, b) => b.publieLe - a.publieLe);
  const image = liste(canal.image)[0];
  return {
    // Vimeo nomme ses flux « Vimeo / Vimeo’s videos » : on ne garde que le nom.
    titre:
      plateforme === 'vimeo'
        ? texte(canal.title).replace(/^Vimeo \/ /, '').replace(/[’']s videos$/, '') || 'Vimeo'
        : (relaisTiktok ? texte(canal.title).replace(/ \| TikTok$/, '') : texte(canal.title)) ||
          'Flux sans titre',
    avatar:
      adresseSure(texte(image?.url)) ?? adresseSure(attribut(liste(canal['itunes:image'])[0], 'href')),
    videos: videos.slice(0, PAR_CHAINE),
    relaisTiktok: relaisTiktok || videos.some((v) => v.plateforme === 'tiktok'),
    enPreparation: texte(doc.rss?.['ofeed:meta']?.generating) === 'true',
  };
}

/** Adresse du flux RSS annoncé par une page web, s'il y en a un. */
export function fluxAnnonce(html: string, base: string): string | null {
  for (const balise of html.match(/<link\b[^>]*>/gi) ?? []) {
    if (!/type=["']application\/rss\+xml["']/i.test(balise)) continue;
    const href = decoder(/href=["']([^"']+)["']/i.exec(balise)?.[1] ?? '');
    if (!href) continue;
    if (/^https?:\/\//i.test(href)) return chiffrer(href);
    if (href.startsWith('//')) return `https:${href}`;
    const origine = /^https:\/\/[^/]+/.exec(base)?.[0] ?? '';
    if (href.startsWith('/')) return origine + href;
    return `${base.replace(/[?#].*$/, '').replace(/[^/]*$/, '')}${href}`;
  }
  return null;
}
