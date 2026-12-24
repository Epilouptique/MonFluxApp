// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Réglages, atteints par le bouton « … » de l'en-tête. Volontairement nus : les
// filtres d'affichage sont désormais portés par les onglets eux-mêmes, il ne reste
// ici que ce qui est vraiment un réglage.

import React from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEtat } from '../src/etat';
import BoutonAjout from '../src/composants/BoutonAjout';
import { DECORATIF, Erreur } from '../src/accessibilite';
import { T } from '../src/theme';

export default function Reglages() {
  const {
    toutEffacer,
    actualiser,
    enCours,
    erreur,
    lancerDirect,
    changerLancerDirect,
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

      {/*
        Les règles développeur YouTube demandent que la différence soit claire pour
        l'utilisateur quand des données d'autres sources sont présentées à côté des
        données de l'API. Le flux les mêle par conception — c'est ce qui économise le
        quota — donc la distinction est énoncée ici, explicitement.
      */}
      <Text style={s.mention}>
        Chaque vidéo porte le nom de sa plateforme ; sans nom, elle vient de YouTube. L’historique
        reste sur cet appareil.
      </Text>

      <View style={s.pied}>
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
  pied: { marginTop: 10, gap: 3 },
  mention: { color: T.texteFaible, fontSize: 11, textAlign: 'center' },
});
