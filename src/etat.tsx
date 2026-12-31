// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// État partagé : session Google, réglages, filtre des listes et déclenchement de
// l'actualisation. Ce que montre chaque onglet reste déclaré par l'onglet lui-même.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as auth from './auth';
import * as comptes from './comptes';
import * as db from './db';
import { actualiser as lancerActualisation } from './sync';
import { FILTRE_NEUTRE, type Affichage, type Filtre } from './types';

const CLE_LANCER_DIRECT = 'lancer_direct';
/** Posée quand l'utilisateur choisit de se passer de compte Google. */
const CLE_SANS_GOOGLE = 'sans_google';
const CLE_SHORTS_MELANGES = 'shorts_melanges';
const CLE_FILTRE = 'filtre';
const CLE_AFFICHAGE = 'affichage';

/** Un retour au premier plan n'actualise qu'au-delà de ce délai. */
const DELAI_RETOUR_MS = 15 * 60 * 1000;

type Contexte = {
  pret: boolean;
  /** Un compte Google est lié : les abonnements YouTube sont disponibles. */
  connecte: boolean;
  /** L'écran d'accueil est passé, avec ou sans compte Google. */
  entre: boolean;
  /** Toucher une vignette lance la lecture et le plein écran sans étape intermédiaire. */
  lancerDirect: boolean;
  changerLancerDirect: (valeur: boolean) => Promise<void>;
  /** Les Shorts rejoignent le flux, et leur onglet disparaît. */
  shortsMelanges: boolean;
  changerShortsMelanges: (valeur: boolean) => Promise<void>;
  affichage: Affichage;
  changerAffichage: (affichage: Affichage) => Promise<void>;
  /** Tirage du tri aléatoire. Fixe entre deux tirages, sinon la liste sauterait à chaque vidéo vue. */
  tirage: number;
  /** Nouveau tirage. */
  melanger: () => void;
  filtre: Filtre;
  changerFiltre: (filtre: Filtre) => Promise<void>;
  enCours: boolean;
  erreur: string | null;
  /** Incrémenté à chaque changement de données : les écrans s'y abonnent pour relire. */
  revision: number;
  connecter: () => Promise<void>;
  continuerSansGoogle: () => Promise<void>;
  /** Oublie YouTube et le compte Google ; les autres sources restent. */
  deconnecter: () => Promise<void>;
  /** Remet l'application à zéro. */
  toutEffacer: () => Promise<void>;
  actualiser: () => Promise<void>;
  signalerChangement: () => void;
};

/** Entier de 1 à 2^31 - 2 : voir le tri « aleatoire » de db.listerFlux. */
const tirer = () => 1 + Math.floor(Math.random() * 2147483646);

const Ctx = createContext<Contexte | null>(null);

export function FournisseurEtat({ children }: { children: React.ReactNode }) {
  const [pret, setPret] = useState(false);
  const [connecte, setConnecte] = useState(false);
  const [sansGoogle, setSansGoogle] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [lancerDirect, setLancerDirect] = useState(true);
  const [shortsMelanges, setShortsMelanges] = useState(false);
  const [filtre, setFiltre] = useState<Filtre>(FILTRE_NEUTRE);
  const [affichage, setAffichage] = useState<Affichage>('flux');
  const [tirage, setTirage] = useState(tirer);
  const derniereReleve = useRef(0);

  const signalerChangement = useCallback(() => setRevision((r) => r + 1), []);

  const relever = useCallback(async (avecYoutube: boolean) => {
    derniereReleve.current = Date.now();
    setEnCours(true);
    setErreur(null);
    try {
      // Les vidéos s'affichent par vagues, sans attendre la dernière chaîne.
      await lancerActualisation(avecYoutube, signalerChangement);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (message === 'NON_CONNECTE') {
        setConnecte(false);
        setErreur('Session Google expirée : reconnecte-toi.');
        // D'autres sources sont suivies : elles n'ont rien à voir avec Google, on reste
        // donc dans l'application au lieu de revenir à l'écran d'accueil.
        if ((await db.listerChaines()).some((c) => c.plateforme !== 'youtube')) {
          await db.ecrireReglage(CLE_SANS_GOOGLE, '1');
          setSansGoogle(true);
        }
      } else if (message === 'QUOTA_DEPASSE') {
        setErreur("Quota YouTube atteint pour aujourd'hui. Le flux déjà chargé reste lisible.");
      } else {
        setErreur(message);
      }
    } finally {
      // Même après une erreur YouTube : les autres plateformes ont pu rapporter du neuf.
      signalerChangement();
      setEnCours(false);
    }
  }, [signalerChangement]);

  const actualiser = useCallback(() => relever(connecte), [relever, connecte]);

  // Démarrage : ouverture de la base, puis actualisation automatique si l'utilisateur
  // est connecté (décision « à l'ouverture + manuellement »).
  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        const [reglages, ok] = await Promise.all([db.lireReglages(), auth.estConnecte()]);
        if (annule) return;
        const sans = reglages.get(CLE_SANS_GOOGLE) === '1';
        const choix = reglages.get(CLE_FILTRE);
        setSansGoogle(sans);
        // Activé par défaut : toucher une vidéo pour la regarder est le geste attendu,
        // un second appui serait une étape de trop.
        setLancerDirect(reglages.get(CLE_LANCER_DIRECT) !== '0');
        setShortsMelanges(reglages.get(CLE_SHORTS_MELANGES) === '1');
        setAffichage(reglages.get(CLE_AFFICHAGE) === 'liste' ? 'liste' : 'flux');
        if (choix) setFiltre(JSON.parse(choix) as Filtre);
        setConnecte(ok);
        setPret(true);
        if (ok || sans) void relever(ok);
      } catch (e) {
        // Sans ce filet, la moindre panne au démarrage laisse « pret » à false et
        // l'application reste sur un écran vide, sans le moindre message : le pire
        // des symptômes, puisqu'il ne dit rien de sa cause.
        if (annule) return;
        setErreur(
          `Démarrage incomplet : ${e instanceof Error ? e.message : String(e)}`,
        );
        setPret(true);
      }
    })();
    return () => {
      annule = true;
    };
    // Volontairement au montage seulement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const entre = connecte || sansGoogle;

  // Quitter l'application ne la ferme pas : la rouvrir la ramène au premier plan sans
  // repasser par le démarrage. Sans ceci, ni vidéo ni abonnement nouveau n'apparaîtrait.
  useEffect(() => {
    if (!pret || !entre) return;
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active' && Date.now() - derniereReleve.current > DELAI_RETOUR_MS) {
        void actualiser();
      }
    });
    return () => abonnement.remove();
  }, [pret, entre, actualiser]);

  /** Applique un réglage tout de suite, et le défait si la base le refuse. */
  const regler = async (cle: string, valeur: string, appliquer: () => void, defaire: () => void) => {
    appliquer();
    try {
      await db.ecrireReglage(cle, valeur);
    } catch (e) {
      defaire();
      setErreur(`Réglage non enregistré : ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const valeur: Contexte = {
    pret,
    connecte,
    entre,
    enCours,
    erreur,
    revision,
    lancerDirect,
    signalerChangement,
    changerLancerDirect: (v) =>
      regler(CLE_LANCER_DIRECT, v ? '1' : '0', () => setLancerDirect(v), () => setLancerDirect(!v)),
    shortsMelanges,
    changerShortsMelanges: (v) =>
      regler(CLE_SHORTS_MELANGES, v ? '1' : '0', () => setShortsMelanges(v), () => setShortsMelanges(!v)),
    affichage,
    changerAffichage: (a) =>
      regler(CLE_AFFICHAGE, a, () => setAffichage(a), () => setAffichage(affichage)),
    tirage,
    melanger: () => setTirage(tirer()),
    filtre,
    changerFiltre: (f) =>
      regler(CLE_FILTRE, JSON.stringify(f), () => setFiltre(f), () => setFiltre(filtre)),
    connecter: async () => {
      setErreur(null);
      try {
        await auth.connecter();
        setConnecte(true);
        await relever(true);
      } catch (e) {
        setErreur(e instanceof Error ? e.message : String(e));
      }
    },
    deconnecter: async () => {
      await auth.deconnecter();
      await db.effacerYoutube();
      setErreur(null);
      setConnecte(false);
      // Rien d'autre à afficher : retour à l'accueil. Sinon l'application continue.
      if ((await db.listerChaines()).length > 0) {
        await db.ecrireReglage(CLE_SANS_GOOGLE, '1');
        setSansGoogle(true);
      }
      signalerChangement();
    },
    continuerSansGoogle: async () => {
      setErreur(null);
      try {
        await db.ecrireReglage(CLE_SANS_GOOGLE, '1');
        setSansGoogle(true);
      } catch (e) {
        setErreur(e instanceof Error ? e.message : String(e));
      }
    },
    toutEffacer: async () => {
      if (connecte) await auth.deconnecter();
      await comptes.oublierTout();
      await db.toutEffacer();
      setErreur(null);
      setConnecte(false);
      setSansGoogle(false);
      setLancerDirect(true);
      setShortsMelanges(false);
      setFiltre(FILTRE_NEUTRE);
      setAffichage('flux');
      signalerChangement();
    },
    actualiser,
  };

  return <Ctx.Provider value={valeur}>{children}</Ctx.Provider>;
}

export function useEtat(): Contexte {
  const c = useContext(Ctx);
  if (!c) throw new Error('useEtat doit être utilisé dans FournisseurEtat.');
  return c;
}
