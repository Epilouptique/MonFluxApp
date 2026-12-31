// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Appels à l'API YouTube Data v3, réduits au strict nécessaire pour tenir dans le quota
// gratuit (10 000 unités/jour) :
//   - subscriptions.list : 1 unité par page de 50 abonnements, une fois par synchro ;
//   - videos.list        : 1 unité par lot de 50 vidéos, pour les durées, et pour rafraîchir
//     avant 30 jours les vidéos gardées dans « À regarder ».
// Les nouvelles vidéos elles-mêmes arrivent par les flux RSS publics (voir rss.ts),
// qui ne consomment aucun quota.

import { invaliderJetonAcces, jetonAcces } from './auth';
import { classerShort, dureeIsoEnSecondes, rapportEmbed } from './format';
import { charger } from './sources';

const BASE = 'https://www.googleapis.com/youtube/v3';

/**
 * Un 401 ne veut pas dire que la session est perdue : le SDK Android sert son jeton
 * depuis un cache sans vérifier qu'il est encore valide. On le jette et on réessaie une
 * fois ; si le second appel échoue aussi, la session est bel et bien close.
 */
async function appeler<T>(
  chemin: string,
  parametres: Record<string, string>,
  secondEssai = false,
): Promise<T> {
  const jeton = await jetonAcces();
  const url = `${BASE}/${chemin}?${new URLSearchParams(parametres).toString()}`;
  const r = await charger(url, { headers: { Authorization: `Bearer ${jeton}` } }).catch(() => {
    throw new Error('YouTube injoignable. Vérifie la connexion.');
  });
  if (!r.ok) {
    const corps = await r.text().catch(() => '');
    if (r.status === 403 && corps.includes('quotaExceeded')) throw new Error('QUOTA_DEPASSE');
    if (r.status === 401) {
      if (secondEssai) throw new Error('NON_CONNECTE');
      await invaliderJetonAcces();
      return appeler<T>(chemin, parametres, true);
    }
    throw new Error(`API YouTube ${r.status} : ${corps.slice(0, 200)}`);
  }
  return (await r.json()) as T;
}

type ReponseAbonnements = {
  nextPageToken?: string;
  items?: {
    snippet: {
      title: string;
      resourceId: { channelId: string };
      thumbnails?: Record<string, { url: string }>;
    };
  }[];
};

/** Toutes les chaînes suivies par le compte connecté. */
export async function recupererAbonnements(): Promise<
  { id: string; titre: string; avatar: string | null }[]
> {
  const chaines: { id: string; titre: string; avatar: string | null }[] = [];
  let page: string | undefined;
  // Garde-fou : 20 pages = 1 000 abonnements. Au-delà, on s'arrête plutôt que de
  // boucler indéfiniment sur une réponse inattendue.
  for (let i = 0; i < 20; i += 1) {
    const parametres: Record<string, string> = {
      part: 'snippet',
      mine: 'true',
      maxResults: '50',
      order: 'alphabetical',
    };
    if (page) parametres.pageToken = page;
    const r = await appeler<ReponseAbonnements>('subscriptions', parametres);
    for (const item of r.items ?? []) {
      const t = item.snippet.thumbnails;
      chaines.push({
        id: item.snippet.resourceId.channelId,
        titre: item.snippet.title,
        avatar: t?.default?.url ?? t?.medium?.url ?? null,
      });
    }
    if (!r.nextPageToken) break;
    page = r.nextPageToken;
  }
  return chaines;
}

type ReponseVideos = {
  items?: {
    id: string;
    contentDetails?: { duration?: string };
    player?: { embedHtml?: string };
  }[];
};

/**
 * Durées et format des vidéos, par lots de 50. `part=player` est demandé en plus de
 * `contentDetails` : le quota se compte par requête et non par partie, donc le format
 * — qui sert à détecter les Shorts — ne coûte rien (voir RESUME_TECHNIQUE.md).
 */
export async function recupererDetails(
  ids: string[],
): Promise<{ id: string; dureeS: number | null; estShort: number | null }[]> {
  const details: { id: string; dureeS: number | null; estShort: number | null }[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const lot = ids.slice(i, i + 50);
    const r = await appeler<ReponseVideos>('videos', {
      part: 'contentDetails,player',
      id: lot.join(','),
      maxResults: '50',
      // Sans contrainte de taille, l'iframe est toujours renvoyée en 480×270 et le
      // format de la vidéo est perdu. Avec maxHeight, les dimensions le reflètent.
      maxHeight: '720',
    });
    const vus = new Set<string>();
    for (const item of r.items ?? []) {
      const dureeS = dureeIsoEnSecondes(item.contentDetails?.duration);
      vus.add(item.id);
      details.push({
        id: item.id,
        dureeS,
        estShort: classerShort(dureeS, rapportEmbed(item.player?.embedHtml)),
      });
    }
    // Vidéo supprimée ou privée depuis sa parution dans le flux RSS : on marque une
    // durée à 0 pour ne pas la redemander à chaque synchro.
    for (const id of lot) {
      if (!vus.has(id)) details.push({ id, dureeS: 0, estShort: 0 });
    }
  }
  return details;
}

type ReponseFiches = {
  items?: {
    id: string;
    snippet: {
      title: string;
      channelId: string;
      channelTitle: string;
      publishedAt: string;
      thumbnails?: Record<string, { url: string }>;
    };
  }[];
};

/** Titre, miniature et auteur à jour. Une vidéo absente de la réponse n'existe plus. */
export async function recupererFiches(ids: string[]) {
  const fiches = [];
  for (let i = 0; i < ids.length; i += 50) {
    const r = await appeler<ReponseFiches>('videos', {
      part: 'snippet',
      id: ids.slice(i, i + 50).join(','),
      maxResults: '50',
    });
    for (const { id, snippet: s } of r.items ?? []) {
      fiches.push({
        id,
        chaineId: s.channelId,
        chaineTitre: s.channelTitle,
        titre: s.title,
        publieLe: Date.parse(s.publishedAt),
        miniature: s.thumbnails?.medium?.url ?? s.thumbnails?.default?.url ?? null,
      });
    }
  }
  return fiches;
}
