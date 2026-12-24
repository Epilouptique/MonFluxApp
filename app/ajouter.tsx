// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Comptes liés et ajouts. Une ligne par plateforme : on la touche, on donne son identifiant.
// Aucune explication à l'écran : une ligne cochée est liée, la toucher propose de la délier.

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { annoncer, Erreur } from '../src/accessibilite';
import * as comptes from '../src/comptes';
import * as db from '../src/db';
import { useEtat } from '../src/etat';
import { ICONES, NOMS, type Plateforme } from '../src/plateformes';
import { chercher, lienDepuisNom } from '../src/sources';
import { T } from '../src/theme';

const LIGNES: Plateforme[] = [
  'youtube',
  'dailymotion',
  'vimeo',
  'peertube',
  'mastodon',
  'bluesky',
  'archive',
  'tiktok',
  'rss',
];

/** Plateformes sans compte à lier : on y ajoute une chaîne à la fois, par son nom. */
const PAR_NOM = ['tiktok', 'mastodon', 'bluesky', 'archive'] as const;
type ParNom = (typeof PAR_NOM)[number];
const estParNom = (p: Plateforme | null): p is ParNom => PAR_NOM.some((x) => x === p);

const LIBELLES: Partial<Record<Plateforme, string>> = {
  mastodon: 'Compte (ex. nom@mastodon.social)',
  bluesky: 'Compte (ex. nom.bsky.social)',
  archive: 'Collection (ex. prelinger)',
  rss: 'https://',
};

type Cle = 'instance' | 'nom' | 'secret' | 'code';
const VIDES: Record<Cle, string> = { instance: '', nom: '', secret: '', code: '' };

export default function Ajouter() {
  const {
    connecte,
    connecter,
    deconnecter,
    actualiser,
    erreur: erreurGoogle,
    revision,
    signalerChangement,
  } = useEtat();
  const router = useRouter();
  const [lies, setLies] = useState<comptes.Compte[]>([]);
  const [ouverte, setOuverte] = useState<Plateforme | null>(null);
  const [champs, setChamps] = useState(VIDES);
  const [codeDemande, setCodeDemande] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    void comptes.lister().then(setLies);
  }, [revision]);

  const compte = (p: Plateforme) => lies.find((c) => c.plateforme === p);

  const executer = async (tache: () => Promise<void>) => {
    if (enCours) return;
    setEnCours(true);
    setErreur(null);
    try {
      await tache();
    } catch (e) {
      if (e instanceof comptes.CodeRequis) setCodeDemande(true);
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEnCours(false);
    }
  };

  const ouvrir = (p: Plateforme) => {
    setErreur(null);
    setChamps(VIDES);
    setCodeDemande(false);
    setOuverte(ouverte === p ? null : p);
  };

  const delier = (p: Plateforme, nom: string | undefined, action: () => Promise<void>) =>
    Alert.alert(nom ?? NOMS[p], 'Retirer ce compte et ses chaînes ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: () =>
          void executer(async () => {
            await action();
            signalerChangement();
          }),
      },
    ]);

  const toucher = (p: Plateforme) => {
    if (enCours) return;
    if (p === 'youtube') {
      setOuverte(null);
      if (connecte) delier(p, undefined, deconnecter);
      else void executer(connecter);
      return;
    }
    const c = compte(p);
    if (c && !c.expire) delier(p, c.nom, () => comptes.oublier(c.plateforme));
    else ouvrir(p);
  };

  /** Lien ou nom de compte : une chaîne est suivie, une vidéo seule va dans « À regarder ». */
  const ajouterLien = async (lien: string) => {
    const { chaine, videos, video } = await chercher(lien);
    await db.enregistrerChaines([{ ...chaine, suivie: video ? 0 : 1 }]);
    await db.enregistrerVideos(video ? [video] : videos);
    if (video) await db.enregistrerPourPlusTard(video.id);
    router.dismissTo(video ? '/aregarder' : '/chaines');
  };

  const valider = () =>
    void executer(async () => {
      const nom = champs.nom.trim();
      const estLien = /^https?:\/\//i.test(nom);
      if (ouverte === 'peertube') {
        await comptes.lierPeertube(champs.instance, nom, champs.secret, champs.code);
        void actualiser();
      } else if (ouverte === 'rss' || estLien) {
        await ajouterLien(nom);
      } else if (estParNom(ouverte)) {
        await ajouterLien(lienDepuisNom(ouverte, nom));
      } else if (ouverte === 'dailymotion' || ouverte === 'vimeo') {
        await comptes.lier(ouverte, nom);
        // La liaison ne rapporte que les chaînes : leurs vidéos arrivent ensuite.
        void actualiser();
      }
      if (ouverte) annoncer(estLien || estParNom(ouverte) ? 'Ajouté' : `${NOMS[ouverte]} connecté`);
      setOuverte(null);
      setChamps(VIDES);
      signalerChangement();
    });

  const complet =
    champs.nom.trim() !== '' &&
    (ouverte !== 'peertube' || (champs.instance.trim() !== '' && champs.secret !== ''));

  const champ = (cle: Cle, libelle: string, options: TextInputProps = {}) => (
    <TextInput
      value={champs[cle]}
      onChangeText={(v) => setChamps((c) => ({ ...c, [cle]: v }))}
      placeholder={libelle}
      accessibilityLabel={libelle}
      placeholderTextColor={T.texteFaible}
      style={s.champ}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="done"
      onSubmitEditing={() => complet && valider()}
      {...options}
    />
  );

  return (
    <ScrollView
      style={{ backgroundColor: T.fond }}
      contentContainerStyle={s.page}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {LIGNES.map((p) => {
        const c = compte(p);
        const lie = p === 'youtube' ? connecte : c != null && !c.expire;
        const nom = p === 'rss' ? 'Lien ou flux RSS' : NOMS[p];
        const etat = lie ? 'connecté' : c?.expire ? 'à reconnecter' : '';
        return (
          <View key={p} style={s.carte}>
            <Pressable
              style={s.ligne}
              onPress={() => toucher(p)}
              accessibilityRole="button"
              accessibilityLabel={[nom, c?.nom, etat].filter(Boolean).join(', ')}
              accessibilityState={lie || p === 'youtube' ? {} : { expanded: ouverte === p }}
            >
              <Ionicons name={ICONES[p]} size={22} color={T.texte} />
              <Text style={s.nom}>{nom}</Text>
              {c ? (
                <Text style={s.compte} numberOfLines={1}>
                  {c.nom}
                </Text>
              ) : null}
              <Ionicons
                name={lie ? 'checkmark-circle' : c?.expire ? 'alert-circle' : 'add'}
                size={22}
                color={lie || c?.expire ? T.accent : T.texteFaible}
              />
            </Pressable>
            {ouverte === p ? (
              <View style={s.formulaire}>
                {p === 'peertube'
                  ? champ('instance', 'Instance (ex. framatube.org)', { keyboardType: 'url' })
                  : null}
                {champ(
                  'nom',
                  LIBELLES[p] ?? 'Nom d’utilisateur',
                  p === 'rss'
                    ? { keyboardType: 'url' }
                    : p === 'mastodon'
                      ? { keyboardType: 'email-address' }
                      : { textContentType: p === 'archive' ? 'none' : 'username' },
                )}
                {p === 'rss' ? (
                  <Text style={s.note}>Flux RSS d’un compte TikTok accepté (expérimental)</Text>
                ) : null}
                {p === 'peertube'
                  ? champ('secret', 'Mot de passe', {
                      secureTextEntry: true,
                      textContentType: 'password',
                    })
                  : null}
                {p === 'peertube' && codeDemande
                  ? champ('code', 'Code à 6 chiffres', {
                      keyboardType: 'number-pad',
                      textContentType: 'oneTimeCode',
                    })
                  : null}
                <Pressable
                  style={[s.bouton, (!complet || enCours) && s.inactif]}
                  disabled={!complet || enCours}
                  onPress={valider}
                  accessibilityRole="button"
                  accessibilityLabel={estParNom(p) || p === 'rss' ? 'Ajouter' : 'Se connecter'}
                  accessibilityState={{ disabled: !complet || enCours, busy: enCours }}
                >
                  {enCours ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={s.boutonTexte}>
                      {estParNom(p) || p === 'rss' ? 'Ajouter' : 'Se connecter'}
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : null}
          </View>
        );
      })}
      {(erreur ?? erreurGoogle) ? <Erreur style={s.erreur}>{erreur ?? erreurGoogle ?? ''}</Erreur> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: T.espace, gap: 10, paddingBottom: 40 },
  carte: { backgroundColor: T.fondCarte, borderRadius: T.rayon },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: T.espace, padding: 15 },
  nom: { flex: 1, color: T.texte, fontSize: 16 },
  compte: { flexShrink: 1, color: T.texteFaible, fontSize: 14 },
  formulaire: { gap: 10, paddingHorizontal: T.espace, paddingBottom: T.espace },
  champ: {
    color: T.texte,
    fontSize: 15,
    backgroundColor: T.fond,
    borderRadius: T.rayon,
    padding: 12,
  },
  bouton: {
    backgroundColor: T.accent,
    paddingVertical: 13,
    borderRadius: T.rayon,
    alignItems: 'center',
  },
  note: { color: T.texteFaible, fontSize: 13, lineHeight: 18 },
  inactif: { opacity: 0.45 },
  boutonTexte: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  erreur: { color: T.accent, fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
