// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Orchestration d'une actualisation : abonnements (API) → nouvelles vidéos (RSS) → durées des
// seules vidéos inconnues (API). Coût typique : une unité de quota par tranche de 50
// abonnements, plus une ou deux ; l'essentiel du trafic passe par les flux RSS gratuits.
//
// Les abonnements sont relus à chaque fois. Ils ne l'étaient qu'une fois par jour : une
// chaîne suivie entre deux ouvertures pouvait rester invisible jusqu'au lendemain.

import { actualiserComptes } from './comptes';
import * as db from './db';
import { recupererFlux, type EntreeRss } from './rss';
import { echeanceFlux, releverChaine } from './sources';
import type { Chaine } from './types';
import { recupererAbonnements, recupererDetails, recupererFiches } from './youtube';

const CLE_DERNIERE_SYNCHRO = 'derniere_synchro';

/**
 * Chaînes YouTube relevées et affichées d'abord. Une vague de plus coûte au pire une unité de
 * quota, les durées se demandant par lots de 50 vidéos.
 */
const PREMIERE_VAGUE = 40;

/**
 * Actualise toutes les sources. YouTube et les autres plateformes sont indépendants, donc
 * relevés en même temps : une session Google expirée ou un quota atteint ne doit pas empêcher
 * Dailymotion d'arriver. L'erreur YouTube est levée une fois tout enregistré.
 *
 * `surNouveautes` : des vidéos viennent d'être enregistrées, d'autres suivent.
 */
export async function actualiser(
  avecYoutube = true,
  surNouveautes?: () => void,
): Promise<{ chaines: number; videos: number; purgees: number }> {
  // allSettled et non all : chaque branche va au bout avant qu'une panne ne soit signalée.
  const branches = await Promise.allSettled([
    avecYoutube ? actualiserYoutube(surNouveautes) : { videos: 0, erreur: null },
    actualiserAutres(surNouveautes),
  ]);
  const [youtube, autres] = branches.map((b) => {
    if (b.status === 'rejected') throw b.reason;
    return b.value;
  });

  const chaines = (await db.listerChaines()).length;
  if (chaines === 0) {
    if (youtube.erreur) throw youtube.erreur;
    return { chaines: 0, videos: 0, purgees: 0 };
  }

  // Respect des 30 jours de conservation imposés par les règles de l'API
  const purgees = await db.purgerCache();
  if (youtube.erreur) throw youtube.erreur;
  await db.ecrireReglage(CLE_DERNIERE_SYNCHRO, String(Date.now()));
  return { chaines, videos: youtube.videos + autres.videos, purgees };
}

type Bilan = { videos: number; erreur: unknown };

async function actualiserYoutube(surNouveautes?: () => void): Promise<Bilan> {
  let erreur: unknown = null;
  let videos = 0;

  // Les flux des chaînes déjà connues partent pendant la lecture des abonnements.
  const premieres = await db.chainesActives(PREMIERE_VAGUE);
  const enAvance = recupererFlux(premieres);

  // 1. Abonnements
  try {
    const abonnements = await recupererAbonnements();
    // Une réponse vide est plus probablement un incident qu'un compte sans abonnement.
    if (abonnements.length > 0) {
      await db.enregistrerChaines(abonnements);
      // À 1 000, la lecture s'est arrêtée à son plafond : la liste n'est pas complète.
      if (abonnements.length < 1000) await db.retirerDesabonnements(abonnements.map((a) => a.id));
    }
  } catch (e) {
    // Quota atteint ou panne de l'API : les flux RSS, eux, répondent toujours. Seule une
    // session close arrête YouTube.
    if (e instanceof Error && e.message === 'NON_CONNECTE') return { videos, erreur: e };
    erreur = e;
  }

  // Vidéos gardées dans « À regarder » : à rafraîchir avant que la purge des 30 jours ne les prenne.
  if (!erreur) {
    try {
      const anciennes = await db.videosARafraichir();
      if (anciennes.length > 0) {
        await db.enregistrerRafraichies(anciennes, await recupererFiches(anciennes));
      }
    } catch (e) {
      erreur = e;
    }
  }

  // Chaque vague est enregistrée avec ses durées : sans elles, les Shorts traverseraient le
  // flux avant d'en être retirés.
  const enregistrer = async (entrees: EntreeRss[]) => {
    await db.enregistrerVideos(entrees);
    videos += entrees.length;
    if (erreur) return;
    try {
      const sansDuree = await db.videosSansDuree(300);
      if (sansDuree.length > 0) await db.enregistrerDurees(await recupererDetails(sansDuree));
    } catch (e) {
      erreur = e;
    }
  };

  // 2. Nouvelles vidéos. Les chaînes masquées sont tout de même relevées : le masquage est
  // un filtre d'affichage, l'utilisateur peut le retirer à tout moment.
  const suivies = new Set(
    (await db.listerChaines()).filter((c) => c.plateforme === 'youtube').map((c) => c.id),
  );
  // Une chaîne quittée entre-temps ne doit pas ramener ses vidéos.
  const recues = (await enAvance).filter((v) => suivies.has(v.chaineId));
  for (const id of premieres) suivies.delete(id);
  let reste = [...suivies];
  if (premieres.length > 0) {
    await enregistrer(recues);
  } else {
    // Première ouverture : aucune chaîne n'était connue.
    await enregistrer(await recupererFlux(reste.slice(0, PREMIERE_VAGUE)));
    reste = reste.slice(PREMIERE_VAGUE);
  }
  if (reste.length > 0) {
    surNouveautes?.();
    await enregistrer(await recupererFlux(reste));
  }
  return { videos, erreur };
}

async function actualiserAutres(surNouveautes?: () => void): Promise<Bilan> {
  await actualiserComptes();
  // Un compte Vimeo lié a déjà livré les vidéos de ses auteurs, en une seule requête.
  const autres = (await db.listerChaines()).filter(
    (c) => c.plateforme !== 'youtube' && c.plateforme !== 'tiktok' && c.compte !== 'vimeo',
  );
  const videos = autres.length > 0 ? await releverAutres(autres) : 0;
  if (videos > 0) surNouveautes?.();
  return { videos, erreur: null };
}

/** Quatre chaînes à la fois ; une source en panne n'arrête pas les suivantes. */
async function releverAutres(chaines: Chaine[]): Promise<number> {
  const file = [...chaines];
  const relevees: Awaited<ReturnType<typeof releverChaine>> = [];
  await Promise.all(
    Array.from({ length: Math.min(4, file.length) }, async () => {
      for (let c = file.shift(); c; c = file.shift()) {
        // Certains services de flux annoncent quand revenir. Conservé d'une ouverture à
        // l'autre : sans cela, chaque lancement de l'application les solliciterait.
        const cle = `echeance:${c.id}`;
        if (c.plateforme === 'rss') {
          const connue = echeanceFlux(c.adresse ?? '') ?? Number((await db.lireReglage(cle)) ?? 0);
          if (connue > Date.now()) continue;
        }
        try {
          relevees.push(...(await releverChaine(c)));
        } catch {
          // Source injoignable : ses vidéos déjà relevées restent affichées.
        }
        const echeance = c.plateforme === 'rss' ? echeanceFlux(c.adresse ?? '') : null;
        if (echeance) await db.ecrireReglage(cle, String(echeance));
      }
    }),
  );
  await db.enregistrerVideos(relevees);
  return relevees.length;
}
