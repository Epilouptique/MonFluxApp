// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE

import type { VideoAffichee } from '../src/types';
import { miniatureLarge, reprendre } from '../src/vignettes';

const video = (id: string, champs: Partial<VideoAffichee> = {}): VideoAffichee => ({
  id, chaineId: 'UC_A', titre: id, publieLe: 1, miniature: null, dureeS: 60, estShort: 0,
  recupereLe: 1, plateforme: 'youtube', url: null, lecture: null, rapport: null,
  chaineTitre: 'A', chaineAvatar: null, vueLe: null, enregistreeLe: null, ...champs,
});

describe('reprendre', () => {
  it('garde l’objet affiché tant que rien de visible ne change', () => {
    const a = video('a');
    expect(reprendre([a], [video('a', { recupereLe: 2 })])[0]).toBe(a);
  });

  it('prend la nouvelle version dès qu’un champ change, dans le nouvel ordre', () => {
    const a = video('a');
    const vue = video('a', { vueLe: 5 });
    const b = video('b');
    expect(reprendre([a], [b, vue])).toEqual([b, vue]);
    expect(reprendre([a], [b, vue])[1]).toBe(vue);
  });
});

it('ne propose une grande miniature que pour YouTube', () => {
  expect(miniatureLarge(video('abc'))).toBe('https://i.ytimg.com/vi/abc/hq720.jpg');
  expect(miniatureLarge(video('dm:abc', { plateforme: 'dailymotion' }))).toBeNull();
});
