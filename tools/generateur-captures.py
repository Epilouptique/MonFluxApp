"""Générateur des captures de magasin — Mon Flux.
Reprend la méthode de _generateur-exemple.py (La Bonne Alerte), adaptée à
l'identité de Mon Flux : fond sombre, accent corail, glyphe à trois barres.

    python tools/generateur-captures.py play|ios

Captures brutes : docs/captures-store/, hors dépôt, préfixées android- et ios-, prises avec
les données de tools/captures/base.py. Police Inter : dossier donné par INTER (paquet npm
inter-ui converti en otf, ou fonts-inter sous Debian). Sur ce poste : docs/captures-store/polices,
à garder pour que les visuels refaits un par un restent identiques aux autres.
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys, os

I = os.environ.get("INTER", "/usr/share/fonts/opentype/inter") + "/"
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, "docs", "captures-store", "ios-" if sys.argv[1] == "ios" else "android-")
OUT = os.path.join(RACINE, "docs", "app-store" if sys.argv[1] == "ios" else "play-store") + os.sep
os.makedirs(OUT, exist_ok=True)

# haut : barre d'état retirée de la capture (opérateur, heure et batterie n'ont rien à faire
# dans une capture de magasin). carte : bas et haut de la vignette mise en avant.
FMT = {
    "play": dict(W=1080, H=1920, pref="monflux-play", py=360,
                 hy=520, hstep=196, iy=600, istep=258, haut=100, carte=(521, 773)),
    "ios":  dict(W=1206, H=2622, pref="monflux-ios",  py=430,
                 hy=660, hstep=272, iy=800, istep=346, haut=180, carte=(591, 879)),
}
cfg = FMT[sys.argv[1]]
W, H, PREF = cfg["W"], cfg["H"], cfg["pref"]
S = W / 1080.0

def F(n, s): return ImageFont.truetype(I + n, int(s * S))
def R(v): return int(v * S)

# Identité Mon Flux : le sombre du fond de l'app, l'accent corail de l'icône.
NOIR   = (14, 14, 16)
BRAISE = (74, 30, 26)
ACCENT = (224, 86, 75)
CLAIR  = (242, 242, 244)
GRIS   = (154, 154, 164)
# Seconde couleur, pour l'image de fin : un vert profond, qui tranche avec le corail.
VERT_F = (16, 42, 34)
VERT_C = (31, 107, 87)


def fond(top=NOIR, bot=BRAISE, halo=True):
    g = Image.new("RGB", (1, H)); d = ImageDraw.Draw(g)
    for y in range(H):
        t = (y / H) ** 0.9
        d.point((0, y), tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    bg = g.resize((W, H)).convert("RGBA")
    if halo:
        h = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(h).ellipse([-R(350), int(H * 0.58), R(760), int(H * 1.18)],
                                  fill=(224, 86, 75, 70))
        bg = Image.alpha_composite(bg, h.filter(ImageFilter.GaussianBlur(R(170))))
    c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(c).arc([-R(500), R(120), R(1600), R(900)], 200, 340,
                          fill=(255, 255, 255, 60), width=max(2, R(3)))
    bg = Image.alpha_composite(bg, c)
    return bg


def glyphe(taille, couleur_haut=ACCENT + (255,), couleur_bas=CLAIR + (255,)):
    """Les trois barres de l'icône, dessinées à la taille voulue."""
    im = Image.new("RGBA", (taille, taille), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    h = taille * 0.16
    ecart = taille * 0.1
    y = (taille - (h * 3 + ecart * 2)) / 2
    for i, (larg, coul) in enumerate(((1.0, couleur_haut), (0.78, couleur_bas),
                                      (0.56, couleur_bas))):
        y0 = y + i * (h + ecart)
        d.rounded_rectangle([0, y0, taille * larg, y0 + h], h / 2, fill=coul)
    return im


def centre(d, t, f, y, c):
    w = d.textbbox((0, 0), t, font=f)[2]
    d.text(((W - w) // 2, y), t, font=f, fill=c)


def titre(bg, lignes, subs, ts=80, subcol=(226, 206, 203)):
    d = ImageDraw.Draw(bg)
    ft = F("InterDisplay-Bold.otf", ts); fs = F("Inter-Medium.otf", 40)
    y = R(110)
    for l in lignes:
        centre(d, l, ft, y, (255, 255, 255)); y += int(ts * 1.18 * S)
    y += R(14)
    for s in subs:
        centre(d, s, fs, y, subcol); y += R(56)
    return bg


def arrondi(im, r):
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, im.width - 1, im.height - 1], r, fill=255)
    o = Image.new("RGBA", im.size, (0, 0, 0, 0)); o.paste(im, (0, 0), m); return o


def cadre(sc, iw, border=None, r=None):
    border = border or R(12); r = r or R(46)
    sc = sc.resize((iw, int(sc.height * iw / sc.width)), Image.LANCZOS).convert("RGBA")
    fw, fh = iw + border * 2, sc.height + border * 2
    f = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
    ImageDraw.Draw(f).rounded_rectangle([0, 0, fw - 1, fh - 1], r + border,
                                        fill=(255, 255, 255, 255))
    a = arrondi(sc, r); f.paste(a, (border, border), a); return f


def poser(bg, f, x, y, op=170):
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle(
        [x, y + R(28), x + f.width, min(H + R(200), y + f.height + R(28))],
        R(58), fill=(0, 0, 0, op))
    bg = Image.alpha_composite(bg, sh.filter(ImageFilter.GaussianBlur(R(45))))
    bg.alpha_composite(f, (x, y)); return bg


def img01():
    """Accroche, sans capture : ce que l'app fait, d'un coup d'œil."""
    bg = fond(bot=(92, 36, 31))
    d = ImageDraw.Draw(bg)
    centre(d, "Vos abonnements.", F("InterDisplay-Bold.otf", 92), R(130), (255, 255, 255))
    centre(d, "Rien d'autre.", F("InterDisplay-Bold.otf", 92), R(238), ACCENT)

    fp = F("Inter-SemiBold.otf", 38); fq = F("Inter-Regular.otf", 30)
    items = [("Pas de recommandations", "vous ne voyez que vos abonnements"),
             ("Pas de Shorts", "sauf si vous allez les chercher"),
             ("Ordre chronologique", "du plus récent au plus ancien"),
             ("La liste se vide", "ce qui est vu disparaît du flux")]
    y = R(cfg["hy"])
    for i, (t, s) in enumerate(items):
        x = R(70) + (i % 2) * R(44); cw, ch = R(730), R(150)
        card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0)); dc = ImageDraw.Draw(card)
        dc.rounded_rectangle([0, 0, cw - 1, ch - 1], R(34), fill=(255, 255, 255, 255))
        dc.rounded_rectangle([0, R(18), R(14), ch - R(19)], R(7), fill=ACCENT)
        dc.text((R(52), R(32)), t, font=fp, fill=(20, 20, 26))
        dc.text((R(52), R(88)), s, font=fq, fill=(112, 112, 128))
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle([x, y + R(20), x + cw, y + ch + R(20)],
                                             R(34), fill=(0, 0, 0, 160))
        bg = Image.alpha_composite(bg, sh.filter(ImageFilter.GaussianBlur(R(30))))
        bg.alpha_composite(card, (x, y)); y += R(cfg["hstep"])

    g = glyphe(R(230))
    gx, gy = R(100), H - R(430)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([gx - R(60), gy - R(60), gx + R(290), gy + R(290)],
                                 fill=(224, 86, 75, 120))
    bg = Image.alpha_composite(bg, glow.filter(ImageFilter.GaussianBlur(R(60))))
    bg.alpha_composite(g, (gx, gy))
    bd = ImageDraw.Draw(bg)
    bd.text((gx + R(300), gy + R(52)), "Mon Flux",
            font=F("InterDisplay-Bold.otf", 62), fill=(255, 255, 255))
    bd.text((gx + R(304), gy + R(140)), "Gratuit, sans pub ajoutée",
            font=F("Inter-Medium.otf", 34), fill=(226, 206, 203))
    bg.convert("RGB").save(OUT + PREF + "-01-accroche.png")


def img07():
    """Image de fin : les arguments de confiance, sur la seconde couleur."""
    bg = fond(top=VERT_F, bot=VERT_C, halo=False)
    bg = titre(bg, ["Vos données", "restent chez vous"],
               ["L'historique ne quitte jamais l'appareil.",
                "Aucun serveur, aucune publicité ajoutée."],
               subcol=(214, 240, 228))
    fp = F("Inter-SemiBold.otf", 44); fq = F("Inter-Regular.otf", 32)
    items = [("Un historique local", "Ce que vous avez vu reste sur l'appareil"),
             ("Aucun compte à créer", "Google est facultatif, en lecture seule"),
             ("Ni pub ajoutée, ni traceur", "L'application ne gagne rien sur vous"),
             ("Tout s'efface d'un geste", "« Tout effacer » remet l'application à zéro")]
    y = R(cfg["iy"])
    for t, s in items:
        cw, ch = R(880), R(176); x = (W - cw) // 2
        card = Image.new("RGBA", (cw, ch), (0, 0, 0, 0)); dc = ImageDraw.Draw(card)
        dc.rounded_rectangle([0, 0, cw - 1, ch - 1], R(36), fill=(255, 255, 255, 255))
        dc.ellipse([R(44), R(56), R(108), R(120)], fill=(22, 163, 74))
        dc.line([(R(60), R(88)), (R(74), R(103)), (R(94), R(72))],
                fill=(255, 255, 255), width=R(9), joint="curve")
        dc.text((R(146), R(46)), t, font=fp, fill=(18, 32, 26))
        dc.text((R(146), R(104)), s, font=fq, fill=(100, 118, 108))
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle([x, y + R(20), x + cw, y + ch + R(20)],
                                             R(36), fill=(2, 24, 16, 150))
        bg = Image.alpha_composite(bg, sh.filter(ImageFilter.GaussianBlur(R(30))))
        bg.alpha_composite(card, (x, y)); y += R(cfg["istep"])
    centre(ImageDraw.Draw(bg), "dahu-concept.fr",
           F("InterDisplay-Bold.otf", 46), y + R(60), (255, 255, 255))
    bg.convert("RGB").save(OUT + PREF + "-07-confiance.png")


# --- captures de l'appareil -------------------------------------------------

def brute(nom):
    return Image.open(SRC + nom + ".png").convert("RGB")


def telephone(im):
    """Capture sans barre d'état, dans son cadre. Même échelle d'une image à l'autre, réglée
    pour que la barre d'onglets se voie : l'écran s'arrête au bas de l'image."""
    im = im.crop((0, cfg["haut"], im.width, im.height))
    larg = int((H - R(cfg["py"]) - R(12)) * im.width / im.height)
    return cadre(im, larg), larg


def simple(nom, fichier, lignes, subs):
    bg = titre(fond(), lignes, subs)
    f, _ = telephone(brute(fichier))
    bg = poser(bg, f, (W - f.width) // 2, R(cfg["py"]))
    bg.convert("RGB").save(OUT + PREF + nom)


def img02():
    """Écran principal, avec une vignette extraite, agrandie et débordant du téléphone. Son
    emplacement d'origine est masqué pour ne pas la montrer deux fois."""
    bg = titre(fond(), ["Vos chaînes, dans l'ordre"],
               ["Du plus récent au plus ancien.", "Ce qui est vu disparaît du flux."])
    base = brute("flux")
    haut, bas = cfg["carte"]
    src = base.crop((0, haut, base.width, bas))
    # Le fond d'une vignette, pas du blanc : l'application est en thème sombre.
    ImageDraw.Draw(base).rectangle([0, haut, base.width, bas], fill=(23, 23, 27))
    f, larg = telephone(base)
    py = R(cfg["py"])
    bg = poser(bg, f, (W - f.width) // 2, py)

    # Plus large que le téléphone : c'est ce débordement qui fait l'effet de survol.
    cw = min(f.width + R(40), W - R(40))
    src = src.resize((cw, int(src.height * cw / src.width)), Image.LANCZOS)
    card = arrondi(src.convert("RGBA"), R(26))
    ring = Image.new("RGBA", (cw + R(16), card.height + R(16)), (0, 0, 0, 0))
    ImageDraw.Draw(ring).rounded_rectangle([0, 0, ring.width - 1, ring.height - 1],
                                           R(34), fill=(255, 255, 255, 255))
    ring.paste(card, (R(8), R(8)), card)
    # Centrée sur l'emplacement laissé dans l'écran.
    milieu = py + R(12) + int(((haut + bas) / 2 - cfg["haut"]) * larg / base.width)
    x, y = (W - ring.width) // 2, milieu - ring.height // 2
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([x, y + R(34), x + ring.width, y + ring.height + R(34)],
                                         R(38), fill=(0, 0, 0, 200))
    bg = Image.alpha_composite(bg, sh.filter(ImageFilter.GaussianBlur(R(38))))
    bg.alpha_composite(ring, (x, y))
    bg.convert("RGB").save(OUT + PREF + "-02-flux.png")


def bandeau():
    """Bandeau 1024 x 500 du Play Store : seul le texte change, le fond et le glyphe restent."""
    chemin = OUT + "play-bandeau-1024x500.png"
    im = Image.open(chemin).convert("RGB")
    d = ImageDraw.Draw(im)
    # Fond reconstitué sous l'ancien texte, ligne par ligne, entre ses deux bords intacts.
    g, dr = 394, 890
    for y in range(256, 362):
        c0, c1 = im.getpixel((g, y)), im.getpixel((dr, y))
        for x in range(g + 1, dr):
            t = (x - g) / (dr - g)
            im.putpixel((x, y), tuple(round(a + (b - a) * t) for a, b in zip(c0, c1)))
    f = ImageFont.truetype(I + "Inter-Medium.otf", 34)
    d.text((404, 268), "Vos abonnements vidéo,", font=f, fill=(226, 206, 203))
    d.text((404, 312), "par ordre de parution.", font=f, fill=(226, 206, 203))
    im.save(chemin)


if __name__ == "__main__":
    img01()
    img02()
    simple("-03-plateformes.png", "ajouter", ["Toutes vos plateformes"],
           ["YouTube, Dailymotion, Vimeo, Mastodon,", "Bluesky et d'autres, dans une seule liste."])
    simple("-04-shorts.png", "shorts", ["Les Shorts, à part"],
           ["Ils n'encombrent plus le flux.", "Ils restent à un onglet."])
    simple("-05-a-regarder.png", "aregarder", ["Gardé pour plus tard"],
           ["Glissez une vignette vers la droite,", "elle vous attend ici."])
    simple("-06-abonnements.png", "chaines", ["Toutes vos chaînes"],
           ["Cherchez-en une, ou masquez-la", "d'un toucher sur l'œil."])
    img07()
    if sys.argv[1] == "play":
        bandeau()
    print("ok", PREF)
