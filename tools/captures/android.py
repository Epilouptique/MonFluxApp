"""Captures et essais sur émulateur Android — Mon Flux.

    python tools/captures/android.py app-release.apk sortie

Pendant Android de Captures.swift : installe l'application, y met la base de démonstration
(base.py), parcourt les écrans par leurs libellés d'accessibilité et les photographie.
Demande une image système sans Play Store, seule à permettre « adb root ».
"""
import os
import re
import subprocess
import sys
import time

PAQUET = "fr.dahuconcept.monflux"
BASES = f"/data/data/{PAQUET}/files/SQLite"
apk, sortie = sys.argv[1:3]
os.makedirs(sortie, exist_ok=True)
echecs = []


def adb(*a, **k):
    return subprocess.run(["adb", *a], capture_output=True, **k).stdout


def shell(c):
    return adb("shell", c).decode(errors="replace")


def ecran():
    for _ in range(5):
        shell("rm -f /sdcard/e.xml; uiautomator dump /sdcard/e.xml")
        x = shell("cat /sdcard/e.xml")
        if "<node" in x:
            return x
        time.sleep(1)
    return ""


def trouver(libelle):
    for n in reversed(re.findall(r"<node [^>]*>", ecran())):
        noms = re.findall(r'(?:content-desc|text)="([^"]*)"', n)
        if any(v == libelle or v.startswith(libelle + ",") for v in noms):
            g, h, d, b = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())
            if d > g and b > h:
                return (g + d) // 2, (h + b) // 2
    return None


def toucher(libelle, delai=20):
    fin = time.time() + delai
    while time.time() < fin:
        p = trouver(libelle)
        if p:
            shell(f"input tap {p[0]} {p[1]}")
            time.sleep(2)
            return
    echecs.append(libelle)
    noter("echec-" + re.sub(r"\W+", "-", libelle))


def noter(nom):
    time.sleep(2)
    with open(os.path.join(sortie, f"android-{nom}.png"), "wb") as f:
        f.write(adb("exec-out", "screencap", "-p"))


adb("root")
time.sleep(3)
adb("wait-for-device")
# Même format que les captures de la 1.0 : 1080 pixels de large, 420 points par pouce.
shell("wm size 1080x2400; wm density 420; settings put global window_animation_scale 0")
# Émulateur lent : l'alerte « Pixel Launcher ne répond pas » masquerait l'application.
shell("settings put global hide_error_dialogs 1")
time.sleep(20)
print(adb("install", "-r", apk).decode())
uid = shell(f"stat -c %u /data/data/{PAQUET}").strip()
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), "base.py"), "monflux.db"], check=True)
shell(f"mkdir -p {BASES}")
adb("push", "monflux.db", f"{BASES}/monflux.db")
shell(f"chown -R {uid}:{uid} /data/data/{PAQUET}/files; restorecon -R /data/data/{PAQUET}/files")
# L'écran de lancement ne dure qu'un instant : une rafale, on garde ce qu'on attrape.
print(shell(f"am start -n {PAQUET}/.MainActivity"))
for i in range(6):
    with open(os.path.join(sortie, f"android-lancement-{i}.png"), "wb") as f:
        f.write(adb("exec-out", "screencap", "-p"))
time.sleep(20)


def diagnostic():
    """Ce que voit le script, dans le journal : évite d'ouvrir les images pour comprendre."""
    print(shell("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'"))
    print(shell("uiautomator dump /sdcard/d.xml"))
    print("Libellés :", re.findall(r'(?:content-desc|text)="([^"]+)"', shell("cat /sdcard/d.xml"))[:40])
    print(shell("logcat -d -t 400 '*:E' | grep -iE 'AndroidRuntime|ReactNative|sqlite|monflux' | tail -40"))
    print(shell(f"ls -laZ {BASES}"))


if not trouver("À regarder"):
    diagnostic()
    noter("echec-demarrage")
    sys.exit("L'application ne montre pas ses onglets.")

noter("flux")
toucher("Les Shorts"); noter("shorts")
toucher("À regarder"); noter("aregarder")
toucher("Mes abonnements"); noter("chaines")
toucher("Ajouter un compte"); noter("ajouter")
shell("input keyevent BACK"); time.sleep(2)
toucher("À revoir"); noter("revoir")
toucher("Trier et filtrer"); noter("filtre")
toucher("Dailymotion"); noter("filtre-actif")
toucher("Dailymotion")
toucher("Aléatoire"); noter("tri-aleatoire")
toucher("Plus récentes")
shell("input keyevent BACK"); time.sleep(2)
toucher("Les Shorts")
toucher("Réglages"); noter("reglages")
toucher("Affichage liste"); noter("reglages-flux")
shell("input keyevent BACK"); time.sleep(2)
toucher("Mon Flux"); noter("affichage-flux")
shell("input swipe 540 1900 540 700 300"); noter("affichage-flux-suite")
toucher("À regarder"); noter("affichage-flux-aregarder")
toucher("Les Shorts"); noter("affichage-flux-shorts")
toucher("Réglages"); toucher("Affichage liste")
toucher("Shorts mélangés"); noter("reglages-melanges")
if not trouver("Dahu-Concept"):
    echecs.append("lien Dahu-Concept")
shell("input keyevent BACK"); time.sleep(2)
noter("flux-melange")
if not trouver("Mon Flux") or trouver("Les Shorts"):
    echecs.append("retour au flux, sans onglet Shorts")
print("Échecs :", echecs or "aucun")
sys.exit(1 if echecs else 0)
