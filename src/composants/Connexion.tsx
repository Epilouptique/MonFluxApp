// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Premier écran : liaison du compte Google, facultative depuis la 1.1. Rien d'autre n'est demandé que la lecture
// des abonnements, et c'est dit ici plutôt que dans des conditions d'utilisation.

import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useEtat } from '../etat';
import { Erreur } from '../accessibilite';
import { T } from '../theme';

export default function Connexion() {
  const { connecter, continuerSansGoogle, erreur } = useEtat();
  const [enCours, setEnCours] = useState(false);
  return (
    <SafeAreaView style={s.page}>
      <View style={s.bloc}>
        <Text style={s.titre} accessibilityRole="header">Mon Flux</Text>
        <Text style={s.sous}>Les vidéos de tes abonnements, sans recommandations.</Text>
        <Text style={s.detail}>Google sert uniquement à lire tes abonnements YouTube.</Text>
        {erreur ? <Erreur style={s.erreur}>{erreur}</Erreur> : null}
        <Pressable
          style={s.bouton}
          disabled={enCours}
          accessibilityRole="button"
          accessibilityLabel="Se connecter avec Google"
          accessibilityState={{ disabled: enCours, busy: enCours }}
          onPress={async () => {
            setEnCours(true);
            try {
              await connecter();
            } finally {
              setEnCours(false);
            }
          }}
        >
          {enCours ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={s.boutonTexte}>Se connecter avec Google</Text>
          )}
        </Pressable>
        <Pressable
          style={s.second}
          disabled={enCours}
          onPress={() => void continuerSansGoogle()}
          accessibilityRole="button"
        >
          <Text style={s.secondTexte}>Continuer sans YouTube</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: T.fond, justifyContent: 'center' },
  bloc: { padding: 28, gap: 16 },
  titre: { color: T.texte, fontSize: 30, fontWeight: '700' },
  sous: { color: T.texte, fontSize: 15, lineHeight: 22 },
  detail: { color: T.texteFaible, fontSize: 13, lineHeight: 19 },
  erreur: { color: T.accent, fontSize: 13, lineHeight: 19 },
  bouton: {
    marginTop: 8,
    backgroundColor: T.accent,
    paddingVertical: 14,
    borderRadius: T.rayon,
    alignItems: 'center',
  },
  second: { paddingVertical: 10, alignItems: 'center' },
  secondTexte: { color: T.texteFaible, fontSize: 15 },
  boutonTexte: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
