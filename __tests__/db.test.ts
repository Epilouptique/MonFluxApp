// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
//
// Deux choses se jouent ici. Les filtres du flux, dont les combinaisons sont la logique
// la plus dense de l'application ; et la purge à 30 jours, qui est une obligation des
// règles de l'API YouTube et doit épargner nos propres données de lecture.

jest.mock('expo-sqlite', () => require('./outils/sqlite-memoire'));

type ModuleDb = typeof import('../src/db');

let db: ModuleDb;

const JOUR = 24 * 3600 * 1000;

beforeEach(() => {
  // src/db.ts garde sa connexion dans une variable de module : il faut réinitialiser
  // les modules pour repartir d'une base vierge à chaque test.
  jest.resetModules();
  db = require('../src/db');
});

/** Jeu de données minimal : une chaîne, une vidéo longue, un Short. */
async function garnir() {
  await db.enregistrerChaines([{ id: 'UC_A', titre: 'Chaîne A', avatar: null }]);
  await db.enregistrerVideos([
    { id: 'longue', chaineId: 'UC_A', titre: 'Vidéo longue', publieLe: 2000, miniature: null },
    { id: 'courte', chaineId: 'UC_A', titre: 'Un Short', publieLe: 1000, miniature: null },
  ]);
  await db.enregistrerDurees([
    { id: 'longue', dureeS: 600, estShort: 0 },
    { id: 'courte', dureeS: 30, estShort: 1 },
  ]);
}

const ids = (liste: { id: string }[]) => liste.map((v) => v.id);

describe('désabonnement YouTube', () => {
  it('retire la chaîne à la deuxième absence, sans toucher au reste', async () => {
    await garnir();
    await db.enregistrerChaines([
      { id: 'UC_B', titre: 'B', avatar: null },
      { id: 'dm:c', titre: 'C', avatar: null, plateforme: 'dailymotion', adresse: 'c' },
    ]);
    await db.enregistrerPourPlusTard('longue');
    const suivies = async () => (await db.listerChaines()).map((c) => c.id);

    await db.retirerDesabonnements(['UC_B']);
    expect(await suivies()).toEqual(['UC_B', 'dm:c', 'UC_A']);
    await db.retirerDesabonnements(['UC_B']);
    expect(await suivies()).toEqual(['UC_B', 'dm:c']);
    // Ce qui est gardé dans « À regarder » reste.
    expect((await db.lireVideo('longue'))?.chaineTitre).toBe('Chaîne A');
    expect(await db.lireVideo('courte')).toBeNull();
  });

  it('une absence isolée ne retire rien', async () => {
    await garnir();
    await db.retirerDesabonnements(['UC_X']);
    await db.retirerDesabonnements(['UC_A']);
    await db.retirerDesabonnements(['UC_X']);
    expect((await db.listerChaines()).map((c) => c.id)).toEqual(['UC_A']);
  });
});

describe('filtres du flux', () => {
  it('écarte les Shorts par défaut', async () => {
    await garnir();
    const flux = await db.listerFlux({ afficherShorts: false, afficherVues: true });
    expect(ids(flux)).toEqual(['longue']);
  });

  it('les inclut quand on le demande, le plus récent d’abord', async () => {
    await garnir();
    const flux = await db.listerFlux({ afficherShorts: true, afficherVues: true });
    expect(ids(flux)).toEqual(['longue', 'courte']);
  });

  it('garde les vidéos de durée inconnue quand les Shorts sont masqués', async () => {
    // Une vidéo dont la durée n'est pas encore connue ne doit pas disparaître du flux :
    // sinon elle resterait invisible jusqu'à la synchronisation suivante.
    await db.enregistrerChaines([{ id: 'UC_A', titre: 'Chaîne A', avatar: null }]);
    await db.enregistrerVideos([
      { id: 'inconnue', chaineId: 'UC_A', titre: 'Sans durée', publieLe: 3000, miniature: null },
    ]);
    const flux = await db.listerFlux({ afficherShorts: false, afficherVues: true });
    expect(ids(flux)).toEqual(['inconnue']);
  });

  it('ne retient que les Shorts dans l’onglet dédié', async () => {
    await garnir();
    const flux = await db.listerFlux({
      afficherShorts: false,
      afficherVues: true,
      shortsSeuls: true,
    });
    expect(ids(flux)).toEqual(['courte']);
  });

  it('masque les vidéos vues quand c’est demandé', async () => {
    await garnir();
    await db.marquerVue('longue', true);
    const flux = await db.listerFlux({ afficherShorts: true, afficherVues: false });
    expect(ids(flux)).toEqual(['courte']);
  });

  it('« À revoir » mêle vidéos et Shorts vus, le dernier regardé en tête', async () => {
    await garnir();
    const revoir = { afficherShorts: true, afficherVues: true, vuesSeules: true };
    expect(await db.listerFlux(revoir)).toEqual([]);
    const horloge = jest.spyOn(Date, 'now');
    horloge.mockReturnValue(10);
    await db.marquerVue('longue', true);
    horloge.mockReturnValue(20);
    await db.marquerVue('courte', true);
    horloge.mockRestore();
    expect(ids(await db.listerFlux(revoir))).toEqual(['courte', 'longue']);
    expect(ids(await db.listerFlux({ ...revoir, ordre: 'anciennes' }))).toEqual(['longue', 'courte']);
  });

  it('trie par durée, les durées inconnues en dernier', async () => {
    await garnir();
    await db.enregistrerVideos([
      { id: 'inconnue', chaineId: 'UC_A', titre: 'Sans durée', publieLe: 3000, miniature: null },
    ]);
    const tout = { afficherShorts: true, afficherVues: true };
    expect(ids(await db.listerFlux({ ...tout, ordre: 'courtes' }))).toEqual(['courte', 'longue', 'inconnue']);
    expect(ids(await db.listerFlux({ ...tout, ordre: 'longues' }))).toEqual(['longue', 'courte', 'inconnue']);
  });

  it('mélange sans perdre de vidéo, dans un ordre stable pour un même tirage', async () => {
    await db.enregistrerChaines([{ id: 'UC_A', titre: 'Chaîne A', avatar: null }]);
    await db.enregistrerVideos(
      Array.from({ length: 40 }, (_, i) => ({
        id: `v${i}`, chaineId: 'UC_A', titre: `V${i}`, publieLe: i, miniature: null,
      })),
    );
    const melange = async (tirage: number) =>
      ids(await db.listerFlux({ afficherShorts: true, afficherVues: true, ordre: 'aleatoire', tirage }));
    const premier = await melange(1234567890);
    expect(new Set(premier).size).toBe(40);
    expect(await melange(1234567890)).toEqual(premier);
    expect(await melange(987654321)).not.toEqual(premier);
    // Le plus grand tirage possible : les carrés ne doivent pas déborder.
    expect(new Set(await melange(2147483646)).size).toBe(40);
  });

  it('écarte les sources décochées, et ne propose que celles présentes', async () => {
    await garnir();
    await db.enregistrerChaines([
      { id: 'dm:b', titre: 'B', avatar: null, plateforme: 'dailymotion', adresse: 'b' },
      { id: 'vm:c', titre: 'Sans vidéo', avatar: null, plateforme: 'vimeo', adresse: 'c' },
    ]);
    await db.enregistrerVideos([
      { id: 'dm:v', chaineId: 'dm:b', titre: 'V', publieLe: 1, miniature: null, plateforme: 'dailymotion' },
    ]);
    expect((await db.listerSources()).sort()).toEqual(['dailymotion', 'youtube']);
    const tout = { afficherShorts: true, afficherVues: true };
    expect(ids(await db.listerFlux({ ...tout, exclues: ['youtube'] }))).toEqual(['dm:v']);
    expect(await db.listerFlux({ ...tout, exclues: ['youtube', 'dailymotion'] })).toEqual([]);
  });

  it('montre une vidéo enregistrée même déjà vue', async () => {
    // « À regarder » est une liste voulue par l'utilisateur : le filtre des vues ne doit
    // pas y faire disparaître ce qu'il y a lui-même rangé.
    await garnir();
    await db.marquerVue('longue', true);
    await db.basculerEnregistrement('longue');
    const flux = await db.listerFlux({
      afficherShorts: true,
      afficherVues: false,
      enregistreesSeules: true,
    });
    expect(ids(flux)).toEqual(['longue']);
  });

  it('exclut les chaînes masquées', async () => {
    await garnir();
    await db.basculerMasquage('UC_A');
    const flux = await db.listerFlux({ afficherShorts: true, afficherVues: true });
    expect(flux).toEqual([]);
  });

  it('restreint à une chaîne quand on en nomme une', async () => {
    await garnir();
    await db.enregistrerChaines([{ id: 'UC_B', titre: 'Chaîne B', avatar: null }]);
    await db.enregistrerVideos([
      { id: 'autre', chaineId: 'UC_B', titre: 'Ailleurs', publieLe: 4000, miniature: null },
    ]);
    const flux = await db.listerFlux({
      afficherShorts: true,
      afficherVues: true,
      chaineId: 'UC_B',
    });
    expect(ids(flux)).toEqual(['autre']);
  });
});

describe('écriture par lots', () => {
  it('enregistre plus de vidéos qu’une requête n’en porte, et met à jour les doublons', async () => {
    await db.enregistrerChaines([{ id: 'UC_A', titre: 'A', avatar: null }]);
    const videos = Array.from({ length: 120 }, (_, i) => ({
      id: `v${i}`, chaineId: 'UC_A', titre: `Vidéo ${i}`, publieLe: i, miniature: null,
    }));
    await db.enregistrerVideos([...videos, { ...videos[119], titre: 'Titre corrigé' }]);
    const lues = await db.listerFlux({ afficherShorts: true, afficherVues: true });
    expect(lues).toHaveLength(120);
    expect(lues[0].titre).toBe('Titre corrigé');
  });

  it('range d’abord les chaînes au contenu le plus récent, masquées en dernier', async () => {
    await db.enregistrerChaines(
      ['UC_VIEILLE', 'UC_VIDE', 'UC_NEUVE', 'UC_MASQUEE'].map((id) => ({ id, titre: id, avatar: null })),
    );
    await db.enregistrerVideos(
      [['UC_VIEILLE', 1], ['UC_NEUVE', 5], ['UC_MASQUEE', 9]].map(([c, date]) => ({
        id: `v${date}`, chaineId: String(c), titre: 't', publieLe: Number(date), miniature: null,
      })),
    );
    await db.basculerMasquage('UC_MASQUEE');
    expect(await db.chainesActives(10)).toEqual(['UC_NEUVE', 'UC_VIEILLE', 'UC_VIDE', 'UC_MASQUEE']);
    expect(await db.chainesActives(1)).toEqual(['UC_NEUVE']);
  });

  it('rend tous les réglages d’un coup', async () => {
    await db.ecrireReglage('affichage', 'flux');
    await db.ecrireReglage('sans_google', '1');
    expect([...(await db.lireReglages())].sort()).toEqual([['affichage', 'flux'], ['sans_google', '1']]);
  });
});

describe('états de lecture', () => {
  it('bascule l’enregistrement dans les deux sens', async () => {
    await garnir();
    await db.basculerEnregistrement('longue');
    const options = { afficherShorts: true, afficherVues: true, enregistreesSeules: true };
    expect(ids(await db.listerFlux(options))).toEqual(['longue']);
    await db.basculerEnregistrement('longue');
    expect(await db.listerFlux(options)).toEqual([]);
  });

  it('retire la marque « vue »', async () => {
    await garnir();
    await db.marquerVue('longue', true);
    await db.marquerVue('longue', false);
    const flux = await db.listerFlux({ afficherShorts: true, afficherVues: false });
    expect(ids(flux)).toContain('longue');
  });
});

describe('durées et masquage de chaîne', () => {
  it('ne réclame que les vidéos sans durée connue', async () => {
    await garnir();
    await db.enregistrerVideos([
      { id: 'neuve', chaineId: 'UC_A', titre: 'Nouvelle', publieLe: 5000, miniature: null },
    ]);
    expect(await db.videosSansDuree()).toEqual(['neuve']);
  });

  it('conserve le masquage d’une chaîne quand les abonnements sont réécrits', async () => {
    // La synchronisation quotidienne réenregistre toutes les chaînes : si elle écrasait
    // le masquage, les chaînes masquées réapparaîtraient chaque jour.
    await garnir();
    await db.basculerMasquage('UC_A');
    await db.enregistrerChaines([{ id: 'UC_A', titre: 'Chaîne A renommée', avatar: null }]);
    const [chaine] = await db.listerChaines();
    expect(chaine.masquee).toBe(1);
    expect(chaine.titre).toBe('Chaîne A renommée');
  });

  it('ne réécrit pas la durée déjà connue lors d’une nouvelle lecture du flux', async () => {
    await garnir();
    await db.enregistrerVideos([
      { id: 'longue', chaineId: 'UC_A', titre: 'Titre corrigé', publieLe: 2000, miniature: null },
    ]);
    const [video] = await db.listerFlux({ afficherShorts: true, afficherVues: true });
    expect(video.titre).toBe('Titre corrigé');
    expect(video.dureeS).toBe(600);
  });
});

describe('purge du cache à 30 jours', () => {
  it('supprime les vidéos relevées il y a plus de 30 jours', async () => {
    await garnir();
    const supprimees = await db.purgerCache(Date.now() + 31 * JOUR);
    expect(supprimees).toBe(2);
    expect(await db.listerFlux({ afficherShorts: true, afficherVues: true })).toEqual([]);
  });

  it('n’épargne pas une vidéo YouTube gardée, mais sait la redemander', async () => {
    await garnir();
    await db.basculerEnregistrement('longue');
    expect(await db.videosARafraichir(Date.now() + 24 * JOUR)).toEqual([]);
    expect(await db.videosARafraichir(Date.now() + 26 * JOUR)).toEqual(['longue']);
    expect(await db.purgerCache(Date.now() + 31 * JOUR)).toBe(2);
    expect(await db.videosARafraichir()).toEqual(['longue']);

    await db.enregistrerRafraichies(
      ['longue'],
      [{ id: 'longue', chaineId: 'UC_Z', chaineTitre: 'Z', titre: 'Neuf', publieLe: 2000, miniature: null }],
    );
    expect(await db.videosARafraichir()).toEqual([]);
    expect(await db.lireVideo('longue')).toMatchObject({ titre: 'Neuf', chaineTitre: 'Z' });
    expect((await db.lireVideo('longue'))?.enregistreeLe).not.toBeNull();
  });

  it('oublie une vidéo gardée que YouTube ne connaît plus', async () => {
    await garnir();
    await db.basculerEnregistrement('longue');
    await db.enregistrerRafraichies(['longue'], []);
    expect(await db.lireVideo('longue')).toBeNull();
    expect(await db.videosARafraichir()).toEqual([]);
  });

  it('épargne les vidéos gardées des autres plateformes', async () => {
    await db.enregistrerChaines([
      { id: 'dm:c', titre: 'C', avatar: null, plateforme: 'dailymotion', adresse: 'c' },
    ]);
    await db.enregistrerVideos([
      { id: 'dm:1', chaineId: 'dm:c', titre: 'D', publieLe: 1, miniature: null, plateforme: 'dailymotion' },
    ]);
    await db.basculerEnregistrement('dm:1');
    expect(await db.videosARafraichir(Date.now() + 40 * JOUR)).toEqual([]);
    expect(await db.purgerCache(Date.now() + 31 * JOUR)).toBe(0);
  });

  it('ne touche à rien avant l’échéance', async () => {
    await garnir();
    expect(await db.purgerCache(Date.now() + 29 * JOUR)).toBe(0);
  });

  it('ne supprime jamais les états de lecture, qui ne sont pas du cache YouTube', async () => {
    // C'est la raison d'être de la séparation des tables : la contrainte des 30 jours
    // porte sur les données YouTube, pas sur ce que l'utilisateur a fait.
    await garnir();
    await db.marquerVue('courte', true);
    await db.purgerCache(Date.now() + 31 * JOUR);

    // La vidéo revient par le flux RSS : son état « vue » doit avoir survécu.
    await db.enregistrerVideos([
      { id: 'courte', chaineId: 'UC_A', titre: 'Un Short', publieLe: 1000, miniature: null },
    ]);
    const flux = await db.listerFlux({ afficherShorts: true, afficherVues: false });
    expect(ids(flux)).not.toContain('courte');
  });
});

describe('effacement complet', () => {
  it('ne laisse rien derrière lui à la déconnexion', async () => {
    await garnir();
    await db.marquerVue('longue', true);
    await db.ecrireReglage('derniere_synchro', '1234');
    await db.toutEffacer();

    expect(await db.listerChaines()).toEqual([]);
    expect(await db.listerFlux({ afficherShorts: true, afficherVues: true })).toEqual([]);
    expect(await db.lireReglage('derniere_synchro')).toBeNull();
  });
});

describe('plateformes autres que YouTube', () => {
  const tout = { afficherShorts: true, afficherVues: true };
  const dm = { id: 'dm:A', titre: 'Dailymotion A', avatar: null, plateforme: 'dailymotion', adresse: 'xA' } as const;
  const video = (id: string, chaineId = 'dm:A') => ({
    id,
    chaineId,
    titre: id,
    publieLe: 5000,
    miniature: null,
    plateforme: 'dailymotion' as const,
    url: `https://exemple.fr/${id}`,
  });

  it('ne demande jamais leurs durées à l’API YouTube', async () => {
    await db.enregistrerChaines([dm]);
    await db.enregistrerVideos([video('dm:1')]);
    expect(await db.videosSansDuree()).toEqual([]);
  });

  it('une vidéo ajoutée seule n’apparaît que dans « À regarder », sans suivre sa chaîne', async () => {
    await db.enregistrerChaines([{ ...dm, suivie: 0 }]);
    await db.enregistrerVideos([video('dm:1')]);
    await db.enregistrerPourPlusTard('dm:1');
    expect(await db.listerChaines()).toEqual([]);
    expect(ids(await db.listerFlux({ ...tout, enregistreesSeules: true }))).toEqual(['dm:1']);
    await db.basculerEnregistrement('dm:1');
    expect(await db.listerFlux(tout)).toEqual([]);
    // Toujours lisible depuis l'écran déjà ouvert.
    expect((await db.lireVideo('dm:1'))?.chaineTitre).toBe('Dailymotion A');
  });

  it('ajouter une vidéo seule d’une chaîne suivie ne fait pas cesser le suivi', async () => {
    await db.enregistrerChaines([dm]);
    await db.enregistrerChaines([{ ...dm, suivie: 0 }]);
    expect((await db.listerChaines()).map((c) => c.id)).toEqual(['dm:A']);
  });

  it('ne plus suivre une chaîne garde ce qui est dans « À regarder »', async () => {
    await db.enregistrerChaines([dm]);
    await db.enregistrerVideos([video('dm:1'), video('dm:2')]);
    await db.enregistrerPourPlusTard('dm:1');
    await db.retirerChaine('dm:A');
    expect(await db.listerChaines()).toEqual([]);
    expect(ids(await db.listerFlux(tout))).toEqual(['dm:1']);
    expect(await db.lireVideo('dm:2')).toBeNull();
  });

  it('se déconnecter de Google n’efface que YouTube, états orphelins compris', async () => {
    await garnir();
    await db.marquerVue('purgee-depuis', true);
    await db.marquerVue('longue', true);
    await db.enregistrerChaines([dm]);
    await db.enregistrerVideos([video('dm:1')]);
    await db.marquerVue('dm:1', true);
    await db.effacerYoutube();
    expect((await db.listerChaines()).map((c) => c.id)).toEqual(['dm:A']);
    const [restante, ...autres] = await db.listerFlux(tout);
    expect(autres).toEqual([]);
    expect(restante.vueLe).not.toBeNull();
    // Rebranché, YouTube repart de zéro : l'ancien historique a bien disparu.
    await garnir();
    expect(ids(await db.listerFlux({ ...tout, afficherVues: false }))).toContain('longue');
  });

  it('accepte deux écritures simultanées', async () => {
    await Promise.all([
      db.enregistrerChaines([dm]),
      db.enregistrerChaines([{ ...dm, id: 'dm:B' }]),
      db.enregistrerVideos([video('dm:1')]),
    ]);
    expect(await db.listerChaines()).toHaveLength(2);
  });
});

describe('mise à jour depuis la 1.0', () => {
  it('garde chaînes, masquage, historique et « À regarder »', async () => {
    // Base créée exactement comme le faisait la 1.0, puis ouverte par la version courante.
    const sqlite = require('expo-sqlite');
    const ancienne = await sqlite.openDatabaseAsync('monflux.db');
    await ancienne.execAsync(`
      CREATE TABLE chaines (id TEXT PRIMARY KEY NOT NULL, titre TEXT NOT NULL, avatar TEXT,
        recupere_le INTEGER NOT NULL, masquee INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE videos (id TEXT PRIMARY KEY NOT NULL, chaine_id TEXT NOT NULL,
        titre TEXT NOT NULL, publie_le INTEGER NOT NULL, miniature TEXT, duree_s INTEGER,
        est_short INTEGER, recupere_le INTEGER NOT NULL);
      CREATE TABLE etats (video_id TEXT PRIMARY KEY NOT NULL, vue_le INTEGER, enregistree_le INTEGER);
      CREATE TABLE reglages (cle TEXT PRIMARY KEY NOT NULL, valeur TEXT NOT NULL);
      INSERT INTO chaines VALUES ('UC_A', 'A', NULL, 1, 0), ('UC_M', 'Masquée', NULL, 1, 1);
      INSERT INTO videos VALUES ('v1', 'UC_A', 'Une', 10, NULL, 600, 0, 1), ('v2', 'UC_A', 'Deux', 20, NULL, 600, 0, 1);
      INSERT INTO etats VALUES ('v1', 123, NULL), ('v2', NULL, 456);
    `);
    const espion = jest.spyOn(sqlite, 'openDatabaseAsync').mockResolvedValue(ancienne);

    const chaines = await db.listerChaines();
    expect(chaines.map((c) => [c.id, c.masquee, c.plateforme, c.suivie])).toEqual([
      ['UC_A', 0, 'youtube', 1],
      ['UC_M', 1, 'youtube', 1],
    ]);
    const flux = await db.listerFlux({ afficherShorts: true, afficherVues: true });
    expect(flux.map((v) => [v.id, v.vueLe, v.enregistreeLe, v.plateforme])).toEqual([
      ['v2', null, 456, 'youtube'],
      ['v1', 123, null, 'youtube'],
    ]);
    espion.mockRestore();
  });
});
