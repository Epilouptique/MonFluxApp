// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Vignette d'une vidéo : miniature d'origine, plateforme, titre, chaîne, date, durée, et
// bouton d'enregistrement. Deux présentations, au choix dans les réglages :
//   - « Liste » : une ligne, l'image à gauche, bord à bord ;
//   - « Flux »  : l'image sur toute la largeur, le texte dessous avec l'avatar de la chaîne.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T } from '../theme';
import { dateParlee, dateRelative, dureeLisible, dureeParlee } from '../format';
import { nomPlateforme } from '../plateformes';
import type { VideoAffichee } from '../types';
import { miniatureLarge } from '../vignettes';
import ImageSure from './ImageSure';

type Props = {
  video: VideoAffichee;
  /** Affichage « Flux ». */
  grande: boolean;
  /** Fond un peu plus clair, une ligne sur deux en liste. */
  alternee: boolean;
  onOuvrir: () => void;
  onEnregistrer: () => void;
  onMarquerVue: () => void;
  /** Faux dans « À revoir », où tout est vu : griser la liste entière n'y dirait rien. */
  attenuerVue: boolean;
};

export default function VignetteVideo({
  video,
  grande,
  alternee,
  onOuvrir,
  onEnregistrer,
  onMarquerVue,
  attenuerVue,
}: Props) {
  const vue = video.vueLe != null;
  const attenuee = vue && attenuerVue;
  const p = grande ? flux : liste;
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

  const marquePage = (
    <Pressable
      onPress={onEnregistrer}
      hitSlop={10}
      style={p.bouton}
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
  );

  // Le marque-page est le voisin de la zone d'ouverture, pas son enfant : VoiceOver
  // n'atteint pas un bouton placé dans un autre.
  return (
    <View style={[
        p.carte,
        alternee && liste.carteAlt,
        attenuee && p.carteVue,
        attenuee && alternee && liste.carteVueAlt,
      ]}>
      <Pressable
        onPress={onOuvrir}
        style={p.ouvrir}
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
        <View style={p.zoneImage}>
          <ImageSure
            uri={video.miniature}
            uriLarge={grande ? miniatureLarge(video) : null}
            plateforme={video.plateforme}
            // Une image verticale, rognée au format large, n'en montrerait qu'un tiers.
            entiere={grande && video.estShort === 1}
            tailleIcone={grande ? 48 : 26}
            style={[s.image, attenuee && s.imageVue]}
          />
          {/* YouTube, source d'origine et majoritaire, reste sans mention : l'écrire partout
              encombrait la liste. L'écran de lecture, lui, nomme toujours la plateforme. */}
          {video.plateforme !== 'youtube' ? (
            <Text style={[s.etiquette, p.plateforme]}>{nomPlateforme(video.plateforme)}</Text>
          ) : null}
          {video.dureeS ? (
            <Text style={[s.etiquette, p.duree]}>{dureeLisible(video.dureeS)}</Text>
          ) : null}
          {grande && attenuee ? <View style={flux.barreVue} /> : null}
        </View>
        <View style={p.legende}>
          {grande ? (
            <ImageSure
              uri={video.chaineAvatar}
              plateforme={video.plateforme}
              tailleIcone={18}
              style={flux.avatar}
            />
          ) : null}
          <View style={s.texte}>
            <Text numberOfLines={grande ? 2 : 3} style={[p.titre, attenuee && p.titreVu]}>
              {video.titre}
            </Text>
            <Text numberOfLines={1} style={s.meta}>
              {video.chaineTitre} · {dateRelative(video.publieLe)}
            </Text>
          </View>
        </View>
      </Pressable>
      {grande ? (
        // Le bouton s'aligne sur le titre : une cale de la forme de l'image le descend juste
        // dessous, quelle que soit la largeur de l'écran.
        <View style={flux.calque} pointerEvents="box-none">
          <View style={flux.cale} pointerEvents="none" />
          {marquePage}
        </View>
      ) : (
        marquePage
      )}
    </View>
  );
}

const s = StyleSheet.create({
  // Gris le temps du chargement, et autour des images verticales.
  image: { ...StyleSheet.absoluteFill, backgroundColor: T.trait },
  imageVue: { opacity: 0.5 },
  etiquette: {
    position: 'absolute',
    color: '#FFF',
    backgroundColor: 'rgba(0,0,0,0.78)',
    overflow: 'hidden',
  },
  texte: { flex: 1, gap: 4 },
  meta: { color: T.texteFaible, fontSize: 12 },
});

const liste = StyleSheet.create({
  carte: {
    flexDirection: 'row',
    paddingRight: T.espace,
    backgroundColor: T.fondCarte,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: T.trait,
    alignItems: 'center',
  },
  carteAlt: { backgroundColor: T.fondCarteAlt },
  // Une vidéo vue doit se lire comme un second plan : fond plus sombre, miniature
  // atténuée, texte en gris. C'est surtout vrai dans « Les Shorts » et
  // « À regarder », où les deux états cohabitent.
  carteVue: { backgroundColor: T.fondCarteVue, opacity: 0.62 },
  carteVueAlt: { backgroundColor: T.fondCarteVueAlt },
  ouvrir: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.espace,
    paddingRight: 8,
  },
  // Hauteur minimale en 16/9, puis étirée : si le texte agrandi par l'utilisateur fait
  // grandir la ligne, l'image continue d'en toucher le haut et le bas.
  zoneImage: { width: 168, minHeight: 94.5, alignSelf: 'stretch', overflow: 'hidden' },
  plateforme: {
    left: 4,
    bottom: 4,
    fontSize: 9,
    lineHeight: 14,
    paddingHorizontal: 4,
    borderRadius: 3,
  },
  duree: {
    right: 4,
    bottom: 4,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  // En ligne : dans une colonne sans hauteur, le texte « flex: 1 » s'écraserait vers le haut.
  legende: { flex: 1, flexDirection: 'row' },
  titre: { color: T.texte, fontSize: 14, fontWeight: '600', lineHeight: 19 },
  titreVu: { color: T.texteFaible, fontWeight: '400' },
  bouton: { padding: 4 },
});

const flux = StyleSheet.create({
  // Fond opaque : il cache les couleurs du glissement. Plafond et centrage pour les tablettes.
  carte: { backgroundColor: T.fond, width: '100%', maxWidth: 640, alignSelf: 'center' },
  carteVue: {},
  ouvrir: { paddingBottom: 18 },
  zoneImage: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden' },
  plateforme: {
    left: 8,
    bottom: 8,
    fontSize: 11,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  duree: {
    right: 8,
    bottom: 8,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  barreVue: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: T.accent },
  // À droite, la place du marque-page.
  legende: {
    flexDirection: 'row',
    gap: T.espace,
    paddingTop: T.espace,
    paddingLeft: T.espace,
    paddingRight: 48,
  },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  titre: { color: T.texte, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  titreVu: { color: T.texteFaible },
  calque: { ...StyleSheet.absoluteFill, alignItems: 'flex-end' },
  cale: { width: '100%', aspectRatio: 16 / 9 },
  bouton: { padding: T.espace },
});
