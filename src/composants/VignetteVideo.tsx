// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Vignette du flux : miniature d'origine, plateforme, titre, chaîne, date, durée,
// et bouton d'enregistrement. L'image touche les bords de la ligne.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T } from '../theme';
import { dateParlee, dateRelative, dureeLisible, dureeParlee } from '../format';
import { nomPlateforme } from '../plateformes';
import type { VideoAffichee } from '../types';
import ImageSure from './ImageSure';

type Props = {
  video: VideoAffichee;
  onOuvrir: () => void;
  onEnregistrer: () => void;
  onMarquerVue: () => void;
  /** Faux dans « À revoir », où tout est vu : griser la liste entière n'y dirait rien. */
  attenuerVue?: boolean;
};

export default function VignetteVideo({
  video,
  onOuvrir,
  onEnregistrer,
  onMarquerVue,
  attenuerVue = true,
}: Props) {
  const vue = video.vueLe != null;
  const attenuee = vue && attenuerVue;
  const description = [
    video.titre,
    video.chaineTitre,
    nomPlateforme(video.plateforme),
    video.dureeS ? dureeParlee(video.dureeS) : '',
    dateParlee(video.publieLe),
    vue ? 'déjà vue' : '',
  ]
    .filter(Boolean)
    .join(', ');
  // Le marque-page est le voisin de la zone d'ouverture, pas son enfant : VoiceOver
  // n'atteint pas un bouton placé dans un autre.
  return (
    <View style={[s.carte, attenuee && s.carteVue]}>
      <Pressable
        onPress={onOuvrir}
        style={s.ouvrir}
        accessibilityRole="button"
        accessibilityLabel={description}
        // Équivalent du glissement vers la gauche, impossible avec un lecteur d'écran.
        accessibilityActions={[
          { name: 'vue', label: vue ? 'Marquer comme non vue' : 'Marquer comme vue' },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'vue') onMarquerVue();
        }}
      >
        <View style={s.zoneImage}>
          <ImageSure
            uri={video.miniature}
            plateforme={video.plateforme}
            tailleIcone={26}
            style={[s.image, attenuee && s.imageVue]}
          />
          {/* YouTube, source d'origine et majoritaire, reste sans mention : l'écrire partout
              encombrait la liste. L'écran de lecture, lui, nomme toujours la plateforme. */}
          {video.plateforme !== 'youtube' ? (
            <Text style={s.plateforme}>{nomPlateforme(video.plateforme)}</Text>
          ) : null}
          {video.dureeS ? (
            <Text style={s.duree}>{dureeLisible(video.dureeS)}</Text>
          ) : null}
        </View>
        <View style={s.texte}>
          <Text numberOfLines={3} style={[s.titre, attenuee && s.titreVu]}>
            {video.titre}
          </Text>
          <Text numberOfLines={1} style={s.meta}>
            {video.chaineTitre} · {dateRelative(video.publieLe)}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={onEnregistrer}
        hitSlop={10}
        style={s.bouton}
        accessibilityRole="button"
        accessibilityLabel={
          video.enregistreeLe ? 'Retirer de À regarder' : 'Enregistrer pour plus tard'
        }
      >
        <Ionicons
          name={video.enregistreeLe ? 'bookmark' : 'bookmark-outline'}
          size={20}
          color={video.enregistreeLe ? T.accent : T.texteFaible}
        />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  carte: {
    flexDirection: 'row',
    paddingRight: T.espace,
    backgroundColor: T.fondCarte,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: T.trait,
    alignItems: 'center',
  },
  ouvrir: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.espace,
    paddingRight: 8,
  },
  // Une vidéo vue doit se lire comme un second plan : fond plus sombre, miniature
  // atténuée, texte en gris. C'est surtout vrai dans « Les Shorts » et
  // « À regarder », où les deux états cohabitent.
  carteVue: { backgroundColor: T.fondCarteVue, opacity: 0.62 },
  imageVue: { opacity: 0.5 },
  // Hauteur minimale en 16/9, puis étirée : si le texte agrandi par l'utilisateur fait
  // grandir la ligne, l'image continue d'en toucher le haut et le bas.
  zoneImage: { width: 168, minHeight: 94.5, alignSelf: 'stretch', overflow: 'hidden' },
  image: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  plateforme: {
    position: 'absolute',
    left: 4,
    bottom: 4,
    color: '#FFF',
    fontSize: 9,
    lineHeight: 14,
    backgroundColor: 'rgba(0,0,0,0.78)',
    paddingHorizontal: 4,
    borderRadius: 3,
    overflow: 'hidden',
  },
  duree: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    color: '#FFF',
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    backgroundColor: 'rgba(0,0,0,0.78)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    overflow: 'hidden',
  },
  texte: { flex: 1, gap: 4 },
  titre: { color: T.texte, fontSize: 14, fontWeight: '600', lineHeight: 19 },
  titreVu: { color: T.texteFaible, fontWeight: '400' },
  meta: { color: T.texteFaible, fontSize: 12 },
  bouton: { padding: 4 },
});
