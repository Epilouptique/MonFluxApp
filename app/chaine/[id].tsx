// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Flux filtré sur une seule chaîne.

import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import ListeVideos from '../../src/composants/ListeVideos';
import ProfilTiktok from '../../src/composants/ProfilTiktok';
import * as db from '../../src/db';
import type { Chaine } from '../../src/types';

export default function FluxChaine() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const [chaine, setChaine] = useState<Chaine | null>(null);
  const titre = chaine?.titre ?? 'Chaîne';

  useEffect(() => {
    void (async () => {
      const chaines = await db.listerChaines();
      setChaine(chaines.find((x) => x.id === id) ?? null);
    })();
  }, [id]);

  useEffect(() => {
    navigation.setOptions({ title: titre });
  }, [navigation, titre]);

  if (chaine?.plateforme === 'tiktok' && chaine.adresse) {
    return <ProfilTiktok compte={chaine.adresse} />;
  }
  return <ListeVideos chaineId={id} messageVide="Aucune vidéo récente pour cette chaîne." />;
}
