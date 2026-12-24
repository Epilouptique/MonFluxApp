// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE

import { adressePublique, estVerticale, pageLecteur, seulementAilleurs } from '../src/lecteurs';
import type { Video } from '../src/types';

const video = (v: Partial<Video>): Video => ({
  id: 'abcdefghijk',
  chaineId: 'UC',
  titre: '',
  publieLe: 0,
  miniature: null,
  dureeS: null,
  estShort: null,
  recupereLe: 0,
  plateforme: 'youtube',
  url: null,
  lecture: null,
  rapport: null,
  ...v,
});

/** Les scripts en ligne de la page : une faute de syntaxe y serait muette sur l'appareil. */
const scripts = (html: string) =>
  [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

describe('pages des lecteurs', () => {
  const pages: [string, Video][] = [
    ['youtube', video({})],
    ['tiktok', video({ id: 'tt:671', plateforme: 'tiktok' })],
    ['vimeo', video({ id: 'vm:1', plateforme: 'vimeo', lecture: 'https://player.vimeo.com/video/1?h=ab' })],
    ['peertube', video({ id: 'pt:h:1', plateforme: 'peertube', lecture: 'https://h.org/videos/embed/1' })],
    ['rss', video({ id: 'rss:1', plateforme: 'rss', lecture: 'https://o.com/a.mp4?x=</script>' })],
  ];

  it.each(pages)('%s : scripts valides, avec et sans démarrage automatique', (_nom, v) => {
    for (const auto of [true, false]) {
      const s = scripts(pageLecteur(v, auto) ?? '');
      expect(s.length).toBeGreaterThan(1);
      for (const code of s) expect(() => new Function(code)).not.toThrow();
    }
  });

  it('Dailymotion : pas de lecteur, ouverture sur le site', () => {
    const v = video({ id: 'dm:x1', plateforme: 'dailymotion', url: 'https://www.dailymotion.com/video/x1' });
    expect(pageLecteur(v, true)).toBeNull();
    expect(seulementAilleurs(v)).toBe(true);
    expect(seulementAilleurs(video({}))).toBe(false);
    expect(adressePublique(v)).toBe('https://www.dailymotion.com/video/x1');
  });

  it('le format réel l’emporte sur l’indicateur Short', () => {
    expect(estVerticale(video({ rapport: 0.56, estShort: 0 }))).toBe(true);
    expect(estVerticale(video({ rapport: 1.78, estShort: 0 }))).toBe(false);
    expect(estVerticale(video({ estShort: 1 }))).toBe(true);
  });
});
