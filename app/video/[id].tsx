// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Lecteur : celui, officiel, de chaque plateforme, dans une WebView — WKWebView sur iOS,
// WebView système sur Android. Il garde ses fonctions (commandes, liens, publicités) ;
// nous n'en retirons rien, nous écoutons ses changements d'état pour marquer la vidéo
// comme vue, puis revenir à la liste quand elle est terminée. Les pages elles-mêmes
// sont dans src/lecteurs.ts. Exception : Dailymotion, dont on affiche la page publique.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { annoncer, Erreur } from '../../src/accessibilite';
import * as db from '../../src/db';
import { useEtat } from '../../src/etat';
import { PAGE } from '../../src/soutien';
import { T } from '../../src/theme';
import { dateParlee, dateRelative } from '../../src/format';
import {
  adressePublique,
  ECOUTE_DU_SITE,
  estVerticale,
  ORIGINE,
  pageDuSite,
  pageLecteur,
  resteSurLeSite,
} from '../../src/lecteurs';
import { nomPlateforme } from '../../src/plateformes';
import type { VideoAffichee } from '../../src/types';

/**
 * Codes d'erreur de l'API IFrame. Seuls 101 et 150 sont définitifs — le propriétaire
 * interdit la lecture hors de YouTube. Les autres sont souvent transitoires et suivis
 * d'une lecture normale : les annoncer ferait peur pour rien.
 */
function messageErreur(code: number | string): string | null {
  if (typeof code === 'string') return code;
  if (code === 101 || code === 150) {
    return 'Le propriétaire de cette vidéo en interdit la lecture hors de YouTube.';
  }
  if (code === 100) return 'Cette vidéo a été supprimée ou rendue privée.';
  return null;
}

export default function Lecteur() {
  const { width: largeurEcran, height: hauteurEcran } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { signalerChangement, revision, lancerDirect } = useEtat();
  const marges = useSafeAreaInsets();
  const [video, setVideo] = useState<VideoAffichee | null>(null);
  /** Vrai une fois la vidéo cherchée en base : on attend de connaître son format
   *  avant de monter le lecteur, sinon un Short s'afficherait d'abord en paysage. */
  const [charge, setCharge] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pleinEcran, setPleinEcran] = useState(false);
  const dejaMarquee = useRef(false);
  /** La lecture a réellement commencé : sans cela, un « terminé » n'en est pas un. */
  const aJoue = useRef(false);
  /** Le plein écran automatique ne vaut qu'au démarrage. Le lecteur signale « en lecture »
   *  après chaque pause ou mise en mémoire : il annulerait sinon le mode réduit. */
  const agrandie = useRef(false);
  const estShort = video != null && estVerticale(video);
  /** Bandeau du plein écran, en haut du téléphone : nos deux boutons y tiennent. YouTube
   *  interdit de poser quoi que ce soit devant son lecteur, qui commence donc dessous.
   *  Un écran allongé y perd ses bandes noires, pas de l'image. */
  const bandeau = Math.max(56, marges.top);
  const hauteurLibre = hauteurEcran - bandeau;

  /**
   * Plein écran maison. Celui du lecteur YouTube repose sur l'API de plein écran du
   * navigateur, que WKWebView n'accorde pas à une page embarquée : le bouton ne fait
   * rien. On agrandit donc nous-mêmes le cadre.
   *
   * Pour une vidéo classique, on pivote le cadre d'un quart de tour : c'est ce qui
   * donne une vraie image en paysage, la largeur de l'écran étant sinon la limite.
   * Faire tourner l'appareil lui-même demanderait expo-screen-orientation, donc un
   * module natif et un nouveau build. Un Short, lui, est vertical : il occupe l'écran
   * tel quel, sans rotation.
   */
  const cadrePleinEcran = estShort
    ? // Un Short occupe toute la hauteur ; sa largeur en découle et le cadre est
      // centré, sinon la vidéo se retrouve collée à gauche entre deux bandes noires.
      {
        position: 'absolute' as const,
        top: bandeau,
        left: Math.max(0, (largeurEcran - hauteurLibre * (9 / 16)) / 2),
        width: Math.min(largeurEcran, hauteurLibre * (9 / 16)),
        height: hauteurLibre,
      }
    : {
        position: 'absolute' as const,
        left: (largeurEcran - hauteurLibre) / 2,
        top: bandeau + (hauteurLibre - largeurEcran) / 2,
        width: hauteurLibre,
        height: largeurEcran,
        transform: [{ rotate: '90deg' }],
      };

  /**
   * Cadre d'un Short hors plein écran : hauteur plafonnée pour laisser le titre et les
   * actions visibles, largeur déduite du format vertical, et centré. Un simple
   * aspectRatio avec maxHeight déformait le cadre dès que le plafond s'appliquait,
   * d'où la vidéo réduite et alignée à gauche.
   */
  const hauteurShort = Math.min(largeurEcran * (16 / 9), hauteurEcran * 0.62);
  const cadreShort = {
    width: hauteurShort * (9 / 16),
    height: hauteurShort,
    alignSelf: 'center' as const,
  };

  useEffect(() => {
    void (async () => {
      setVideo(id ? await db.lireVideo(id) : null);
      setCharge(true);
    })();
  }, [id, revision]);

  /** Mode réduit : la vidéo continue en petit, titre et actions en dessous. Le lecteur
   *  n'est pas remonté, seul son cadre change : la lecture n'est pas interrompue. */
  const reduire = useCallback(() => setPleinEcran(false), []);

  /**
   * Bouton retour matériel d'Android, qui n'a pas d'équivalent sur iPhone. En plein
   * écran il réduit, comme dans n'importe quel lecteur vidéo ; sans cela il quitterait
   * l'écran d'un coup, ce qui surprend. Hors plein écran, comportement par défaut.
   */
  useEffect(() => {
    if (Platform.OS !== 'android' || !pleinEcran) return;
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      reduire();
      return true;
    });
    return () => abonnement.remove();
  }, [pleinEcran, reduire]);

  const marquerVue = useCallback(async () => {
    if (dejaMarquee.current || !id) return;
    dejaMarquee.current = true;
    await db.marquerVue(id, true);
    signalerChangement();
  }, [id, signalerChangement]);

  /** Fin de vidéo : retour à la liste d'où l'on vient. Une seule fois, le lecteur pouvant
   *  répéter son signal pendant l'animation de fermeture. */
  const terminer = useCallback(() => {
    if (!aJoue.current) return;
    aJoue.current = false;
    annoncer('Vidéo terminée');
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  // Recalculée seulement quand la vidéo ou le réglage change : marquer la vidéo comme vue
  // relit la base, et une page différente relancerait le lecteur en pleine lecture.
  const identifiant = video?.id;
  const html = useMemo(
    () => (video ? pageLecteur(video, lancerDirect) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [identifiant, lancerDirect],
  );
  /** Dailymotion : sa page occupe l'écran, avec son propre lecteur et son propre titre. */
  const pageSite = video ? pageDuSite(video) : null;
  const site = video ? nomPlateforme(video.plateforme) : '';
  const ouvrirAilleurs = () => {
    if (video) void Linking.openURL(adressePublique(video));
  };

  return (
    <View style={[s.page, pleinEcran && s.noir]}>
      <Stack.Screen options={{ headerShown: !pleinEcran }} />
      <StatusBar hidden={pleinEcran} />
      <View
        // Un seul cadre à la fois : le 16/9 du cadre classique ne s'annule pas après coup,
        // et l'emporterait sur la largeur des autres.
        style={[
          s.noir,
          pageSite ? s.pageSite : pleinEcran ? cadrePleinEcran : estShort ? cadreShort : s.lecteur,
        ]}
      >
        {charge && (html || pageSite) ? (
          <WebView
            source={pageSite ? { uri: pageSite } : { html: html ?? '', baseUrl: ORIGINE }}
            injectedJavaScriptBeforeContentLoaded={pageSite ? ECOUTE_DU_SITE : undefined}
            originWhitelist={['https://*']}
            // La WebView ne doit jamais quitter la page du lecteur. Les liens du
            // lecteur (chaîne, « Regarder sur YouTube », recommandations) partent dans
            // l'application YouTube ou Safari, pas dans notre cadre.
            onShouldStartLoadWithRequest={(requete) => {
              const u = requete.url;
              // iOS soumet aussi les cadres internes (publicités, consentement) : ils
              // font partie du lecteur. Seule la page elle-même doit rester en place.
              if (video?.plateforme !== 'youtube' && requete.isTopFrame === false) return true;
              if (pageSite && resteSurLeSite(u)) return true;
              if (
                u.startsWith('about:') ||
                u.startsWith(ORIGINE) ||
                u.includes('youtube.com/embed/') ||
                u.includes('googlevideo.com') ||
                u.includes('youtube.com/iframe_api') ||
                u.includes('ytimg.com')
              ) {
                return true;
              }
              if (u.startsWith('http')) void Linking.openURL(u);
              return false;
            }}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            // Vimeo diffuse certaines vidéos chiffrées : sans cette autorisation, Android refuse
            // le module de déchiffrement et l'image reste noire.
            allowsProtectedMedia
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            domStorageEnabled
            // Les liens du lecteur (chaîne, recommandations de fin) s'ouvrent dans Safari
            // plutôt que de remplacer la page du lecteur.
            setSupportMultipleWindows={false}
            style={s.webview}
            onMessage={(e) => {
              try {
                const m = JSON.parse(e.nativeEvent.data) as {
                  type: string;
                  etat?: number;
                  code?: number | string;
                };
                if (m.type === 'etat') {
                  // 1 = lecture en cours : c'est le signal « regardée » retenu.
                  if (m.etat === 1 || m.etat === 0) void marquerVue();
                  if (m.etat === 0) terminer();
                  if (m.etat === 1) {
                    aJoue.current = true;
                    // La lecture démarre : toute erreur précédente était transitoire,
                    // et c'est le moment de passer en grand.
                    setMessage(null);
                    // Sauf avec un lecteur d'écran, à qui il cacherait titre et actions.
                    if (!agrandie.current) {
                      agrandie.current = true;
                      void AccessibilityInfo.isScreenReaderEnabled().then(
                        (actif) => !actif && !pageSite && setPleinEcran(true),
                      );
                    }
                  }
                }
                if (m.type === 'erreur') setMessage(messageErreur(m.code ?? 0));
              } catch {
                // Message inattendu : sans effet.
              }
            }}
          />
        ) : charge ? (
          <Pressable
            style={s.ailleurs}
            onPress={ouvrirAilleurs}
            disabled={!video}
            accessibilityRole={video ? 'link' : 'text'}
            accessibilityLabel={video ? `Regarder sur ${site}` : 'Cette vidéo n’est plus disponible.'}
          >
            <Ionicons name={video ? 'open-outline' : 'alert-circle-outline'} size={26} color="#FFF" />
            <Text style={s.ailleursTexte}>
              {video ? `Regarder sur ${site}` : 'Cette vidéo n’est plus disponible.'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {/* À côté du lecteur, jamais devant. Hors plein écran, la flèche de l'en-tête suffit.
          Pour une vidéo couchée, le haut du téléphone est le bord gauche de l'image : les
          icônes tournent avec elle, et le retour se retrouve en haut à gauche. */}
      {pleinEcran ? (
        <View style={[s.bandeau, { height: bandeau }, !estShort && s.bandeauCouche]}>
          <Pressable
            onPress={() => router.back()}
            style={[s.commande, !estShort && s.commandeCouchee]}
            accessibilityLabel="Revenir à la liste"
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={28} color="#FFF" />
          </Pressable>
          <Pressable
            onPress={reduire}
            style={[s.commande, !estShort && s.commandeCouchee]}
            accessibilityLabel="Réduire"
            accessibilityRole="button"
          >
            <Ionicons name="contract-outline" size={28} color="#FFF" />
          </Pressable>
        </View>
      ) : null}
      {!pleinEcran && html ? (
        <Pressable
          style={s.agrandir}
          onPress={() => setPleinEcran(true)}
          accessibilityRole="button"
          accessibilityLabel="Plein écran"
        >
          <Ionicons name="expand-outline" size={16} color={T.texteFaible} />
          <Text style={s.agrandirTexte}>Plein écran</Text>
        </Pressable>
      ) : null}
      {message && !pleinEcran ? (
        <View style={s.blocErreur}>
          <Erreur style={s.erreur}>{message}</Erreur>
          <Pressable onPress={ouvrirAilleurs} accessibilityRole="link">
            <Text style={s.lien}>Ouvrir dans {site}</Text>
          </Pressable>
        </View>
      ) : null}
      {video && !pleinEcran ? (
        <View style={[s.infos, pageSite != null && { paddingTop: 0, paddingBottom: 12 + marges.bottom }]}>
          {pageSite ? null : (
            <>
              <Text style={s.titre} accessibilityRole="header">
                {video.titre}
              </Text>
              <Text
                style={s.meta}
                accessibilityLabel={`${site}, ${video.chaineTitre}, ${dateParlee(video.publieLe)}`}
              >
                {site} · {video.chaineTitre} · {dateRelative(video.publieLe)}
              </Text>
            </>
          )}
          <View style={s.actions}>
            <Pressable
              style={s.action}
              accessibilityRole="button"
              accessibilityLabel={video.enregistreeLe ? 'Retirer de À regarder' : 'Enregistrer pour plus tard'}
              onPress={async () => {
                await db.basculerEnregistrement(video.id);
                signalerChangement();
              }}
            >
              <Ionicons
                name={video.enregistreeLe ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={video.enregistreeLe ? T.accent : T.texte}
              />
              <Text style={s.actionTexte}>
                {video.enregistreeLe ? 'Enregistrée' : 'Enregistrer'}
              </Text>
            </Pressable>
            <Pressable
              style={s.action}
              accessibilityRole="button"
              accessibilityLabel={video.vueLe ? 'Marquer comme non vue' : 'Marquer comme vue'}
              onPress={async () => {
                await db.marquerVue(video.id, video.vueLe == null);
                dejaMarquee.current = video.vueLe == null;
                signalerChangement();
              }}
            >
              <Ionicons
                name={video.vueLe ? 'eye' : 'eye-outline'}
                size={18}
                color={video.vueLe ? T.accent : T.texte}
              />
              <Text style={s.actionTexte}>
                {video.vueLe ? 'Vue' : 'Marquer comme vue'}
              </Text>
            </Pressable>
            <Pressable
              style={s.action}
              accessibilityRole="button"
              accessibilityLabel="Partager"
              onPress={() =>
                void Share.share({
                  message: `${video.titre}\n${adressePublique(video)}\n\nVisionnée depuis Mon Flux\n${PAGE}`,
                })
              }
            >
              <Ionicons name="share-outline" size={18} color={T.texte} />
              <Text style={s.actionTexte}>Partager</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: T.fond },
  noir: { backgroundColor: '#000' },
  lecteur: { width: '100%', aspectRatio: 16 / 9 },
  pageSite: { flex: 1, width: '100%' },
  webview: { flex: 1, backgroundColor: '#000' },
  ailleurs: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  ailleursTexte: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  infos: { padding: T.espace, gap: 8 },
  titre: { color: T.texte, fontSize: 16, fontWeight: '600', lineHeight: 22 },
  meta: { color: T.texteFaible, fontSize: 13 },
  // flexWrap : sur un petit écran, « Partager » passe à la ligne au lieu d'être
  // tronqué par le bord droit.
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, rowGap: 12, marginTop: 8 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionTexte: { color: T.texte, fontSize: 14 },
  bandeau: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  bandeauCouche: { flexDirection: 'row-reverse' },
  commande: { padding: 11 },
  commandeCouchee: { transform: [{ rotate: '90deg' }] },
  agrandir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  agrandirTexte: { color: T.texteFaible, fontSize: 13 },
  blocErreur: {
    padding: T.espace,
    gap: 6,
    backgroundColor: T.accentFaible,
  },
  erreur: { color: T.texte, fontSize: 13, lineHeight: 19 },
  lien: { color: T.accent, fontSize: 13, fontWeight: '600' },
});
