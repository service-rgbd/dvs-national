#!/usr/bin/env python3
"""Synthèse client PNIGVS — PDF institutionnel (pas de secrets)."""

from pathlib import Path

from fpdf import FPDF

OUT = Path(__file__).resolve().parent / "PNIGVS-Synthese-fonctionnement.pdf"
FONT = "/System/Library/Fonts/Supplemental/Arial.ttf"
FONT_B = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
FONT_I = "/System/Library/Fonts/Supplemental/Arial Italic.ttf"

GREEN = (0, 107, 63)
INK = (15, 23, 42)
MUTED = (71, 85, 105)
CREAM = (247, 244, 237)
LINE = (214, 211, 204)
ORANGE = (183, 92, 0)


class Doc(FPDF):
    def footer(self):
        self.set_y(-14)
        self.set_font("Arial", "", 8)
        self.set_text_color(*MUTED)
        self.cell(0, 6, "PNIGVS — Direction de la Vie Scolaire  ·  Document de synthèse client", align="L")
        self.cell(0, 6, str(self.page_no()), align="R")

    def h1(self, text: str):
        self.ln(2)
        self.set_font("Arial", "B", 16)
        self.set_text_color(*GREEN)
        self.multi_cell(0, 8, text)
        self.set_draw_color(*GREEN)
        self.set_line_width(0.6)
        self.line(self.l_margin, self.get_y() + 1, self.w - self.r_margin, self.get_y() + 1)
        self.ln(5)

    def h2(self, text: str):
        self.ln(2)
        self.set_font("Arial", "B", 12.5)
        self.set_text_color(*INK)
        self.multi_cell(0, 7, text)
        self.ln(1)

    def p(self, text: str):
        self.set_font("Arial", "", 10.5)
        self.set_text_color(*INK)
        self.multi_cell(0, 5.6, text)
        self.ln(2)

    def bullet(self, text: str):
        self.set_font("Arial", "", 10.5)
        self.set_text_color(*INK)
        x = self.l_margin
        self.set_x(x)
        self.cell(5, 5.6, "•")
        self.multi_cell(0, 5.6, text)
        self.ln(0.6)

    def note(self, text: str):
        self.set_fill_color(*CREAM)
        self.set_font("Arial", "I", 10)
        self.set_text_color(*INK)
        self.multi_cell(0, 5.4, text, fill=True)
        self.ln(3)

    def table(self, headers, rows, widths):
        self.set_font("Arial", "B", 9)
        self.set_fill_color(*GREEN)
        self.set_text_color(255, 255, 255)
        for i, h in enumerate(headers):
            self.cell(widths[i], 7, h, border=0, fill=True)
        self.ln()
        self.set_font("Arial", "", 9)
        self.set_text_color(*INK)
        fill = False
        for row in rows:
            if self.get_y() > 265:
                self.add_page()
            self.set_fill_color(255, 255, 255) if not fill else self.set_fill_color(245, 247, 244)
            # compute height
            lines = []
            for i, cell in enumerate(row):
                lines.append(self.multi_cell(widths[i], 5, cell, dry_run=True, output="LINES"))
            h = max(len(x) for x in lines) * 5 + 2
            y0 = self.get_y()
            x0 = self.l_margin
            for i, cell in enumerate(row):
                self.set_xy(x0, y0)
                self.multi_cell(widths[i], 5, cell, border=0, fill=True, max_line_height=5)
                x0 += widths[i]
            self.set_y(y0 + h)
            fill = not fill
        self.ln(3)


def build():
    pdf = Doc(format="A4")
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_font("Arial", "", FONT)
    pdf.add_font("Arial", "B", FONT_B)
    pdf.add_font("Arial", "I", FONT_I)
    pdf.set_margins(16, 16, 16)
    pdf.add_page()

    pdf.set_fill_color(*GREEN)
    pdf.rect(0, 0, 210, 42, "F")
    pdf.set_xy(16, 10)
    pdf.set_font("Arial", "", 9)
    pdf.set_text_color(220, 240, 228)
    pdf.cell(0, 5, "MINISTÈRE DE L'ÉDUCATION NATIONALE ET DE L'ALPHABÉTISATION")
    pdf.ln(5)
    pdf.set_x(16)
    pdf.set_font("Arial", "B", 18)
    pdf.set_text_color(255, 255, 255)
    pdf.cell(0, 9, "PNIGVS")
    pdf.ln(8)
    pdf.set_x(16)
    pdf.set_font("Arial", "", 11)
    pdf.cell(0, 6, "Synthèse du fonctionnement — à l'usage du client")
    pdf.set_y(48)
    pdf.set_text_color(*MUTED)
    pdf.set_font("Arial", "", 9.5)
    pdf.multi_cell(
        0,
        5,
        "Plateforme Numérique Intégrée de Gestion de la Vie Scolaire\n"
        "Direction de la Vie Scolaire  ·  Octobre 2026\n"
        "Document de présentation fonctionnelle (sans procédure technique interne).",
    )
    pdf.ln(2)

    pdf.h1("1. À quoi sert la plateforme")
    pdf.p(
        "PNIGVS digitalise le suivi des activités de vie scolaire, en particulier les sorties "
        "et le programme Voyage Découverte, sur l'ensemble du territoire. Elle sépare clairement "
        "ce que voit le public de ce que font les agents autorisés."
    )
    pdf.bullet("Le public consulte les sorties déjà publiées, l'annuaire des établissements, les documents publics et des indicateurs agrégés.")
    pdf.bullet("Les établissements renseignent leurs activités et déposent les photos avant et après la sortie.")
    pdf.bullet("La Direction de la Vie Scolaire (DVS) ouvre les accès, décide des visuels publiés et pilote les indicateurs nationaux.")
    pdf.bullet("La direction régionale (DRENA) est le rattachement officiel de l'école. Elle n'est pas une étape de validation en ligne des sorties.")
    pdf.note(
        "Il n'y a pas d'inscription publique. Seuls les comptes créés ou validés par la DVS peuvent se connecter."
    )

    pdf.h1("2. Les trois espaces du site")
    w = [48, 132]
    pdf.table(
        ["Espace", "Adresse et rôle"],
        [
            ["Vitrine publique", "espace.voyagesdecouvertes-menaet.ci — accueil, galerie des sorties, établissements, documents, statistiques publiques."],
            ["Connexion agents", "login-agent.voyagesdecouvertes-menaet.ci — page de connexion réservée. Après succès, l'agent est envoyé vers l'application."],
            ["Application métier", "dashboard.voyagesdecouvertes-menaet.ci — tableau de bord, activités, médias, documents, administration selon le profil."],
        ],
        w,
    )
    pdf.p(
        "La session est unique : une connexion sur le portail agents ouvre l'application. "
        "La déconnexion ramène à la page de connexion. Le public ne voit jamais les brouillons ni les photos non publiées."
    )

    pdf.h1("3. Qui fait quoi")
    pdf.table(
        ["Profil", "Périmètre"],
        [
            ["Directeur / collaborateur DVS", "Tous les établissements (ou le périmètre du profil). Ouverture des comptes écoles, publication des photos, statistiques nationales, documents, contenus partenaires, administration."],
            ["Chef d'établissement", "Son école uniquement. Crée l'activité, indique la date, dépose les albums avant et après. Voit sa DRENA en lecture seule."],
            ["Responsable DRENA", "Lecture bornée à sa région lorsqu'un écran est déjà filtré. Ne pilote pas le circuit des demandes d'école."],
            ["Public", "Consultation seule des contenus déjà rendus publics."],
        ],
        [48, 132],
    )
    pdf.p(
        "Les comptes opérationnels d'établissement sont destinés aux directeurs ou fondateurs d'école "
        "(primaire ou secondaire), provisionnés par la DVS. Pas d'auto-inscription."
    )

    pdf.h1("4. Cycle de vie d'une sortie (parcours en vigueur)")
    pdf.p(
        "C'est le parcours réel des écoles sur la plateforme. Il est volontairement court : "
        "la DVS donne le feu vert, l'école décrit la sortie et dépose les photos, la DVS publie."
    )
    pdf.h2("Étape 1 — La DVS ouvre l'école")
    pdf.p(
        "Avant toute saisie, la DVS crée ou active le compte de l'établissement et autorise "
        "l'activité sur le portail (feu vert). Sans cette autorisation, l'école ne peut pas engager le dépôt."
    )
    pdf.h2("Étape 2 — L'école décrit la sortie")
    pdf.bullet("Elle voit sa direction régionale de rattachement, héritée de l'annuaire officiel (fichier Excel DRENA). Elle ne la modifie pas.")
    pdf.bullet("Elle choisit le type d'activité, le titre, la description et la date prévue, puis enregistre.")
    pdf.h2("Étape 3 — Photos avant et après")
    pdf.p(
        "L'école dépose deux albums distincts : les visuels d'avant la sortie et ceux d'après. "
        "Formats acceptés pour les photos : JPEG, PNG, WebP, GIF. Les vidéos sont limitées à 3 minutes."
    )
    pdf.h2("Étape 4 — Décision et publication DVS")
    pdf.p(
        "La DVS consulte les activités (notamment celles prévues ce mois-ci et le mois suivant), "
        "retient les visuels et les publie. Seuls les médias au statut publié apparaissent sur l'accueil "
        "et dans la galerie nationale (activité, établissement, date, lien vers l'album)."
    )
    pdf.note(
        "Tant qu'aucun visuel n'est publié, la vitrine affiche un état vide. Ce bloc n'est pas un espace publicitaire."
    )

    pdf.h1("5. Cycle de vie d'une demande d'autorisation")
    pdf.p(
        "Le module Demandes conserve le dossier formel d'autorisation (Voyage Découverte et sorties). "
        "Il reste accessible à la DVS, y compris pour les archives. Il est masqué pour les établissements "
        "dans le parcours simplifié des sorties décrit ci-dessus. Lorsqu'un dossier est instruit, les règles sont les suivantes."
    )
    pdf.h2("Avant soumission (établissement)")
    pdf.bullet("Entretien avec le service Voyage Découverte de la DVS.")
    pdf.bullet("Formulaire de demande d'autorisation au niveau DVS.")
    pdf.bullet("Les deux points sont cochés dans le dossier au moment de la soumission. Sans checklist, le dossier ne part pas.")
    pdf.h2("Contrôles internes DVS avant une décision favorable")
    pdf.bullet("Prospection du lieu de la sortie.")
    pdf.bullet("Vérification des termes de référence (TDR).")
    pdf.bullet("Vérification du certificat de formation aux voyages scolaires, délivré uniquement par la DVS.")
    pdf.h2("Enchaînement des statuts")
    pdf.table(
        ["Statut", "Sens"],
        [
            ["Brouillon", "Dossier en cours de rédaction par l'établissement."],
            ["Soumis", "Envoyé pour instruction."],
            ["En analyse", "Pris en charge."],
            ["Transmis à la DVS", "Dossier au niveau de la décision finale."],
            ["Validé", "Autorisation accordée. Information complémentaire selon le cycle : collège (cycle 2) — autorisation DREN ; primaire (cycle 1) — autorisation de l'inspection. Ces autorisations complémentaires sont hors plateforme."],
            ["Renvoyé pour correction", "Décision DVS uniquement. L'établissement corrige en se référant au service Voyage Découverte, puis resoumet."],
            ["Rejeté définitivement", "Décision DVS uniquement. Le dossier est clos pour l'année en cours. Pas de resoumission de la même activité ; préparation de la rentrée suivante."],
            ["Annulé", "Retrait du dossier, ou révocation par la DVS d'une activité déjà validée si les conditions ne sont plus respectées (motif obligatoire)."],
        ],
        [48, 132],
    )
    pdf.h2("Qui peut décider")
    pdf.table(
        ["Décision", "Qui"],
        [
            ["Créer le brouillon, soumettre, resoumettre après correction", "Établissement"],
            ["Analyser, transmettre", "Instruction (DRENA ou DVS selon le dossier)"],
            ["Renvoyer pour correction, rejeter, valider, révoquer", "DVS uniquement"],
            ["Statistiques nationales, paramètres, comptes", "DVS uniquement"],
        ],
        [90, 90],
    )

    pdf.h1("6. Ce que voit le public")
    pdf.h2("Accueil")
    pdf.bullet("Message institutionnel et accès directs : sorties, annuaire, activités publiées, documents, indicateurs, programme Voyage Découverte.")
    pdf.bullet("Bloc « À la une » : documents rendus publics par la DVS, avec un visuel éditorial.")
    pdf.bullet("Bloc « Sorties publiées » : cartes des albums déjà publiés (photo, type, établissement, date). Lien vers la galerie complète.")
    pdf.h2("Galerie des sorties")
    pdf.p(
        "Liste filtrable des sorties publiées. Chaque fiche présente l'activité, l'établissement et les médias retenus. "
        "Rien n'y apparaît tant que la DVS n'a pas publié."
    )
    pdf.h2("Annuaire")
    pdf.p(
        "Fiche de chaque établissement actif : identification, rattachement géographique, et sorties déjà publiées "
        "(photos et vidéos). Les données de rattachement viennent de l'import officiel des fichiers DRENA."
    )
    pdf.h2("Documents publics")
    pdf.p("Fichiers que la DVS choisit de rendre téléchargeables (catégorie, date, titre).")
    pdf.h2("Indicateurs publics")
    pdf.p(
        "Agrégats non sensibles : nombre d'établissements actifs, et part des établissements actifs "
        "ayant au moins une activité. Le détail national complet reste dans l'application, réservé à la DVS."
    )
    pdf.h2("Contenus partenaires")
    pdf.p(
        "Encarts distincts des sorties officielles, toujours étiquetés « Partenaire ». "
        "Gérés uniquement par la DVS. Emplacements : milieu de l'accueil, et haut de la galerie. "
        "Une campagne publiée à la fois par emplacement, avec dates de début et de fin, lien externe sécurisé (https) "
        "et texte alternatif de l'image. Les partenaires ne se connectent pas pour déposer eux-mêmes ces contenus."
    )

    pdf.h1("7. Application des agents")
    pdf.table(
        ["Module", "Usage"],
        [
            ["Tableau de bord", "Indicateurs du périmètre, files de travail, accès rapides selon le rôle."],
            ["Établissements", "Annuaire interne et fiche. La DVS y gère l'autorisation d'activité de l'école."],
            ["Activités", "Création et suivi (type, description, date). Rappels prévus : 7 jours avant, la veille, le jour même."],
            ["Publications médias", "Albums avant / après, décision de publication par la DVS."],
            ["Demandes", "Dossiers d'autorisation et archives (DVS)."],
            ["Documents", "Dépôt et publication des fichiers destinés au public ou aux agents."],
            ["Statistiques", "National pour la DVS ; lecture régionale seulement si l'écran est déjà limité à la DRENA."],
            ["Notifications", "Dans l'application : changement de statut d'un dossier, transmission, renvoi, rejet. Pas de SMS."],
            ["Administration", "Comptes, rôles, décisions, partenaires, paramètres — DVS."],
        ],
        [48, 132],
    )

    pdf.h1("8. Règles de conservation et de forme")
    pdf.bullet("Archives : conservation de 3 ans.")
    pdf.bullet("Vidéos : durée maximale de 3 minutes.")
    pdf.bullet("Photos : JPEG, PNG, WebP ou GIF.")
    pdf.bullet("Notifications : dans l'application uniquement.")
    pdf.bullet("Pas de mode hors connexion. La double authentification n'est pas activée à ce stade.")

    pdf.h1("9. Enchaînement type, du terrain au site public")
    steps = [
        "La DVS importe ou met à jour l'annuaire (établissement rattaché à sa DRENA).",
        "La DVS ouvre le compte du directeur d'établissement et donne le feu vert.",
        "L'établissement se connecte, crée l'activité (type, texte, date) et dépose les photos avant, puis après.",
        "La DVS examine les albums et publie ceux qu'elle retient.",
        "Le public voit la sortie sur l'accueil et dans la galerie, avec l'établissement et la date.",
        "Les indicateurs de participation se mettent à jour : écoles actives ayant au moins une activité, rapportées aux établissements actifs du périmètre.",
    ]
    for i, step in enumerate(steps, 1):
        pdf.set_font("Arial", "B", 10.5)
        pdf.set_text_color(*GREEN)
        pdf.cell(8, 6, f"{i}.")
        pdf.set_font("Arial", "", 10.5)
        pdf.set_text_color(*INK)
        pdf.multi_cell(0, 6, step)
        pdf.ln(0.4)

    pdf.ln(4)
    pdf.h1("10. Ce que ce document ne remplace pas")
    pdf.p(
        "Cette synthèse décrit le fonctionnement convenu pour la mise en œuvre actuelle. "
        "Elle ne contient aucun identifiant, mot de passe ni adresse technique d'administration. "
        "Les comptes se gèrent dans le module Administration, par la DVS. "
        "Les autorisations papier auprès de la DREN (collège) ou de l'inspection (primaire), après validation DVS, "
        "restent des démarches hors plateforme : le site les rappelle, il ne les délivre pas."
    )
    pdf.ln(2)
    pdf.set_font("Arial", "I", 9)
    pdf.set_text_color(*MUTED)
    pdf.multi_cell(
        0,
        5,
        "Direction de la Vie Scolaire — Ministère de l'Éducation Nationale et de l'Alphabétisation.\n"
        "Document remis au client pour présentation du fonctionnement de PNIGVS. Octobre 2026.",
    )

    pdf.output(str(OUT))
    print(OUT)


if __name__ == "__main__":
    build()
