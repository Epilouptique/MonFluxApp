// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Configuration Expo, prête pour EAS. Toutes les valeurs variables passent par
// l'environnement (voir docs/google-cloud.md et docs/commandes-build.md).

// Identifiant client OAuth « iOS » créé dans Google Cloud Console. Un client iOS n'a pas
// de secret — l'échange de jeton se fait en PKCE depuis l'appareil — et cet identifiant
// est de toute façon embarqué en clair dans l'application : il n'y a rien à protéger ici.
// Il est donc posé en valeur par défaut, pour qu'un « npx expo start » fonctionne sans
// préparer d'environnement. EAS le fournit aussi en variable, qui a la priorité.
const CLIENT_ID_IOS =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ||
  '631781454408-blrur2jpjqon057grudqe5necn6rj2tf.apps.googleusercontent.com';

// Client OAuth « Android », distinct du client iOS : Google le lie au nom de paquet et
// à l'empreinte SHA-1 du certificat de signature. Il en faut donc un PAR CLÉ DE
// SIGNATURE — debug local, clé EAS, clé du Play Store. Aucune valeur par défaut ici :
// celle qui convient dépend de la façon dont le binaire a été signé, et c'est
// .env.local (local) ou l'environnement EAS (build) qui tranche.
const CLIENT_ID_ANDROID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '';

// Client OAuth « Web ». Le SDK natif Google Sign-In l'exige comme audience du jeton
// d'identité ; il ne donne accès à rien par lui-même et son code secret n'est ni
// utilisé ni embarqué dans l'application.
const CLIENT_ID_WEB =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '631781454408-fah3od880i20i34191gb7il4mub22nq5.apps.googleusercontent.com';

// Lecteur Dailymotion, créé gratuitement dans Dailymotion Studio. Obligatoire pour lire
// les vidéos dans l'application : sans lui, Dailymotion rejette l'intégration et elles
// s'ouvrent sur son site. Visible dans toute page qui l'utilise, donc sans secret.
const LECTEUR_DAILYMOTION = process.env.EXPO_PUBLIC_DAILYMOTION_PLAYER_ID || '';

// Identifiant applicatif commun aux deux plateformes. DÉFINITIF après publication :
// le changer revient à publier une nouvelle application.
const IDENTIFIANT = 'fr.dahuconcept.monflux';

// Schéma de redirection OAuth imposé par Google pour un client iOS : l'identifiant client
// inversé. On le déduit du client ID pour éviter de le saisir deux fois.
const SCHEMA_INVERSE = CLIENT_ID_IOS
  ? CLIENT_ID_IOS.split('.').reverse().join('.')
  : '';

module.exports = {
  expo: {
    name: 'Mon Flux',
    slug: 'monflux',
    // Deux schémas : celui de l'application, et le nom de paquet, qui sert d'URL de
    // retour OAuth sur Android. Déclarer le second ici évite d'écrire un filtre
    // d'intention à la main.
    scheme: ['monflux', IDENTIFIANT],
    // Version affichée. Le buildNumber est géré par EAS (appVersionSource « remote » dans
    // eas.json) : app.config.js est dynamique, EAS ne peut pas l'y réécrire.
    version: '1.1.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    // L'interface est sombre en dur (src/theme.ts) : annoncer « automatic » laisserait
    // le système composer des éléments natifs clairs par-dessus une application sombre.
    userInterfaceStyle: 'dark',

    // expo-system-ui applique la couleur de fond à la racine native et rend
    // userInterfaceStyle effectif sur Android ; sans lui, prebuild avertit que le
    // réglage est ignoré et un fond blanc apparaît entre le démarrage et le rendu.
    backgroundColor: '#0E0E10',
    ios: {
      // Identifiant DÉFINITIF après la première publication. Convention Dahu-Concept :
      // fr.dahuconcept.<appli>.
      bundleIdentifier: 'fr.dahuconcept.monflux',
      // v1 : iPhone seulement (évite les captures iPad 13 pouces exigées par Apple).
      supportsTablet: false,
      infoPlist: {
        // Pas de chiffrement propre à l'application (HTTPS du système uniquement).
        ITSAppUsesNonExemptEncryption: false,
        // Schéma de retour OAuth Google. Ajouté seulement si le client ID est fourni,
        // pour qu'un build sans variable d'environnement échoue clairement plutôt que
        // d'embarquer une URL vide.
        CFBundleURLTypes: SCHEMA_INVERSE
          ? [{ CFBundleURLSchemes: [SCHEMA_INVERSE, 'monflux'] }]
          : [{ CFBundleURLSchemes: ['monflux'] }],
      },
    },
    android: {
      package: IDENTIFIANT,
      // Icône adaptative : Android recompose lui-même la forme (ronde, carrée,
      // en goutte) à partir de l'avant-plan et de l'arrière-plan. La version
      // monochrome sert aux thèmes dynamiques d'Android 13 et suivants.
      adaptiveIcon: {
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
        backgroundColor: '#0E0E10',
      },
      // Thème sombre : l'application n'a pas de mode clair, autant que le système
      // le sache avant même le premier rendu.
      softwareKeyboardLayoutMode: 'pan',
      blockedPermissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.CAMERA',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ],
    },
    // expo-font est exigé par @expo/vector-icons (les icônes sont des polices) : sans ce
    // greffon, l'application fonctionne dans Expo Go mais plante dans un build natif.
    plugins: [
      'expo-router',
      'expo-font',
      'expo-sqlite',
      'expo-secure-store',
      'expo-web-browser',
      // Impose CMake 3.31.6 : la version épinglée par React Native embarque un ninja
      // qui ne sait pas créer de chemin de plus de 260 caractères, ce qui empêche
      // toute compilation locale sous Windows. Voir docs/build-local-android.md.
      './plugins/cmake-version',
      // Signe les builds de debug avec la clé du profil utilisateur plutôt qu'avec
      // celle, universelle, du gabarit React Native. Voir l'en-tête du greffon.
      './plugins/cle-debug',
      // SDK natif Google Sign-In. Seul chemin possible sur Android depuis que Google
      // a cessé de prendre en charge les schémas d'URI personnalisés ; iOS continue
      // d'utiliser expo-auth-session. Voir l'en-tête de src/auth.ts.
      '@react-native-google-signin/google-signin',
      // Depuis le SDK 51, la clé « splash » est ignorée sur Android : l'écran de
      // démarrage se configure par ce greffon. Sans lui, le fond restait blanc et
      // l'application s'ouvrait sur un flash lumineux avant son premier rendu sombre.
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 180,
          resizeMode: 'contain',
          backgroundColor: '#0E0E10',
          dark: { backgroundColor: '#0E0E10' },
        },
      ],
    ],
    experiments: { typedRoutes: true },
    extra: {
      googleIosClientId: CLIENT_ID_IOS,
      googleAndroidClientId: CLIENT_ID_ANDROID,
      googleWebClientId: CLIENT_ID_WEB,
      identifiantApplicatif: IDENTIFIANT,
      dailymotionPlayerId: LECTEUR_DAILYMOTION,
      // Projet EAS @dahuconcept/monflux. L'identifiant n'est pas un secret (il figure
      // dans les builds) ; il est écrit ici parce qu'une configuration dynamique ne
      // peut pas être renseignée automatiquement par « eas init ».
      eas: { projectId: process.env.EAS_PROJECT_ID || '28c98e4c-9e9d-4620-bdea-11ab3b425532' },
    },
    owner: process.env.EXPO_OWNER || 'dahuconcept',
  },
};
