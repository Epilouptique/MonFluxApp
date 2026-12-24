// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Accès en toutes lettres à l'écran d'ajout. Le « + » de l'en-tête ne suffisait pas : rien
// n'y disait que les autres plateformes passaient par là (retour d'essai du 23/12/2026).

import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { T } from '../theme';

export default function BoutonAjout() {
  const router = useRouter();
  return (
    <Pressable
      style={s.bouton}
      onPress={() => router.push('/ajouter')}
      accessibilityRole="button"
      accessibilityLabel="Ajouter un compte"
    >
      <Ionicons name="add-circle" size={26} color={T.accent} />
      <Text style={s.titre}>Ajouter un compte</Text>
      <Ionicons name="chevron-forward" size={18} color={T.texteFaible} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  bouton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.espace,
    paddingHorizontal: T.espace,
    paddingVertical: 11,
    borderRadius: T.rayon,
    backgroundColor: T.fondCarte,
  },
  titre: { flex: 1, color: T.texte, fontSize: 15, fontWeight: '600' },
});
