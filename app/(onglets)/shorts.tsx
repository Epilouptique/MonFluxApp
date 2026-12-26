// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Les Shorts, isolés : ils n'encombrent plus le flux mais restent accessibles quand
// c'est ce qu'on cherche.

import React, { useCallback } from 'react';
import { useFocusEffect, useNavigation } from 'expo-router';
import ListeVideos from '../../src/composants/ListeVideos';
import { useEtat } from '../../src/etat';

export default function Shorts() {
  const { shortsMelanges } = useEtat();
  const navigation = useNavigation<{ navigate: (ecran: 'index') => void }>();
  // Réglage activé depuis cet onglet, qui n'existe plus : retour au flux.
  useFocusEffect(
    useCallback(() => {
      if (shortsMelanges) navigation.navigate('index');
    }, [shortsMelanges, navigation]),
  );
  return (
    <ListeVideos
      shortsSeuls
      afficherVues
      messageVide="Aucun Short"
    />
  );
}
