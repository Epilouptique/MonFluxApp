// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Profil d'un compte TikTok, par l'intégration officielle « Creator Profile ». TikTok ne
// donne aucune liste de vidéos exploitable : c'est donc lui qui affiche les dernières.
// Appuyer sur l'une d'elles l'ouvre dans le lecteur de l'application.

import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { Erreur } from '../accessibilite';
import * as db from '../db';
import { ORIGINE } from '../lecteurs';
import { analyserLien } from '../liens';
import { videoTiktok } from '../sources';
import { T } from '../theme';

const page = (compte: string) => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{margin:0;height:100%;background:${T.fond}}iframe{width:100%;height:100%;border:0;display:block}</style>
</head><body><iframe title="Profil TikTok" src="https://www.tiktok.com/embed/@${encodeURIComponent(compte)}"></iframe></body></html>`;

// En version mobile, toucher une vidéo cherche à ouvrir l'application TikTok et ne produit
// rien dans une WebView. La version de bureau pose de vrais liens, que l'on intercepte.
const NAVIGATEUR =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

export default function ProfilTiktok({ compte }: { compte: string }) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);

  const ouvrir = async (url: string) => {
    const lien = analyserLien(url);
    if (lien?.type !== 'video') {
      void Linking.openURL(url);
      return;
    }
    try {
      const { chaine, video } = await videoTiktok(lien.ref, lien.url);
      if (!video) return;
      await db.enregistrerChaines([{ ...chaine, suivie: 0 }]);
      await db.enregistrerVideos([video]);
      router.push({ pathname: '/video/[id]', params: { id: video.id } });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <View style={s.page}>
      {erreur ? <Erreur style={s.erreur}>{erreur}</Erreur> : null}
      <WebView
        source={{ html: page(compte), baseUrl: ORIGINE }}
        originWhitelist={['https://*']}
        userAgent={NAVIGATEUR}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(r) => {
          if (r.url.startsWith('about:') || r.url.startsWith(ORIGINE)) return true;
          if (r.isTopFrame === false || r.url.includes('tiktok.com/embed/')) return true;
          if (r.url.startsWith('http')) void ouvrir(r.url);
          return false;
        }}
        style={{ backgroundColor: T.fond }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: T.fond },
  erreur: { color: T.texte, backgroundColor: T.accentFaible, padding: T.espace, fontSize: 13 },
});
