// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE

import { analyserLien } from '../src/liens';

const resume = (texte: string) => {
  const l = analyserLien(texte);
  if (!l) return null;
  if (l.type === 'chaine' || l.type === 'video') return `${l.type} ${l.plateforme} ${l.ref}`;
  if (l.type === 'peertube') return `peertube ${l.hote} ${l.genre} ${l.ref}`;
  if (l.type === 'mastodon') return `mastodon ${l.hote} ${l.ref} ${l.statut}`;
  if (l.type === 'bluesky') return `bluesky ${l.ref} ${l.rkey}`;
  if (l.type === 'archive') return `archive ${l.ref}`;
  return l.type === 'refus' ? 'refus' : `${l.type} ${l.url}`;
};

describe('analyserLien', () => {
  it.each([
    ['https://www.dailymotion.com/france24', 'chaine dailymotion france24'],
    ['dailymotion.com/user/BFMTV/', 'chaine dailymotion BFMTV'],
    ['https://www.dailymotion.com/fr/euronews-fr', 'chaine dailymotion euronews-fr'],
    ['https://www.dailymotion.com/video/xc7o292_titre?x=1', 'video dailymotion xc7o292'],
    ['https://dai.ly/xc7o292', 'video dailymotion xc7o292'],
    ['https://vimeo.com/staff', 'chaine vimeo staff'],
    ['https://vimeo.com/channels/staffpicks', 'chaine vimeo channels/staffpicks'],
    ['https://vimeo.com/channels/staffpicks/1254212411', 'video vimeo 1254212411'],
    ['https://vimeo.com/groups/motion', 'chaine vimeo groups/motion'],
    ['https://vimeo.com/76979871', 'video vimeo 76979871'],
    ['https://player.vimeo.com/video/76979871', 'video vimeo 76979871'],
    ['https://www.tiktok.com/@Scout2015', 'chaine tiktok scout2015'],
    ['https://www.tiktok.com/@scout2015/video/6718335390845095173?lang=fr', 'video tiktok 6718335390845095173'],
    ['https://vm.tiktok.com/ZMabc/', 'court https://vm.tiktok.com/ZMabc/'],
    ['https://framatube.org/c/joinpeertube/videos', 'peertube framatube.org c joinpeertube'],
    ['https://framatube.org/a/framasoft', 'peertube framatube.org a framasoft'],
    ['https://framatube.org/w/9dRFC6Ya11NCVeYKn8ZhiD', 'peertube framatube.org w 9dRFC6Ya11NCVeYKn8ZhiD'],
    ['https://odysee.com/@veritasium:f', 'page https://odysee.com/$/rss/@veritasium:f'],
    ['https://mastodon.social/@Mastodon', 'mastodon mastodon.social Mastodon null'],
    ['https://piaille.fr/@nom@ailleurs.org/117746010667745733', 'mastodon piaille.fr nom@ailleurs.org 117746010667745733'],
    ['https://site.fr/@nom/un-article', 'page https://site.fr/@nom/un-article'],
    ['https://bsky.app/profile/bsky.app', 'bluesky bsky.app null'],
    ['https://bsky.app/profile/did:plc:abc/post/3n4pwhcnzok2b', 'bluesky did:plc:abc 3n4pwhcnzok2b'],
    ['https://archive.org/details/prelinger', 'archive prelinger'],
    ['https://archive.org/details/Un_Film.1950?tab=about', 'archive Un_Film.1950'],
    ['https://archive.org/services/collection-rss.php?collection=x', 'page https://archive.org/services/collection-rss.php?collection=x'],
    ['http://exemple.fr/flux.xml?a=1', 'page https://exemple.fr/flux.xml?a=1'],
    ['Regarde ça https://dai.ly/xc7o292 !', 'video dailymotion xc7o292'],
  ])('%s', (texte, attendu) => expect(resume(texte)).toBe(attendu));

  it.each([
    'https://www.youtube.com/@chaine',
    'https://youtu.be/abc',
    'https://www.twitch.tv/zerator',
    'https://www.instagram.com/x/',
    'https://www.dailymotion.com/',
    'https://vimeo.com/',
    'https://bsky.app/',
    'https://archive.org/details/@nom',
  ])('refuse %s avec une explication', (texte) => expect(resume(texte)).toBe('refus'));

  it('garde la clé d’une vidéo Vimeo non répertoriée', () => {
    expect(analyserLien('https://vimeo.com/1254212411/f1cf9f5d4c')).toMatchObject({
      url: 'https://vimeo.com/1254212411/f1cf9f5d4c',
    });
  });

  it.each(['', 'bonjour', 'deux mots', 'javascript:alert(1)'])('ignore « %s »', (texte) =>
    expect(analyserLien(texte)).toBeNull(),
  );
});
