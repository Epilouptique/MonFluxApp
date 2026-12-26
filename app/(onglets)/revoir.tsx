// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Toutes les vidéos déjà vues, Shorts compris, la dernière regardée en tête.

import React from 'react';
import ListeVideos from '../../src/composants/ListeVideos';

export default function ARevoir() {
  return (
    <ListeVideos
      vuesSeules
      afficherShorts
      afficherVues
      messageVide="Aucune vidéo vue"
    />
  );
}
