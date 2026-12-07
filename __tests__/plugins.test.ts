// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
//
// Les greffons de configuration réécrivent app/build.gradle pendant « prebuild ». Ils
// s'exécutent donc aussi sur les serveurs EAS, qui tournent sous Linux — ce qu'un
// commentaire du greffon CMake affirmait sans que ce soit vrai : le 07/12/2026, un
// build EAS a échoué sur « [CXX1300] CMake '3.31.6' was not found ». Ces tests
// vérifient que chaque greffon n'agit que là où son contournement a un sens.

jest.mock('expo/config-plugins', () => ({
  // Le vrai withAppBuildGradle diffère l'exécution jusqu'au prebuild ; ici on appelle
  // la fonction tout de suite, ce qui suffit à éprouver la réécriture.
  withAppBuildGradle: (config: unknown, rappel: (c: unknown) => unknown) => rappel(config),
}));

const GRADLE = `android {
    namespace 'fr.dahuconcept.monflux'
    defaultConfig {
        applicationId 'fr.dahuconcept.monflux'
    }
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
}
`;

/** Remplace process.platform le temps d'un test, puis le rétablit. */
function sousPlateforme<T>(plateforme: string, travail: () => T): T {
  const origine = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: plateforme, configurable: true });
  try {
    return travail();
  } finally {
    if (origine) Object.defineProperty(process, 'platform', origine);
  }
}

function appliquer(greffon: string, plateforme: string, contenu = GRADLE) {
  return sousPlateforme(plateforme, () => {
    jest.resetModules();
    const withGreffon = require(`../plugins/${greffon}`);
    const configuration = { modResults: { language: 'groovy', contents: contenu } };
    const resultat = withGreffon(configuration) as typeof configuration;
    return resultat.modResults.contents;
  });
}

describe('greffon cmake-version', () => {
  it('impose CMake 3.31.6 sous Windows, où ninja ne gère pas les chemins longs', () => {
    const sortie = appliquer('cmake-version', 'win32');
    expect(sortie).toContain('externalNativeBuild { cmake { version "3.31.6" } }');
  });

  it('ne touche à rien sous Linux : les serveurs EAS n’ont pas cette version', () => {
    // C'est le test qui aurait évité le build perdu du 07/12.
    const sortie = appliquer('cmake-version', 'linux');
    expect(sortie).toBe(GRADLE);
    expect(sortie).not.toContain('cmake');
  });

  it('ne duplique pas la ligne si le greffon passe deux fois', () => {
    const uneFois = appliquer('cmake-version', 'win32');
    const deuxFois = appliquer('cmake-version', 'win32', uneFois);
    expect(deuxFois).toBe(uneFois);
  });
});

describe('greffon cle-debug', () => {
  it('remplace la clé du gabarit par celle du profil utilisateur', () => {
    // Le keystore du gabarit React Native est identique dans tous les projets : son
    // empreinte est publique, et la déclarer dans le client OAuth autoriserait
    // n'importe quelle application signée avec elle à se faire passer pour celle-ci.
    const sortie = appliquer('cle-debug', 'win32');
    expect(sortie).not.toContain("storeFile file('debug.keystore')");
    expect(sortie).toContain("System.getProperty('user.home')");
  });

  it('ne duplique pas le remplacement si le greffon passe deux fois', () => {
    const uneFois = appliquer('cle-debug', 'win32');
    const deuxFois = appliquer('cle-debug', 'win32', uneFois);
    expect(deuxFois).toBe(uneFois);
  });

  it('échoue bruyamment si la ligne attendue a disparu du gabarit', () => {
    // Une mise à jour d'Expo qui changerait cette ligne doit casser le build ici,
    // pas produire en silence une application signée par la clé universelle.
    expect(() => appliquer('cle-debug', 'win32', 'android {\n}\n')).toThrow();
  });
});
