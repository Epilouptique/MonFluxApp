// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Comptes liés hors YouTube : l'utilisateur donne son identifiant, l'application en déduit
// les chaînes à suivre et tient la liste à jour, comme elle le fait avec Google.
//
//   Dailymotion, Vimeo : les abonnements d'un compte sont publics, son nom suffit. Leurs
//     connexions OAuth demandent un code secret (ou expirent au bout d'une heure chez
//     Vimeo) : elles n'apporteraient rien de plus.
//   PeerTube : les abonnements sont privés. Connexion à l'instance par sa propre API ; le
//     mot de passe n'est jamais conservé, seul le jeton l'est, dans le Trousseau.
//   TikTok : aucun accès aux abonnements, même connecté. D'où son absence ici.

import * as SecureStore from 'expo-secure-store';
import * as db from './db';
import {
  abonnementsDailymotion,
  abonnementsVimeo,
  charger,
  chaineDepuisActeurPt,
  ErreurSource,
  type ActeurPt,
  type ChaineRelevee,
} from './sources';

export type PlateformeCompte = 'dailymotion' | 'vimeo' | 'peertube';
export type Compte = {
  plateforme: PlateformeCompte;
  nom: string;
  /** Instance PeerTube. */
  hote?: string;
  /** Dernière lecture des abonnements (ms). */
  luLe: number;
  /** L'instance a refusé le jeton : il faut se reconnecter. */
  expire?: boolean;
};

/** Mot de passe ou jeton refusé, à distinguer d'une panne de réseau. */
class Refus extends ErreurSource {}

/** Le compte PeerTube exige un code de double authentification. */
export class CodeRequis extends ErreurSource {}

const PLATEFORMES: PlateformeCompte[] = ['dailymotion', 'vimeo', 'peertube'];
const FRAICHEUR_MS = 24 * 3600 * 1000;
const CLE_JETONS = 'peertube_jetons';
const cle = (p: PlateformeCompte) => `compte_${p}`;

export async function lister(): Promise<Compte[]> {
  const lus = await Promise.all(PLATEFORMES.map((p) => db.lireReglage(cle(p))));
  return lus.flatMap((v) => (v ? [JSON.parse(v) as Compte] : []));
}

const enregistrer = (c: Compte) => db.ecrireReglage(cle(c.plateforme), JSON.stringify(c));

/* ----------------------------------------------------------------- PeerTube */

type Jetons = {
  hote: string;
  clientId: string;
  clientSecret: string;
  acces: string;
  rafraichissement: string;
  expireLe: number;
};

async function demanderJetons(
  hote: string,
  client: { clientId: string; clientSecret: string },
  champs: Record<string, string>,
  code?: string,
): Promise<Jetons> {
  const corps = Object.entries({
    client_id: client.clientId,
    client_secret: client.clientSecret,
    ...champs,
  })
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  const r = await charger(`https://${hote}/api/v1/users/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(code ? { 'x-peertube-otp': code } : {}),
    },
    body: corps,
  });
  const j = (await r.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    code?: string;
  };
  if (!r.ok || !j.access_token || !j.refresh_token) {
    if (j.code === 'missing_two_factor') throw new CodeRequis('Code de double authentification');
    if (j.code === 'invalid_two_factor') throw new CodeRequis('Code incorrect.');
    if (r.status === 429 || r.status >= 500) {
      throw new ErreurSource('Le site ne répond pas pour le moment. Réessaie plus tard.');
    }
    throw new Refus('Identifiant ou mot de passe incorrect.');
  }
  return {
    hote,
    ...client,
    acces: j.access_token,
    rafraichissement: j.refresh_token,
    expireLe: Date.now() + (j.expires_in ?? 3600) * 1000,
  };
}

const garderJetons = (j: Jetons) =>
  SecureStore.setItemAsync(CLE_JETONS, JSON.stringify(j), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });

async function lireJetons(): Promise<Jetons | null> {
  const v = await SecureStore.getItemAsync(CLE_JETONS);
  return v ? (JSON.parse(v) as Jetons) : null;
}

async function abonnementsPeertube(jetons: Jetons): Promise<ChaineRelevee[]> {
  const chaines: ChaineRelevee[] = [];
  for (let debut = 0; debut < 1000; debut += 100) {
    const r = await charger(
      `https://${jetons.hote}/api/v1/users/me/subscriptions?count=100&start=${debut}`,
      { headers: { Authorization: `Bearer ${jetons.acces}` } },
    );
    if (r.status === 401) throw new Refus('Session PeerTube expirée.');
    if (!r.ok) throw new ErreurSource('Le site ne répond pas pour le moment. Réessaie plus tard.');
    const { data = [] } = (await r.json()) as { data?: ActeurPt[] };
    chaines.push(...data.map((a) => chaineDepuisActeurPt(jetons.hote, a)));
    if (data.length < 100) break;
  }
  return chaines;
}

/* ------------------------------------------------------------------- lecture */

async function relever(compte: Compte): Promise<number> {
  const { plateforme, nom } = compte;
  let total: number;
  if (plateforme === 'vimeo') {
    // Vimeo rend les dernières vidéos des comptes suivis, pas la liste de ces comptes :
    // leurs auteurs s'ajoutent donc au fil de l'eau, et partent avec leurs vidéos.
    const { chaines, videos } = await abonnementsVimeo(nom);
    await db.synchroniserCompte(plateforme, chaines, false);
    await db.enregistrerVideos(videos);
    await db.retirerChainesVides(plateforme);
    total = chaines.length;
  } else {
    let chaines: ChaineRelevee[];
    if (plateforme === 'dailymotion') {
      chaines = await abonnementsDailymotion(nom);
    } else {
      let jetons = await lireJetons();
      if (!jetons) throw new Refus('Session PeerTube expirée.');
      if (jetons.expireLe < Date.now() + 60_000) {
        jetons = await demanderJetons(jetons.hote, jetons, {
          grant_type: 'refresh_token',
          refresh_token: jetons.rafraichissement,
        });
        await garderJetons(jetons);
      }
      chaines = await abonnementsPeertube(jetons);
    }
    await db.synchroniserCompte(plateforme, chaines, true);
    total = chaines.length;
  }
  await enregistrer({ ...compte, luLe: Date.now(), expire: false });
  return total;
}

/**
 * Une opération à la fois : délier un compte pendant qu'une actualisation le relit le
 * ferait réapparaître.
 */
let derniere: Promise<unknown> = Promise.resolve();
function exclusif<R>(tache: () => Promise<R>): Promise<R> {
  const suite = derniere.then(tache);
  derniere = suite.catch(() => undefined);
  return suite;
}

/** Une fois par jour, sauf Vimeo qui livre ses vidéos par cette voie. Ne lève jamais. */
export async function actualiserComptes(): Promise<void> {
  for (const p of PLATEFORMES) {
    await exclusif(async () => {
      const c = (await lister()).find((x) => x.plateforme === p);
      if (!c || (p !== 'vimeo' && Date.now() - c.luLe < FRAICHEUR_MS)) return;
      try {
        await relever(c);
      } catch (e) {
        // Les chaînes déjà connues restent suivies : elles se relèvent sans le compte.
        if (e instanceof Refus) await enregistrer({ ...c, expire: true });
      }
    });
  }
}

/* ------------------------------------------------------------------- liaison */

const AUCUN = 'Ce compte n’est abonné à aucune chaîne.';

/** Lie un compte Dailymotion ou Vimeo par son nom public. */
export async function lier(plateforme: 'dailymotion' | 'vimeo', saisie: string): Promise<void> {
  const nom = saisie.trim().replace(/^@/, '');
  if (!/^[\w.-]+$/.test(nom)) {
    throw new ErreurSource(
      nom.includes('@') ? 'Il faut le nom d’utilisateur, pas l’e-mail.' : 'Nom d’utilisateur invalide.',
    );
  }
  // Lecture avant remplacement : une faute de frappe ne doit pas défaire le compte en place.
  const trouvees =
    plateforme === 'vimeo'
      ? (await abonnementsVimeo(nom)).chaines
      : await abonnementsDailymotion(nom);
  if (trouvees.length === 0) throw new ErreurSource(AUCUN);
  await exclusif(async () => {
    await retirer(plateforme);
    await relever({ plateforme, nom, luLe: 0 });
  });
}

/** Ouvre une session sur une instance PeerTube. Le mot de passe ne sert qu'ici. */
export async function lierPeertube(
  instance: string,
  nom: string,
  motDePasse: string,
  code?: string,
): Promise<void> {
  const hote = /^(?:https?:\/\/)?([a-z0-9.-]+\.[a-z]{2,}(?::\d+)?)/i.exec(instance.trim())?.[1]?.toLowerCase();
  if (!hote) throw new ErreurSource('Instance invalide.');
  const r = await charger(`https://${hote}/api/v1/oauth-clients/local`);
  const client = (await r.json().catch(() => null)) as {
    client_id?: string;
    client_secret?: string;
  } | null;
  if (!r.ok || !client?.client_id || !client.client_secret) {
    throw new ErreurSource('Ce site n’est pas une instance PeerTube.');
  }
  const jetons = await demanderJetons(
    hote,
    { clientId: client.client_id, clientSecret: client.client_secret },
    { grant_type: 'password', response_type: 'code', username: nom.trim(), password: motDePasse },
    code?.trim() || undefined,
  );
  if ((await abonnementsPeertube(jetons)).length === 0) throw new ErreurSource(AUCUN);
  await exclusif(async () => {
    await retirer('peertube');
    await garderJetons(jetons);
    await relever({ plateforme: 'peertube', nom: nom.trim(), hote, luLe: 0 });
  });
}

/** Délie un compte et retire ses chaînes. « À regarder » est conservé. */
export const oublier = (plateforme: PlateformeCompte): Promise<void> =>
  exclusif(() => retirer(plateforme));

async function retirer(plateforme: PlateformeCompte): Promise<void> {
  if (plateforme === 'peertube') {
    const j = await lireJetons();
    await SecureStore.deleteItemAsync(CLE_JETONS);
    if (j) {
      // Au mieux : hors ligne, le jeton expirera de lui-même.
      await charger(`https://${j.hote}/api/v1/users/revoke-token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${j.acces}` },
      }).catch(() => undefined);
    }
  }
  await db.synchroniserCompte(plateforme, [], true);
  await db.effacerReglage(cle(plateforme));
}

export async function oublierTout(): Promise<void> {
  for (const c of await lister()) await oublier(c.plateforme);
}
