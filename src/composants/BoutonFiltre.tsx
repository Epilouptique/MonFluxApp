// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Tri et sources des listes de vidéos. Un volet plutôt qu'un écran : la liste reste
// visible derrière et change à chaque appui.

import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as db from '../db';
import { useEtat } from '../etat';
import { nomPlateforme, type Plateforme } from '../plateformes';
import { T } from '../theme';
import type { Ordre } from '../types';

const ORDRES: [Ordre, string][] = [
  ['recentes', 'Plus récentes'],
  ['anciennes', 'Plus anciennes'],
  ['courtes', 'Plus courtes'],
  ['longues', 'Plus longues'],
  ['aleatoire', 'Aléatoire'],
];

function Choix({ titre, coche, role, onPress }: {
  titre: string;
  coche: boolean;
  role: 'radio' | 'checkbox';
  onPress: () => void;
}) {
  return (
    <Pressable
      style={s.choix}
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: coche }}
      accessibilityLabel={titre}
    >
      <Text style={[s.texte, !coche && s.texteFaible]}>{titre}</Text>
      {coche ? <Ionicons name="checkmark" size={20} color={T.accent} /> : null}
    </Pressable>
  );
}

export default function BoutonFiltre() {
  const { filtre, changerFiltre, melanger } = useEtat();
  const marges = useSafeAreaInsets();
  const [ouvert, setOuvert] = useState(false);
  const [sources, setSources] = useState<Plateforme[]>([]);
  const { ordre, exclues } = filtre;
  const actif = ordre !== 'recentes' || exclues.length > 0;

  const ouvrir = async () => {
    const lues = await db.listerSources();
    setSources(lues.sort((a, b) => nomPlateforme(a).localeCompare(nomPlateforme(b))));
    setOuvert(true);
  };
  const fermer = () => setOuvert(false);
  const basculer = (p: Plateforme) =>
    void changerFiltre({
      ordre,
      exclues: exclues.includes(p) ? exclues.filter((x) => x !== p) : [...exclues, p],
    });
  // Une source seule n'est pas un choix, sauf si elle est écartée : il faut pouvoir la rendre.
  const choisirSource = sources.length > 1 || sources.some((p) => exclues.includes(p));

  return (
    <>
      <Pressable
        onPress={() => void ouvrir()}
        hitSlop={{ top: 12, bottom: 12, left: 12 }}
        style={s.bouton}
        accessibilityLabel={actif ? 'Trier et filtrer, actif' : 'Trier et filtrer'}
        accessibilityRole="button"
      >
        <Ionicons name="options-outline" size={22} color={actif ? T.accent : T.texte} />
      </Pressable>
      <Modal
        visible={ouvert}
        transparent
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={fermer}
      >
        <Pressable
          style={s.dehors}
          onPress={fermer}
          accessibilityLabel="Fermer"
          accessibilityRole="button"
        />
        <View style={s.volet}>
          <ScrollView contentContainerStyle={{ paddingBottom: T.espace + marges.bottom }}>
            {ORDRES.map(([valeur, titre]) => (
              <Choix
                key={valeur}
                titre={titre}
                role="radio"
                coche={ordre === valeur}
                onPress={() => {
                  // Un second appui sur « Aléatoire » mélange à nouveau.
                  if (valeur === 'aleatoire') melanger();
                  void changerFiltre({ ordre: valeur, exclues });
                }}
              />
            ))}
            {choisirSource ? (
              <View style={s.sources}>
                {sources.map((p) => (
                  <Choix
                    key={p}
                    titre={nomPlateforme(p)}
                    role="checkbox"
                    coche={!exclues.includes(p)}
                    onPress={() => basculer(p)}
                  />
                ))}
              </View>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  bouton: { paddingHorizontal: 6 },
  dehors: { flex: 1 },
  volet: {
    maxHeight: '75%',
    paddingTop: T.espace,
    backgroundColor: T.fondCarte,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: T.trait,
  },
  sources: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: T.trait,
  },
  choix: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    paddingHorizontal: 20,
  },
  texte: { color: T.texte, fontSize: 16 },
  texteFaible: { color: T.texteFaible },
});
