// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Le flux : ce qui reste à voir. Ni les vidéos déjà vues, ni les Shorts, sauf réglage
// « Shorts mélangés » — c'est la logique d'un lecteur de flux, la liste se vide à mesure qu'on la consulte.

import React from 'react';
import ListeVideos from '../../src/composants/ListeVideos';
import { useEtat } from '../../src/etat';

export default function Flux() {
  const { shortsMelanges } = useEtat();
  return (
    <ListeVideos
      afficherShorts={shortsMelanges}
      messageVide="Tout est à jour"
    />
  );
}
