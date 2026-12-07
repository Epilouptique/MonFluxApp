const { withAppBuildGradle } = require('expo/config-plugins');

// React Native épingle CMake 3.22.1, dont le ninja (1.10.2) ne sait pas créer de
// chemin de plus de 260 caractères. Or CMake recopie le chemin absolu des sources
// sous .cxx, ce qui dépasse 300 caractères : la compilation locale échoue sous
// Windows, même avec LongPathsEnabled, puisque le binaire lui-même n'en tient pas
// compte. CMake 3.31.6 embarque ninja 1.12.1, qui les gère.
//
// Le contournement ne vaut que pour Windows, et il doit s'y limiter : les serveurs
// EAS tournent sous Linux, n'ont pas cette version de CMake installée, et le build y
// echoue avec « [CXX1300] CMake '3.31.6' was not found in SDK, PATH, or by cmake.dir
// property ». C'est arrive le 07/12/2026, sur un greffon dont le commentaire affirmait
// justement l'inverse sans que ce soit verifie.
const VERSION_CMAKE = '3.31.6';
const MARQUEUR = '// version de CMake imposee par plugins/cmake-version.js';

module.exports = function withVersionCmake(config) {
  // La verification porte sur la machine qui execute « prebuild » : Windows chez nous,
  // Linux sur les serveurs EAS. Ailleurs qu'ici, on ne touche a rien.
  if (process.platform !== 'win32') return config;

  return withAppBuildGradle(config, (configuration) => {
    const fichier = configuration.modResults;

    if (fichier.language !== 'groovy') {
      throw new Error(
        `plugins/cmake-version.js attend un build.gradle en Groovy, recu « ${fichier.language} ».`,
      );
    }

    if (fichier.contents.includes(MARQUEUR)) return configuration;

    const avant = fichier.contents;
    fichier.contents = avant.replace(
      /android\s*\{/,
      `android {\n    ${MARQUEUR}\n    externalNativeBuild { cmake { version "${VERSION_CMAKE}" } }`,
    );

    if (fichier.contents === avant) {
      throw new Error(
        "plugins/cmake-version.js n'a pas trouve le bloc « android { } » dans app/build.gradle.",
      );
    }

    return configuration;
  });
};
