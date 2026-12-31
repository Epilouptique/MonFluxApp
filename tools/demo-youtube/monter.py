"""Monte le film de démonstration destiné à YouTube, légendes en anglais — Mon Flux.

    python tools/demo-youtube/monter.py sortie demo.mp4

« sortie » vient d'enregistrer.py. Demande ffmpeg et Pillow. Un plan « connexion.mp4 » filmé sur
téléphone, posé dans le même dossier, s'insère après l'accueil (voir docs/reponse-youtube-quota.md).
"""
import json
import os
import subprocess
import sys
import tempfile
import textwrap

from PIL import Image, ImageDraw, ImageFont

src, but = sys.argv[1:3]
R = json.load(open(os.path.join(src, "reperes.json")))
F = "/usr/share/fonts/opentype/inter/Inter-%s.otf"
FOND, BLANC, GRIS, ACCENT = "#101114", "#FFFFFF", "#B9BDC6", "#FF6B57"
tmp = tempfile.mkdtemp()
clips = []


def police(graisse, t):
    return ImageFont.truetype(F % graisse, t)


def ecrire(d, x, y, titre, texte, largeur, tt=46, tx=31):
    for ligne in textwrap.wrap(titre, int(largeur / (tt * 0.54))):
        d.text((x, y), ligne, font=police("Bold", tt), fill=BLANC)
        y += int(tt * 1.25)
    y += 14
    for para in texte.split("\n"):
        for ligne in textwrap.wrap(para, int(largeur / (tx * 0.51))):
            d.text((x, y), ligne, font=police("Regular", tx), fill=GRIS)
            y += int(tx * 1.42)
        y += 12


def rendre(entree, avant, filtre, duree):
    n = os.path.join(tmp, f"{len(clips):02}.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", *avant, *entree, "-filter_complex", filtre, "-map", "[v]",
                    "-t", f"{duree:.2f}", "-r", "30", "-c:v", "libx264", "-preset", "fast", "-crf", "20",
                    "-pix_fmt", "yuv420p", n], check=True)
    clips.append(n)


def carton(titre, texte, duree):
    im = Image.new("RGB", (1920, 1080), FOND)
    d = ImageDraw.Draw(im)
    d.rectangle((160, 250, 168, 830), fill=ACCENT)
    ecrire(d, 220, 250, titre, texte, 1500, 64, 34)
    p = os.path.join(tmp, f"c{len(clips)}.png")
    im.save(p)
    rendre(["-i", p], ["-loop", "1"], "[0]null[v]", duree)


def scene(plan, a, b, titre, texte, couche=False, dt=0.0, mini=0):
    """a, b : repères ou secondes. couche : l'écran est redressé, la vidéo se voit en paysage."""
    t = lambda v: R[plan][v] if isinstance(v, str) else v
    a, b = t(a) + dt, t(b)
    im = Image.new("RGB", (1920, 1080), FOND)
    d = ImageDraw.Draw(im)
    if couche:
        ecrire(d, 160, 800, titre, texte, 1600, 40, 28)
        f = "[1]transpose=2,scale=1600:720[p];[0][p]overlay=160:40"
    else:
        d.rectangle((640, 200, 646, 880), fill=ACCENT)
        ecrire(d, 700, 200, titre, texte, 1120)
        f = "[1]scale=468:1040[p];[0][p]overlay=100:20"
    p = os.path.join(tmp, f"s{len(clips)}.png")
    im.save(p)
    duree = max(b - a, mini)
    # tpad : tient la dernière image si le plan est plus court que la lecture de sa légende.
    f = f.replace("[1]", "[1]fps=30,tpad=stop_mode=clone:stop_duration=20,", 1)
    rendre(["-loop", "1", "-i", p, "-ss", f"{a:.2f}", "-t", f"{b - a:.2f}", "-i", os.path.join(src, f"{plan}.mp4")],
           [], f + "[v]", duree)


carton("Mon Flux: how YouTube videos are embedded in the app",
       "Screencast for the YouTube API Services compliance review\n"
       "Google Cloud project number 631781454408\n"
       "Free Android and iOS app by Hugo Vial-Jaime (Dahu-Concept, France)\n"
       "Recorded on an Android emulator, version 1.3.1. The interface is in French; captions translate it. "
       "Video playback is real. The video list is sample data from public channels, so that no personal "
       "subscriptions are shown.", 12)
scene("accueil", 1, "fin", "1. First launch",
      "“Se connecter avec Google” = Sign in with Google.\n"
      "The only scope requested is youtube.readonly.\n"
      "After sign-in, subscriptions.list returns the user's own subscriptions.\n"
      "“Continuer sans YouTube” = Continue without YouTube. No YouTube Data API call is made in that case.", mini=11)
if os.path.exists(os.path.join(src, "connexion.mp4")):
    R["connexion"] = {"fin": float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
         os.path.join(src, "connexion.mp4")]))}
    scene("connexion", 0, "fin", "Google sign-in",
          "Filmed on a real phone with a test account.\nGoogle's own sign-in and consent screens.\n"
          "The subscriptions then load through subscriptions.list.")
scene("listes", "abonnements", "flux", "2. Subscribed channels",
      "“Mes abonnements” = My subscriptions.\n"
      "For YouTube channels, names and avatars come from subscriptions.list.\n"
      "The app also follows sources from other platforms, such as Dailymotion, Vimeo and PeerTube.", dt=0.5, mini=10)
scene("listes", "flux", "fin", "3. Chronological video list",
      "New YouTube videos come from each channel's public RSS feed. Durations come from videos.list.\n"
      "Videos from other platforms carry the platform's name on the thumbnail. YouTube videos carry no "
      "label here; the player screen names YouTube.\n"
      "No view counts or statistics are shown or computed.", dt=0.5, mini=13)
scene("lecture", 1, "ouvrir", "4. Opening a YouTube video", "The user taps a video in the list.", mini=4)
scene("lecture", "ouvrir", "commandes", "5. The YouTube IFrame Player, inside the app",
      "The official player from youtube.com/iframe_api runs in a WebView and streams directly from YouTube. "
      "Nothing is downloaded or cached.\nThe app's own back and shrink buttons sit beside the player, never in front of it.",
      True, dt=0.6)
scene("lecture", "commandes", "reduire", "6. Standard YouTube controls",
      "Title, channel, progress bar, captions, settings and the YouTube link remain available. Ads are not blocked.",
      True, mini=6)
scene("lecture", "reduire", "agrandir", "7. Same player, reduced",
      "The line under the title reads “YouTube · channel name · date”.\n"
      "“Plein écran” = Full screen. “Enregistrer” = Save to the local list. “Partager” = Share the youtube.com link.",
      dt=0.4, mini=10)
scene("lecture", "agrandir", "reduire2", "8. Back to full screen", "The same player is resized. Playback is not interrupted.",
      True, dt=0.4)
scene("lecture", "reduire2", "fin", "9. Back to the list", "Leaving the screen stops playback. There is no background playback.",
      dt=0.4, mini=6)
scene("short", "ouvrir", "fin", "10. YouTube Shorts",
      "Shorts use the same embedded YouTube player, in a portrait frame.\nThey have their own tab, “Les Shorts”.",
      dt=0.4, mini=8)
scene("reglages", "ouvrir", "fin", "11. Settings",
      "Links to the YouTube Terms of Service and to the app's privacy policy, which links to the Google Privacy Policy.\n"
      "“Tout effacer” = Erase everything: signs out and deletes all data from the device.", dt=0.5, mini=10)
carton("Summary", "YouTube videos are always played in the official embedded YouTube player.\n"
       "API methods used: subscriptions.list and videos.list only.\n"
       "Cached YouTube data is deleted after 30 days. There is no developer server.\n"
       "Privacy policy: dahu-concept.fr/references/mon-flux/confidentialite/\n"
       "Contact: contact@dahu-concept.fr", 9)
liste = os.path.join(tmp, "l.txt")
open(liste, "w").write("".join(f"file '{c}'\n" for c in clips))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", liste, "-c", "copy",
                "-movflags", "+faststart", but], check=True)
