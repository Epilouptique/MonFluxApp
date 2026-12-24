// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Réponses réduites aux champs utiles, relevées sur les vrais services le 23/12/2026.

import { analyserFluxVideo, decoder, dureeItunes, fluxAnnonce } from '../src/fluxvideo';
import { chercher, dateTiktok, echeanceFlux } from '../src/sources';

const VIMEO = `<?xml version="1.0"?><rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel>
<title>Vimeo / Vimeo’s videos</title>
<image><url>https://i.vimeocdn.com/portrait/1?a=1&amp;b=2</url></image>
<item><title>What&#039;s new &amp; 007</title><pubDate>Fri, 30 Oct 2026 13:23:23 -0400</pubDate>
<link>https://vimeo.com/1241393908</link><guid isPermaLink="false">tag:vimeo,2026-10-30:clip1241393908</guid>
<media:content medium="video" duration="40"><media:player url="https://player.vimeo.com/video/1241393908?h=ea7a60434d"/>
<media:thumbnail height="540" width="960" url="https://i.vimeocdn.com/v_960?region=us"/></media:content></item>
</channel></rss>`;

const ODYSEE = `<rss version="2.0" xmlns:itunes="x"><channel><title><![CDATA[Chaîne]]></title>
<item><title>Un texte</title><guid>a</guid><enclosure url="https://o.com/a.md" length="6" type="text/markdown"/></item>
<item><title>Audio</title><guid>b</guid><enclosure url="https://o.com/b.mp3" length="6" type="audio/mpeg"/></item>
<item><title>Ancienne</title><guid>c</guid><pubDate>Fri, 20 Nov 2026 00:00:00 GMT</pubDate><enclosure url="http://o.com/c.mp4" type="video/mp4"/><itunes:duration>1:32</itunes:duration></item>
<item><title>Récente</title><guid>d</guid><pubDate>Fri, 04 Dec 2026 00:00:00 GMT</pubDate><enclosure url="https://o.com/d.mp4" type="video/mp4"/><itunes:image href="https://o.com/d.jpg"/></item>
</channel></rss>`;

// Forme des flux d'Open RSS (image à part, date fausse) et de RSSHub (image dans le texte).
const TIKTOK = (entrees: string, meta = '') => `<rss version="2.0" xmlns:media="m" xmlns:ofeed="https://openrss.org"><channel>
<title><![CDATA[@compte | TikTok]]></title><link><![CDATA[https://www.tiktok.com/@compte]]></link>${entrees}</channel>${meta}</rss>`;
const ENTREES = `
<item><title>Ancienne</title><link>https://www.tiktok.com/@compte/video/7717817187301330206</link><pubDate>Wed, 23 Dec 2026 01:07:50 GMT</pubDate>
<description>&lt;video poster=&quot;https://p.tiktokcdn.com/b?x=1&amp;amp;y=2&quot;&gt;&lt;/video&gt;</description></item>
<item><title><![CDATA[Récente]]></title><link><![CDATA[https://www.tiktok.com/@compte/video/7722222705168141598]]></link><pubDate>Wed, 23 Dec 2026 01:07:50 GMT</pubDate>
<media:thumbnail url="https://p.tiktokcdn.com/a?x=1&amp;y=2"/></item>
<item><title>Photo</title><link>https://www.tiktok.com/@compte/photo/7722222705168141599</link></item>`;

describe('flux RSS vidéo', () => {
  it('ouvre les liens TikTok d’un flux collé dans le lecteur officiel', () => {
    const f = analyserFluxVideo(TIKTOK(ENTREES), 'rss');
    expect(f).toMatchObject({ titre: '@compte', relaisTiktok: true, enPreparation: false });
    expect(f?.videos.map((v) => v.titre)).toEqual(['Récente', 'Ancienne']);
    expect(f?.videos[0]).toMatchObject({
      id: 'tt:7722222705168141598',
      plateforme: 'tiktok',
      miniature: 'https://p.tiktokcdn.com/a?x=1&y=2',
      publieLe: dateTiktok('7722222705168141598'),
      estShort: 1,
    });
    expect(f?.videos[1].miniature).toBe('https://p.tiktokcdn.com/b?x=1&y=2');
  });

  it('lit un flux Vimeo : clé du lecteur, format, titre décodé', () => {
    const f = analyserFluxVideo(VIMEO, 'vimeo');
    expect(f?.titre).toBe('Vimeo');
    expect(f?.avatar).toBe('https://i.vimeocdn.com/portrait/1?a=1&b=2');
    expect(f?.videos[0]).toMatchObject({
      id: 'vm:1241393908',
      titre: "What's new & 007",
      lecture: 'https://player.vimeo.com/video/1241393908?h=ea7a60434d',
      dureeS: 40,
      estShort: 0,
    });
  });

  it('ne garde que les fichiers vidéo, en HTTPS, le plus récent d’abord', () => {
    const v = analyserFluxVideo(ODYSEE, 'rss')?.videos ?? [];
    expect(v.map((x) => x.titre)).toEqual(['Récente', 'Ancienne']);
    expect(v[1]).toMatchObject({ lecture: 'https://o.com/c.mp4', dureeS: 92 });
    expect(v[0].miniature).toBe('https://o.com/d.jpg');
    expect(v[0].id).toMatch(/^rss:[0-9a-z]+$/);
  });

  it('refuse ce qui n’est pas du RSS', () => {
    expect(analyserFluxVideo('<html><body>non</body></html>', 'rss')).toBeNull();
  });

  it('décode, convertit les durées et trouve le flux annoncé', () => {
    expect(decoder('l&amp;#039;été &inconnue;')).toBe("l'été &inconnue;");
    expect(dureeItunes('1:02:40')).toBe(3760);
    expect(dureeItunes('n/a')).toBeNull();
    expect(
      fluxAnnonce('<link rel="alternate" type="application/rss+xml" href="/f?a=1&amp;b=2">', 'https://s.fr/p/x'),
    ).toBe('https://s.fr/f?a=1&b=2');
  });
});

describe('recherche d’une source', () => {
  const reponses = new Map<string, unknown>();
  beforeEach(() => {
    reponses.clear();
    globalThis.fetch = jest.fn(async (url: string) => {
      const cle = [...reponses.keys()].find((k) => url.includes(k));
      const corps = cle ? reponses.get(cle) : undefined;
      return {
        ok: corps !== undefined,
        status: corps === undefined ? 404 : 200,
        url,
        json: async () => corps,
        text: async () => String(corps),
      };
    }) as never;
  });

  it('Dailymotion : chaîne et vidéos, les brèves verticales classées', async () => {
    reponses.set('/videos?', {
      list: [{ id: 'xc7ot86', title: 'T', created_time: 1798017500, duration: 56, aspect_ratio: 0.562963 }],
    });
    reponses.set('/user/BFMTV', { id: 'x1', screenname: 'BFMTV' });
    const t = await chercher('https://www.dailymotion.com/BFMTV');
    expect(t.chaine).toMatchObject({ id: 'dm:x1', titre: 'BFMTV', adresse: 'x1' });
    expect(t.videos[0]).toMatchObject({ id: 'dm:xc7ot86', publieLe: 1798017500000, estShort: 1 });
  });

  it('PeerTube : sur n’importe quelle instance', async () => {
    reponses.set('/videos?', {
      data: [{ uuid: 'u-1', name: 'V', publishedAt: '2026-11-14T15:00:00.000Z', duration: 98, thumbnailPath: '/t.jpg', embedPath: '/videos/embed/s' }],
    });
    reponses.set('/video-channels/nom', { name: 'nom', displayName: 'Nom', avatars: [] });
    const t = await chercher('https://tube.exemple.org/c/nom');
    expect(t.chaine.id).toBe('pt:tube.exemple.org:c:nom');
    expect(t.videos[0]).toMatchObject({
      id: 'pt:tube.exemple.org:u-1',
      lecture: 'https://tube.exemple.org/videos/embed/s',
      miniature: 'https://tube.exemple.org/t.jpg',
    });
  });

  it('TikTok : une vidéo seule, datée par son identifiant', async () => {
    reponses.set('tiktok.com/oembed', { version: '1.0' });
    const t = await chercher('https://www.tiktok.com/@scout2015/video/6718335390845095173');
    expect(t.video).toMatchObject({ id: 'tt:6718335390845095173', titre: 'Vidéo de @scout2015', estShort: 1 });
    expect(new Date(t.video!.publieLe).getUTCFullYear()).toBe(2019);
    expect(dateTiktok('1', 42)).toBe(42);
  });

  it('flux TikTok collé : ajouté, avec l’échéance annoncée', async () => {
    const adresse = 'https://openrss.org/feed/www.tiktok.com/@compte';
    globalThis.fetch = jest.fn(async (url: string) => ({
      ok: true,
      status: 200,
      url,
      headers: new Headers({ 'cache-control': 'public,max-age=3600', age: '600' }),
      text: async () => TIKTOK(ENTREES),
    })) as never;
    const t = await chercher(adresse);
    expect(t.chaine).toMatchObject({ titre: '@compte', plateforme: 'rss', adresse });
    expect(t.videos).toHaveLength(2);
    const minutes = ((echeanceFlux(adresse) ?? 0) - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(49);
    expect(minutes).toBeLessThanOrEqual(50);
    const [, options] = (globalThis.fetch as jest.Mock).mock.calls[0];
    expect(options.headers['User-Agent']).toContain('MonFlux');
  });

  it('flux TikTok vide, en préparation ou refusé : le dit', async () => {
    reponses.set('f.org/vide', TIKTOK(''));
    await expect(chercher('https://f.org/vide')).rejects.toThrow('ne renvoie aucune vidéo');

    jest.useFakeTimers();
    try {
      const meta = '<ofeed:meta xmlns="https://openrss.org"><generating>true</generating></ofeed:meta>';
      reponses.set('f.org/lent', TIKTOK('', meta));
      const lent = expect(chercher('https://f.org/lent')).rejects.toThrow('en cours de préparation');
      await jest.advanceTimersByTimeAsync(12_000);
      await lent;
      expect(globalThis.fetch).toHaveBeenCalledTimes(4);

      const pret = chercher('https://f.org/lent');
      await jest.advanceTimersByTimeAsync(1000);
      reponses.set('f.org/lent', TIKTOK(ENTREES));
      await jest.advanceTimersByTimeAsync(6000);
      expect((await pret).videos).toHaveLength(2);
    } finally {
      jest.useRealTimers();
    }

    globalThis.fetch = jest.fn(async (url: string) => ({
      ok: false,
      status: 429,
      url,
      headers: new Headers({ 'retry-after': '2896' }),
    })) as never;
    await expect(chercher('https://f.org/plein')).rejects.toThrow('patienter');
  });

  it('dit clairement ce qui ne va pas', async () => {
    await expect(chercher('bonjour')).rejects.toThrow('pas un lien');
    await expect(chercher('https://www.dailymotion.com/absente')).rejects.toThrow('introuvable');
    await expect(chercher('https://exemple.fr/')).rejects.toThrow('Aucun flux vidéo');
    await expect(chercher('https://www.instagram.com/x')).rejects.toThrow('Instagram');
  });
});
