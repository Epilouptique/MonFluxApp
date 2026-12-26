// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Orchestration d'une actualisation : abonnements (API) → nouvelles vidéos (RSS) → durées des
// seules vidéos inconnues (API). Coût typique : une unité de quota par tranche de 50
// abonnements, plus une ou deux ; l'essentiel du trafic passe par les flux RSS gratuits.
//
// Les abonnements sont relus à chaque fois. Ils ne l'étaient qu'une fois par jour : une
// chaîne suivie entre deux ouvertures pouvait rester invisible jusqu'au lendemain.

import { actualiserComptes } from './comptes';
import * as db from './db';
import { recupererFlux } from './rss';
import { echeanceFlux, releverChaine } from './sources';
import type { Chaine } from './types';
import { recupererAbonnements, recupererDetails } from './youtube';

const CLE_DERNIERE_SYNCHRO = 'derniere_synchro';

export type Avancee = { etape: string; faits?: number; total?: number };

/**
 * Actualise toutes les sources. YouTube et les autres plateformes sont indépendants : une
 * session Google expirée ou un quota atteint ne doit pas empêcher Dailymotion d'arriver.
 * L'erreur YouTube est donc retenue, puis levée une fois le reste enregistré.
 */
export async function actualiser(
  surAvancee?: (a: Avancee) => void,
  avecYoutube = true,
): Promise<{ chaines: number; videos: number; purgees: number }> {
  let erreurYoutube: unknown = null;

  // 1. Abonnements
  if (avecYoutube) {
    try {
      surAvancee?.({ etape: 'Abonnements' });
      const abonnements = await recupererAbonnements();
      // Une réponse vide est plus probablement un incident qu'un compte sans abonnement.
      if (abonnements.length > 0) {
        await db.enregistrerChaines(abonnements);
        // À 1 000, la lecture s'est arrêtée à son plafond : la liste n'est pas complète.
        if (abonnements.length < 1000) await db.retirerDesabonnements(abonnements.map((a) => a.id));
      }
    } catch (e) {
      erreurYoutube = e;
    }
  }

  await actualiserComptes();

  const chaines = await db.listerChaines();
  if (chaines.length === 0) {
    if (erreurYoutube) throw erreurYoutube;
    return { chaines: 0, videos: 0, purgees: 0 };
  }

  // 2. Nouvelles vidéos. Les chaînes masquées sont tout de même relevées : le masquage est
  // un filtre d'affichage, l'utilisateur peut le retirer à tout moment.
  // Quota atteint ou panne de l'API : les flux RSS, eux, répondent toujours. Seule une
  // session close arrête YouTube.
  const sessionClose = erreurYoutube instanceof Error && erreurYoutube.message === 'NON_CONNECTE';
  const youtube = avecYoutube && !sessionClose
    ? chaines.filter((c) => c.plateforme === 'youtube')
    : [];
  // Un compte Vimeo lié a déjà livré les vidéos de ses auteurs, en une seule requête.
  const autres = chaines.filter(
    (c) => c.plateforme !== 'youtube' && c.plateforme !== 'tiktok' && c.compte !== 'vimeo',
  );
  let videos = 0;
  if (youtube.length > 0) {
    surAvancee?.({ etape: 'Nouvelles vidéos', faits: 0, total: youtube.length });
    const entrees = await recupererFlux(
      youtube.map((c) => c.id),
      6,
      (faits, total) => surAvancee?.({ etape: 'Nouvelles vidéos', faits, total }),
    );
    await db.enregistrerVideos(entrees);
    videos += entrees.length;
  }
  if (autres.length > 0) {
    surAvancee?.({ etape: 'Autres plateformes', faits: 0, total: autres.length });
    videos += await releverAutres(autres);
  }

  // 3. Durées YouTube manquantes (sert aussi au filtre Shorts)
  if (youtube.length > 0 && !erreurYoutube) {
    try {
      const sansDuree = await db.videosSansDuree(300);
      if (sansDuree.length > 0) {
        surAvancee?.({ etape: 'Durées', faits: 0, total: sansDuree.length });
        await db.enregistrerDurees(await recupererDetails(sansDuree));
      }
    } catch (e) {
      erreurYoutube = e;
    }
  }

  // 4. Respect des 30 jours de conservation imposés par les règles de l'API
  const purgees = await db.purgerCache();
  if (erreurYoutube) throw erreurYoutube;
  await db.ecrireReglage(CLE_DERNIERE_SYNCHRO, String(Date.now()));
  return { chaines: chaines.length, videos, purgees };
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
