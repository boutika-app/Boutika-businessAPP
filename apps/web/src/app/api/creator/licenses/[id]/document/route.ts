import { NextRequest, NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { prisma } from "../../../../../../server/infrastructure/prisma";
import { verifyCreatorSessionToken } from "../../../../../../server/auth/creator-session";
import { decryptLicenseKey } from "../../../../../../server/licensing/license-key-crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ink = rgb(0.16, 0.10, 0.25);
const brandTeal = rgb(0.02, 0.39, 0.36);
const muted = rgb(0.43, 0.39, 0.48);
const pale = rgb(0.96, 0.93, 0.98);
const orange = rgb(0.94, 0.48, 0.08);
const pageWidth = 595.28;
const pageHeight = 841.89;
const margin = 48;

function safeText(value: string) {
  return value.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...");
}
function drawWrapped(page: PDFPage, text: string, x: number, y: number, width: number, font: PDFFont, size: number, color = ink, lineGap = 5) {
  const words = safeText(text).split(/\s+/);
  let line = "";
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (font.widthOfTextAtSize(candidate, size) > width && line) {
      page.drawText(line, { x, y, size, font, color });
      y -= size + lineGap;
      line = word;
    } else line = candidate;
  }
  if (line) {
    page.drawText(line, { x, y, size, font, color });
    y -= size + lineGap;
  }
  return y;
}
function heading(page: PDFPage, title: string, y: number, bold: PDFFont) {
  page.drawText(safeText(title), { x: margin, y, size: 15, font: bold, color: brandTeal });
  page.drawLine({ start: { x: margin, y: y - 9 }, end: { x: pageWidth - margin, y: y - 9 }, thickness: 1, color: pale });
  return y - 30;
}
function footer(page: PDFPage, regular: PDFFont, pageNo: number) {
  page.drawLine({ start: { x: margin, y: 42 }, end: { x: pageWidth - margin, y: 42 }, thickness: 0.7, color: pale });
  page.drawText("Built with DSQUARE Technologies _ DTECH by Musagara Daniel", { x: margin, y: 27, size: 7.5, font: regular, color: muted });
  page.drawText("Copyright © 2027", { x: pageWidth - margin - 82, y: 27, size: 7.5, font: regular, color: muted });
  page.drawText(String(pageNo), { x: pageWidth - margin, y: 12, size: 7, font: regular, color: muted });
}
function drawField(page: PDFPage, label: string, value: string, y: number, regular: PDFFont, bold: PDFFont) {
  page.drawText(safeText(label), { x: margin + 14, y, size: 9, font: regular, color: muted });
  page.drawText(safeText(value || "-"), { x: margin + 175, y, size: 9, font: bold, color: ink, maxWidth: pageWidth - 2 * margin - 195 });
  return y - 24;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const email = process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase();
  const token = request.cookies.get("boutika_creator")?.value;
  const account = email && token ? await prisma.creatorAccount.findUnique({ where: { id: "primary" } }) : null;
  if (!email || !token || !account || !verifyCreatorSessionToken(token, email, account.passwordHash, Date.now(), account.sessionVersion)) {
    return NextResponse.json({ error: "Session créateur requise." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const license = await prisma.license.findUnique({ where: { id }, include: { organization: { select: { id: true, name: true } } } });
    if (!license) return NextResponse.json({ error: "Licence introuvable." }, { status: 404 });

    const pdf = await PDFDocument.create();
    pdf.setTitle("Attestation de licence BOUTIKä");
    pdf.setAuthor("DSQUARE Technologies - DTECH");
    pdf.setSubject("Licence logicielle BOUTIKä");
    pdf.setCreator("Espace Créateur BOUTIKä");
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

    const company = license.companyName || license.organization?.name || "Entreprise cliente";
    const contact = license.contactName || "Non renseigné";
    const status = ({ PENDING: "En attente d'activation", ACTIVE: "Active", SUSPENDED: "Suspendue", REVOKED: "Révoquée", EXPIRED: "Expirée" } as Record<string, string>)[license.status];
    const validity = license.expiresAt ? license.expiresAt.toLocaleDateString("fr-FR") : "Indéterminée";
    const dateCreated = license.createdAt.toLocaleDateString("fr-FR");
    let licenseKey = "Indisponible pour cette ancienne licence";
    if (license.keyEncrypted && license.keyEncryptionIv && license.keyEncryptionTag) {
      try { licenseKey = decryptLicenseKey({ keyEncrypted: license.keyEncrypted, keyEncryptionIv: license.keyEncryptionIv, keyEncryptionTag: license.keyEncryptionTag }); }
      catch { licenseKey = "Cle chiffree indisponible : verifier la configuration de chiffrement"; }
    }

    const first = pdf.addPage([pageWidth, pageHeight]);
    let y = pageHeight - 62;
    try {
      const logoResponse = await fetch(new URL("/assets/branding/dtech-logo.png", request.url));
      if (logoResponse.ok) {
        const logoBytes = new Uint8Array(await logoResponse.arrayBuffer());
        const logo = await pdf.embedPng(logoBytes);
        const scale = Math.min(62 / logo.width, 62 / logo.height);
        first.drawImage(logo, { x: margin, y: y - 42, width: logo.width * scale, height: logo.height * scale });
      }
    } catch { /* Logo facultatif : le document reste lisible sans image. */ }
    first.drawText("DSQUARE TECHNOLOGIES - DTECH", { x: margin + 78, y, size: 15, font: bold, color: brandTeal });
    first.drawText("EDITEUR DE LA SOLUTION BOUTIKä", { x: margin + 78, y: y - 19, size: 8, font: regular, color: muted });
    y -= 78;
    first.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 2, color: brandTeal });
    y -= 35;
    first.drawText("ATTESTATION DE LICENCE BOUTIKä", { x: margin, y, size: 18, font: bold, color: brandTeal });
    y -= 27;
    first.drawText("Date d'emission : " + dateCreated, { x: margin, y, size: 9, font: regular, color: muted });
    y -= 34;
    y = drawWrapped(first, "Cher client, merci d'avoir choisi BOUTIKä pour accompagner la gestion de votre activite. Cette attestation reprend les informations de votre entreprise et les conditions principales de votre licence.", margin, y, pageWidth - 2 * margin, regular, 10, ink, 6);
    y -= 14;
    y = heading(first, "1. Informations de l'entreprise", y, bold);
    const boxTop = y + 12;
    y = drawField(first, "Entreprise", company, y, regular, bold);
    y = drawField(first, "Responsable", contact, y, regular, bold);
    y = drawField(first, "Telephone", license.companyPhone || "-", y, regular, bold);
    y = drawField(first, "Adresse", license.companyAddress || "-", y, regular, bold);
    y = drawField(first, "E-mail", license.companyEmail || "-", y, regular, bold);
    y = drawField(first, "Identifiant entreprise", license.organizationId || "Attribue lors de l'activation", y, regular, bold);
    first.drawRectangle({ x: margin, y: y - 7, width: pageWidth - 2 * margin, height: boxTop - y + 17, borderColor: pale, borderWidth: 1 });
    y -= 27;
    y = heading(first, "2. Informations de la licence", y, bold);
    y = drawField(first, "Reference", license.id, y, regular, bold);
    y = drawField(first, "Statut", status, y, regular, bold);
    y = drawField(first, "Date de creation", dateCreated, y, regular, bold);
    y = drawField(first, "Valable jusqu'au", validity, y, regular, bold);
    y = drawField(first, "Appareils autorises", String(license.maxDevices), y, regular, bold);
    y = drawField(first, "Cle d'activation", licenseKey, y, regular, bold);
    y = drawField(first, "Conditions acceptees le", license.termsAcceptedAt ? license.termsAcceptedAt.toLocaleString("fr-FR") : "Non enregistree", y, regular, bold);
    y = drawField(first, "Version des conditions", license.termsVersion || "1.0 (a accepter)", y, regular, bold);
    y -= 10;
    first.drawRectangle({ x: margin, y: y - 70, width: pageWidth - 2 * margin, height: 78, color: pale, borderColor: pale });
    drawWrapped(first, "PROLONGATION ET RENOUVELLEMENT : toute demande de prolongation ou de renouvellement doit etre adressee directement aux createurs de BOUTIKä, son entreprise editrice DSQUARE Technologies - DTECH. Contactez directement le Directeur general / CEO, Musagara Daniel, au +243 83 37 62 345 ou par e-mail a danielmusagara@gmail.com. Une prolongation n'est valide qu'apres confirmation officielle de DTECH.", margin + 12, y - 13, pageWidth - 2 * margin - 24, bold, 9, ink, 4);
    y -= 103;
    drawWrapped(first, "Conservez cette attestation dans un emplacement securise. La cle d'activation est confidentielle et ne doit etre communiquee qu'aux personnes autorisees de l'entreprise.", margin, y, pageWidth - 2 * margin, regular, 8, muted, 4);
    footer(first, regular, 1);

    const termsPages = [
      {
        title: "CONDITIONS D'UTILISATION - 1/3",
        sections: [
          ["3. Objet et droit d'utilisation", "BOUTIKä est une solution logicielle de gestion commerciale éditée par DSQUARE Technologies - DTECH. Sous réserve du paiement ou de l'attribution convenue et du respect des présentes conditions, DTECH accorde à l'entreprise identifiée dans l'attestation un droit d'utilisation personnel, non exclusif, non cessible et limité à la durée de validité de la licence. La licence ne transfère aucun droit de propriété intellectuelle sur le logiciel, son code source, ses marques, ses interfaces ou sa documentation."],
          ["4. Périmètre de la licence", "Le nombre d'appareils autorisés est celui indiqué sur l'attestation ou dans l'espace de gestion. Toute extension d'appareils, d'utilisateurs ou de fonctionnalités doit être autorisée par DTECH. Le client s'interdit de revendre, louer, sous-licencier, distribuer, décompiler, désassembler, contourner les contrôles de licence ou tenter d'accéder au code source, sauf disposition impérative contraire de la loi applicable."],
          ["5. Activation et validité", "L'activation initiale de la licence exige une connexion Internet et une validation auprès du serveur officiel de licences DTECH. Une activation initiale hors ligne n'est pas autorisée. La durée commence à la date indiquée dans le système de licence. Une licence expirée, suspendue ou révoquée peut limiter ou empêcher l'accès aux fonctions protégées. Une prolongation n'est effective qu'après validation officielle par DTECH."],
          ["6. Compte et utilisateurs", "Le client est responsable de la création, de la gestion et de la suppression des comptes de ses employés, de l'attribution des rôles et permissions, de la confidentialité des identifiants et de la révocation rapide des accès devenus inutiles. Les opérations réalisées au moyen des comptes de l'entreprise sont présumées provenir de ses utilisateurs autorisés, sous réserve de preuve contraire."]
        ]
      },
      {
        title: "CONDITIONS D'UTILISATION - 2/3",
        sections: [
          ["7. Données et confidentialité", "Les données commerciales saisies dans BOUTIKä restent sous la responsabilité de l'entreprise cliente. DTECH traite uniquement les informations nécessaires à l'activation de la licence, à la sécurité, au support, à la synchronisation et au fonctionnement des services convenus. Le client doit informer ses propres employés et clients des traitements de données qu'il effectue et respecter les lois applicables en matière de protection des données."],
          ["8. Fonctionnement hors ligne et synchronisation", "Certaines fonctions peuvent être utilisées hors ligne lorsque la version installée le permet. Les opérations locales sont synchronisées lorsque la connexion revient. Le client doit laisser la synchronisation se terminer et éviter les manipulations concurrentes susceptibles de créer des conflits. Les règles de résolution des conflits, les journaux et les contrôles d'intégrité du logiciel doivent être respectés. L'utilisation hors ligne ne remplace jamais la validation Internet obligatoire de l'activation initiale."],
          ["9. Sauvegardes et sécurité", "Le client doit protéger ses appareils, utiliser des mots de passe robustes, limiter les privilèges, maintenir ses systèmes à jour et effectuer régulièrement des sauvegardes indépendantes. La disponibilité d'une fonction de sauvegarde ou de synchronisation ne dispense pas le client de conserver ses propres copies vérifiées. Toute perte d'appareil, suspicion de compromission ou accès non autorisé doit être signalé rapidement à DTECH."],
          ["10. Support et évolution", "DTECH peut publier des corrections, mises à jour et améliorations. Le support dépend du canal et du niveau de service convenus. Le client doit fournir une description exacte du problème, la version utilisée et les éléments techniques non sensibles nécessaires au diagnostic. Il ne doit jamais transmettre ses mots de passe, clés privées ou secrets d'accès."]
        ]
      },
      {
        title: "CONDITIONS D'UTILISATION - 3/3",
        sections: [
          ["11. Paiement, suspension et résiliation", "Les frais, échéances et modalités de paiement sont ceux convenus séparément avec DTECH. En cas d'impayé, d'utilisation frauduleuse, de violation substantielle des conditions ou de risque pour la sécurité du service, DTECH peut suspendre la licence après notification lorsque cela est raisonnablement possible. La révocation met fin au droit d'utilisation. Les obligations relatives à la confidentialité, à la propriété intellectuelle et aux responsabilités survivent à la fin de la licence."],
          ["12. Responsabilités", "Le client demeure responsable de l'exactitude de ses saisies, de ses décisions commerciales, de sa conformité fiscale et comptable, de la gestion de sa trésorerie et de ses obligations envers les tiers. BOUTIKä est un outil d'assistance à la gestion et ne remplace pas les conseils d'un comptable, d'un juriste ou d'une autorité compétente. Dans les limites autorisées par la loi, DTECH ne répond pas des dommages dus à une mauvaise utilisation, à un appareil défaillant, à un réseau indisponible ou à une sauvegarde négligée."],
          ["13. Modifications et contact officiel", "DTECH peut mettre à jour les présentes conditions pour tenir compte des évolutions légales, techniques ou commerciales. La version applicable doit être identifiée par son numéro et sa date. Toute demande de prolongation, renouvellement, assistance ou clarification doit être adressée à DSQUARE Technologies - DTECH, à l'attention de Musagara Daniel, Directeur général / CEO : +243 83 37 62 345 ; danielmusagara@gmail.com."],
          ["14. Acceptation des conditions", "L'entreprise cliente confirme avoir eu la possibilité de lire les présentes conditions et s'engage à les respecter en utilisant BOUTIKä. Pour constituer une preuve d'acceptation, la version des conditions, la date et l'identité du compte ayant accepté doivent être enregistrées explicitement lors de l'activation. Cette attestation PDF ne doit pas être interprétée comme une preuve d'acceptation enregistrée si ces données ne figurent pas dans le système. Une signature manuscrite peut également être recueillie ci-dessous."],
          ["Signature du représentant de l'entreprise", "Nom : ____________________________________    Fonction : ______________________________\nDate : ____________________________________    Signature : ______________________________"]
        ]
      }
    ];

    for (let i = 0; i < termsPages.length; i++) {
      const spec = termsPages[i];
      const page = pdf.addPage([pageWidth, pageHeight]);
      let cursor = pageHeight - 65;
      page.drawText("BOUTIKä", { x: margin, y: cursor, size: 23, font: bold, color: brandTeal });
      cursor -= 35;
      cursor = heading(page, spec.title, cursor, bold);
      page.drawText("Version des conditions : 1.0 - 25/12/2026", { x: margin, y: cursor, size: 8, font: regular, color: muted });
      cursor -= 24;
      for (const [title, body] of spec.sections) {
        page.drawText(safeText(title), { x: margin, y: cursor, size: 10.5, font: bold, color: brandTeal });
        cursor -= 17;
        cursor = drawWrapped(page, body, margin, cursor, pageWidth - 2 * margin, regular, 8.7, ink, 3.7);
        cursor -= 10;
      }
      footer(page, regular, i + 2);
    }

    const bytes = await pdf.save();
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="BOUTIKa-attestation-licence.pdf"',
        "Cache-Control": "no-store"
      }
    });
  } catch {
    return NextResponse.json({ error: "Génération du PDF impossible pour le moment." }, { status: 503 });
  }
}
