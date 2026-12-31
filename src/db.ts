// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Base locale SQLite. Deux natures de données strictement séparées :
//   - cache des plateformes (chaines, videos) : purgeable, tenu aux 30 jours des règles
//     YouTube, appliqués à toutes les sources pour n'avoir qu'une seule règle ;
//   - états de lecture (etats) : nos données, conservées sans limite de durée.
// La purge ne touche jamais la table etats, c'est tout l'intérêt de cette séparation.

import * as SQLite from 'expo-sqlite';
import type { Plateforme } from './plateformes';
import type { Chaine, Ordre, VideoAffichee, VideoRelevee } from './types';

const NOM = 'monflux.db';
/** Durée de conservation du cache YouTube (règles API : 30 jours). */
export const CONSERVATION_MS = 30 * 24 * 3600 * 1000;

let ouverture: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * La promesse est partagée, pas seulement la connexion : plusieurs écrans ouvrent la base
 * au démarrage, et un second appel ne doit ni rejouer la migration ni lire à mi-chemin.
 */
export function ouvrir(): Promise<SQLite.SQLiteDatabase> {
  ouverture ??= preparer().catch((e) => {
    ouverture = null;
    throw e;
  });
  return ouverture;
}

/**
 * Colonnes ajoutées en 1.1 pour les plateformes autres que YouTube. Uniquement des ajouts,
 * avec une valeur par défaut qui décrit ce que contenait la 1.0 : les bases déjà
 * installées gardent leurs chaînes, leur historique et « À regarder » sans conversion.
 */
const COLONNES: [table: string, colonne: string, definition: string][] = [
  ['chaines', 'plateforme', "TEXT NOT NULL DEFAULT 'youtube'"],
  ['chaines', 'adresse', 'TEXT'],
  ['chaines', 'suivie', 'INTEGER NOT NULL DEFAULT 1'],
  // Compte lié d'où vient la chaîne ; vide si elle a été ajoutée à la main ou vient de Google.
  ['chaines', 'compte', 'TEXT'],
  ['videos', 'plateforme', "TEXT NOT NULL DEFAULT 'youtube'"],
  ['videos', 'url', 'TEXT'],
  ['videos', 'lecture', 'TEXT'],
  ['videos', 'rapport', 'REAL'],
];

async function preparer(): Promise<SQLite.SQLiteDatabase> {
  const bdd = await SQLite.openDatabaseAsync(NOM);
  await bdd.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS chaines (
      id TEXT PRIMARY KEY NOT NULL,
      titre TEXT NOT NULL,
      avatar TEXT,
      recupere_le INTEGER NOT NULL,
      masquee INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY NOT NULL,
      chaine_id TEXT NOT NULL,
      titre TEXT NOT NULL,
      publie_le INTEGER NOT NULL,
      miniature TEXT,
      duree_s INTEGER,
      est_short INTEGER,
      recupere_le INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_videos_date ON videos (publie_le DESC);
    CREATE TABLE IF NOT EXISTS etats (
      video_id TEXT PRIMARY KEY NOT NULL,
      vue_le INTEGER,
      enregistree_le INTEGER
    );
    CREATE TABLE IF NOT EXISTS reglages (
      cle TEXT PRIMARY KEY NOT NULL,
      valeur TEXT NOT NULL
    );
  `);
  // Comparaison à l'existant plutôt qu'à un numéro de version : une migration interrompue
  // reprend là où elle s'était arrêtée.
  for (const table of ['chaines', 'videos']) {
    const presentes = new Set(
      (await bdd.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name),
    );
    for (const [t, colonne, definition] of COLONNES) {
      if (t === table && !presentes.has(colonne)) {
        await bdd.execAsync(`ALTER TABLE ${table} ADD COLUMN ${colonne} ${definition}`);
      }
    }
  }
  return bdd;
}

/**
 * Transactions l'une après l'autre. Toutes passent par la même connexion : ajouter une
 * chaîne pendant une actualisation en ouvrirait une seconde dans la première, ce que
 * SQLite refuse.
 */
let derniere: Promise<unknown> = Promise.resolve();
function enTransaction(tache: () => Promise<void>): Promise<void> {
  const suite = derniere.then(async () => (await ouvrir()).withTransactionAsync(tache));
  derniere = suite.catch(() => undefined);
  return suite;
}

/**
 * Lignes regroupées dans une même requête. Chaque appel à la base traverse le pont natif :
 * une actualisation écrivait deux mille vidéos une à une.
 */
const PAR_REQUETE = 50;

async function insererParLots<E>(
  db: SQLite.SQLiteDatabase,
  elements: E[],
  enLigne: (e: E) => SQLite.SQLiteBindValue[],
  requete: (valeurs: string) => string,
): Promise<void> {
  for (let i = 0; i < elements.length; i += PAR_REQUETE) {
    const lignes = elements.slice(i, i + PAR_REQUETE).map(enLigne);
    const valeurs = lignes.map((l) => `(${l.map(() => '?').join(', ')})`).join(', ');
    await db.runAsync(requete(valeurs), lignes.flat());
  }
}

/* ------------------------------------------------------------------ chaînes */

export async function enregistrerChaines(
  chaines: (Pick<Chaine, 'id' | 'titre' | 'avatar'> &
    Partial<Pick<Chaine, 'plateforme' | 'adresse' | 'suivie'>>)[],
): Promise<void> {
  const db = await ouvrir();
  const t = Date.now();
  await enTransaction(() =>
    insererParLots(
      db,
      chaines,
      (c) => [c.id, c.titre, c.avatar, t, c.plateforme ?? 'youtube', c.adresse ?? null, c.suivie ?? 1],
      // Ajouter une vidéo seule d'une chaîne déjà suivie ne doit pas faire cesser le
      // suivi (MAX), ni effacer le nom ou l'avatar, que cette voie-là connaît moins bien.
      (valeurs) => `INSERT INTO chaines (id, titre, avatar, recupere_le, plateforme, adresse, suivie)
         VALUES ${valeurs}
         ON CONFLICT(id) DO UPDATE SET
           titre = CASE excluded.suivie WHEN 1 THEN excluded.titre ELSE chaines.titre END,
           avatar = COALESCE(excluded.avatar, chaines.avatar),
           recupere_le = excluded.recupere_le,
           adresse = excluded.adresse, suivie = MAX(chaines.suivie, excluded.suivie)`,
    ),
  );
}

export async function listerChaines(): Promise<Chaine[]> {
  const db = await ouvrir();
  return db.getAllAsync<Chaine>(
    `SELECT id, titre, avatar, recupere_le AS recupereLe, masquee, plateforme, adresse, suivie, compte
     FROM chaines WHERE suivie = 1 ORDER BY titre COLLATE NOCASE`,
  );
}

/**
 * Chaînes YouTube à relever en premier : celles qui ont publié le plus récemment, donc les
 * plus susceptibles d'avoir du neuf. Les masquées, invisibles dans le flux, passent après.
 */
export async function chainesActives(limite: number): Promise<string[]> {
  const db = await ouvrir();
  const lignes = await db.getAllAsync<{ id: string }>(
    `SELECT c.id FROM chaines c LEFT JOIN videos v ON v.chaine_id = c.id
     WHERE c.suivie = 1 AND c.plateforme = 'youtube'
     GROUP BY c.id ORDER BY c.masquee, MAX(v.publie_le) DESC LIMIT ?`,
    [limite],
  );
  return lignes.map((l) => l.id);
}

/**
 * Cesse de suivre une chaîne ajoutée par lien. Ce que l'utilisateur a rangé dans « À
 * regarder » reste : la chaîne n'est alors gardée que pour porter le nom de l'auteur.
 */
export async function retirerChaine(chaineId: string): Promise<void> {
  const db = await ouvrir();
  await enTransaction(() => retirer(db, chaineId));
}

async function retirer(db: SQLite.SQLiteDatabase, chaineId: string): Promise<void> {
  await db.runAsync(
    `DELETE FROM videos WHERE chaine_id = ?
       AND id NOT IN (SELECT video_id FROM etats WHERE enregistree_le IS NOT NULL)`,
    [chaineId],
  );
  await db.runAsync('UPDATE chaines SET suivie = 0, masquee = 0, compte = NULL WHERE id = ?', [
    chaineId,
  ]);
  await db.runAsync(SUPPRIMER_AUTEURS_ORPHELINS);
}

/**
 * Aligne les chaînes d'un compte lié sur ses abonnements. Une chaîne déjà suivie à la main
 * n'est pas reprise par le compte : le délier ne la fera donc pas disparaître. `complete` :
 * la liste est exhaustive, ce qui n'y figure plus n'est plus suivi.
 */
export async function synchroniserCompte(
  compte: string,
  chaines: Pick<Chaine, 'id' | 'titre' | 'avatar' | 'plateforme' | 'adresse'>[],
  complete: boolean,
): Promise<void> {
  const db = await ouvrir();
  const t = Date.now();
  await enTransaction(async () => {
    for (const c of chaines) {
      await db.runAsync(
        `INSERT INTO chaines (id, titre, avatar, recupere_le, plateforme, adresse, suivie, compte)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET
           titre = excluded.titre, avatar = COALESCE(excluded.avatar, chaines.avatar),
           recupere_le = excluded.recupere_le, adresse = excluded.adresse,
           compte = CASE WHEN chaines.suivie = 1 THEN chaines.compte ELSE excluded.compte END,
           suivie = 1`,
        [c.id, c.titre, c.avatar, t, c.plateforme, c.adresse, compte],
      );
    }
    if (!complete) return;
    const gardees = new Set(chaines.map((c) => c.id));
    const presentes = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM chaines WHERE compte = ?',
      [compte],
    );
    for (const { id } of presentes) if (!gardees.has(id)) await retirer(db, id);
  });
}

/**
 * Cesse de suivre les chaînes YouTube absentes des abonnements lus. Deux lectures de suite
 * sont exigées : l'API omet parfois une chaîne, et la retirer effacerait ses vidéos et son
 * masquage pour rien.
 */
export async function retirerDesabonnements(abonnees: string[]): Promise<void> {
  const db = await ouvrir();
  const gardees = new Set(abonnees);
  const absentes = (await listerChaines())
    .filter((c) => c.plateforme === 'youtube' && !gardees.has(c.id))
    .map((c) => c.id);
  const dejaAbsentes = new Set(JSON.parse((await lireReglage(CLE_ABSENTES)) ?? '[]') as string[]);
  await enTransaction(async () => {
    for (const id of absentes) if (dejaAbsentes.has(id)) await retirer(db, id);
  });
  await ecrireReglage(CLE_ABSENTES, JSON.stringify(absentes.filter((id) => !dejaAbsentes.has(id))));
}

const CLE_ABSENTES = 'youtube_absentes';

/** Retire les chaînes d'un compte dont plus aucune vidéo n'est en mémoire. */
export async function retirerChainesVides(compte: string): Promise<void> {
  const db = await ouvrir();
  await db.runAsync(
    'DELETE FROM chaines WHERE compte = ? AND id NOT IN (SELECT chaine_id FROM videos)',
    [compte],
  );
}

const SUPPRIMER_AUTEURS_ORPHELINS =
  'DELETE FROM chaines WHERE suivie = 0 AND id NOT IN (SELECT chaine_id FROM videos)';

export async function basculerMasquage(chaineId: string): Promise<void> {
  const db = await ouvrir();
  await db.runAsync(
    'UPDATE chaines SET masquee = CASE masquee WHEN 1 THEN 0 ELSE 1 END WHERE id = ?',
    [chaineId],
  );
}

/* ------------------------------------------------------------------- vidéos */

export async function enregistrerVideos(
  videos: (Pick<VideoRelevee, 'id' | 'chaineId' | 'titre' | 'publieLe' | 'miniature'> &
    Partial<VideoRelevee>)[],
): Promise<void> {
  const db = await ouvrir();
  const t = Date.now();
  await enTransaction(() =>
    insererParLots(
      db,
      videos,
      (v) => [
        v.id,
        v.chaineId,
        v.titre,
        v.publieLe,
        v.miniature,
        t,
        v.dureeS ?? null,
        v.estShort ?? null,
        v.plateforme ?? 'youtube',
        v.url ?? null,
        v.lecture ?? null,
        v.rapport ?? null,
      ],
      // Le titre et la miniature peuvent changer : on rafraîchit. La durée et l'indicateur
      // Short viennent, pour YouTube, d'un second appel : on ne les écrase que si la
      // source vient de les donner. Une vidéo Vimeo peut arriver par son auteur et par une
      // chaîne thématique : elle reste à la première, sauf si celle-ci n'est pas suivie.
      (valeurs) => `INSERT INTO videos (id, chaine_id, titre, publie_le, miniature, recupere_le,
                             duree_s, est_short, plateforme, url, lecture, rapport)
         VALUES ${valeurs}
         ON CONFLICT(id) DO UPDATE SET
           chaine_id = CASE (SELECT suivie FROM chaines WHERE id = videos.chaine_id)
             WHEN 1 THEN videos.chaine_id ELSE excluded.chaine_id END,
           titre = excluded.titre, miniature = excluded.miniature, recupere_le = excluded.recupere_le,
           duree_s = COALESCE(excluded.duree_s, videos.duree_s),
           est_short = COALESCE(excluded.est_short, videos.est_short),
           url = excluded.url, lecture = excluded.lecture, rapport = excluded.rapport`,
    ),
  );
}

/** Vidéos YouTube dont on ne connaît pas encore la durée. Les autres plateformes la
 *  donnent d'emblée ou pas du tout : les demander à l'API YouTube n'aurait aucun sens. */
export async function videosSansDuree(limite = 200): Promise<string[]> {
  const db = await ouvrir();
  const lignes = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM videos WHERE duree_s IS NULL AND plateforme = 'youtube'
     ORDER BY publie_le DESC LIMIT ?`,
    [limite],
  );
  return lignes.map((l) => l.id);
}

export async function enregistrerDurees(
  details: { id: string; dureeS: number | null; estShort: number | null }[],
): Promise<void> {
  const db = await ouvrir();
  await enTransaction(async () => {
    for (const d of details) {
      await db.runAsync('UPDATE videos SET duree_s = ?, est_short = ? WHERE id = ?', [
        d.dureeS,
        d.estShort,
        d.id,
      ]);
    }
  });
}

type OptionsFlux = {
  afficherShorts: boolean;
  afficherVues: boolean;
  /** Onglet Shorts : uniquement les vidéos détectées comme telles. */
  shortsSeuls?: boolean;
  chaineId?: string;
  /** Mode « À regarder » : uniquement les vidéos enregistrées. */
  enregistreesSeules?: boolean;
  /** Mode « À revoir » : uniquement les vidéos déjà vues. */
  vuesSeules?: boolean;
  ordre?: Ordre;
  /** Tirage du tri aléatoire : le même tirage rend toujours le même ordre. */
  tirage?: number;
  exclues?: Plateforme[];
  limite?: number;
};

const COLONNES_VIDEO = `v.id, v.chaine_id AS chaineId, v.titre, v.publie_le AS publieLe,
            v.miniature, v.duree_s AS dureeS, v.est_short AS estShort,
            v.recupere_le AS recupereLe, v.plateforme, v.url, v.lecture, v.rapport,
            c.titre AS chaineTitre, c.avatar AS chaineAvatar,
            e.vue_le AS vueLe, e.enregistree_le AS enregistreeLe
     FROM videos v
     JOIN chaines c ON c.id = v.chaine_id
     LEFT JOIN etats e ON e.video_id = v.id`;

/** Vrai si cette chaîne est un flux RSS dont les vidéos sont sur TikTok. */
export async function estRelaisTiktok(chaineId: string): Promise<boolean> {
  const db = await ouvrir();
  const l = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM videos v JOIN chaines c ON c.id = v.chaine_id
     WHERE c.id = ? AND c.plateforme = 'rss' AND v.plateforme = 'tiktok'`,
    [chaineId],
  );
  return (l?.n ?? 0) > 0;
}

/** Une vidéo précise, quels que soient les filtres et l'état de sa chaîne. */
export async function lireVideo(id: string): Promise<VideoAffichee | null> {
  const db = await ouvrir();
  return db.getFirstAsync<VideoAffichee>(`SELECT ${COLONNES_VIDEO} WHERE v.id = ?`, [id]);
}

export async function listerFlux(o: OptionsFlux): Promise<VideoAffichee[]> {
  const db = await ouvrir();
  const conditions: string[] = ['c.masquee = 0'];
  const params: (string | number)[] = [];
  if (o.shortsSeuls) conditions.push('v.est_short = 1');
  else if (!o.afficherShorts) conditions.push('(v.est_short IS NULL OR v.est_short = 0)');
  if (o.vuesSeules) conditions.push('e.vue_le IS NOT NULL');
  else {
    // Une vidéo ajoutée par lien, sans sa chaîne, n'existe que dans « À regarder », puis
    // dans « À revoir » une fois vue.
    conditions.push('(c.suivie = 1 OR e.enregistree_le IS NOT NULL)');
    if (!o.afficherVues && !o.enregistreesSeules) conditions.push('e.vue_le IS NULL');
  }
  if (o.chaineId) {
    conditions.push('v.chaine_id = ?');
    params.push(o.chaineId);
  }
  if (o.enregistreesSeules) conditions.push('e.enregistree_le IS NOT NULL');
  if (o.exclues?.length) {
    conditions.push(`v.plateforme NOT IN (${o.exclues.map(() => '?').join(', ')})`);
    params.push(...o.exclues);
  }
  // « Récente » suit la liste : gardée, vue ou parue récemment.
  const date = o.enregistreesSeules ? 'e.enregistree_le' : o.vuesSeules ? 'e.vue_le' : 'v.publie_le';
  // Durée inconnue (null) ou vidéo disparue (0) : en dernier, dans les deux sens.
  const sansDuree = 'COALESCE(v.duree_s, 0) = 0';
  // Mélange stable : un polynôme du numéro de ligne, modulo le nombre premier 2^31 - 1. Les
  // carrés tiennent dans les 64 bits de SQLite. RANDOM() changerait l'ordre à chaque relecture.
  const t = Math.trunc(o.tirage ?? 1);
  const x = `((v.rowid * ${t}) % 2147483647)`;
  const tri: Record<Ordre, string> = {
    recentes: `${date} DESC`,
    anciennes: `${date} ASC`,
    courtes: `${sansDuree}, v.duree_s ASC, ${date} DESC`,
    longues: `${sansDuree}, v.duree_s DESC, ${date} DESC`,
    aleatoire: `(${x} * ${x} + ${x}) % 2147483647, v.rowid`,
  };
  // « À revoir » promet toutes les vidéos vues : son plafond est donc bien plus haut.
  params.push(o.limite ?? (o.vuesSeules ? 5000 : 300));
  return db.getAllAsync<VideoAffichee>(
    `SELECT ${COLONNES_VIDEO}
     WHERE ${conditions.join(' AND ')}
     ORDER BY ${tri[o.ordre ?? 'recentes']}
     LIMIT ?`,
    params,
  );
}

/** Plateformes dont des vidéos sont en mémoire : les seules à proposer au filtre. */
export async function listerSources(): Promise<Plateforme[]> {
  const db = await ouvrir();
  const lignes = await db.getAllAsync<{ plateforme: Plateforme }>(
    `SELECT DISTINCT v.plateforme FROM videos v JOIN chaines c ON c.id = v.chaine_id
     WHERE c.masquee = 0`,
  );
  return lignes.map((l) => l.plateforme);
}

/* -------------------------------------------------------------------- états */

export async function marquerVue(videoId: string, vue: boolean): Promise<void> {
  const db = await ouvrir();
  await db.runAsync(
    `INSERT INTO etats (video_id, vue_le) VALUES (?, ?)
     ON CONFLICT(video_id) DO UPDATE SET vue_le = excluded.vue_le`,
    [videoId, vue ? Date.now() : null],
  );
}

export async function basculerEnregistrement(videoId: string): Promise<void> {
  const db = await ouvrir();
  await db.runAsync(
    `INSERT INTO etats (video_id, enregistree_le) VALUES (?, ?)
     ON CONFLICT(video_id) DO UPDATE SET
       enregistree_le = CASE WHEN etats.enregistree_le IS NULL THEN ? ELSE NULL END`,
    [videoId, Date.now(), Date.now()],
  );
}

/** Range une vidéo dans « À regarder », sans l'en sortir si elle y est déjà. */
export async function enregistrerPourPlusTard(videoId: string): Promise<void> {
  const db = await ouvrir();
  await db.runAsync(
    `INSERT INTO etats (video_id, enregistree_le) VALUES (?, ?)
     ON CONFLICT(video_id) DO UPDATE SET
       enregistree_le = COALESCE(etats.enregistree_le, excluded.enregistree_le)`,
    [videoId, Date.now()],
  );
}

/* ----------------------------------------------------------------- réglages */

export async function lireReglage(cle: string): Promise<string | null> {
  const db = await ouvrir();
  const l = await db.getFirstAsync<{ valeur: string }>(
    'SELECT valeur FROM reglages WHERE cle = ?',
    [cle],
  );
  return l?.valeur ?? null;
}

/** Tous les réglages d'un coup, pour le démarrage. */
export async function lireReglages(): Promise<Map<string, string>> {
  const db = await ouvrir();
  const lignes = await db.getAllAsync<{ cle: string; valeur: string }>(
    'SELECT cle, valeur FROM reglages',
  );
  return new Map(lignes.map((l) => [l.cle, l.valeur]));
}

export async function ecrireReglage(cle: string, valeur: string): Promise<void> {
  const db = await ouvrir();
  await db.runAsync(
    `INSERT INTO reglages (cle, valeur) VALUES (?, ?)
     ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur`,
    [cle, valeur],
  );
}

export async function effacerReglage(cle: string): Promise<void> {
  const db = await ouvrir();
  await db.runAsync('DELETE FROM reglages WHERE cle = ?', [cle]);
}

/* -------------------------------------------------------------------- purge */

/** Marge laissée au rafraîchissement : il lui reste cinq jours pour aboutir avant la purge. */
const RAFRAICHIR_MS = CONSERVATION_MS - 5 * 24 * 3600 * 1000;

/**
 * Vidéos YouTube de « À regarder » à redemander à l'API : bientôt périmées, ou déjà purgées
 * faute de connexion. Les états survivent à la purge, une vidéo gardée peut donc revenir.
 */
export async function videosARafraichir(maintenant = Date.now()): Promise<string[]> {
  const db = await ouvrir();
  // Seul YouTube n'a pas de préfixe dans ses identifiants (voir plateformes.ts).
  const lignes = await db.getAllAsync<{ id: string }>(
    `SELECT e.video_id AS id FROM etats e LEFT JOIN videos v ON v.id = e.video_id
     WHERE e.enregistree_le IS NOT NULL AND e.video_id NOT LIKE '%:%'
       AND (v.id IS NULL OR v.recupere_le < ?)`,
    [maintenant - RAFRAICHIR_MS],
  );
  return lignes.map((l) => l.id);
}

/** Enregistre les vidéos rafraîchies ; celles que YouTube ne connaît plus sont oubliées. */
export async function enregistrerRafraichies(
  demandees: string[],
  recues: (Parameters<typeof enregistrerVideos>[0][number] & { chaineTitre: string })[],
): Promise<void> {
  const db = await ouvrir();
  const suivies = new Set((await listerChaines()).map((c) => c.id));
  // Chaîne quittée depuis : son nom vient de la même réponse, il est donc à jour lui aussi.
  const auteurs = new Map(
    recues
      .filter((v) => !suivies.has(v.chaineId))
      .map((v) => [v.chaineId, { id: v.chaineId, titre: v.chaineTitre, avatar: null, suivie: 0 as const }]),
  );
  await enregistrerChaines([...auteurs.values()]);
  await enregistrerVideos(recues);
  const vues = new Set(recues.map((v) => v.id));
  for (const id of demandees.filter((x) => !vues.has(x))) {
    await db.runAsync('DELETE FROM videos WHERE id = ?', [id]);
    await db.runAsync('UPDATE etats SET enregistree_le = NULL WHERE video_id = ?', [id]);
  }
}

/**
 * Supprime le cache plus vieux que 30 jours. Les vidéos YouTube n'y échappent jamais, même
 * gardées dans « À regarder » : les règles de l'API l'imposent, et la synchronisation les a
 * rafraîchies avant (videosARafraichir). Celles des autres plateformes, si elles sont gardées,
 * restent. Les états de lecture ne sont jamais supprimés : ce sont nos données.
 */
export async function purgerCache(maintenant = Date.now()): Promise<number> {
  const db = await ouvrir();
  const limite = maintenant - CONSERVATION_MS;
  const r = await db.runAsync(
    `DELETE FROM videos WHERE recupere_le < ?
       AND (plateforme = 'youtube'
         OR id NOT IN (SELECT video_id FROM etats WHERE enregistree_le IS NOT NULL))`,
    [limite],
  );
  await db.runAsync(SUPPRIMER_AUTEURS_ORPHELINS);
  return r.changes ?? 0;
}

/**
 * Déconnexion de Google : tout ce qui touche à YouTube disparaît, états compris. Les
 * sources ajoutées par lien ne doivent rien à ce compte, elles restent.
 */
export async function effacerYoutube(): Promise<void> {
  const db = await ouvrir();
  // Un état peut avoir survécu à la purge de sa vidéo : on reconnaît alors YouTube à son
  // identifiant, le seul à ne pas porter de préfixe (voir plateformes.ts).
  await db.execAsync(`
    DELETE FROM videos WHERE plateforme = 'youtube';
    DELETE FROM chaines WHERE plateforme = 'youtube';
    DELETE FROM etats WHERE video_id NOT LIKE '%:%';
    DELETE FROM reglages WHERE cle LIKE 'derniere_synchro%' OR cle = '${CLE_ABSENTES}';
  `);
}

/** Remise à zéro : tout le local disparaît, toutes plateformes confondues. */
export async function toutEffacer(): Promise<void> {
  const db = await ouvrir();
  await db.execAsync(
    'DELETE FROM videos; DELETE FROM chaines; DELETE FROM etats; DELETE FROM reglages;',
  );
}
