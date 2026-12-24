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
  plateforme: Plateforme;
  tailleIcone: number;
  style: StyleProp<ImageStyle>;
};

export default function ImageSure({ uri, plateforme, tailleIcone, style }: Props) {
  // L'adresse en échec, et non un simple drapeau : une nouvelle adresse a droit à son essai.
  const [enEchec, setEnEchec] = useState<string | null>(null);
  if (uri && uri !== enEchec) {
    return (
      <Image source={{ uri }} style={style} resizeMode="cover" onError={() => setEnEchec(uri)} />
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
