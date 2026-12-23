// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE

import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FournisseurEtat, useEtat } from '../src/etat';
import { T } from '../src/theme';
import Connexion from '../src/composants/Connexion';

function Racine() {
  const { pret, entre } = useEtat();
  if (!pret) {
    return (
      <View style={{ flex: 1, backgroundColor: T.fond, justifyContent: 'center' }}>
        <ActivityIndicator color={T.texteFaible} />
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
        options={{ title: 'Ajouter', presentation: 'modal' }}
      />
      <Stack.Screen
        name="reglages"
        options={{ title: 'Réglages', presentation: 'modal' }}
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
