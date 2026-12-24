// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE

import React from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FournisseurEtat, useEtat } from '../src/etat';
import { T } from '../src/theme';
import Connexion from '../src/composants/Connexion';

/** iOS ferme une fenêtre modale d'un glissement, sans bouton : il en faut un à VoiceOver. */
function BoutonFermer() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.back()}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Fermer"
    >
      <Ionicons name="close" size={24} color={T.texte} />
    </Pressable>
  );
}

const MODALE = {
  presentation: 'modal',
  headerRight: Platform.OS === 'ios' ? () => <BoutonFermer /> : undefined,
} as const;

function Racine() {
  const { pret, entre } = useEtat();
  if (!pret) {
    return (
      <View style={{ flex: 1, backgroundColor: T.fond, justifyContent: 'center' }}>
        <ActivityIndicator color={T.texteFaible} accessibilityLabel="Chargement" />
      </View>
    );
  }
  // Pas de route de connexion : c'est l'écran d'accueil, tant qu'on n'a pas choisi entre
  // lier un compte Google et s'en passer.
  if (!entre) return <Connexion />;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: T.fond },
        headerTintColor: T.texte,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: T.fond },
      }}
    >
      <Stack.Screen name="(onglets)" options={{ headerShown: false }} />
      {/* headerBackTitle : sans lui, iOS reprend le nom de l'écran précédent, soit
          « (onglets) ». */}
      <Stack.Screen
        name="video/[id]"
        options={{ title: '', headerBackTitle: 'Retour', presentation: 'card' }}
      />
      <Stack.Screen
        name="chaine/[id]"
        options={{ title: 'Chaîne', headerBackTitle: 'Retour' }}
      />
      <Stack.Screen
        name="ajouter"
        options={{ title: 'Ajouter', ...MODALE }}
      />
      <Stack.Screen
        name="reglages"
        options={{ title: 'Réglages', ...MODALE }}
      />
    </Stack>
  );
}

export default function Disposition() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <FournisseurEtat>
        <Racine />
      </FournisseurEtat>
    </SafeAreaProvider>
  );
}
