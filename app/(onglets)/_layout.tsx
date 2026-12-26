// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Cinq espaces, sans libellés ; quatre quand les Shorts sont mélangés au flux. L'ordre place
// le flux au centre, sous l'icône de l'application : c'est l'écran par défaut, celui qui ne
// montre que ce qui reste à voir.
// Les réglages ne sont plus un onglet mais un bouton dans l'en-tête : on y va rarement.

import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import BoutonFiltre from '../../src/composants/BoutonFiltre';
import { useEtat } from '../../src/etat';
import { T } from '../../src/theme';

function BoutonReglages() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/reglages')}
      hitSlop={12}
      style={s.reglages}
      accessibilityLabel="Réglages"
      accessibilityRole="button"
    >
      <Ionicons name="ellipsis-horizontal" size={22} color={T.texte} />
    </Pressable>
  );
}

function BoutonAjouter() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/ajouter')}
      hitSlop={12}
      style={s.reglages}
      accessibilityLabel="Ajouter un compte"
      accessibilityRole="button"
    >
      <Ionicons name="add-circle" size={28} color={T.accent} />
    </Pressable>
  );
}

/** Le filtre n'a de sens que sur une liste de vidéos. */
const DroiteListe = () => (
  <View style={s.droite}>
    <BoutonFiltre />
    <BoutonReglages />
  </View>
);

export default function Onglets() {
  const { shortsMelanges } = useEtat();
  // Android dessine désormais sous la barre de navigation système : sans cette marge,
  // les icônes se retrouvent derrière la barre de gestes. Sur iPhone, l'encoche du bas
  // produit le même besoin, avec une autre valeur.
  const marges = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: T.fond },
        headerTintColor: T.texte,
        headerShadowVisible: false,
        headerLeft: () => <BoutonAjouter />,
        headerRight: DroiteListe,
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: T.fond,
          borderTopColor: T.trait,
          height: 64 + marges.bottom,
          paddingTop: 10,
          paddingBottom: marges.bottom,
        },
        tabBarIconStyle: { marginTop: 2 },
        tabBarActiveTintColor: T.accent,
        tabBarInactiveTintColor: T.texteFaible,
        sceneStyle: { backgroundColor: T.fond },
      }}
    >
      <Tabs.Screen
        name="revoir"
        options={{
          title: 'À revoir',
          tabBarAccessibilityLabel: 'À revoir',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="time-outline" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="aregarder"
        options={{
          title: 'À regarder',
          tabBarAccessibilityLabel: 'À regarder',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bookmark-outline" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: 'Mon Flux',
          tabBarAccessibilityLabel: 'Mon Flux',
          // Les couleurs de l'application seulement une fois l'onglet choisi ; sinon la
          // silhouette, du même gris que les pictogrammes voisins.
          tabBarIcon: ({ focused, color }) =>
            focused ? (
              <Image source={require('../../assets/icon.png')} style={s.icone} />
            ) : (
              <Image
                source={require('../../assets/android-icon-monochrome.png')}
                style={s.iconeInactive}
                tintColor={color}
              />
            ),
        }}
      />
      <Tabs.Screen
        name="shorts"
        options={{
          title: 'Les Shorts',
          // Retiré de la barre seulement. « href: null » retire l'écran lui-même : s'il est
          // affiché, le navigateur se rabat sur le premier onglet au lieu du flux.
          tabBarItemStyle: shortsMelanges ? { display: 'none' } : undefined,
          tabBarAccessibilityLabel: 'Les Shorts',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="phone-portrait-outline" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="chaines"
        options={{
          title: 'Mes abonnements',
          headerRight: () => <BoutonReglages />,
          tabBarAccessibilityLabel: 'Mes abonnements',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" color={color as string} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}

const s = StyleSheet.create({
  reglages: { paddingHorizontal: T.espace },
  droite: { flexDirection: 'row', alignItems: 'center' },
  // Plus grande que les pictogrammes voisins : c'est l'écran principal, et une image
  // pleine paraît plus petite qu'un trait à dimensions égales.
  icone: { width: 38, height: 38, borderRadius: 9 },
  // Le dessin y occupe moins de place que dans icon.png : 48 points le rendent à la même
  // taille, et la marge négative garde l'encombrement de 38.
  iconeInactive: { width: 48, height: 48, margin: -5 },
});
