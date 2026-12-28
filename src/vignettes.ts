// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Préparation des vignettes, sans rendu ni réseau.

import type { Video, VideoAffichee } from './types';

/**
 * Miniature pour l'affichage « Flux », où l'image occupe la largeur de l'écran. Celle du flux
 * RSS de YouTube ne fait que 480 points, bandes noires comprises. Elle existe presque toujours
 * en 1280 × 720 ; les rares vidéos qui n'en ont pas se rabattent sur l'ordinaire (ImageSure).
 */
export function miniatureLarge(v: Pick<Video, 'id' | 'plateforme'>): string | null {
  return v.plateforme === 'youtube' ? `https://i.ytimg.com/vi/${v.id}/hq720.jpg` : null;
}

/** Même contenu à l'écran. La date de relevé change à chaque actualisation, sans rien montrer. */
function identiques(a: VideoAffichee, b: VideoAffichee): boolean {
  return (Object.keys(b) as (keyof VideoAffichee)[]).every(
    (cle) => cle === 'recupereLe' || a[cle] === b[cle],
  );
}

/**
 * Reprend les objets déjà affichés pour les vidéos qui n'ont pas changé : leurs vignettes ne
 * sont alors pas redessinées. Une actualisation relit la liste plusieurs fois.
 */
export function reprendre(affichees: VideoAffichee[], lues: VideoAffichee[]): VideoAffichee[] {
  const connues = new Map(affichees.map((v) => [v.id, v]));
  return lues.map((v) => {
    const connue = connues.get(v.id);
    return connue && identiques(connue, v) ? connue : v;
  });
}
