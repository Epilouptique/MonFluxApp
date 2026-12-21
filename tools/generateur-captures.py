"""Générateur des captures de magasin — Mon Flux.
Reprend la méthode de _generateur-exemple.py (La Bonne Alerte), adaptée à
l'identité de Mon Flux : fond sombre, accent corail, glyphe à trois barres.

    python3 tools/generateur-captures.py play|ios
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys, os

I = "/usr/share/fonts/opentype/inter/"
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, "docs", "app-store", "sources") + os.sep  # captures iPhone SE brutes (hors dépôt)
OUT = os.path.join(RACINE, "docs", "app-store" if sys.argv[1] == "ios" else "play-store") + os.sep
os.makedirs(OUT, exist_ok=True)

FMT = {
    "play": dict(W=1080, H=1920, pref="monflux-play", py=380, hcadre=1620,
                 hy=520, hstep=196, iy=600, istep=258),
    "ios":  dict(W=1290, H=2796, pref="monflux-ios",  py=660, hcadre=2060,
                 hy=660, hstep=272, iy=800, istep=346),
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


def img06():
    """Image de fin : les arguments de confiance, sur la seconde couleur."""
    bg = fond(top=VERT_F, bot=VERT_C, halo=False)
    bg = titre(bg, ["Vos données", "restent chez vous"],
               ["L'historique ne quitte jamais l'iPhone.",
                "Aucun compte, aucun serveur, aucune publicité."],
               subcol=(214, 240, 228))
    fp = F("Inter-SemiBold.otf", 44); fq = F("Inter-Regular.otf", 32)
    items = [("Rien n'est envoyé à YouTube", "Ce que vous regardez ne remonte nulle part"),
             ("Aucun compte à créer", "Votre compte Google, en lecture seule"),
             ("Aucune publicité, aucun traceur", "L'application ne gagne rien sur vous"),
             ("Tout s'efface d'un geste", "Se déconnecter supprime tout de l'appareil")]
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
    bg.convert("RGB").save(OUT + PREF + "-06-confiance.png")


# --- captures de l'appareil -------------------------------------------------
# iPhone SE : 750x1334. On retire les 44 premiers pixels, soit exactement la
# barre d'etat (20 points) : operateur, heure et batterie n'ont rien a faire
# dans une capture de magasin.
HAUT = 44          # hauteur exacte de la barre d'etat sur iPhone SE
PITCH = 193        # hauteur d'une vignette, mesuree sur la capture
FOND_ENTETE = (14, 14, 16)


def capture(fichier, haut=HAUT):
    """Capture nettoyee : barre d'etat retiree, bouton du client de developpement
    efface. Ce bouton flottant n'existe pas dans l'application publiee."""
    im = Image.open(SRC + fichier).convert("RGB")
    if haut <= HAUT:
        ImageDraw.Draw(im).rectangle([0, 38, 142, 150], fill=FOND_ENTETE)
    return im.crop((0, haut, 750, 1334))


def largeur_ecran(haut=HAUT):
    """Largeur de la capture dans le cadre. Constante d'une image a l'autre : un
    telephone qui change de largeur au fil du carrousel se voit immediatement."""
    return int((cfg["hcadre"] - 2 * R(12)) * 750 / (1334 - HAUT))


def position(fh):
    """Le telephone doit toujours deborder par le bas. Une capture plus courte est
    donc descendue, jamais agrandie ni centree."""
    return max(R(cfg["py"]), H + R(60) - fh)


def simple(nom, fichier, lignes, subs, haut=HAUT):
    bg = titre(fond(), lignes, subs)
    f = cadre(capture(fichier, haut), largeur_ecran())
    bg = poser(bg, f, (W - f.width) // 2, position(f.height))
    bg.convert("RGB").save(OUT + PREF + nom)


def img02():
    """Ecran principal, avec un bloc extrait, agrandi et deborde du telephone.
    Son emplacement d'origine est masque pour ne pas montrer deux fois la meme
    vignette."""
    bg = titre(fond(), ["Vos chaînes, dans l'ordre"],
               ["Du plus récent au plus ancien.", "Ce qui est vu disparaît du flux."])
    C = (12, 706, 738, 899)          # la vignette « Sphère de Dyson »
    base = Image.open(SRC + "IMG_9462.PNG").convert("RGB")
    src = base.crop(C)
    trou = base.copy()
    dt = ImageDraw.Draw(trou)
    # Le fond d'une vignette, pas du blanc : l'application est en thème sombre.
    dt.rectangle([0, C[1], 750, C[3]], fill=(23, 23, 27))
    dt.rectangle([0, 38, 142, 150], fill=FOND_ENTETE)
    piw = largeur_ecran()
    f = cadre(trou.crop((0, HAUT, 750, 1334)), piw)
    py = position(f.height)
    bg = poser(bg, f, (W - f.width) // 2, py)

    # Plus large que le téléphone : c'est ce débordement qui fait l'effet de survol.
    cw = f.width + R(26)
    src = src.resize((cw, int(src.height * cw / src.width)), Image.LANCZOS)
    card = arrondi(src.convert("RGBA"), R(26))
    ring = Image.new("RGBA", (cw + R(16), card.height + R(16)), (0, 0, 0, 0))
    ImageDraw.Draw(ring).rounded_rectangle([0, 0, ring.width - 1, ring.height - 1],
                                           R(34), fill=(255, 255, 255, 255))
    ring.paste(card, (R(8), R(8)), card)
    # Aligne la carte flottante sur le trou laisse dans l'ecran.
    trou_y = py + R(12) + int((C[1] - HAUT) * piw / 750)
    x, y = (W - ring.width) // 2, trou_y - R(44)
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([x, y + R(34), x + ring.width, y + ring.height + R(34)],
                                         R(38), fill=(0, 0, 0, 200))
    bg = Image.alpha_composite(bg, sh.filter(ImageFilter.GaussianBlur(R(38))))
    bg.alpha_composite(ring, (x, y))
    bg.convert("RGB").save(OUT + PREF + "-02-flux.png")


if __name__ == "__main__":
    img01()
    img02()
    # Le haut de cette capture porte l'habillage de YouTube : on le rogne.
    simple("-03-shorts.png", "IMG_9464.PNG", ["Les Shorts, à part"],
           ["Ils n'encombrent plus le flux.", "Ils restent à un onglet."], haut=150)
    simple("-04-a-regarder.png", "IMG_9465.PNG", ["Gardé pour plus tard"],
           ["Glissez une vignette vers la droite,", "elle vous attend ici."])
    simple("-05-abonnements.png", "IMG_9463.PNG", ["Toutes vos chaînes"],
           ["Trois lettres suffisent à retrouver", "celle que vous cherchez."])
    img06()
    print("ok", PREF)
