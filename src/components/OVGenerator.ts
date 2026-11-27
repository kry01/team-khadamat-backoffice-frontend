// src/services/OVGenerator.ts - VERSION ORIGINALE FONCTIONNELLE
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface Beneficiaire {
    ppr: string;
    nomComplet: string;
    rib: string;
    montant: number;
    cin: string;
    matricule: string;
}

export interface OVData {
    _id?: string;
    ref: string;
    dateGenerationOv: string;
    typeOV: string;
    nombreDossiers: number;
    montantTotal: number;
    pathFichierUNL?: string;
    pathFichierOV?: string;
    fichierUNL?: string;
    fichierOV?: string;
    numeroUNL?: number;
    typeRemboursement?: string;
    dateVirementOv?: string;
}

export class OVGenerator {

    private static readonly CODE_EMETTEUR = "71";
    private static readonly CODE_DEST = "1000";
    private static readonly UTILISATEUR = "FOSMF";
    private static readonly TELEPHONE = "0537.67.15.18";
    private static readonly COMPTE_FOS = "310 810 1000 130 7017740 01 17";
    // jsPDF sous-évalue la largeur des ligatures Œ/œ/Æ/æ avec la police Times,
    // ce qui faisait coller le mot suivant. On compense avec un petit buffer.
    private static getCorrectedWidth(doc: jsPDF, text: string): number {
        let width = doc.getTextWidth(text);
        const ligatureCount = (text.match(/[ŒœÆæ]/g) || []).length;
        width += ligatureCount * 1.5;
        return width;
    }

    // Découpe les segments en mots "atomiques" avec leur style et largeur.
    // Les segments noBreak (ex: RIB) sont traités comme un seul mot insécable.
    private static buildWordList(
        doc: jsPDF,
        segments: { text: string; bold: boolean; noBreak?: boolean }[]
    ): { text: string; bold: boolean; width: number }[] {
        const wordList: { text: string; bold: boolean; width: number }[] = [];

        segments.forEach(seg => {
            doc.setFont('times', seg.bold ? 'bold' : 'normal');

            if (seg.noBreak) {
                wordList.push({ text: seg.text, bold: seg.bold, width: this.getCorrectedWidth(doc, seg.text) });
                return;
            }

            const words = seg.text
                .replace(/\u00A0/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
                .split(' ')
                .filter(w => w !== '');

            words.forEach(w => wordList.push({ text: w, bold: seg.bold, width: this.getCorrectedWidth(doc, w) }));
        });

        return wordList;
    }

    // Regroupe les mots en lignes selon la largeur disponible
    private static buildLines(
        doc: jsPDF,
        wordList: { text: string; bold: boolean; width: number }[],
        startX: number,
        rightLimit: number
    ): { words: { text: string; bold: boolean; width: number }[]; width: number }[] {
        const spaceWidth = doc.getTextWidth(' ');
        const lines: { words: typeof wordList; width: number }[] = [];
        let currentLine: typeof wordList = [];
        let currentWidth = 0;

        wordList.forEach(word => {
            const additional = (currentLine.length === 0 ? 0 : spaceWidth) + word.width;
            if (currentWidth + additional > (rightLimit - startX) && currentLine.length > 0) {
                lines.push({ words: currentLine, width: currentWidth });
                currentLine = [word];
                currentWidth = word.width;
            } else {
                currentLine.push(word);
                currentWidth += additional;
            }
        });

        if (currentLine.length > 0) {
            lines.push({ words: currentLine, width: currentWidth });
        }

        return lines;
    }

    // Écrit les lignes justifiées (sauf la dernière, alignée à gauche)
    private static writeJustifiedLines(
        doc: jsPDF,
        lines: { words: { text: string; bold: boolean; width: number }[]; width: number }[],
        startX: number,
        startY: number,
        rightLimit: number,
        lineHeight: number
    ): number {
        const availableWidth = rightLimit - startX;
        const spaceWidth = doc.getTextWidth(' ');
        let yPosLocal = startY;

        lines.forEach((line, lineIdx) => {
            const isLastLine = lineIdx === lines.length - 1;
            let xPos = startX;

            if (isLastLine || line.words.length === 1) {
                line.words.forEach(word => {
                    doc.setFont('times', word.bold ? 'bold' : 'normal');
                    doc.text(word.text, xPos, yPosLocal);
                    xPos += word.width + spaceWidth;
                });
            } else {
                const totalWordsWidth = line.words.reduce((sum, w) => sum + w.width, 0);
                const gaps = line.words.length - 1;
                const extraSpace = (availableWidth - totalWordsWidth) / gaps;

                line.words.forEach(word => {
                    doc.setFont('times', word.bold ? 'bold' : 'normal');
                    doc.text(word.text, xPos, yPosLocal);
                    xPos += word.width + extraSpace;
                });
            }
            yPosLocal += lineHeight;
        });

        return yPosLocal - lineHeight;
    }

    // Fonction publique : écrit un paragraphe justifié multi-styles
    private static writeJustifiedParagraph(
        doc: jsPDF,
        segments: { text: string; bold: boolean; noBreak?: boolean }[],
        startX: number,
        startY: number,
        rightLimit: number,
        lineHeight: number
    ): number {
        const wordList = this.buildWordList(doc, segments);
        const lines = this.buildLines(doc, wordList, startX, rightLimit);
        return this.writeJustifiedLines(doc, lines, startX, startY, rightLimit, lineHeight);
    }
    private static loadImage(url: string): Promise<string> {
        return new Promise((resolve) => {
            const img = new Image();
            img.src = url;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0);
                resolve(canvas.toDataURL('image/png'));
            };
        });
    }

    /**
     * Génère le PDF d'un ordre de virement
     */

    // src/services/OVGenerator.ts
    // src/services/OVGenerator.ts
    static async genererPDF(ov: OVData, beneficiaires: Beneficiaire[]): Promise<Blob> {
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();

        const leftMargin = 20;
        const rightLimit = pageWidth - 20;
        const lineHeight = 6;

        // ===== IMAGE ENTETE =====
        try {
            const entete = await this.loadImage('/pdf/entete.jpg');
            doc.addImage(entete, 'PNG', 0, 0, pageWidth, 40);
        } catch (e) {
            console.warn("Image entête non chargée");
        }

        let yPos = 45;

        // ===== RABAT, LE =====
        doc.setFontSize(11);
        doc.setFont('times', 'normal');
        doc.text(`Rabat, le `, 20, yPos);

        yPos += 10;

        // ===== DESTINATAIRE =====
        doc.setFontSize(13);
        doc.setFont('times', 'bolditalic');

        doc.text('A', pageWidth / 2, yPos, { align: 'center' });
        yPos += 6;
        doc.text('Monsieur', pageWidth / 2, yPos, { align: 'center' });
        yPos += 6;
        doc.text('le Trésorier Général du Royaume', pageWidth / 2, yPos, { align: 'center' });
        yPos += 6;
        doc.text('Agence Bancaire Centrale', pageWidth / 2, yPos, { align: 'center' });

        doc.setFontSize(12);
        yPos += 12;

        // ===== OBJET =====
        doc.setFont('times', 'bold');
        doc.text(
            `Objet : Ordre de virement${ov.typeOV === "individuel" ? ` au nom de ${beneficiaires[0].nomComplet.toLocaleUpperCase()}` : ''}`,
            20,
            yPos
        );
        yPos += 7;
        doc.text(`Réf : ${ov.ref}`, 20, yPos);

        yPos += 15;

        doc.setFont('times', 'normal');
        doc.text('Monsieur,', 20, yPos);
        yPos += 10;

        const montantFormate = ov.montantTotal.toLocaleString('de-DE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
        const montantLettre = this.numberToFrenchWords(ov.montantTotal);

        // ===========================================================
        // ===== BLOC SPECIFIQUE : EN MASSE =====
        // ===========================================================
        if (ov.typeOV === "en masse") {
            // Paragraphe principal justifié
            const segmentsPrincipal = [
                { text: "J'ai l'honneur de vous demander de bien vouloir créditer les comptes figurants sur le support informatique ci-joint, par le débit du compte :", bold: false }
            ];
            yPos = this.writeJustifiedParagraph(doc, segmentsPrincipal, leftMargin, yPos, rightLimit, lineHeight);
            yPos += 8;

            // Compte FOS centré
            doc.setFont('times', 'bold');
            doc.text(this.COMPTE_FOS, pageWidth / 2, yPos, { align: 'center' });
            yPos += 9;

            // Paragraphe compte justifié
            const segmentsCompte = [
                { text: "ouvert sur vos livres au nom de la Fondation des Œuvres Sociales du Personnel du Ministère de l'Economie et des Finances.", bold: false }
            ];
            yPos = this.writeJustifiedParagraph(doc, segmentsCompte, leftMargin, yPos, rightLimit, lineHeight);
            yPos += 10;

            // Phrase "Cette remise concerne" avec ses parties
            const phraseRemise = [
                { text: "Cette remise concerne", bold: false },
                { text: `${ov.nombreDossiers} Adhérents`, bold: true },
                { text: "de la Fondation, pour un montant global de", bold: false }
            ];
            yPos = this.writeJustifiedParagraph(doc, phraseRemise, leftMargin, yPos, rightLimit, lineHeight);
            yPos += 7;

            // Montant en gras
            const montantSegments = [
                { text: `${montantFormate} Dh`, bold: true },
                { text: ` (${montantLettre}).`, bold: true }
            ];
            yPos = this.writeJustifiedParagraph(doc, montantSegments, leftMargin, yPos, rightLimit, lineHeight);
            yPos += 9;

            // Formule de politesse
            const politesseSegments = [
                { text: "Je vous prie d'agréer, Monsieur le Trésorier Général du Royaume, l'expression de mes salutations distinguées.", bold: false }
            ];
            yPos = this.writeJustifiedParagraph(doc, politesseSegments, leftMargin, yPos, rightLimit, lineHeight);

            // ===========================================================
            // ===== BLOC SPECIFIQUE : INDIVIDUEL =====
            // ===========================================================
        } else if (ov.typeOV === 'individuel' && beneficiaires.length === 1) {
            const benef = beneficiaires[0];

            // Paragraphe 1 : intro + RIB de la fondation inline (en gras) + suite, avec wrap propre
            const segments1 = [
                { text: "J'ai l'honneur de vous demander de bien vouloir créditer, par le débit du compte :", bold: false },
                { text: this.COMPTE_FOS, bold: true, noBreak: true },
                { text: ", ouvert sur vos livres au nom de la Fondation des Œuvres Sociales du Personnel du Ministère de l'Economie et des Finances, pour un montant de :", bold: false }
            ];

            yPos = this.writeJustifiedParagraph(doc, segments1, leftMargin, yPos, rightLimit, lineHeight);
            yPos += 8;

            // Montant en gras
            const montantSegments = [
                { text: `${benef.montant} Dh`, bold: true },
                { text: ` (${montantLettre}).`, bold: true }
            ];
            yPos = this.writeJustifiedParagraph(doc, montantSegments, leftMargin, yPos, rightLimit, lineHeight);
            yPos += 8;

            // Le compte ouvert au nom de
            const compteSegments = [
                { text: "Le compte ouvert au nom de :", bold: false },
                { text: benef.nomComplet.toLocaleUpperCase(), bold: true }
            ];
            yPos = this.writeJustifiedParagraph(doc, compteSegments, leftMargin, yPos, rightLimit, lineHeight);
            yPos += 6;

            // Sous le numéro
            const ribSegments = [
                { text: "sous le numéro :", bold: false },
                { text: benef.rib, bold: true, noBreak: true }
            ];
            yPos = this.writeJustifiedParagraph(doc, ribSegments, leftMargin, yPos, rightLimit, lineHeight);
            yPos += 9;

            // Formule de politesse
            const politesseSegments = [
                { text: "je vous prie d'agréer, Monsieur le Trésorier Général du Royaume, l'expression de mes salutations distinguées.", bold: false }
            ];
            yPos = this.writeJustifiedParagraph(doc, politesseSegments, leftMargin, yPos, rightLimit, lineHeight);
        }

        // ===== TABLEAU =====
        const tableHeight = 10 + 10 + 30;
        const piedHeight = 26;
        const margeAvantPied = 2;
        const tableStartY = pageHeight - piedHeight - margeAvantPied - tableHeight;

        // S'assurer que le tableau est bien placé
        const finalY = Math.max(yPos + 10, tableStartY);

        if (finalY > tableStartY) {
            // Si le contenu est trop long, on pourrait ajouter une nouvelle page
            // Mais pour l'instant on place le tableau là où on peut
        }

        autoTable(doc, {
            startY: Math.min(finalY, tableStartY),
            theme: 'grid',
            styles: {
                font: 'times',
                fontSize: 11,
                halign: 'center',
                valign: 'middle',
                lineWidth: 0.5,
                fillColor: [255, 255, 255],
                textColor: [0, 0, 0]
            },
            headStyles: {
                fillColor: [255, 255, 255],
                textColor: [0, 0, 0]
            },
            bodyStyles: {
                fillColor: [255, 255, 255],
                minCellHeight: 30
            },
            head: [
                [
                    { content: 'Liquidation', colSpan: 2, styles: { fontStyle: 'bold' } },
                    { content: 'Mandatement', colSpan: 2, styles: { fontStyle: 'bold' } }
                ],
                [
                    'Vérifié par :',
                    'Visé par :',
                    'Vérifié par :',
                    'Visé par :'
                ]
            ],
            body: [
                ['', '', '', '']
            ],
            columnStyles: {
                0: { cellWidth: 45 },
                1: { cellWidth: 45 },
                2: { cellWidth: 45 },
                3: { cellWidth: 45 },
            }
        });

        try {
            const pied = await this.loadImage('/pdf/pied.png');
            doc.addImage(pied, 'PNG', 0, pageHeight - 30, pageWidth, 30);
        } catch (e) {
            console.warn("Image pied non chargée");
        }

        return doc.output('blob');
    }
    // static async genererPDF(ov: OVData, beneficiaires: Beneficiaire[]): Promise<Blob> {
    //     const doc = new jsPDF();
    //     const pageWidth = doc.internal.pageSize.getWidth();
    //     const pageHeight = doc.internal.pageSize.getHeight();

    //     // ===== IMAGE ENTETE =====
    //     try {
    //         const entete = await this.loadImage('/pdf/entete.jpg');
    //         doc.addImage(entete, 'PNG', 0, 0, pageWidth, 40);
    //     } catch (e) {
    //         console.warn("Image entête non chargée");
    //     }

    //     let yPos = 45;

    //     // ===== DESTINATAIRE =====
    //     doc.setFontSize(12);
    //     doc.setFont('times', 'bold');

    //     doc.text('A', pageWidth / 2, yPos, { align: 'center' });
    //     yPos += 5;
    //     doc.text('Monsieur', pageWidth / 2, yPos, { align: 'center' });
    //     yPos += 5;
    //     doc.text('le Trésorier Général du Royaume', pageWidth / 2, yPos, { align: 'center' });
    //     yPos += 5;
    //     doc.text('Agence Bancaire Centrale', pageWidth / 2, yPos, { align: 'center' });
    //     yPos += 5;
    //     doc.text('Rabat', pageWidth - 50, yPos);

    //     yPos += 12;

    //     // ===== OBJET =====     

    //     doc.setFont('times', 'bold');
    //     doc.text(
    //         `Objet : Ordre de virement${ov.typeOV === "individuel" ? ` au nom de ${beneficiaires[0].nomComplet.toLocaleUpperCase()}` : ''}`,
    //         20,
    //         yPos
    //     ); yPos += 7;
    //     doc.text(`Réf : ${ov.ref}`, 20, yPos);

    //     yPos += 15;

    //     doc.setFont('times', 'normal');
    //     doc.text('Monsieur,', 20, yPos);
    //     yPos += 10;

    //     doc.text(
    //         `J'ai l'honneur de vous demander de bien vouloir créditer${ov.typeOV === "en masse" ? " les comptes figurants sur le support informatique ci-joint" : ""}, par le débit du compte :`,
    //         20,
    //         yPos,
    //         { maxWidth: pageWidth - 40 }
    //     );

    //     yPos += 11;

    //     doc.setFont('times', 'bold');
    //     doc.text(this.COMPTE_FOS, pageWidth / 2, yPos, { align: 'center' });

    //     yPos += 9;

    //     doc.setFont('times', 'normal');
    //     doc.text(
    //         `ouvert sur vos livres au nom de la Fondation des Œuvres Sociales du Personnel du Ministère de l'Economie et des Finances${ov.typeOV === "en masse" ? (".") : ", pour un montant de :"} `,
    //         20,
    //         yPos,
    //         { maxWidth: pageWidth - 40 }
    //     );

    //     yPos += 12;

    //     const montantFormate = ov.montantTotal.toLocaleString('de-DE', {
    //         minimumFractionDigits: 2,
    //         maximumFractionDigits: 2
    //     });

    //     const montantLettre = this.numberToFrenchWords(ov.montantTotal);

    //     if (ov.typeOV === "en masse") {
    //         doc.text(
    //             `Cette remise concerne ${ov.nombreDossiers} Adhérents de la Fondation, pour un montant global de`,
    //             20,
    //             yPos,
    //             { maxWidth: pageWidth - 40 }
    //         );

    //         yPos += 7;

    //         doc.setFont('times', 'bold');
    //         doc.text(`${montantFormate} Dh.`, 20, yPos);
    //         const xPos = 20 + doc.getTextWidth(`${montantFormate} Dh.`) + 5;
    //         doc.text(`(${montantLettre} Dirhams)`, xPos, yPos);
    //         yPos += 4;
    //     }

    //     if (ov.typeOV === 'individuel' && beneficiaires.length === 1) {
    //         const benef = beneficiaires[0];

    //         doc.setFont('times', 'bold');
    //         doc.text(`${benef.montant} Dh.`, 20, yPos);
    //         let xPos = 20 + doc.getTextWidth(`${montantFormate} Dh.`) + 5;
    //         doc.text(`(${montantLettre} Dirhams)`, xPos, yPos);
    //         doc.setFont('times', 'normal');
    //         yPos += 12;
    //         doc.text('Le compte ouvert au nom de :', 20, yPos);
    //         xPos = 20 + doc.getTextWidth('Le compte ouvert au nom de :') + 5;
    //         doc.setFont('times', 'bold');

    //         doc.text(` ${benef.nomComplet.toLocaleUpperCase()} , CIN : ${benef.cin}`, xPos, yPos);
    //         yPos = yPos + 6;
    //         doc.setFont('times', 'normal');


    //         doc.text(`sous le numéro : `, 20, yPos);
    //         xPos = 20 + doc.getTextWidth('sous le numéro : ') + 5;
    //         doc.setFont('times', 'bold');

    //         doc.text(benef.rib, xPos, yPos);
    //         yPos = yPos + 3;
    //     }

    //     yPos += 5;

    //     doc.setFont('times', 'normal');
    //     doc.text(
    //         "En vous remerciant pour votre précieuse collaboration, je vous prie d'agréer, Monsieur le Trésorier Général du Royaume, l'expression de mes salutations distinguées.",
    //         20,
    //         yPos,
    //         { maxWidth: pageWidth - 40 }
    //     );

    //     const tableHeight = 10 + 10 + 30; // header row1 + header row2 + body row (approximatif jsPDF)
    //     const piedHeight = 30;
    //     const margeAvantPied = 5;
    //     const tableStartY = pageHeight - piedHeight - margeAvantPied - tableHeight;

    //     // Garantir un espace minimum après le dernier paragraphe
    //     const startY = Math.max(yPos + 10, tableStartY);

    //     autoTable(doc, {
    //         startY: startY,
    //         theme: 'grid',
    //         styles: {
    //             font: 'times',
    //             fontSize: 11,
    //             halign: 'center',
    //             valign: 'middle',
    //             lineWidth: 0.5,
    //             fillColor: [255, 255, 255],
    //             textColor: [0, 0, 0]
    //         },
    //         headStyles: {
    //             fillColor: [255, 255, 255],
    //             textColor: [0, 0, 0]
    //         },
    //         bodyStyles: {
    //             fillColor: [255, 255, 255],
    //             minCellHeight: 30
    //         },
    //         head: [
    //             [
    //                 { content: 'Liquidation', colSpan: 2, styles: { fontStyle: 'bold' } },
    //                 { content: 'Mandatement', colSpan: 2, styles: { fontStyle: 'bold' } }
    //             ],
    //             [
    //                 'Vérifié par :',
    //                 'Visé par :',
    //                 'Vérifié par :',
    //                 'Visé par :'
    //             ]
    //         ],
    //         body: [
    //             ['', '', '', '']
    //         ],
    //         columnStyles: {
    //             0: { cellWidth: 45 },
    //             1: { cellWidth: 45 },
    //             2: { cellWidth: 45 },
    //             3: { cellWidth: 45 },
    //         }
    //     });

    //     try {
    //         const pied = await this.loadImage('/pdf/pied.png');
    //         doc.addImage(pied, 'PNG', 0, pageHeight - 30, pageWidth, 30);
    //     } catch (e) {
    //         console.warn("Image pied non chargée");
    //     }

    //     // Retourner le blob sans sauvegarder
    //     return doc.output('blob');
    // }

    // Ajoutez cette méthode pour télécharger le blob
    static telechargerBlob(blob: Blob, nomFichier: string): void {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = nomFichier;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    }
    /**
     * Génère le fichier UNL
     */
    static genererUNL(ov: OVData, beneficiaires: Beneficiaire[]): string {
        const now = new Date();
        const dateGenerer = this.formatDate(now, 'ddMMyy');

        function getLastDayOfMonth(date: Date): Date {
            return new Date(date.getFullYear(), date.getMonth() + 1, 0);
        }

        const today = new Date();
        const lastDay = getLastDayOfMonth(today);
        const heureGenerer = this.formatDate(now, 'HHmm');

        let numeroUNL = ov.numeroUNL ?? this.extractNumeroUNL(ov.ref); if (numeroUNL < 10)
            numeroUNL = parseInt("0" + numeroUNL);

        const lignes: string[] = [];

        // En-tête du fichier UNL
        lignes.push(`@nom_fic : bvov7110000000${this.formatDate(lastDay, 'yyMMdd')}${this.padZero(numeroUNL, 4)}.unl`);
        lignes.push('@des_fic : OV,');
        lignes.push(`@dat_gen : ${dateGenerer}`);
        lignes.push(`@heur_gen : ${heureGenerer}`);
        lignes.push(`@cod_emet : ${this.CODE_EMETTEUR}`);
        lignes.push(`@code_dest : ${this.CODE_DEST}`);
        lignes.push(`@n_remise : ${this.padZero(numeroUNL, 2)}`);
        lignes.push(`@nbr_enr : ${beneficiaires.length}`);
        lignes.push('@taille : 40000');
        lignes.push(`@utilisateur : ${this.UTILISATEUR}`);
        lignes.push(`@tel : ${this.TELEPHONE}`);

        // Lignes de bénéficiaires
        beneficiaires.forEach(benef => {
            const ligne = `${this.CODE_EMETTEUR}|${now.getFullYear()}|${this.padZero(now.getMonth() + 1, 2)}|${this.padZero(numeroUNL, 2)}|${benef.ppr}|${benef.nomComplet.toLocaleUpperCase()}|${benef.rib}|${benef.montant.toFixed(2)}|`;
            lignes.push(ligne);
        });
        lignes.push('');

        return lignes.join('\n');
    }

    /**
     * Télécharge un fichier UNL
     */
    static telechargerUNL(contenu: string, nomFichier: string): void {
        const blob = new Blob([contenu], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = nomFichier;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    // ... méthodes numberToFrenchWords, formatDate, padZero, extractNumeroUNL identiques à l'original
    private static numberToFrenchWords(num: number): string {
        const units = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'];
        const teens = ['dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
        const tens = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingt', 'quatre-vingt-dix'];

        const totalCentimes = Math.round(num * 100); // évite les erreurs de flottants
        const integerPart = Math.floor(totalCentimes / 100);
        const centimes = totalCentimes % 100;

        function convertLessThanThousand(n: number): string {
            if (n === 0) return '';

            let result = '';

            if (n >= 100) {
                const hundreds = Math.floor(n / 100);
                if (hundreds === 1) {
                    result += 'cent ';
                } else {
                    result += units[hundreds] + ' cents ';
                }
                n %= 100;
            }

            if (n >= 20) {
                const ten = Math.floor(n / 10);
                const unit = n % 10;

                if (ten === 7 || ten === 9) {
                    result += tens[ten - 1] + '-' + teens[unit];
                } else {
                    result += tens[ten];
                    if (unit > 0) {
                        if (ten === 8) {
                            result += '-' + units[unit];
                        } else {
                            result += '-' + units[unit];
                        }
                    }
                }
            } else if (n >= 10) {
                result += teens[n - 10];
            } else if (n > 0) {
                result += units[n];
            }

            return result;
        }

        let result = '';
        const millions = Math.floor(integerPart / 1000000);
        const thousands = Math.floor((integerPart % 1000000) / 1000);
        const remainder = integerPart % 1000;

        if (millions > 0) {
            result += convertLessThanThousand(millions) + ' million';
            if (millions > 1) result += 's';
            result += ' ';
        }

        if (thousands > 0) {
            result += convertLessThanThousand(thousands) + ' mille ';
        }

        if (remainder > 0) {
            result += convertLessThanThousand(remainder);
        }

        let words = integerPart === 0 ? 'zéro' : result.trim();
        words += integerPart > 1 ? ' Dirhams' : ' Dirham';
        if (centimes > 0) {
            words += ` et ${convertLessThanThousand(centimes)} centime${centimes > 1 ? 's' : ''}`;
        }
        return words;
    }

    static formatDate(date: Date, pattern: string): string {
        const map: { [key: string]: string } = {
            'dd': this.padZero(date.getDate(), 2),
            'MM': this.padZero(date.getMonth() + 1, 2),
            'yy': date.getFullYear().toString().slice(-2),
            'yyyy': date.getFullYear().toString(),
            'HH': this.padZero(date.getHours(), 2),
            'mm': this.padZero(date.getMinutes(), 2)
        };

        return pattern.replace(/dd|MM|yy|yyyy|HH|mm/g, matched => map[matched]);
    }

    static padZero(num: number, length: number): string {
        return num.toString().padStart(length, '0');
    }

    private static extractNumeroUNL(ref: string): number {
        const match = ref.match(/VIR.LE.(\d+)/);
        return match ? parseInt(match[1]) : 1;
    }
}