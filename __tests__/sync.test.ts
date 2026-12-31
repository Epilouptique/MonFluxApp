// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
//
// La synchronisation est l'endroit où le quota se dépense. Ces tests verrouillent les
// décisions qui le préservent, et celle qui le dépense à dessein : relire les abonnements à
// chaque fois, pour qu'une nouvelle chaîne apparaisse aussitôt.

jest.mock('../src/db');
jest.mock('../src/rss');
jest.mock('../src/youtube');
jest.mock('../src/sources');
jest.mock('../src/comptes');

import * as db from '../src/db';
import { recupererFlux } from '../src/rss';
import { recupererAbonnements, recupererDetails, recupererFiches } from '../src/youtube';
import { echeanceFlux, releverChaine } from '../src/sources';
import { actualiser } from '../src/sync';

const simule = <T extends (...a: never[]) => unknown>(f: T) => f as jest.MockedFunction<T>;

const reglages = new Map<string, string>();

beforeEach(() => {
  jest.clearAllMocks();
  reglages.clear();

  simule(db.lireReglage).mockImplementation(async (c: string) => reglages.get(c) ?? null);
  simule(db.ecrireReglage).mockImplementation(async (c: string, v: string) => {
    reglages.set(c, v);
  });
  simule(db.listerChaines).mockResolvedValue([
    { id: 'UC_A', titre: 'A', avatar: null, masquee: 0, plateforme: 'youtube' },
  ] as never);
  simule(db.chainesActives).mockResolvedValue(['UC_A'] as never);
  simule(db.enregistrerChaines).mockResolvedValue(undefined as never);
  simule(db.enregistrerVideos).mockResolvedValue(undefined as never);
  simule(db.enregistrerDurees).mockResolvedValue(undefined as never);
  simule(db.videosSansDuree).mockResolvedValue([] as never);
  simule(db.purgerCache).mockResolvedValue(0 as never);
  simule(db.videosARafraichir).mockResolvedValue([] as never);

  simule(recupererFlux).mockResolvedValue([] as never);
  simule(recupererAbonnements).mockResolvedValue([
    { id: 'UC_A', titre: 'A', avatar: null },
  ] as never);
  simule(recupererDetails).mockResolvedValue([] as never);
});

describe('abonnements YouTube', () => {
  it('une chaîne suivie entre deux ouvertures est relevée dès la suivante', async () => {
    const connues = [{ id: 'UC_A', titre: 'A', avatar: null, masquee: 0, plateforme: 'youtube' }];
    simule(db.listerChaines).mockImplementation((async () => [...connues]) as never);
    simule(db.chainesActives).mockImplementation((async () => connues.map((c) => c.id)) as never);
    simule(db.enregistrerChaines).mockImplementation((async (l: { id: string }[]) => {
      for (const c of l) if (!connues.some((x) => x.id === c.id)) connues.push({ ...connues[0], ...c });
    }) as never);
    await actualiser();
    expect(simule(recupererFlux).mock.calls[0][0]).toEqual(['UC_A']);

    simule(recupererAbonnements).mockResolvedValue([
      { id: 'UC_A', titre: 'A', avatar: null },
      { id: 'UC_B', titre: 'B', avatar: null },
    ] as never);
    await actualiser();
    // UC_A est relevée d'avance, UC_B dès que les abonnements l'ont révélée : une fois chacune.
    expect(simule(recupererFlux).mock.calls.slice(1).map(([l]) => l)).toEqual([['UC_A'], ['UC_B']]);
  });

  it('quota atteint : les flux gratuits sont relevés quand même, puis l’erreur est signalée', async () => {
    simule(recupererAbonnements).mockRejectedValue(new Error('QUOTA_DEPASSE') as never);
    await expect(actualiser()).rejects.toThrow('QUOTA_DEPASSE');
    expect(simule(recupererFlux).mock.calls[0][0]).toEqual(['UC_A']);
    expect(recupererDetails).not.toHaveBeenCalled();
  });

  it('n’enregistre rien si l’API renvoie une liste vide', async () => {
    // Une réponse vide est plus probablement un incident qu'un compte réellement vidé
    // de ses abonnements : l'écraser effacerait les chaînes de l'utilisateur.
    simule(recupererAbonnements).mockResolvedValue([] as never);
    await actualiser();
    expect(db.enregistrerChaines).not.toHaveBeenCalled();
    expect(db.retirerDesabonnements).not.toHaveBeenCalled();
  });
});

describe('déroulé d’une actualisation', () => {
  it('s’arrête avant les flux quand aucune chaîne n’est connue', async () => {
    simule(db.listerChaines).mockResolvedValue([] as never);
    simule(db.chainesActives).mockResolvedValue([] as never);
    const bilan = await actualiser();
    expect(bilan).toEqual({ chaines: 0, videos: 0, purgees: 0 });
    expect(simule(recupererFlux).mock.calls.flatMap(([l]) => l)).toEqual([]);
    // Rien n'a été relevé : la date de synchronisation ne doit pas être posée.
    expect(reglages.has('derniere_synchro')).toBe(false);
  });

  it('ne consomme pas de quota quand aucune durée ne manque', async () => {
    await actualiser();
    expect(recupererDetails).not.toHaveBeenCalled();
  });

  it('ne demande les durées que des vidéos qui en manquent', async () => {
    simule(db.videosSansDuree).mockResolvedValue(['v1', 'v2'] as never);
    await actualiser();
    expect(recupererDetails).toHaveBeenCalledWith(['v1', 'v2']);
    expect(db.enregistrerDurees).toHaveBeenCalledTimes(1);
  });

  it('rafraîchit les vidéos gardées avant de purger', async () => {
    simule(db.videosARafraichir).mockResolvedValue(['v1'] as never);
    simule(recupererFiches).mockResolvedValue([{ id: 'v1' }] as never);
    await actualiser();
    expect(db.enregistrerRafraichies).toHaveBeenCalledWith(['v1'], [{ id: 'v1' }]);
    expect(simule(db.enregistrerRafraichies).mock.invocationCallOrder[0]).toBeLessThan(
      simule(db.purgerCache).mock.invocationCallOrder[0],
    );
  });

  it('purge le cache et date la synchronisation en fin de parcours', async () => {
    simule(db.purgerCache).mockResolvedValue(7 as never);
    const bilan = await actualiser();
    expect(bilan.purgees).toBe(7);
    expect(reglages.has('derniere_synchro')).toBe(true);
  });

  it('montre la première vague une fois ses durées connues, puis relève le reste', async () => {
    const toutes = Array.from({ length: 60 }, (_, i) => `UC_${i}`);
    simule(db.listerChaines).mockResolvedValue(
      toutes.map((id) => ({ id, titre: id, masquee: 0, plateforme: 'youtube' })) as never,
    );
    simule(db.chainesActives).mockResolvedValue(toutes.slice(0, 40) as never);
    simule(db.videosSansDuree).mockResolvedValue(['v1'] as never);
    const deroule: string[] = [];
    simule(recupererFlux).mockImplementation((async (l: string[]) => {
      deroule.push(`flux ${l.length}`);
      return [];
    }) as never);
    simule(db.enregistrerDurees).mockImplementation((async () => {
      deroule.push('durées');
    }) as never);
    await actualiser(true, () => deroule.push('affichage'));
    // Sans les durées, les Shorts traverseraient le flux avant d'en être retirés.
    expect(deroule).toEqual(['flux 40', 'durées', 'affichage', 'flux 20', 'durées']);
  });

  it('à la première ouverture, relève aussi en deux vagues', async () => {
    const toutes = Array.from({ length: 60 }, (_, i) => `UC_${i}`);
    simule(db.listerChaines).mockResolvedValue(
      toutes.map((id) => ({ id, titre: id, masquee: 0, plateforme: 'youtube' })) as never,
    );
    simule(db.chainesActives).mockResolvedValue([] as never);
    await actualiser();
    expect(simule(recupererFlux).mock.calls.map(([l]) => l.length)).toEqual([0, 40, 20]);
  });

  it('écarte les vidéos d’une chaîne quittée pendant le relevé', async () => {
    simule(db.chainesActives).mockResolvedValue(['UC_A', 'UC_QUITTEE'] as never);
    simule(recupererFlux).mockResolvedValue([
      { id: 'v1', chaineId: 'UC_A' },
      { id: 'v2', chaineId: 'UC_QUITTEE' },
    ] as never);
    await actualiser();
    expect(db.enregistrerVideos).toHaveBeenCalledWith([{ id: 'v1', chaineId: 'UC_A' }]);
  });
});

describe('autres plateformes', () => {
  const chaine = (id: string, plateforme: string) => ({ id, titre: id, plateforme, masquee: 0 });

  beforeEach(() => {
    simule(db.listerChaines).mockResolvedValue([
      chaine('UC_A', 'youtube'),
      chaine('dm:panne', 'dailymotion'),
      chaine('dm:ok', 'dailymotion'),
      chaine('tt:compte', 'tiktok'),
    ] as never);
    simule(releverChaine).mockImplementation((async (c: { id: string }) => {
      if (c.id === 'dm:panne') throw new Error('injoignable');
      return [{ id: 'dm:v1' }];
    }) as never);
  });

  it('une source en panne n’arrête pas les autres, et TikTok n’est pas relevé', async () => {
    await actualiser();
    expect(simule(releverChaine).mock.calls.map(([c]) => c.id)).toEqual(['dm:panne', 'dm:ok']);
    expect(db.enregistrerVideos).toHaveBeenCalledWith([{ id: 'dm:v1' }]);
    // Seule la chaîne YouTube part vers les flux RSS de YouTube.
    expect(simule(recupererFlux).mock.calls[0][0]).toEqual(['UC_A']);
  });

  it('attend l’échéance annoncée par un flux avant de le relire', async () => {
    simule(db.listerChaines).mockResolvedValue([
      { ...chaine('rss:tot', 'rss'), adresse: 'https://f.org/tot' },
      { ...chaine('rss:pret', 'rss'), adresse: 'https://f.org/pret' },
    ] as never);
    reglages.set('echeance:rss:tot', String(Date.now() + 60_000));
    reglages.set('echeance:rss:pret', String(Date.now() - 60_000));
    const prochaine = Date.now() + 3600_000;
    // Connue seulement une fois le flux relu.
    simule(echeanceFlux).mockImplementation(((a: string) =>
      a === 'https://f.org/pret' && simule(releverChaine).mock.calls.length > 0 ? prochaine : null) as never);
    await actualiser();
    expect(simule(releverChaine).mock.calls.map(([c]) => c.id)).toEqual(['rss:pret']);
    expect(reglages.get('echeance:rss:pret')).toBe(String(prochaine));
  });

  it('une session Google expirée n’empêche pas les autres d’arriver, puis est signalée', async () => {
    simule(recupererAbonnements).mockRejectedValue(new Error('NON_CONNECTE') as never);
    await expect(actualiser()).rejects.toThrow('NON_CONNECTE');
    expect(db.enregistrerVideos).toHaveBeenCalledWith([{ id: 'dm:v1' }]);
    expect(db.purgerCache).toHaveBeenCalled();
  });

  it('sans compte Google, aucun appel à YouTube', async () => {
    await actualiser(false);
    expect(recupererAbonnements).not.toHaveBeenCalled();
    expect(recupererFlux).not.toHaveBeenCalled();
    expect(db.videosSansDuree).not.toHaveBeenCalled();
    expect(db.enregistrerVideos).toHaveBeenCalledWith([{ id: 'dm:v1' }]);
  });
});
