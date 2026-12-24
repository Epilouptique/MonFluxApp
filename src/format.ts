// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE

/**
 * Détection des Shorts. L'API n'expose aucun indicateur ; deux signaux combinés
 * suffisent, et aucun ne coûte de quota supplémentaire :
 *
 *   - la durée : au-delà de 180 s, une vidéo n'est jamais un Short ;
 *   - le format : un Short est vertical ou carré. Le rapport largeur/hauteur se lit
 *     dans le code d'intégration renvoyé par videos.list avec part=player, dans la
 *     requête qu'on fait déjà pour les durées.
 *
 * Mesuré sur 120 vidéos de 161 chaînes réelles, étalonné contre la redirection de
 * youtube.com/shorts/<id> : 100 % de justesse, aucune erreur dans un sens ni dans
 * l'autre. La durée seule tombait à 87,5 % avec 15 brèves masquées — l'erreur qui
 * compte, puisqu'elle fait disparaître du flux des vidéos qu'on voulait voir.
 * Tableau complet des règles comparées dans RESUME_TECHNIQUE.md.
 *
 * Constantes placées ici, et non dans youtube.ts, pour rester testables sans charger
 * les modules natifs d'authentification.
 */
export const SEUIL_SHORT_S = 180;

/** Au-delà, la vidéo est en format paysage : ce n'est pas un Short. */
export const SEUIL_RAPPORT = 1;

/** Rapport largeur/hauteur lu dans le code d'intégration de videos.list. */
export function rapportEmbed(html: string | null | undefined): number | null {
  const l = /width="(\d+)"/.exec(html || '');
  const h = /height="(\d+)"/.exec(html || '');
  if (!l || !h || Number(h[1]) === 0) return null;
  return Number(l[1]) / Number(h[1]);
}

/**
 * 1 = Short, 0 = vidéo classique, null = indéterminé (on n'invente pas : une vidéo
 * dont on ne sait rien reste visible, c'est le sens du doute ici).
 */
export function classerShort(
  dureeS: number | null,
  rapport: number | null,
): number | null {
  if (dureeS == null) return null;
  if (dureeS > SEUIL_SHORT_S) return 0;
  if (rapport == null) return null;
  return rapport <= SEUIL_RAPPORT ? 1 : 0;
}

/** Convertit une durée ISO 8601 de l'API YouTube (PT1H2M3S) en secondes. */
export function dureeIsoEnSecondes(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return null;
  const [, j, h, mn, s] = m;
  return (
    Number(j || 0) * 86400 + Number(h || 0) * 3600 + Number(mn || 0) * 60 + Number(s || 0)
  );
}

/** 0:42, 12:05, 1:02:40 */
export function dureeLisible(secondes: number | null): string {
  if (secondes == null) return '';
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  const s = secondes % 60;
  const deux = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${deux(m)}:${deux(s)}` : `${m}:${deux(s)}`;
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Durée lue par VoiceOver et TalkBack : « 12:05 » y serait dit comme une heure. */
export function dureeParlee(secondes: number): string {
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  const s = secondes % 60;
  return [
    h ? pluriel(h, 'heure') : '',
    m ? pluriel(m, 'minute') : '',
    s && !h ? pluriel(s, 'seconde') : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Même date que dateRelative, sans abréviation. */
export function dateParlee(ms: number, maintenant = Date.now()): string {
  return dateRelative(ms, maintenant).replace(/^il y a (\d+) (min|h|j)$/, (_, n, u) => {
    const mot = u === 'min' ? 'minute' : u === 'h' ? 'heure' : 'jour';
    return `il y a ${pluriel(Number(n), mot)}`;
  });
}

/** « il y a 3 h », « il y a 2 j ». Volontairement court : la vignette est étroite. */
export function dateRelative(ms: number, maintenant = Date.now()): string {
  const d = Math.max(0, Math.floor((maintenant - ms) / 1000));
  if (d < 60) return "à l'instant";
  if (d < 3600) return `il y a ${Math.floor(d / 60)} min`;
  if (d < 86400) return `il y a ${Math.floor(d / 3600)} h`;
  if (d < 2592000) return `il y a ${Math.floor(d / 86400)} j`;
  return new Date(ms).toLocaleDateString('fr-FR');
}
