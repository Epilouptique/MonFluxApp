// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Flux filtré sur une seule chaîne.

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import ListeVideos from '../../src/composants/ListeVideos';
import ProfilTiktok from '../../src/composants/ProfilTiktok';
import * as db from '../../src/db';
import { useEtat } from '../../src/etat';
import { T } from '../../src/theme';
import type { Chaine } from '../../src/types';

export default function FluxChaine() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const [chaine, setChaine] = useState<Chaine | null>(null);
  const [relaisTiktok, setRelaisTiktok] = useState(false);
  const { shortsMelanges } = useEtat();
  const titre = chaine?.titre ?? 'Chaîne';

  useEffect(() => {
    void (async () => {
      const chaines = await db.listerChaines();
      setChaine(chaines.find((x) => x.id === id) ?? null);
      setRelaisTiktok(await db.estRelaisTiktok(id));
    })();
  }, [id]);

  useEffect(() => {
    navigation.setOptions({ title: titre });
  }, [navigation, titre]);

  if (chaine?.plateforme === 'tiktok' && chaine.adresse) {
    return <ProfilTiktok compte={chaine.adresse} />;
  }
  // Toutes les vidéos d'un flux TikTok sont verticales : sans les Shorts, sa page serait vide.
  return (
    <>
      {relaisTiktok ? (
        <Text style={s.note}>Flux TikTok, fonction expérimentale : des vidéos peuvent manquer.</Text>
      ) : null}
      <ListeVideos
        chaineId={id}
        afficherShorts={relaisTiktok || shortsMelanges}
        messageVide="Aucune vidéo récente"
      />
    </>
  );
}

const s = StyleSheet.create({
  note: {
    color: T.texteFaible,
    backgroundColor: T.fond,
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: T.espace,
    paddingBottom: T.espace,
  },
});
