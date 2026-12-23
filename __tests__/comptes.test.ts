// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Comptes liés. Réponses de Dailymotion et de Vimeo réduites, relevées le 23/12/2026 ;
// celles de PeerTube suivent la documentation de son API.

jest.mock('expo-sqlite', () => require('./outils/sqlite-memoire'));
const mockCoffre = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (c: string) => mockCoffre.get(c) ?? null,
  setItemAsync: async (c: string, v: string) => void mockCoffre.set(c, v),
  deleteItemAsync: async (c: string) => void mockCoffre.delete(c),
}));

let db: typeof import('../src/db');
let comptes: typeof import('../src/comptes');
type Reponse = { statut?: number; corps: unknown };
let repondre: (url: string, options: RequestInit) => Reponse;
const appels: string[] = [];

const suiviDm = (...noms: string[]) => ({
  corps: { list: noms.map((n) => ({ id: n, screenname: n.toUpperCase() })), has_more: false },
});
const titres = async () => (await db.listerChaines()).map((c) => c.titre);

beforeEach(() => {
  jest.resetModules();
  mockCoffre.clear();
  appels.length = 0;
  db = require('../src/db');
  comptes = require('../src/comptes');
  globalThis.fetch = jest.fn(async (url: string, options: RequestInit = {}) => {
    appels.push(url);
    const { statut = 200, corps } = repondre(url, options);
    return { ok: statut < 400, status: statut, json: async () => corps };
  }) as never;
});

describe('Dailymotion', () => {
  it('importe les abonnements, puis suit leurs changements', async () => {
    repondre = () => suiviDm('a', 'b');
    await comptes.lier('dailymotion', '@bfmtv ');
    expect(await titres()).toEqual(['A', 'B']);
    expect(await comptes.lister()).toMatchObject([{ plateforme: 'dailymotion', nom: 'bfmtv' }]);

    // Relu une fois par jour seulement.
    const avant = appels.length;
    await comptes.actualiserComptes();
    expect(appels).toHaveLength(avant);

    repondre = () => suiviDm('b', 'c');
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 3600 * 1000);
    await comptes.actualiserComptes();
    jest.restoreAllMocks();
    expect(await titres()).toEqual(['B', 'C']);
  });

  it('délier ne touche ni une chaîne ajoutée à la main, ni « À regarder »', async () => {
    await db.enregistrerChaines([
      { id: 'dm:a', titre: 'A', avatar: null, plateforme: 'dailymotion', adresse: 'a' },
    ]);
    repondre = () => suiviDm('a', 'b');
    await comptes.lier('dailymotion', 'bfmtv');
    await db.enregistrerVideos([
      { id: 'dm:v', chaineId: 'dm:b', titre: 'V', publieLe: 1, miniature: null, plateforme: 'dailymotion' },
    ]);
    await db.enregistrerPourPlusTard('dm:v');
    await comptes.oublier('dailymotion');
    expect(await titres()).toEqual(['A']);
    expect(await comptes.lister()).toEqual([]);
    const gardees = await db.listerFlux({ afficherShorts: true, afficherVues: true, enregistreesSeules: true });
    expect(gardees.map((v) => v.id)).toEqual(['dm:v']);
  });

  it('une faute de frappe laisse le compte en place', async () => {
    repondre = () => suiviDm('a');
    await comptes.lier('dailymotion', 'bon');
    repondre = () => ({ statut: 404, corps: {} });
    await expect(comptes.lier('dailymotion', 'mauvais')).rejects.toThrow('introuvable');
    await expect(comptes.lier('dailymotion', 'moi@exemple.fr')).rejects.toThrow('e-mail');
    expect(await titres()).toEqual(['A']);
  });
});

describe('Vimeo', () => {
  const video = (id: number, auteur: string, options = {}) => ({
    id,
    title: 'L&#039;été',
    url: `https://vimeo.com/${id}`,
    upload_date: '2026-12-23 12:05:41',
    duration: 90,
    width: 1920,
    height: 1080,
    user_name: auteur,
    user_url: `https://vimeo.com/${auteur}`,
    embed_privacy: 'anywhere',
    ...options,
  });

  it('range chaque vidéo sous son auteur, à chaque actualisation', async () => {
    repondre = () => ({ corps: [video(1, 'Nathan'), video(2, 'Caleb', { embed_privacy: 'nowhere' })] });
    await comptes.lier('vimeo', 'staff');
    repondre = () => ({ corps: [video(3, 'Markus')] });
    await comptes.actualiserComptes();
    expect(await titres()).toEqual(['Caleb', 'Markus', 'Nathan']);
    expect(await db.lireVideo('vm:1')).toMatchObject({
      titre: "L'été",
      chaineTitre: 'Nathan',
      lecture: 'https://player.vimeo.com/video/1',
    });
    expect((await db.lireVideo('vm:2'))?.lecture).toBeNull();
  });
});

describe('PeerTube', () => {
  let otp = false;
  let refus = false;
  beforeEach(() => {
    otp = false;
    refus = false;
    repondre = (url, options) => {
      if (url.endsWith('/oauth-clients/local')) return { corps: { client_id: 'i', client_secret: 's' } };
      if (url.endsWith('/users/token')) {
        const code = (options.headers as Record<string, string>)['x-peertube-otp'];
        if (otp && !code) return { statut: 401, corps: { code: 'missing_two_factor' } };
        if (refus || String(options.body).includes('password=faux')) {
          return { statut: 400, corps: { code: 'invalid_grant' } };
        }
        return { corps: { access_token: 'A', refresh_token: 'R', expires_in: 86400 } };
      }
      if (url.includes('/me/subscriptions')) {
        return {
          corps: {
            data: [
              { name: 'locale', displayName: 'Locale', host: 'tube.fr' },
              { name: 'loin', displayName: 'Loin', host: 'autre.org' },
            ],
          },
        };
      }
      return { corps: {} };
    };
  });

  it('se connecte sans garder le mot de passe', async () => {
    await comptes.lierPeertube('https://Tube.fr/', 'hugo', 'mot&passe');
    expect((await db.listerChaines()).map((c) => c.adresse)).toEqual([
      'https://tube.fr/api/v1/video-channels/locale',
      'https://tube.fr/api/v1/video-channels/loin%40autre.org',
    ]);
    expect([...mockCoffre.values()].join()).not.toContain('mot');
    await comptes.oublier('peertube');
    expect(mockCoffre.size).toBe(0);
    expect(appels.at(-1)).toContain('/users/revoke-token');
  });

  it('refuse un mauvais mot de passe et demande le code si besoin', async () => {
    await expect(comptes.lierPeertube('tube.fr', 'hugo', 'faux')).rejects.toThrow('incorrect');
    otp = true;
    await expect(comptes.lierPeertube('tube.fr', 'hugo', 'bon')).rejects.toBeInstanceOf(comptes.CodeRequis);
    await comptes.lierPeertube('tube.fr', 'hugo', 'bon', '123456');
    expect(await titres()).toEqual(['Locale', 'Loin']);
  });

  it('jeton refusé : les chaînes restent, le compte est à reconnecter', async () => {
    await comptes.lierPeertube('tube.fr', 'hugo', 'bon');
    refus = true;
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 40 * 24 * 3600 * 1000);
    await comptes.actualiserComptes();
    jest.restoreAllMocks();
    expect(await comptes.lister()).toMatchObject([{ plateforme: 'peertube', expire: true }]);
    expect(await titres()).toEqual(['Locale', 'Loin']);
  });
});
