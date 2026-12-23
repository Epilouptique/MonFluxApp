// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Ajout d'une source par son lien. Un seul champ : c'est l'adresse qui dit de quelle
// plateforme il s'agit, l'utilisateur n'a pas à le préciser. Une chaîne est suivie, une
// vidéo seule va dans « À regarder ».

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as db from '../src/db';
import { useEtat } from '../src/etat';
import { chercher } from '../src/sources';
import { T } from '../src/theme';

const AIDE: [string, string][] = [
  ['Dailymotion', 'chaîne ou vidéo'],
  ['Vimeo', 'compte, chaîne, groupe ou vidéo'],
  ['PeerTube', 'chaîne, compte ou vidéo, sur n’importe quelle instance'],
  ['Odysee, podcasts vidéo, sites', 'tout flux RSS qui contient des vidéos'],
  [
    'TikTok',
    'vidéo, ou compte. TikTok ne publie pas la liste des nouvelles vidéos : un compte s’ouvre depuis « Mes abonnements », il n’alimente pas le flux',
  ],
  ['YouTube', 'par ton compte Google, dans les réglages'],
];

export default function Ajouter() {
  const { signalerChangement } = useEtat();
  const [lien, setLien] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);

  const ajouter = async () => {
    if (enCours || !lien.trim()) return;
    setEnCours(true);
    setErreur(null);
    setSucces(null);
    try {
      const { chaine, videos, video } = await chercher(lien);
      await db.enregistrerChaines([{ ...chaine, suivie: video ? 0 : 1 }]);
      if (video) {
        await db.enregistrerVideos([video]);
        await db.enregistrerPourPlusTard(video.id);
        setSucces(`« ${video.titre} » est dans À regarder.`);
      } else {
        await db.enregistrerVideos(videos);
        setSucces(
          chaine.plateforme === 'tiktok'
            ? `${chaine.titre} est dans Mes abonnements.`
            : `${chaine.titre} est suivi : ${videos.length} vidéo${videos.length > 1 ? 's' : ''}.`,
        );
      }
      setLien('');
      signalerChangement();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: T.fond }}
      contentContainerStyle={s.page}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={s.titre}>Colle le lien d’une chaîne ou d’une vidéo</Text>
      <TextInput
        value={lien}
        onChangeText={setLien}
        placeholder="https://www.dailymotion.com/…"
        placeholderTextColor={T.texteFaible}
        style={s.champ}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
        clearButtonMode="while-editing"
        onSubmitEditing={() => void ajouter()}
        accessibilityLabel="Lien à ajouter"
      />
      <Pressable
        style={[s.bouton, (!lien.trim() || enCours) && s.boutonInactif]}
        disabled={!lien.trim() || enCours}
        onPress={() => void ajouter()}
        accessibilityRole="button"
      >
        {enCours ? <ActivityIndicator color="#FFF" /> : <Text style={s.boutonTexte}>Ajouter</Text>}
      </Pressable>
      {erreur ? <Text style={s.erreur}>{erreur}</Text> : null}
      {succes ? <Text style={s.succes}>{succes}</Text> : null}

      <View style={s.aide}>
        {AIDE.map(([site, detail]) => (
          <Text key={site} style={s.ligne}>
            <Text style={s.site}>{site}</Text> : {detail}.
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: T.espace, gap: 14, paddingBottom: 40 },
  titre: { color: T.texte, fontSize: 16 },
  champ: {
    color: T.texte,
    fontSize: 15,
    backgroundColor: T.fondCarte,
    borderRadius: T.rayon,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  bouton: {
    backgroundColor: T.accent,
    paddingVertical: 13,
    borderRadius: T.rayon,
    alignItems: 'center',
  },
  boutonInactif: { opacity: 0.45 },
  boutonTexte: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  erreur: { color: T.accent, fontSize: 14, lineHeight: 20 },
  succes: { color: '#7FD6A2', fontSize: 14, lineHeight: 20 },
  aide: { gap: 9, borderTopWidth: 1, borderTopColor: T.trait, paddingTop: 16 },
  ligne: { color: T.texteFaible, fontSize: 13, lineHeight: 19 },
  site: { color: T.texte, fontWeight: '600' },
});
