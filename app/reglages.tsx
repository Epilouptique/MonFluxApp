// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Réglages, atteints par le bouton « … » de l'en-tête. Volontairement nus, sans texte
// d'explication : le tri et les sources passent par le bouton de filtre des listes.

import React from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEtat } from '../src/etat';
import BoutonAjout from '../src/composants/BoutonAjout';
import { DECORATIF, Erreur } from '../src/accessibilite';
import { SOUTIENS } from '../src/soutien';
import { T } from '../src/theme';
import type { Affichage } from '../src/types';

/** Lien exigé par les règles de l'API YouTube (III.A.1), avec notre propre politique. */
const LIENS: [string, string][] = [
  ['Conditions d’utilisation de YouTube', 'https://www.youtube.com/t/terms'],
  ['Confidentialité', 'https://dahu-concept.fr/references/mon-flux/confidentialite/'],
];

const AFFICHAGES: [Affichage, string][] = [
  ['liste', 'Liste'],
  ['flux', 'Flux'],
];

export default function Reglages() {
  const {
    toutEffacer,
    actualiser,
    enCours,
    erreur,
    lancerDirect,
    changerLancerDirect,
    shortsMelanges,
    changerShortsMelanges,
    affichage,
    changerAffichage,
  } = useEtat();
  const router = useRouter();

  return (
    <ScrollView style={{ backgroundColor: T.fond }} contentContainerStyle={s.page}>
      <View style={s.ligne}>
        <Text style={s.titre} {...DECORATIF}>Lancer directement</Text>
        <Switch
          accessibilityLabel="Lancer directement"
          value={lancerDirect}
          onValueChange={(v) => void changerLancerDirect(v)}
          trackColor={{ true: T.accent, false: T.trait }}
        />
      </View>

      <View style={s.ligne}>
        <Text style={s.titre} {...DECORATIF}>Shorts mélangés</Text>
        <Switch
          accessibilityLabel="Shorts mélangés"
          value={shortsMelanges}
          onValueChange={(v) => void changerShortsMelanges(v)}
          trackColor={{ true: T.accent, false: T.trait }}
        />
      </View>

      <View style={s.ligne}>
        <Text style={s.titre} accessibilityRole="header">Affichage</Text>
        <View style={s.choix} accessibilityRole="radiogroup" accessibilityLabel="Affichage">
          {AFFICHAGES.map(([valeur, titre]) => {
            const coche = affichage === valeur;
            return (
              <Pressable
                key={valeur}
                style={s.radio}
                onPress={() => void changerAffichage(valeur)}
                accessibilityRole="radio"
                accessibilityState={{ checked: coche }}
                accessibilityLabel={titre}
              >
                <Ionicons
                  name={coche ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={coche ? T.accent : T.texteFaible}
                />
                <Text style={s.titre}>{titre}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        style={s.bouton}
        disabled={enCours}
        onPress={() => void actualiser()}
        accessibilityRole="button"
        accessibilityState={{ disabled: enCours, busy: enCours }}
      >
        <Text style={s.boutonTexte}>
          {enCours ? 'Actualisation…' : 'Actualiser maintenant'}
        </Text>
      </Pressable>

      <BoutonAjout />

      <View style={s.groupe}>
        {SOUTIENS.map(({ titre, icone, action }) => (
          <Pressable key={titre} style={s.soutien} onPress={action} accessibilityRole="button">
            <Ionicons name={icone} size={20} color={T.accent} {...DECORATIF} />
            <Text style={s.titre}>{titre}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        style={s.effacer}
        accessibilityRole="button"
        onPress={() =>
          Alert.alert(
            'Tout effacer',
            'Comptes, chaînes, historique et « À regarder » seront supprimés de cet appareil.',
            [
              { text: 'Annuler', style: 'cancel' },
              {
                text: 'Tout effacer',
                style: 'destructive',
                onPress: () => {
                  void toutEffacer();
                  router.back();
                },
              },
            ],
          )
        }
      >
        <Text style={s.lien}>Tout effacer</Text>
      </Pressable>

      {erreur ? <Erreur style={s.erreur}>{erreur}</Erreur> : null}

      <View style={s.pied}>
        {LIENS.map(([titre, url]) => (
          <Pressable
            key={url}
            style={s.lienPied}
            onPress={() => void Linking.openURL(url)}
            accessibilityRole="link"
          >
            <Text style={s.lien}>{titre}</Text>
          </Pressable>
        ))}
        <Text style={s.mention}>
          Mon Flux {Constants.expoConfig?.version ?? ''} — Hugo Vial-Jaime, Dahu-Concept
        </Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: T.espace, gap: 18, paddingBottom: 40 },
  ligne: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titre: { color: T.texte, fontSize: 16 },
  choix: { flexDirection: 'row', gap: 20 },
  // Zone de toucher de 44 points, sans écarter les lignes voisines.
  radio: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, marginVertical: -11 },
  groupe: { borderRadius: T.rayon, backgroundColor: T.fondCarte },
  soutien: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.espace,
    paddingHorizontal: T.espace,
    paddingVertical: 13,
  },
  bouton: {
    backgroundColor: T.fondCarte,
    paddingVertical: 13,
    borderRadius: T.rayon,
    alignItems: 'center',
  },
  boutonTexte: { color: T.texte, fontSize: 15, fontWeight: '600' },
  // Zone de toucher de 44 points, sans déplacer le texte.
  effacer: { paddingVertical: 14, marginVertical: -14 },
  lien: { color: T.texteFaible, fontSize: 13, textAlign: 'center' },
  erreur: { color: T.accent, fontSize: 12, textAlign: 'center' },
  lienPied: { paddingVertical: 10 },
  pied: { marginTop: 10, gap: 3 },
  mention: { color: T.texteFaible, fontSize: 11, textAlign: 'center' },
});
