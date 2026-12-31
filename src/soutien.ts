// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Soutenir l'application : don, partage, note. Les liens s'ouvrent hors de l'application,
// et un don ne donne droit à rien.

import { Linking, Platform, Share } from 'react-native';

const KOFI = 'https://ko-fi.com/hugovialjaime';
/** Renvoie vers les deux stores : le destinataire n'a pas forcément le même téléphone. */
export const PAGE = 'https://dahu-concept.fr/references/mon-flux/';

const IOS = Platform.OS === 'ios';
const PAQUET = 'fr.dahuconcept.monflux';
const FICHE = IOS
  ? 'https://apps.apple.com/app/id6844653593'
  : `https://play.google.com/store/apps/details?id=${PAQUET}`;

const ouvrir = (url: string) => Linking.openURL(url);

async function noter(): Promise<void> {
  if (IOS) {
    await ouvrir(`${FICHE}?action=write-review`);
    return;
  }
  // Sans Play Store (APK installé à la main), la fiche s'ouvre dans le navigateur.
  await ouvrir(`market://details?id=${PAQUET}`).catch(() => ouvrir(FICHE));
}

const sansEffet = () => undefined;

export const SOUTIENS = [
  // Absent sur iPhone : la règle 3.1.1 de l'App Store impose l'achat intégré pour les
  // pourboires, un lien vers Ko-fi y est un motif de rejet. Même choix que DoomName.
  ...(!IOS
    ? [{ titre: 'Ko-fi', icone: 'cafe-outline' as const, action: () => void ouvrir(KOFI).catch(sansEffet) }]
    : []),
  {
    titre: 'Partager l’application',
    icone: 'share-outline' as const,
    action: () => void Share.share(IOS ? { url: PAGE } : { message: PAGE }).catch(sansEffet),
  },
  {
    titre: 'Mettre une note',
    icone: 'star-outline' as const,
    action: () => void noter().catch(sansEffet),
  },
];
