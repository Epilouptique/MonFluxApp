// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Sources vidéo autres que YouTube. Une règle commune : n'utiliser que ce que chaque
// plateforme publie elle-même (API ouverte, flux RSS, oEmbed), sans clé, sans compte et
// sans jamais lire le contenu de ses pages. Ce qui n'est pas publié n'est pas suivi.
//
//   Dailymotion : API publique            → chaînes et vidéos
//   Vimeo       : flux RSS, oEmbed        → comptes, chaînes, groupes, vidéos
//   PeerTube    : API de chaque instance  → chaînes, comptes, vidéos
//   Mastodon    : API de chaque instance  → comptes, vidéos
//   Bluesky     : API publique            → comptes, vidéos
//   Archive     : API d'Internet Archive  → collections, vidéos
//   Flux RSS    : tout flux portant des fichiers vidéo (Odysee, podcasts vidéo…)
//   TikTok      : oEmbed seulement        → vidéos une par une ; le profil d'un compte
//                 s'affiche par l'intégration officielle, il n'alimente pas le flux.
//                 Exception expérimentale : un flux RSS TikTok que l'utilisateur colle
//                 lui-même. L'application n'en fabrique ni n'en propose jamais l'adresse.

import { analyserFluxVideo, dateTiktok, decoder, fluxAnnonce, PAR_CHAINE, titreMessage, type FluxVideo } from './fluxvideo';
import { classerShort } from './format';
import { analyserLien, type Lien } from './liens';
import { empreinte, NOMS } from './plateformes';
import type { Chaine, VideoRelevee } from './types';

export { dateTiktok };

const DELAI_MS = 15000;

/** Message destiné tel quel à l'utilisateur. */
export class ErreurSource extends Error {}

export type ChaineRelevee = Pick<Chaine, 'id' | 'titre' | 'avatar' | 'plateforme' | 'adresse'>;

/** Résultat d'un lien reconnu : une chaîne à suivre, ou une vidéo seule et son auteur. */
export type Trouvaille = {
  chaine: ChaineRelevee;
  /** Dernières vidéos de la chaîne, déjà relevées. Vide pour une vidéo seule. */
  videos: VideoRelevee[];
  video: VideoRelevee | null;
};

export async function charger(url: string, options: RequestInit = {}): Promise<Response> {
  const abandon = new AbortController();
  const minuterie = setTimeout(() => abandon.abort(), DELAI_MS);
  try {
    return await fetch(url, { ...options, signal: abandon.signal });
  } catch {
    throw new ErreurSource('Site injoignable. Vérifie le lien et la connexion.');
  } finally {
    clearTimeout(minuterie);
  }
}

async function json<T>(url: string, introuvable: string): Promise<T> {
  const r = await charger(url);
  if (!r.ok) {
    throw new ErreurSource(
      r.status >= 500 || r.status === 429
        ? 'Le site ne répond pas pour le moment. Réessaie plus tard.'
        : introuvable,
    );
  }
  try {
    return (await r.json()) as T;
  } catch {
    throw new ErreurSource(introuvable);
  }
}

/* -------------------------------------------------------------- Dailymotion */

const API_DM = 'https://api.dailymotion.com';
const CHAMPS_DM = 'id,title,created_time,duration,thumbnail_360_url,aspect_ratio';

type VideoDm = {
  id: string;
  title?: string;
  created_time?: number;
  duration?: number;
  thumbnail_360_url?: string | null;
  aspect_ratio?: number | null;
};

function videoDm(v: VideoDm, chaineId: string): VideoRelevee {
  const dureeS = v.duration || null;
  const rapport = v.aspect_ratio || null;
  return {
    id: `dm:${v.id}`,
    chaineId,
    titre: v.title?.trim() || 'Sans titre',
    publieLe: (v.created_time ?? 0) * 1000,
    miniature: v.thumbnail_360_url ?? null,
    dureeS,
    rapport,
    estShort: classerShort(dureeS, rapport),
    plateforme: 'dailymotion',
    url: `https://www.dailymotion.com/video/${v.id}`,
    lecture: null,
  };
}

async function listerDm(chaine: ChaineRelevee): Promise<VideoRelevee[]> {
  const r = await json<{ list?: VideoDm[] }>(
    `${API_DM}/user/${encodeURIComponent(chaine.adresse ?? '')}/videos?fields=${CHAMPS_DM}&sort=recent&limit=${PAR_CHAINE}`,
    'Chaîne Dailymotion introuvable.',
  );
  return (r.list ?? []).map((v) => videoDm(v, chaine.id));
}

async function chaineDm(nom: string): Promise<ChaineRelevee> {
  const u = await json<{ id: string; screenname?: string; avatar_120_url?: string }>(
    `${API_DM}/user/${encodeURIComponent(nom)}?fields=id,screenname,avatar_120_url`,
    'Chaîne Dailymotion introuvable.',
  );
  return {
    id: `dm:${u.id}`,
    titre: u.screenname || nom,
    avatar: u.avatar_120_url ?? null,
    plateforme: 'dailymotion',
    adresse: u.id,
  };
}

/** Chaînes suivies par un compte. Dailymotion les publie : son nom suffit. */
export async function abonnementsDailymotion(nom: string): Promise<ChaineRelevee[]> {
  const chaines: ChaineRelevee[] = [];
  for (let page = 1; page <= 10; page += 1) {
    const r = await json<{
      list?: { id: string; screenname?: string; avatar_120_url?: string }[];
      has_more?: boolean;
    }>(
      `${API_DM}/user/${encodeURIComponent(nom)}/following?fields=id,screenname,avatar_120_url&limit=100&page=${page}`,
      'Compte Dailymotion introuvable.',
    );
    for (const u of r.list ?? []) {
      chaines.push({
        id: `dm:${u.id}`,
        titre: u.screenname || u.id,
        avatar: u.avatar_120_url ?? null,
        plateforme: 'dailymotion',
        adresse: u.id,
      });
    }
    if (!r.has_more) break;
  }
  return chaines;
}

async function videoSeuleDm(id: string): Promise<Trouvaille> {
  const v = await json<VideoDm & Record<string, string>>(
    `${API_DM}/video/${encodeURIComponent(id)}?fields=${CHAMPS_DM},owner.id,owner.screenname,owner.avatar_120_url`,
    'Vidéo Dailymotion introuvable ou privée.',
  );
  const proprietaire = v['owner.id'];
  const chaine: ChaineRelevee = {
    id: `dm:${proprietaire}`,
    titre: v['owner.screenname'] || 'Dailymotion',
    avatar: v['owner.avatar_120_url'] ?? null,
    plateforme: 'dailymotion',
    adresse: proprietaire,
  };
  return { chaine, videos: [], video: videoDm(v, chaine.id) };
}

/* -------------------------------------------------------------- flux RSS */

/**
 * Open RSS, petite association, demande aux lecteurs de se nommer, d'espacer leurs requêtes
 * d'une seconde au moins et d'attendre l'échéance annoncée avant de relire un flux.
 */
const OPEN_RSS = /^https:\/\/(www\.)?openrss\.org\//i;
const ESPACEMENT_MS = 1500;
let prochainTour = 0;

async function chargerOpenRss(url: string): Promise<Response> {
  const attente = prochainTour - Date.now();
  prochainTour = Math.max(prochainTour, Date.now()) + ESPACEMENT_MS;
  if (attente > 0) await pause(attente);
  return charger(url, {
    headers: {
      'User-Agent': 'MonFlux (+https://dahu-concept.fr)',
      Accept: 'application/rss+xml, application/xml, text/xml',
    },
  });
}

const pause = (ms: number) => new Promise<void>((fin) => setTimeout(fin, ms));

/** Adresse d'un flux → moment à partir duquel son service accepte d'être relu. */
const echeances = new Map<string, number>();
const DELAI_MAX_S = 12 * 3600;

export const echeanceFlux = (adresse: string): number | null => echeances.get(adresse) ?? null;

function noterEcheance(url: string, secondes: number): void {
  if (secondes > 0) echeances.set(url, Date.now() + Math.min(secondes, DELAI_MAX_S) * 1000);
}

async function chargerFlux(url: string, plateforme: 'vimeo' | 'rss'): Promise<FluxVideo | null> {
  const r = await (OPEN_RSS.test(url) ? chargerOpenRss(url) : charger(url));
  if (plateforme === 'rss' && r.status === 429) {
    noterEcheance(url, Number(r.headers?.get('retry-after')) || 3600);
    throw new ErreurSource('Ce service demande de patienter avant de relire ce flux. Réessaie plus tard.');
  }
  if (!r.ok) return null;
  const corps = await r.text();
  // Une page HTML n'est pas du XML : inutile de la donner à l'analyseur.
  if (!/<rss[\s>]/i.test(corps.slice(0, 5000))) return null;
  try {
    const flux = analyserFluxVideo(corps, plateforme);
    if (flux?.relaisTiktok) {
      const age = Number(r.headers?.get('age')) || 0;
      const duree = Number(/max-age=(\d+)/.exec(r.headers?.get('cache-control') ?? '')?.[1]) || 0;
      noterEcheance(url, duree - age);
    }
    return flux;
  } catch {
    return null;
  }
}

/** Un compte demandé pour la première fois arrive vide : le service le prépare. */
const ESSAIS_PREPARATION = 3;
const ATTENTE_PREPARATION_MS = 5000;

async function chargerFluxPret(url: string): Promise<FluxVideo | null> {
  let flux = await chargerFlux(url, 'rss');
  for (let i = 1; i < ESSAIS_PREPARATION && flux?.enPreparation && !flux.videos.length; i += 1) {
    await pause(ATTENTE_PREPARATION_MS);
    flux = await chargerFlux(url, 'rss');
  }
  return flux;
}

const fluxVimeo = (chemin: string) =>
  `https://vimeo.com/${chemin.split('/').map(encodeURIComponent).join('/')}/videos/rss`;

const rattacher = (flux: FluxVideo, chaineId: string): VideoRelevee[] =>
  flux.videos.map((v) => ({ ...v, chaineId }));

async function chaineVimeo(chemin: string): Promise<Trouvaille> {
  const flux = await chargerFlux(fluxVimeo(chemin), 'vimeo');
  if (!flux) throw new ErreurSource('Chaîne Vimeo introuvable.');
  const id = `vm:${chemin.toLowerCase().replace('/', ':')}`;
  return {
    chaine: { id, titre: flux.titre, avatar: flux.avatar, plateforme: 'vimeo', adresse: chemin },
    videos: rattacher(flux, id),
    video: null,
  };
}

type AbonnementVimeo = {
  id: number;
  title?: string;
  url?: string;
  upload_date?: string;
  thumbnail_large?: string;
  duration?: number;
  width?: number;
  height?: number;
  user_name?: string;
  user_url?: string;
  user_portrait_large?: string;
  embed_privacy?: string;
};

/** Dernières vidéos des comptes que suit un membre, et leurs auteurs. */
export async function abonnementsVimeo(
  nom: string,
): Promise<{ chaines: ChaineRelevee[]; videos: VideoRelevee[] }> {
  const liste = await json<AbonnementVimeo[]>(
    `https://vimeo.com/api/v2/${encodeURIComponent(nom)}/subscriptions.json`,
    'Compte Vimeo introuvable.',
  );
  const chaines = new Map<string, ChaineRelevee>();
  const videos: VideoRelevee[] = [];
  for (const v of Array.isArray(liste) ? liste : []) {
    const auteur = /vimeo\.com\/([^/?#]+)/.exec(v.user_url ?? '')?.[1];
    if (!auteur) continue;
    const chaineId = `vm:${auteur.toLowerCase()}`;
    chaines.set(chaineId, {
      id: chaineId,
      titre: decoder(v.user_name ?? '') || auteur,
      avatar: v.user_portrait_large ?? null,
      plateforme: 'vimeo',
      adresse: auteur,
    });
    const dureeS = v.duration || null;
    const rapport = v.width && v.height ? v.width / v.height : null;
    const publie = Date.parse(`${(v.upload_date ?? '').replace(' ', 'T')}Z`);
    videos.push({
      id: `vm:${v.id}`,
      chaineId,
      titre: decoder(v.title ?? '').trim() || 'Sans titre',
      publieLe: Number.isNaN(publie) ? Date.now() : publie,
      miniature: v.thumbnail_large ?? null,
      dureeS,
      rapport,
      estShort: classerShort(dureeS, rapport),
      plateforme: 'vimeo',
      url: v.url ?? `https://vimeo.com/${v.id}`,
      // Intégration interdite par l'auteur : la vidéo s'ouvrira sur vimeo.com.
      lecture: v.embed_privacy === 'nowhere' ? null : `https://player.vimeo.com/video/${v.id}`,
    });
  }
  return { chaines: [...chaines.values()], videos };
}

async function videoSeuleVimeo(id: string, url: string): Promise<Trouvaille> {
  const o = await json<{
    title?: string;
    author_name?: string;
    author_url?: string;
    thumbnail_url?: string;
    upload_date?: string;
    duration?: number;
    width?: number;
    height?: number;
    html?: string;
  }>(
    `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`,
    'Vidéo Vimeo introuvable, ou dont l’intégration est interdite.',
  );
  const auteur = /vimeo\.com\/([^/?#]+)/.exec(o.author_url ?? '')?.[1] ?? 'vimeo';
  const chaineId = `vm:${auteur.toLowerCase()}`;
  const dureeS = o.duration || null;
  const rapport = o.width && o.height ? o.width / o.height : null;
  const cle = /[?&](?:amp;)?h=([0-9a-f]+)/.exec(o.html ?? '')?.[1];
  // « 2026-12-22 09:55:54 », heure de New York : au plus quelques heures d'écart.
  const publie = Date.parse(`${(o.upload_date ?? '').replace(' ', 'T')}Z`);
  return {
    chaine: {
      id: chaineId,
      titre: o.author_name || auteur,
      avatar: null,
      plateforme: 'vimeo',
      adresse: auteur,
    },
    videos: [],
    video: {
      id: `vm:${id}`,
      chaineId,
      titre: o.title?.trim() || 'Sans titre',
      publieLe: Number.isNaN(publie) ? Date.now() : publie,
      miniature: o.thumbnail_url ?? null,
      dureeS,
      rapport,
      estShort: classerShort(dureeS, rapport),
      plateforme: 'vimeo',
      url,
      lecture: `https://player.vimeo.com/video/${id}${cle ? `?h=${cle}` : ''}`,
    },
  };
}

async function page(url: string): Promise<Trouvaille> {
  let adresse = url;
  let flux = await chargerFluxPret(url);
  if (!flux) {
    const r = await charger(url);
    const annonce = r.ok ? fluxAnnonce(await r.text(), url) : null;
    if (annonce) {
      adresse = annonce;
      flux = await chargerFluxPret(annonce);
    }
  }
  if (!flux) throw new ErreurSource('Aucun flux vidéo trouvé à cette adresse.');
  if (flux.videos.length === 0 && flux.relaisTiktok) {
    throw new ErreurSource(
      flux.enPreparation
        ? 'Ce flux TikTok est en cours de préparation. Réessaie dans une minute.'
        : 'Ce flux TikTok ne renvoie aucune vidéo. Certains comptes ne passent pas par ce service.',
    );
  }
  if (flux.videos.length === 0) {
    throw new ErreurSource('Ce site publie bien un flux, mais il ne contient aucune vidéo lisible.');
  }
  const id = `rss:${empreinte(adresse)}`;
  return {
    chaine: { id, titre: flux.titre, avatar: flux.avatar, plateforme: 'rss', adresse },
    videos: rattacher(flux, id),
    video: null,
  };
}

/* ----------------------------------------------------------------- PeerTube */

export type ActeurPt = {
  name: string;
  displayName?: string;
  host?: string;
  avatars?: { width?: number; path?: string; fileUrl?: string }[];
};
type VideoPt = {
  uuid: string;
  name?: string;
  url?: string;
  publishedAt?: string;
  duration?: number;
  aspectRatio?: number | null;
  thumbnailPath?: string;
  previewPath?: string;
  embedPath?: string;
  channel?: ActeurPt;
};

const avatarPt = (hote: string, a: ActeurPt | undefined): string | null => {
  const choix = [...(a?.avatars ?? [])].sort(
    (x, y) => Math.abs((x.width ?? 0) - 120) - Math.abs((y.width ?? 0) - 120),
  )[0];
  return choix?.fileUrl ?? (choix?.path ? `https://${hote}${choix.path}` : null);
};

function videoPt(v: VideoPt, hote: string, chaineId: string): VideoRelevee {
  const publie = Date.parse(v.publishedAt ?? '');
  const image = v.previewPath ?? v.thumbnailPath;
  const dureeS = v.duration || null;
  const rapport = v.aspectRatio || null;
  return {
    id: `pt:${hote}:${v.uuid}`,
    chaineId,
    titre: v.name?.trim() || 'Sans titre',
    publieLe: Number.isNaN(publie) ? 0 : publie,
    miniature: image ? `https://${hote}${image}` : null,
    dureeS,
    rapport,
    estShort: classerShort(dureeS, rapport),
    plateforme: 'peertube',
    url: `https://${hote}/w/${v.uuid}`,
    lecture: `https://${hote}${v.embedPath ?? `/videos/embed/${v.uuid}`}`,
  };
}

async function chainePt(hote: string, genre: 'c' | 'a', nom: string): Promise<ChaineRelevee> {
  const base = `https://${hote}/api/v1/${genre === 'c' ? 'video-channels' : 'accounts'}/${encodeURIComponent(nom)}`;
  const a = await json<ActeurPt>(base, 'Chaîne PeerTube introuvable.');
  if (!a.name) throw new ErreurSource('Chaîne PeerTube introuvable.');
  return {
    id: `pt:${hote}:${genre}:${nom.toLowerCase()}`,
    titre: a.displayName || a.name,
    avatar: avatarPt(hote, a),
    plateforme: 'peertube',
    adresse: base,
  };
}

async function listerPt(chaine: ChaineRelevee): Promise<VideoRelevee[]> {
  const hote = /^https:\/\/([^/]+)/.exec(chaine.adresse ?? '')?.[1];
  if (!hote) return [];
  const r = await json<{ data?: VideoPt[] }>(
    `${chaine.adresse}/videos?count=${PAR_CHAINE}&sort=-publishedAt&nsfw=false`,
    'Chaîne PeerTube introuvable.',
  );
  return (r.data ?? []).map((v) => videoPt(v, hote, chaine.id));
}

/** Chaîne telle que la nomme l'instance `hote` : « nom@ailleurs » si elle vit sur une autre. */
export function chaineDepuisActeurPt(hote: string, a: ActeurPt): ChaineRelevee {
  const nom = a.host && a.host !== hote ? `${a.name}@${a.host}` : a.name;
  return {
    id: `pt:${hote}:c:${nom.toLowerCase()}`,
    titre: a.displayName || a.name,
    avatar: avatarPt(hote, a),
    plateforme: 'peertube',
    adresse: `https://${hote}/api/v1/video-channels/${encodeURIComponent(nom)}`,
  };
}

async function videoSeulePt(hote: string, ref: string): Promise<Trouvaille> {
  const v = await json<VideoPt>(
    `https://${hote}/api/v1/videos/${encodeURIComponent(ref)}`,
    'Vidéo PeerTube introuvable ou privée.',
  );
  if (!v.uuid || !v.channel?.name) throw new ErreurSource('Vidéo PeerTube introuvable ou privée.');
  const chaine = chaineDepuisActeurPt(hote, v.channel);
  return { chaine, videos: [], video: videoPt(v, hote, chaine.id) };
}

/* ----------------------------------------------------------------- Mastodon */

type CompteMd = { id: string; acct: string; display_name?: string; avatar_static?: string };
type StatutMd = {
  id: string;
  created_at?: string;
  url?: string | null;
  content?: string;
  spoiler_text?: string;
  sensitive?: boolean;
  account?: CompteMd;
  media_attachments?: {
    type?: string;
    url?: string | null;
    preview_url?: string | null;
    meta?: { original?: { width?: number; height?: number; duration?: number } };
  }[];
};

const chaineMd = (hote: string, c: CompteMd): ChaineRelevee => ({
  id: `md:${hote}:${c.acct.toLowerCase()}`,
  titre: c.display_name?.trim() || `@${c.acct}`,
  avatar: c.avatar_static ?? null,
  plateforme: 'mastodon',
  adresse: `https://${hote}/api/v1/accounts/${c.id}`,
});

/** null si le message ne porte pas de vidéo. Les GIF animés (« gifv ») n'en sont pas. */
function videoMd(s: StatutMd, hote: string, chaine: ChaineRelevee): VideoRelevee | null {
  const m = s.media_attachments?.find((x) => x.type === 'video' && /^https:/.test(x.url ?? ''));
  if (!m?.url) return null;
  const { width, height, duration } = m.meta?.original ?? {};
  const publie = Date.parse(s.created_at ?? '');
  const dureeS = duration ? Math.max(1, Math.round(duration)) : null;
  const rapport = width && height ? width / height : null;
  return {
    id: `md:${hote}:${s.id}`,
    chaineId: chaine.id,
    titre:
      s.spoiler_text?.trim() || titreMessage(s.content ?? '') || `Vidéo de ${chaine.titre}`,
    publieLe: Number.isNaN(publie) ? 0 : publie,
    // Média signalé sensible par son auteur : pas d'aperçu dans la liste.
    miniature: s.sensitive ? null : (m.preview_url ?? null),
    dureeS,
    rapport,
    estShort: classerShort(dureeS, rapport),
    plateforme: 'mastodon',
    url: s.url ?? null,
    lecture: m.url,
  };
}

async function listerMd(chaine: ChaineRelevee): Promise<VideoRelevee[]> {
  const hote = /^https:\/\/([^/]+)/.exec(chaine.adresse ?? '')?.[1];
  if (!hote) return [];
  // Le tri « vidéo seulement » n'existe pas : on demande la plus grande page de médias.
  const statuts = await json<StatutMd[]>(
    `${chaine.adresse}/statuses?only_media=true&exclude_replies=true&exclude_reblogs=true&limit=40`,
    'Compte Mastodon introuvable.',
  );
  return (Array.isArray(statuts) ? statuts : [])
    .flatMap((s) => videoMd(s, hote, chaine) ?? [])
    .slice(0, PAR_CHAINE);
}

async function compteMd(hote: string, nom: string): Promise<ChaineRelevee> {
  const c = await json<CompteMd>(
    `https://${hote}/api/v1/accounts/lookup?acct=${encodeURIComponent(nom)}`,
    'Compte Mastodon introuvable.',
  );
  if (!c.id || !c.acct) throw new ErreurSource('Compte Mastodon introuvable.');
  return chaineMd(hote, c);
}

async function videoSeuleMd(hote: string, statut: string): Promise<Trouvaille> {
  const s = await json<StatutMd>(
    `https://${hote}/api/v1/statuses/${statut}`,
    'Message Mastodon introuvable ou privé.',
  );
  if (!s.account?.acct) throw new ErreurSource('Message Mastodon introuvable ou privé.');
  const chaine = chaineMd(hote, s.account);
  const video = videoMd(s, hote, chaine);
  if (!video) throw new ErreurSource('Ce message ne contient pas de vidéo.');
  return { chaine, videos: [], video };
}

/* ------------------------------------------------------------------ Bluesky */

const API_BS = 'https://public.api.bsky.app/xrpc';

type Etiquettes = { val?: string }[];
type ProfilBs = { did: string; handle: string; displayName?: string; avatar?: string; labels?: Etiquettes };
type VueBs = {
  $type?: string;
  playlist?: string;
  thumbnail?: string;
  aspectRatio?: { width?: number; height?: number };
  media?: VueBs;
};
type MessageBs = {
  uri: string;
  author: ProfilBs;
  record?: { text?: string; createdAt?: string };
  embed?: VueBs;
  labels?: Etiquettes;
};

const porte = (e: Etiquettes | undefined, motif: RegExp) => (e ?? []).some((x) => motif.test(x.val ?? ''));

function chaineBs(p: ProfilBs): ChaineRelevee {
  // Réglage de Bluesky par lequel un auteur se cache aux visiteurs sans compte : nous en
  // sommes un, donc nous le respectons.
  if (porte(p.labels, /^!no-unauthenticated$/)) {
    throw new ErreurSource('Ce compte Bluesky n’est visible que par les membres connectés.');
  }
  return {
    id: `bs:${p.did}`,
    titre: p.displayName?.trim() || `@${p.handle}`,
    avatar: p.avatar ?? null,
    plateforme: 'bluesky',
    adresse: p.did,
  };
}

function videoBs(m: MessageBs, chaine: ChaineRelevee): VideoRelevee | null {
  // Une vidéo peut accompagner la citation d'un autre message : elle est alors dans « media ».
  const vue = m.embed?.playlist ? m.embed : m.embed?.media;
  if (!vue?.playlist) return null;
  const rkey = m.uri.slice(m.uri.lastIndexOf('/') + 1);
  const publie = Date.parse(m.record?.createdAt ?? '');
  const { width, height } = vue.aspectRatio ?? {};
  return {
    id: `bs:${m.author.did}:${rkey}`,
    chaineId: chaine.id,
    titre: titreMessage(m.record?.text ?? '') || `Vidéo de ${chaine.titre}`,
    publieLe: Number.isNaN(publie) ? 0 : Math.min(publie, Date.now()),
    miniature: porte(m.labels, /^(porn|sexual|nudity|graphic-media|gore)$/) ? null : (vue.thumbnail ?? null),
    // L'API ne donne pas la durée : impossible de reconnaître un format court.
    dureeS: null,
    rapport: width && height ? width / height : null,
    estShort: null,
    plateforme: 'bluesky',
    url: `https://bsky.app/profile/${m.author.did}/post/${rkey}`,
    lecture: vue.playlist,
  };
}

async function listerBs(chaine: ChaineRelevee): Promise<VideoRelevee[]> {
  const r = await json<{ feed?: { post: MessageBs; reason?: unknown }[] }>(
    `${API_BS}/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(chaine.adresse ?? '')}&filter=posts_with_video&limit=${PAR_CHAINE}`,
    'Compte Bluesky introuvable.',
  );
  return (r.feed ?? [])
    .filter((f) => !f.reason && f.post.author.did === chaine.adresse)
    .flatMap((f) => videoBs(f.post, chaine) ?? []);
}

const compteBs = async (nom: string): Promise<ChaineRelevee> =>
  chaineBs(
    await json<ProfilBs>(
      `${API_BS}/app.bsky.actor.getProfile?actor=${encodeURIComponent(nom)}`,
      'Compte Bluesky introuvable.',
    ),
  );

async function videoSeuleBs(nom: string, rkey: string): Promise<Trouvaille> {
  const { adresse: did } = await compteBs(nom);
  const uri = `at://${did}/app.bsky.feed.post/${rkey}`;
  const r = await json<{ posts?: MessageBs[] }>(
    `${API_BS}/app.bsky.feed.getPosts?uris=${encodeURIComponent(uri)}`,
    'Message Bluesky introuvable.',
  );
  const m = r.posts?.[0];
  if (!m) throw new ErreurSource('Message Bluesky introuvable.');
  const chaine = chaineBs(m.author);
  const video = videoBs(m, chaine);
  if (!video) throw new ErreurSource('Ce message ne contient pas de vidéo.');
  return { chaine, videos: [], video };
}

/* --------------------------------------------------------- Internet Archive */

const IA = 'https://archive.org';

type FicheIa = {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  mediatype?: string;
  publicdate?: string;
};
type FichierIa = { name?: string; format?: string; length?: string; width?: string; height?: string; private?: string };

const premier = (v: string | string[] | undefined): string => ((Array.isArray(v) ? v[0] : v) ?? '').trim();

const chaineIa = (id: string, titre: string): ChaineRelevee => ({
  id: `ia:${id}`,
  titre: titre || id,
  avatar: `${IA}/services/img/${encodeURIComponent(id)}`,
  plateforme: 'archive',
  adresse: id,
});

function videoIa(f: FicheIa, id: string, chaineId: string, fichier?: FichierIa): VideoRelevee {
  // « 2026-12-17T00:08:33Z » dans la recherche, « 2026-12-17 00:08:33 » dans une fiche.
  const publie = Date.parse((f.publicdate ?? '').replace(' ', 'T').replace(/Z?$/, 'Z'));
  const dureeS = Math.round(Number(fichier?.length)) || null;
  const largeur = Number(fichier?.width);
  const hauteur = Number(fichier?.height);
  const e = encodeURIComponent(id);
  return {
    id: `ia:${id}`,
    chaineId,
    titre: premier(f.title) || 'Sans titre',
    publieLe: Number.isNaN(publie) ? 0 : publie,
    miniature: `${IA}/services/img/${e}`,
    dureeS,
    rapport: largeur > 0 && hauteur > 0 ? largeur / hauteur : null,
    // Un fonds d'archives n'a pas de « Shorts », même quand un film est bref.
    estShort: 0,
    plateforme: 'archive',
    url: `${IA}/details/${e}`,
    // Adresse que le site publie dans ses propres flux : il redirige vers la version MP4.
    lecture: fichier?.name
      ? `${IA}/download/${e}/${fichier.name.split('/').map(encodeURIComponent).join('/')}`
      : `${IA}/download/${e}/format=h.264`,
  };
}

async function listerIa(chaine: ChaineRelevee): Promise<VideoRelevee[]> {
  const requete = encodeURIComponent(
    `collection:"${chaine.adresse ?? ''}" AND mediatype:movies AND format:"h.264"`,
  );
  const r = await json<{ response?: { docs?: FicheIa[] } }>(
    `${IA}/advancedsearch.php?q=${requete}&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=publicdate&sort%5B%5D=${encodeURIComponent('publicdate desc')}&rows=${PAR_CHAINE}&output=json`,
    'Collection Internet Archive introuvable.',
  );
  return (r.response?.docs ?? []).flatMap((f) =>
    f.identifier ? videoIa(f, f.identifier, chaine.id) : [],
  );
}

async function trouverIa(id: string): Promise<Trouvaille> {
  // Une adresse inconnue répond « {} », avec un code de succès.
  const { metadata: f, files = [] } = await json<{ metadata?: FicheIa; files?: FichierIa[] }>(
    `${IA}/metadata/${encodeURIComponent(id)}`,
    'Rien à ce nom sur Internet Archive.',
  );
  if (!f) throw new ErreurSource('Rien à ce nom sur Internet Archive.');
  if (f.mediatype === 'collection') {
    const chaine = chaineIa(id, premier(f.title));
    const videos = await listerIa(chaine);
    if (videos.length === 0) throw new ErreurSource('Cette collection ne contient aucune vidéo lisible.');
    return { chaine, videos, video: null };
  }
  const fichier = files.find((x) => x.format === 'h.264' && x.private !== 'true');
  if (f.mediatype !== 'movies' || !fichier) {
    throw new ErreurSource('Cette page ne contient aucune vidéo lisible.');
  }
  // L'auteur sert seulement d'étiquette : une vidéo seule ne fait pas suivre sa collection.
  const auteur = premier(f.creator);
  const chaine = {
    ...chaineIa(id, auteur || NOMS.archive),
    id: `ia:auteur:${empreinte(auteur)}`,
    avatar: null,
  };
  return { chaine, videos: [], video: videoIa(f, id, chaine.id, fichier) };
}

/* ------------------------------------------------------------------- TikTok */

type OembedTiktok = { title?: string; author_name?: string; thumbnail_url?: string };

const oembedTiktok = (url: string, absent: string) =>
  json<OembedTiktok>(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, absent);

const chaineTiktok = (compte: string, titre?: string): ChaineRelevee => ({
  id: `tt:${compte}`,
  titre: titre || `@${compte}`,
  avatar: null,
  plateforme: 'tiktok',
  adresse: compte,
});

export async function videoTiktok(id: string, url: string): Promise<Trouvaille> {
  const compte = (/@([\w.]+)/.exec(url)?.[1] ?? 'tiktok').toLowerCase();
  const o = await oembedTiktok(url, 'Vidéo TikTok introuvable ou privée.');
  const chaine = chaineTiktok(compte, o.author_name);
  return {
    chaine,
    videos: [],
    video: {
      id: `tt:${id}`,
      chaineId: chaine.id,
      titre: o.title?.trim() || `Vidéo de @${compte}`,
      publieLe: dateTiktok(id),
      miniature: o.thumbnail_url ?? null,
      dureeS: null,
      rapport: 9 / 16,
      estShort: 1,
      plateforme: 'tiktok',
      url,
      lecture: null,
    },
  };
}

/* -------------------------------------------------------------- point d'entrée */

async function resoudre(lien: Lien): Promise<Trouvaille> {
  switch (lien.type) {
    case 'refus':
      throw new ErreurSource(lien.message);
    case 'court': {
      const suite = analyserLien((await charger(lien.url)).url);
      if (!suite || suite.type === 'court') throw new ErreurSource('Lien TikTok expiré.');
      return resoudre(suite);
    }
    case 'video':
      if (lien.plateforme === 'dailymotion') return videoSeuleDm(lien.ref);
      if (lien.plateforme === 'vimeo') return videoSeuleVimeo(lien.ref, lien.url);
      return videoTiktok(lien.ref, lien.url);
    case 'chaine': {
      if (lien.plateforme === 'vimeo') return chaineVimeo(lien.ref);
      if (lien.plateforme === 'tiktok') {
        const o = await oembedTiktok(
          `https://www.tiktok.com/@${lien.ref}`,
          'Compte TikTok introuvable ou privé.',
        );
        return { chaine: chaineTiktok(lien.ref, o.author_name), videos: [], video: null };
      }
      const chaine = await chaineDm(lien.ref);
      return { chaine, videos: await listerDm(chaine), video: null };
    }
    case 'peertube': {
      if (lien.genre === 'w') {
        return videoSeulePt(lien.hote, lien.ref);
      }
      // « /c/nom » et « /a/nom » existent aussi hors PeerTube : si l'instance n'en est
      // pas une, on retombe sur la recherche d'un flux RSS.
      try {
        const chaine = await chainePt(lien.hote, lien.genre, lien.ref);
        return { chaine, videos: await listerPt(chaine), video: null };
      } catch (e) {
        try {
          return await page(lien.url);
        } catch {
          throw e;
        }
      }
    }
    case 'mastodon': {
      try {
        if (lien.statut) return await videoSeuleMd(lien.hote, lien.statut);
        const chaine = await compteMd(lien.hote, lien.ref);
        return { chaine, videos: await listerMd(chaine), video: null };
      } catch (e) {
        // « /@nom » n'est pas propre à Mastodon : ailleurs, on cherche un flux.
        try {
          return await page(lien.url);
        } catch {
          throw e;
        }
      }
    }
    case 'bluesky': {
      if (lien.rkey) return videoSeuleBs(lien.ref, lien.rkey);
      const chaine = await compteBs(lien.ref);
      return { chaine, videos: await listerBs(chaine), video: null };
    }
    case 'archive':
      return trouverIa(lien.ref);
    case 'page':
      return page(lien.url);
  }
}

type AjoutParNom = 'tiktok' | 'mastodon' | 'bluesky' | 'archive';

/** Adresse correspondant au nom saisi pour une plateforme dont on suit les comptes un par un. */
export function lienDepuisNom(plateforme: AjoutParNom, saisie: string): string {
  const nom = saisie.trim().replace(/^@/, '');
  switch (plateforme) {
    case 'tiktok':
      return `https://www.tiktok.com/@${nom}`;
    case 'archive':
      return `${IA}/details/${encodeURIComponent(nom)}`;
    case 'bluesky':
      // « nom » seul : l'hébergeur par défaut est sous-entendu, comme dans leur application.
      return `https://bsky.app/profile/${nom.includes('.') || nom.startsWith('did:') ? nom : `${nom}.bsky.social`}`;
    case 'mastodon': {
      const [, compte, hote] = /^([\w.-]+)@([a-z0-9.-]+\.[a-z]{2,})$/i.exec(nom) ?? [];
      if (!compte) throw new ErreurSource('Il faut l’adresse complète : nom@instance.org');
      return `https://${hote}/@${compte}`;
    }
  }
}

export async function chercher(texte: string): Promise<Trouvaille> {
  const lien = analyserLien(texte);
  if (!lien) throw new ErreurSource('Ce n’est pas un lien. Colle l’adresse complète de la chaîne.');
  return resoudre(lien);
}

/** Dernières vidéos d'une chaîne hors YouTube. Lève une erreur si elle est injoignable. */
export async function releverChaine(chaine: ChaineRelevee): Promise<VideoRelevee[]> {
  switch (chaine.plateforme) {
    case 'dailymotion':
      return listerDm(chaine);
    case 'peertube':
      return listerPt(chaine);
    case 'mastodon':
      return listerMd(chaine);
    case 'bluesky':
      return listerBs(chaine);
    case 'archive':
      return listerIa(chaine);
    case 'vimeo':
    case 'rss': {
      const adresse = chaine.adresse ?? '';
      const flux = await chargerFlux(
        chaine.plateforme === 'vimeo' ? fluxVimeo(adresse) : adresse,
        chaine.plateforme,
      );
      if (!flux) throw new ErreurSource(`Flux illisible : ${chaine.titre}`);
      return rattacher(flux, chaine.id);
    }
    default:
      // TikTok ne publie aucune liste ; YouTube passe par rss.ts.
      return [];
  }
}
