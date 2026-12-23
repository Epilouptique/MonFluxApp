// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// État partagé : session Google et déclenchement de l'actualisation. Les filtres
// d'affichage ne sont plus ici : chaque onglet déclare ce qu'il montre, il n'y a donc
// plus de réglage global susceptible de le contredire.

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as auth from './auth';
import * as comptes from './comptes';
import * as db from './db';
import { actualiser as lancerActualisation, type Avancee } from './sync';

/** Clé du seul réglage restant : les filtres d'affichage sont portés par les onglets. */
const CLE_LANCER_DIRECT = 'lancer_direct';
/** Posée quand l'utilisateur choisit de se passer de compte Google. */
const CLE_SANS_GOOGLE = 'sans_google';

type Contexte = {
  pret: boolean;
  /** Un compte Google est lié : les abonnements YouTube sont disponibles. */
  connecte: boolean;
  /** L'écran d'accueil est passé, avec ou sans compte Google. */
  entre: boolean;
  /** Toucher une vignette lance la lecture et le plein écran sans étape intermédiaire. */
  lancerDirect: boolean;
  changerLancerDirect: (valeur: boolean) => Promise<void>;
  enCours: boolean;
  avancee: Avancee | null;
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

const Ctx = createContext<Contexte | null>(null);

export function FournisseurEtat({ children }: { children: React.ReactNode }) {
  const [pret, setPret] = useState(false);
  const [connecte, setConnecte] = useState(false);
  const [sansGoogle, setSansGoogle] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [avancee, setAvancee] = useState<Avancee | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [lancerDirect, setLancerDirect] = useState(true);

  const signalerChangement = useCallback(() => setRevision((r) => r + 1), []);

  const relever = useCallback(async (avecYoutube: boolean) => {
    setEnCours(true);
    setErreur(null);
    try {
      await lancerActualisation(setAvancee, false, avecYoutube);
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
      setAvancee(null);
    }
  }, [signalerChangement]);

  const actualiser = useCallback(() => relever(connecte), [relever, connecte]);

  // Démarrage : ouverture de la base, puis actualisation automatique si l'utilisateur
  // est connecté (décision « à l'ouverture + manuellement »).
  useEffect(() => {
    let annule = false;
    (async () => {
      try {
        await db.ouvrir();
        // Activé par défaut : toucher une vidéo pour la regarder est le geste attendu,
        // le double appui actuel est une étape de trop.
        const direct = await db.lireReglage(CLE_LANCER_DIRECT);
        const ok = await auth.estConnecte();
        const sans = (await db.lireReglage(CLE_SANS_GOOGLE)) === '1';
        if (annule) return;
        setSansGoogle(sans);
        setLancerDirect(direct == null ? true : direct === '1');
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

  const valeur: Contexte = {
    pret,
    connecte,
    entre: connecte || sansGoogle,
    enCours,
    avancee,
    erreur,
    revision,
    lancerDirect,
    signalerChangement,
    changerLancerDirect: async (valeur) => {
      setLancerDirect(valeur);
      try {
        await db.ecrireReglage(CLE_LANCER_DIRECT, valeur ? '1' : '0');
      } catch (e) {
        setLancerDirect(!valeur);
        setErreur(`Réglage non enregistré : ${e instanceof Error ? e.message : String(e)}`);
      }
    },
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
