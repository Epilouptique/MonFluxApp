// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Image distante avec solution de repli. Une adresse absente, expirée (TikTok signe les
// siennes pour quelques jours) ou d'un format illisible laissait un cadre noir.

import React, { useState } from 'react';
import { Image, StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ICONES, type Plateforme } from '../plateformes';
import { T } from '../theme';

type Props = {
  uri: string | null;
  /** Version plus fine, essayée d'abord. Si elle manque, `uri` prend sa place. */
  uriLarge?: string | null;
  /** Montrer l'image entière, avec des bandes, plutôt que remplir le cadre. */
  entiere?: boolean;
  plateforme: Plateforme;
  tailleIcone: number;
  style: StyleProp<ImageStyle>;
};

export default function ImageSure({ uri, uriLarge, entiere, plateforme, tailleIcone, style }: Props) {
  // Les adresses en échec, et non un simple drapeau : une nouvelle adresse a droit à son essai.
  const [enEchec, setEnEchec] = useState<string[]>([]);
  const adresse = [uriLarge, uri].find((a) => a && !enEchec.includes(a));
  if (adresse) {
    return (
      <Image
        // « force-cache » : une image déjà reçue s'affiche sans redemander au serveur. iOS le
        // faisait sinon à chaque ouverture, les adresses de YouTube expirant en deux heures.
        source={{ uri: adresse, cache: 'force-cache' }}
        style={style}
        resizeMode={entiere ? 'contain' : 'cover'}
        onError={() => setEnEchec((e) => [...e, adresse])}
      />
    );
  }
  return (
    <View style={[style, s.vide]}>
      <Ionicons name={ICONES[plateforme]} size={tailleIcone} color={T.texteFaible} />
    </View>
  );
}

const s = StyleSheet.create({
  vide: { backgroundColor: T.trait, alignItems: 'center', justifyContent: 'center' },
});
