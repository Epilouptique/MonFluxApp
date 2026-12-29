"""Filme le lecteur YouTube intégré sur émulateur Android — Mon Flux.

    python tools/demo-youtube/enregistrer.py app-release.apk sortie

Produit des plans .mp4 et reperes.json, l'instant de chaque action dans son plan, dont se sert
monter.py pour caler les légendes. La liste affichée est la base de démonstration des captures
(chaînes publiques) ; la lecture, elle, est réelle.
"""
import json
import os
import re
import subprocess
import sys
import time

PAQUET = "fr.dahuconcept.monflux"
BASES = f"/data/data/{PAQUET}/files/SQLite"
apk, sortie = sys.argv[1:3]
os.makedirs(sortie, exist_ok=True)
reperes, film, plan, debut = {}, None, None, 0


def adb(*a):
    return subprocess.run(["adb", *a], capture_output=True).stdout


def shell(c):
    return adb("shell", c).decode(errors="replace")


def photo(nom):
    with open(os.path.join(sortie, f"{nom}.png"), "wb") as f:
        f.write(adb("exec-out", "screencap", "-p"))


def trouver(libelle):
    shell("rm -f /sdcard/e.xml; uiautomator dump /sdcard/e.xml")
    for n in reversed(re.findall(r"<node [^>]*>", shell("cat /sdcard/e.xml"))):
        noms = re.findall(r'(?:content-desc|text)="([^"]*)"', n)
        if any(v == libelle or v.startswith(libelle + ",") for v in noms):
            g, h, d, b = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())
            if d > g and b > h:
                return (g + d) // 2, (h + b) // 2
    return None


def repere(nom):
    reperes[plan][nom] = round(time.time() - debut, 2)


def appui(x, y, nom):
    repere(nom)
    shell(f"input tap {x} {y}")


def toucher(libelle, nom, delai=25, secours=None):
    fin = time.time() + delai
    while time.time() < fin:
        p = trouver(libelle)
        if p:
            return appui(*p, nom)
    print("Introuvable :", libelle)
    photo("echec-" + nom)
    if secours:
        appui(*secours, nom)


def tourner(nom):
    global film, plan, debut
    plan = nom
    reperes[nom] = {}
    film = subprocess.Popen(["adb", "shell", "screenrecord", "--size", "720x1600", "--bit-rate", "8000000",
                             "--time-limit", "180", f"/sdcard/{nom}.mp4"])
    debut = time.time()
    time.sleep(2)


def couper():
    repere("fin")
    shell("pkill -INT screenrecord")
    film.wait(timeout=30)
    time.sleep(1)
    adb("pull", f"/sdcard/{plan}.mp4", os.path.join(sortie, f"{plan}.mp4"))
    with open(os.path.join(sortie, "reperes.json"), "w") as f:
        json.dump(reperes, f, indent=1)


def ouvrir():
    shell(f"am start -W -n {PAQUET}/.MainActivity")


adb("root")
time.sleep(3)
adb("wait-for-device")
shell("wm size 1080x2400; wm density 420; settings put global window_animation_scale 0")
shell("settings put system show_touches 1; settings put global heads_up_notifications_enabled 0")
print(adb("install", "-r", apk).decode())

# 1. Première ouverture, sans aucune donnée.
ouvrir()
time.sleep(12)
tourner("accueil")
time.sleep(5)
couper()
photo("accueil")

# 2. Avec la base de démonstration.
shell(f"am force-stop {PAQUET}")
uid = shell(f"stat -c %u /data/data/{PAQUET}").strip()
ICI = os.path.dirname(os.path.abspath(__file__))
subprocess.run([sys.executable, os.path.join(ICI, "../captures/base.py"), "monflux.db"], check=True)
shell(f"rm -f {BASES}/monflux.db*; mkdir -p {BASES}")
adb("push", "monflux.db", f"{BASES}/monflux.db")
shell(f"chown -R {uid}:{uid} /data/data/{PAQUET}/files; restorecon -R /data/data/{PAQUET}/files")
ouvrir()
time.sleep(15)

tourner("listes")
toucher("Mes abonnements", "abonnements")
time.sleep(5)
toucher("Mon Flux", "flux")
time.sleep(5)
couper()

tourner("lecture")
toucher("Last orders: A farewell to Cluster", "ouvrir")
time.sleep(30)
photo("lecture-plein-ecran")
appui(540, 1240, "commandes")  # les commandes du lecteur YouTube apparaissent
time.sleep(4)
photo("lecture-commandes")
appui(97, 74, "reduire")
time.sleep(5)
photo("lecture-reduite")
toucher("Plein écran", "agrandir", secours=(540, 900))
time.sleep(6)
appui(97, 74, "reduire2")
time.sleep(4)
shell("input keyevent BACK")
repere("retour")
time.sleep(4)
couper()

tourner("short")
toucher("Les Shorts", "onglet")
time.sleep(3)
toucher("Klaus Nomi, l'alien qui a inspiré David Bowie 👽", "ouvrir", delai=12, secours=(540, 1500))
time.sleep(18)
photo("short")
couper()

shell("input keyevent BACK; sleep 1; input keyevent BACK")
time.sleep(2)
ouvrir()
time.sleep(3)
tourner("reglages")
toucher("Réglages", "ouvrir")
time.sleep(3)
shell("input swipe 540 1900 540 700 300")
time.sleep(4)
photo("reglages")
couper()
print(json.dumps(reperes, indent=1))
