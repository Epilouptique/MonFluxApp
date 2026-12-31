"""Base de démonstration pour les captures de magasin — Mon Flux.

    python tools/captures/base.py monflux.db [vide]

Remplace la base de l'application (dossier SQLite) sur un émulateur ou un simulateur,
application fermée. Uniquement des chaînes et des vidéos publiques, relevées le 24/12/2026 :
les captures ne montrent plus d'abonnements personnels et se refont à l'identique. Avec
« vide », la base ne contient aucune chaîne : point de départ des essais de lecture.
"""
import os
import sqlite3
import sys
import time

H = 3600 * 1000
ICI = int(time.time() * 1000)
YT = "https://yt3.ggpht.com/"
DM = "https://s2.dmcdn.net/u/"
ARTE = YT + "JvG9t1fNgirmoEWieadI9gz5wm0889z8ULzCF959u1FrDykh8LJUO9BjEGUg1k_xDOZWFNb3uQ=s120-c-k-c0x00ffffff-no-rj"
ESA = YT + "2aW3Md9Zd8PoRVqyuzIAb5FvTj1Y-LJgJWedXW2hDc1_ZUxB-HyX5MNcVvxSVi7vd1qQY3N4=s120-c-k-c0x00ffffff-no-rj"
AVATARS_PT = "/lazy-static/avatars/"

# identifiant, nom, avatar, plateforme, compte
CHAINES = [
    ("arte", "ARTE", ARTE, "youtube", None),
    ("esa", "European Space Agency, ESA", ESA, "youtube", None),
    ("dm:cnrs", "CNRS", DM + "1HBfg1h4dDL-j5HVM/120x120", "dailymotion", "dailymotion"),
    ("dm:brut", "Brut", DM + "6ibTm1hBD-gDlX_vo/120x120", "dailymotion", "dailymotion"),
    ("dm:futura", "Futura", DM + "1_wPk1h5eGuxSWo-7/120x120", "dailymotion", "dailymotion"),
    ("dm:geo", "GEO", DM + "9EHzN1hBIaRsaN0zg/120x120", "dailymotion", "dailymotion"),
    ("pt:blender", "Blender Studio",
     "https://video.blender.org" + AVATARS_PT + "cf1a28ef-a26f-4c8b-b46c-e00ea90dce5f.webp", "peertube", None),
    ("pt:framasoft", "Les interviews de Framasoft",
     "https://framatube.org" + AVATARS_PT + "fdc27767-f660-4bb7-87cd-d2c863f49838.jpg", "peertube", None),
    ("vm:kern", "Alexandra Kern",
     "https://i.vimeocdn.com/portrait/111713045_100x100", "vimeo", "vimeo"),
]


def yt(i):
    return f"https://i.ytimg.com/vi/{i}/mqdefault.jpg"


# identifiant, chaîne, titre, âge en heures, miniature, durée, Short, vue, gardée
VIDEOS = [
    ("sGywMpQXihA", "arte", "Les anges - Figures mythiques des arts | ARTE", 2, yt("sGywMpQXihA"), 3093, 0, 0, 0),
    ("pt:western", "pt:blender", "Western Heavy Metal - Blender Studio Log 34", 5,
     "https://video.blender.org/lazy-static/thumbnails/c51af679-9b1f-4858-a297-3c8ed00624d0.jpg", 631, 0, 0, 0),
    ("t8Scb4lllqI", "esa", "Last orders: A farewell to Cluster", 9, yt("t8Scb4lllqI"), 1005, 0, 0, 0),
    ("dm:xb4y6ju", "dm:cnrs", "The new masters of time", 14,
     "https://s1.dmcdn.net/v/e8-Mg1gdecY2uh06_/x360", 446, 0, 0, 0),
    ("vm:1252153244", "vm:kern", "Some Kind of Refuge", 21,
     "https://i.vimeocdn.com/video/2236734769-8dedc40cf0e991570efbf03d5ba863427039b644f2f47da18977f55577f7a3b2-d_640",
     959, 0, 0, 0),
    ("hrzzWB5LVx8", "arte", "A qui profite le don ? | Les idées larges | ARTE", 26, yt("hrzzWB5LVx8"), 1166, 0, 0, 0),
    ("pt:gafam", "pt:framasoft", "Indépendance numérique : peut-on vraiment se passer des GAFAM ?", 31,
     "https://framatube.org/lazy-static/thumbnails/23511893-0ed4-4bc3-a407-d110eaa86926.jpg", 3361, 0, 0, 5),
    ("Q4gZugJKY0o", "esa", "Explore Aram Chaos on Mars with Mars Express", 50, yt("Q4gZugJKY0o"), 294, 0, 0, 4),
    ("dm:xb4yaay", "dm:cnrs", "Underground City Lights", 74,
     "https://s2.dmcdn.net/v/e8_Yg1gdegWk9IhEM/x360", 146, 0, 0, 3),
    ("o9zcob_Jgy0", "arte", "La guerre de Sécession | Épisode 4 | ARTE", 98, yt("o9zcob_Jgy0"), 3191, 0, 1, 2),
    ("dm:xb4y8zu", "dm:cnrs", "The World's most Perfect Mirrors", 122,
     "https://s1.dmcdn.net/v/e8_8A1gdefYu31We-/x360", 366, 0, 1, 1),
    ("dm:xc1q3vm", "dm:futura", "Ces manchots retrouvent enfin leur petit !", 3,
     "https://s2.dmcdn.net/v/hQ-SY1h4KKHdCPn_O/x360", 69, 1, 0, 0),
    ("dm:xc7xcpm", "dm:brut", "Comment on nage en étant malvoyant ?", 6,
     "https://s2.dmcdn.net/v/i2jMQ1hBE4GG_cK0i/x360", 160, 1, 0, 0),
    ("pUHrC-HbNnY", "esa", "Winter or summer? 🌍", 11, yt("pUHrC-HbNnY"), 5, 1, 0, 0),
    ("dm:xc7qxeu", "dm:geo", "Saviez-vous que la place de la Concorde a été le théâtre de nombreuses exécutions ?", 20,
     "https://s1.dmcdn.net/v/i1aAc1hB2gWSMR-uh/x360", 124, 1, 0, 0),
    ("ewG8qMgG-wE", "arte", "Klaus Nomi, l'alien qui a inspiré David Bowie 👽", 28, yt("ewG8qMgG-wE"), 123, 1, 0, 0),
    ("dm:xc1q562", "dm:futura", "Une affluence record pour l'ouverture des pistes à Chamonix !", 34,
     "https://s1.dmcdn.net/v/hQ-sg1h4UdJk-UcnO/x360", 57, 1, 0, 0),
]

sortie = sys.argv[1]
if os.path.exists(sortie):
    os.remove(sortie)
b = sqlite3.connect(sortie)
# Mêmes tables que src/db.ts.
b.executescript("""
CREATE TABLE chaines (id TEXT PRIMARY KEY NOT NULL, titre TEXT NOT NULL, avatar TEXT,
  recupere_le INTEGER NOT NULL, masquee INTEGER NOT NULL DEFAULT 0,
  plateforme TEXT NOT NULL DEFAULT 'youtube', adresse TEXT, suivie INTEGER NOT NULL DEFAULT 1, compte TEXT);
CREATE TABLE videos (id TEXT PRIMARY KEY NOT NULL, chaine_id TEXT NOT NULL, titre TEXT NOT NULL,
  publie_le INTEGER NOT NULL, miniature TEXT, duree_s INTEGER, est_short INTEGER, recupere_le INTEGER NOT NULL,
  plateforme TEXT NOT NULL DEFAULT 'youtube', url TEXT, lecture TEXT, rapport REAL);
CREATE TABLE etats (video_id TEXT PRIMARY KEY NOT NULL, vue_le INTEGER, enregistree_le INTEGER);
CREATE TABLE reglages (cle TEXT PRIMARY KEY NOT NULL, valeur TEXT NOT NULL);
INSERT INTO reglages VALUES ('sans_google', '1');
-- Les visuels des stores montrent la liste ; « Flux » est le défaut de l'application.
INSERT INTO reglages VALUES ('affichage', 'liste');
""")
if sys.argv[2:] == ["vide"]:
    CHAINES, VIDEOS = [], []
plateformes = {}
for i, nom, avatar, plateforme, compte in CHAINES:
    plateformes[i] = plateforme
    # Adresse volontairement vide : l'actualisation ne trouve rien et la liste reste celle-ci.
    b.execute("INSERT INTO chaines VALUES (?, ?, ?, ?, 0, ?, '', 1, ?)", (i, nom, avatar, ICI, plateforme, compte))
for i, chaine, titre, age, miniature, duree, short, vue, gardee in VIDEOS:
    b.execute("INSERT INTO videos VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)",
              (i, chaine, titre, ICI - age * H, miniature, duree, short, ICI, plateformes[chaine],
               0.5625 if short else 1.78))
    if vue or gardee:
        b.execute("INSERT INTO etats VALUES (?, ?, ?)", (i, ICI if vue else None, ICI - 9 * H + gardee if gardee else None))
b.commit()
b.close()
