// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// VoiceOver (iOS) et TalkBack (Android) : ce que React Native ne fait pas seul.

import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, Text, type StyleProp, type TextStyle } from 'react-native';

/** Dit à voix haute un changement que rien à l'écran ne permet de lire au bon moment. */
export const annoncer = (texte: string): void => AccessibilityInfo.announceForAccessibility(texte);

/** À poser sur un élément décoratif, ou dont le voisin dit déjà le sens. */
export const DECORATIF = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** Message d'erreur, lu dès qu'il apparaît. */
export function Erreur({ style, children }: { style?: StyleProp<TextStyle>; children: string }) {
  // accessibilityLiveRegion n'existe que sur Android : iOS a besoin d'une annonce.
  useEffect(() => {
    if (Platform.OS === 'ios') annoncer(children);
  }, [children]);
  return (
    <Text style={style} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {children}
    </Text>
  );
}
