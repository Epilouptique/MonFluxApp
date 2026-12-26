// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Les Shorts, isolés : ils n'encombrent plus le flux mais restent accessibles quand
// c'est ce qu'on cherche.

import React from 'react';
import { Redirect } from 'expo-router';
import ListeVideos from '../../src/composants/ListeVideos';
import { useEtat } from '../../src/etat';

export default function Shorts() {
  const { shortsMelanges } = useEtat();
  // Réglage activé depuis cet onglet, qui n'existe plus : retour au flux.
  if (shortsMelanges) return <Redirect href="/" />;
  return (
    <ListeVideos
      shortsSeuls
      afficherVues
      messageVide="Aucun Short"
    />
  );
}
