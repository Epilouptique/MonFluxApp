// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE

import {
  adressePublique,
  ECOUTE_DU_SITE,
  estVerticale,
  pageDuSite,
  pageLecteur,
  resteSurLeSite,
  seulementAilleurs,
} from '../src/lecteurs';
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
    ['bluesky', video({ id: 'bs:did:plc:a:r', plateforme: 'bluesky', lecture: 'https://video.bsky.app/a.m3u8' })],
    ['rss', video({ id: 'rss:1', plateforme: 'rss', lecture: 'https://o.com/a.mp4?x=</script>' })],
  ];

  it.each(pages)('%s : scripts valides, avec et sans démarrage automatique', (_nom, v) => {
    for (const auto of [true, false]) {
      const s = scripts(pageLecteur(v, auto) ?? '');
      expect(s.length).toBeGreaterThan(1);
      for (const code of s) expect(() => new Function(code)).not.toThrow();
    }
  });

  it.each(['mastodon', 'bluesky', 'archive', 'rss'] as const)('%s : son fichier dans une balise vidéo', (plateforme) => {
    const v = video({ id: 'x:1', plateforme, lecture: 'https://o.com/a.mp4' });
    expect(pageLecteur(v, true)).toContain('v.src = "https://o.com/a.mp4"');
    expect(pageLecteur({ ...v, lecture: null }, true)).toBeNull();
  });

  it('Dailymotion : pas de lecteur, sa page s’affiche dans l’application', () => {
    const v = video({ id: 'dm:x1', plateforme: 'dailymotion', url: 'https://www.dailymotion.com/video/x1' });
    expect(pageLecteur(v, true)).toBeNull();
    expect(pageDuSite(v)).toBe('https://www.dailymotion.com/video/x1');
    expect(pageDuSite(video({}))).toBeNull();
    expect(seulementAilleurs(v)).toBe(false);
    expect(seulementAilleurs(video({ id: 'vm:1', plateforme: 'vimeo' }))).toBe(true);
    expect(seulementAilleurs(video({}))).toBe(false);
    expect(adressePublique(v)).toBe('https://www.dailymotion.com/video/x1');
  });

  it('page Dailymotion : on y reste, et ses messages sont traduits', () => {
    expect(resteSurLeSite('https://consent.dailymotion.com/x')).toBe(true);
    expect(resteSurLeSite('https://dailymotion.com.exemple.fr/')).toBe(false);
    expect(resteSurLeSite('https://exemple.fr/?https://www.dailymotion.com/')).toBe(false);
    expect(resteSurLeSite('intent://x')).toBe(false);

    const recus: string[] = [];
    let entendre: (e: object) => void = () => undefined;
    const fenetre = {
      ReactNativeWebView: { postMessage: (m: string) => recus.push(m) },
      addEventListener: (_: string, f: typeof entendre) => (entendre = f),
    };
    new Function('window', ECOUTE_DU_SITE)(fenetre);
    const origin = 'https://geo.dailymotion.com';
    entendre({ origin, data: { event: 'playing' } });
    entendre({ origin, data: 'pas du JSON' });
    entendre({ origin, data: { event: 'ad_end' } });
    entendre({ origin: 'https://exemple.fr', data: { event: 'video_end' } });
    entendre({ origin, data: '{"event":"video_end"}' });
    expect(recus).toEqual(['{"type":"etat","etat":1}', '{"type":"etat","etat":0}']);
  });

  it('le format réel l’emporte sur l’indicateur Short', () => {
    expect(estVerticale(video({ rapport: 0.56, estShort: 0 }))).toBe(true);
    expect(estVerticale(video({ rapport: 1.78, estShort: 0 }))).toBe(false);
    expect(estVerticale(video({ estShort: 1 }))).toBe(true);
  });
});
