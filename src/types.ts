// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE

import type { Plateforme } from './plateformes';

/** Chaîne à laquelle l'utilisateur est abonné. */
export type Chaine = {
  id: string;
  titre: string;
  avatar: string | null;
  /** Date de récupération (ms). Sert à la purge des 30 jours imposée par YouTube. */
  recupereLe: number;
  /** Chaîne masquée du flux par l'utilisateur (0/1). */
  masquee: number;
  plateforme: Plateforme;
  /** Ce qu'il faut pour relever la chaîne hors YouTube : adresse d'API ou de flux. */
  adresse: string | null;
  /** 0 : auteur d'une vidéo ajoutée par lien, sans que sa chaîne soit suivie. */
  suivie: number;
  /** Compte lié d'où vient la chaîne (comptes.ts), sinon null. */
  compte: string | null;
};

/** Vidéo du flux. Les champs YouTube sont du cache, les états de lecture sont à nous. */
export type Video = {
  id: string;
  chaineId: string;
  titre: string;
  publieLe: number;
  miniature: string | null;
  /** Durée en secondes. null tant que videos.list n'a pas été appelé. */
  dureeS: number | null;
  /** 1 = Short, 0 = vidéo classique, null = indéterminé. */
  estShort: number | null;
  recupereLe: number;
  plateforme: Plateforme;
  /** Page de la vidéo sur son site. null pour YouTube, où elle se déduit de l'id. */
  url: string | null;
  /** Adresse du lecteur intégré ou du fichier, quand l'id ne suffit pas. */
  lecture: string | null;
  /** Largeur / hauteur, quand la plateforme la donne. */
  rapport: number | null;
};

/** Vidéo telle que la rend une source hors YouTube, avant enregistrement. */
export type VideoRelevee = Omit<Video, 'recupereLe'>;

/** États de lecture : nos données, jamais envoyées à YouTube, jamais purgées. */
export type EtatVideo = {
  videoId: string;
  vueLe: number | null;
  enregistreeLe: number | null;
};

/** Vidéo prête à afficher : cache YouTube + état local + nom de chaîne. */
export type VideoAffichee = Video & {
  chaineTitre: string;
  chaineAvatar: string | null;
  vueLe: number | null;
  enregistreeLe: number | null;
};

export type Ordre = 'recentes' | 'anciennes' | 'courtes' | 'longues' | 'aleatoire';

/** Présentation des listes de vidéos : lignes compactes, ou grandes vignettes empilées. */
export type Affichage = 'liste' | 'flux';

/** Tri et sources choisis par le bouton de filtre, communs aux listes de vidéos. */
export type Filtre = {
  ordre: Ordre;
  /** Sources écartées, et non retenues : une source ajoutée plus tard apparaît d'emblée. */
  exclues: Plateforme[];
};

export const FILTRE_NEUTRE: Filtre = { ordre: 'recentes', exclues: [] };
