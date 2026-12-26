// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Liste chronologique partagée par tous les onglets. Chaque onglet déclare lui-même
// ce qu'il montre ; le filtre de l'en-tête (tri, sources) s'applique par-dessus.

import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Erreur } from '../accessibilite';
import * as db from '../db';
import { useEtat } from '../etat';
import { adressePublique, seulementAilleurs } from '../lecteurs';
import { T } from '../theme';
import { FILTRE_NEUTRE, type VideoAffichee } from '../types';
import BoutonAjout from './BoutonAjout';
import VignetteVideo from './VignetteVideo';
import VignetteGlissante from './VignetteGlissante';

type Props = {
  afficherShorts?: boolean;
  afficherVues?: boolean;
  shortsSeuls?: boolean;
  chaineId?: string;
  enregistreesSeules?: boolean;
  /** « À revoir » : uniquement les vidéos déjà vues. */
  vuesSeules?: boolean;
  messageVide: string;
};

export default function ListeVideos({
  afficherShorts = false,
  afficherVues = false,
  shortsSeuls,
  chaineId,
  enregistreesSeules,
  vuesSeules,
  messageVide,
}: Props) {
  // L'avancée de la synchronisation n'est volontairement pas affichée : elle se
  // produit à chaque ouverture et n'appelle aucune décision de l'utilisateur.
  const { revision, enCours, erreur, filtre, actualiser, signalerChangement } = useEtat();
  // La page d'une chaîne n'a pas le bouton de filtre : elle ne doit pas en subir l'effet.
  const { ordre, exclues } = chaineId ? FILTRE_NEUTRE : filtre;
  const router = useRouter();
  const [videos, setVideos] = useState<VideoAffichee[]>([]);
  const [charge, setCharge] = useState(false);

  // La lecture est asynchrone et les filtres peuvent changer avant qu'elle n'aboutisse :
  // sans le drapeau d'abandon, une requête lancée plus tôt mais revenue plus tard
  // réécrirait la liste avec le résultat de l'ancien filtre.
  useEffect(() => {
    let abandonne = false;
    void (async () => {
      const liste = await db.listerFlux({
        afficherShorts,
        afficherVues,
        shortsSeuls,
        chaineId,
        enregistreesSeules,
        vuesSeules,
        ordre,
        exclues,
      });
      if (abandonne) return;
      setVideos(liste);
      setCharge(true);
    })();
    return () => {
      abandonne = true;
    };
  }, [
    afficherShorts,
    afficherVues,
    shortsSeuls,
    chaineId,
    enregistreesSeules,
    vuesSeules,
    ordre,
    exclues,
    revision,
  ]);

  const basculerEnregistrement = useCallback(
    async (id: string) => {
      await db.basculerEnregistrement(id);
      signalerChangement();
    },
    [signalerChangement],
  );

  const basculerVue = useCallback(
    async (video: VideoAffichee) => {
      await db.marquerVue(video.id, video.vueLe == null);
      signalerChangement();
    },
    [signalerChangement],
  );

  const ouvrir = useCallback(
    async (video: VideoAffichee) => {
      if (seulementAilleurs(video)) {
        try {
          await Linking.openURL(adressePublique(video));
          // La lecture nous échappe : l'ouverture vaut « vue ».
          await db.marquerVue(video.id, true);
          signalerChangement();
          return;
        } catch {
          // Aucune application pour ce lien : l'écran de la vidéo permet de le partager.
        }
      }
      router.push({ pathname: '/video/[id]', params: { id: video.id } });
    },
    [router, signalerChangement],
  );

  return (
    <View style={s.conteneur}>
      {erreur ? <Erreur style={s.erreur}>{erreur}</Erreur> : null}
      <FlatList
        data={videos}
        keyExtractor={(v) => v.id}
        renderItem={({ item }) => (
          <VignetteGlissante
            enregistree={item.enregistreeLe != null}
            vue={item.vueLe != null}
            onEnregistrer={() => void basculerEnregistrement(item.id)}
            onMarquerVue={() => void basculerVue(item)}
          >
            <VignetteVideo
              video={item}
              attenuerVue={!vuesSeules}
              onOuvrir={() => void ouvrir(item)}
              onEnregistrer={() => void basculerEnregistrement(item.id)}
              onMarquerVue={() => void basculerVue(item)}
            />
          </VignetteGlissante>
        )}
        refreshControl={
          <RefreshControl
            refreshing={enCours}
            onRefresh={() => void actualiser()}
            tintColor={T.texteFaible}
          />
        }
        ListEmptyComponent={
          charge && !enCours ? (
            <View style={s.zoneVide}>
              <Text style={s.vide}>{exclues.length > 0 ? 'Aucune vidéo' : messageVide}</Text>
              {chaineId || shortsSeuls || vuesSeules || exclues.length > 0 ? null : <BoutonAjout />}
            </View>
          ) : (
            <></>
          )
        }
        initialNumToRender={10}
        windowSize={7}
      />
    </View>
  );
}

const s = StyleSheet.create({
  conteneur: { flex: 1, backgroundColor: T.fond },
  zoneVide: { paddingHorizontal: T.espace },
  vide: { color: T.texteFaible, textAlign: 'center', padding: 32, lineHeight: 21 },
  erreur: {
    color: T.texte,
    backgroundColor: T.accentFaible,
    padding: T.espace,
    fontSize: 13,
  },
});
