// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Liste des chaînes suivies, avec recherche : à 161 abonnements, faire défiler n'est
// plus une option. Appui : le flux filtré sur cette chaîne. Œil : masquer la chaîne du
// flux (filtre local, l'abonnement n'est pas touché). Corbeille ou appui long, sur une
// chaîne ajoutée à la main : ne plus la suivre.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { DECORATIF } from '../../src/accessibilite';
import * as db from '../../src/db';
import { useEtat } from '../../src/etat';
import BoutonAjout from '../../src/composants/BoutonAjout';
import { T } from '../../src/theme';
import { ICONES } from '../../src/plateformes';
import type { Chaine } from '../../src/types';

/** Compare sans tenir compte des accents ni de la casse. */
function normaliser(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Une chaîne venue d'un compte lié se retire sur sa plateforme, ou se masque ici. */
const retirable = (c: Chaine) => c.plateforme !== 'youtube' && !c.compte;

export default function Chaines() {
  const { revision, signalerChangement } = useEtat();
  const router = useRouter();
  const [chaines, setChaines] = useState<Chaine[]>([]);
  const [recherche, setRecherche] = useState('');

  useEffect(() => {
    void (async () => setChaines(await db.listerChaines()))();
  }, [revision]);

  const visibles = useMemo(() => {
    const q = normaliser(recherche.trim());
    if (!q) return chaines;
    return chaines.filter((c) => normaliser(c.titre).includes(q));
  }, [chaines, recherche]);

  const basculer = useCallback(
    async (id: string) => {
      await db.basculerMasquage(id);
      signalerChangement();
    },
    [signalerChangement],
  );

  const retirer = useCallback(
    (c: Chaine) => {
      Alert.alert(c.titre, 'Ne plus suivre cette chaîne ?', [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Ne plus suivre',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await db.retirerChaine(c.id);
              signalerChangement();
            })();
          },
        },
      ]);
    },
    [signalerChangement],
  );

  return (
    <View style={s.page}>
      <View style={s.ajout}>
        <BoutonAjout />
      </View>
      <View style={s.barre}>
        <Ionicons name="search" size={16} color={T.texteFaible} {...DECORATIF} />
        <TextInput
          value={recherche}
          onChangeText={setRecherche}
          placeholder="Rechercher une chaîne"
          accessibilityLabel="Rechercher une chaîne"
          placeholderTextColor={T.texteFaible}
          style={s.champ}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>
      <FlatList
        data={visibles}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={s.vide}>
            {chaines.length === 0
              ? 'Aucune chaîne'
              : 'Aucun résultat'}
          </Text>
        }
        renderItem={({ item }) => (
          <View style={s.ligne}>
            <Pressable
              style={s.ouvrir}
              accessibilityRole="button"
              accessibilityLabel={item.masquee === 1 ? `${item.titre}, masquée` : item.titre}
              onPress={() => router.push({ pathname: '/chaine/[id]', params: { id: item.id } })}
              onLongPress={retirable(item) ? () => retirer(item) : undefined}
            >
              {item.avatar ? (
                <Image source={{ uri: item.avatar }} style={s.avatar} />
              ) : (
                <View style={[s.avatar, s.avatarVide]}>
                  <Ionicons name={ICONES[item.plateforme]} size={18} color={T.texteFaible} />
                </View>
              )}
              <Text style={[s.titre, item.masquee === 1 && s.titreMasque]} numberOfLines={1}>
                {item.titre}
              </Text>
            </Pressable>
            {retirable(item) ? (
              <Pressable
                onPress={() => retirer(item)}
                hitSlop={10}
                style={s.bouton}
                accessibilityLabel={`Ne plus suivre ${item.titre}`}
                accessibilityRole="button"
              >
                <Ionicons name="trash-outline" size={19} color={T.texteFaible} />
              </Pressable>
            ) : null}
            {/* Un compte TikTok n'alimente pas le flux : il n'y a rien à y masquer. */}
            {item.plateforme !== 'tiktok' ? (
              <Pressable
                onPress={() => void basculer(item.id)}
                hitSlop={10}
                style={s.bouton}
                accessibilityRole="button"
                accessibilityLabel={`${item.masquee === 1 ? 'Afficher' : 'Masquer'} ${item.titre}`}
              >
                <Ionicons
                  name={item.masquee === 1 ? 'eye-off' : 'eye-outline'}
                  size={20}
                  color={item.masquee === 1 ? T.accent : T.texteFaible}
                />
              </Pressable>
            ) : null}
          </View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: T.fond },
  ajout: { marginHorizontal: T.espace, marginTop: T.espace },
  barre: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: T.espace,
    paddingHorizontal: 10,
    height: 38,
    borderRadius: T.rayon,
    backgroundColor: T.fondCarte,
  },
  champ: { flex: 1, color: T.texte, fontSize: 15, padding: 0 },
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.espace,
    paddingRight: T.espace,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: T.trait,
  },
  ouvrir: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.espace,
    paddingVertical: T.espace,
    paddingLeft: T.espace,
  },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarVide: { backgroundColor: T.trait, alignItems: 'center', justifyContent: 'center' },
  titre: { flex: 1, color: T.texte, fontSize: 15 },
  titreMasque: { color: T.texteFaible },
  bouton: { padding: 4 },
  vide: { color: T.texteFaible, textAlign: 'center', padding: 32 },
});
