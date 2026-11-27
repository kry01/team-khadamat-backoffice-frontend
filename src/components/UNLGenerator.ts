// src/services/UNLGenerator.ts

import type { DossierEstivageEte } from "../model/DossierEstivageEte";
import type { Beneficiaire, OVData } from "./OVGenerator";

export class UNLGenerator {
    private static readonly CODE_EMETTEUR = "71";
    private static readonly CODE_DEST = "1000";
    private static readonly UTILISATEUR = "FOSMF";
    private static readonly TELEPHONE = "0537.67.15.18";

    /**
     * Génère le contenu du fichier UNL
     */
    static genererUNL(
        ov: OVData,
        beneficiaires: Beneficiaire[],
        numeroUNL: number
    ): string {
        const now = new Date();
        const dateGenerer = this.formatDate(now, 'ddMMyy');
        const heureGenerer = this.formatDate(now, 'HHmm');
        
        // Dernier jour du mois courant
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const dateEcheance = this.formatDate(lastDay, 'yyMMdd');

        const numeroRemise = this.padZero(numeroUNL, 2);
        const numeroFichier = this.padZero(numeroUNL, 3);

        const lignes: string[] = [];

        // En-tête
        lignes.push(`@nom_fic : bvov7110000000${dateEcheance}0${numeroFichier}.unl`);
        lignes.push('@des_fic : OV,');
        lignes.push(`@dat_gen : ${dateGenerer}`);
        lignes.push(`@heur_gen : ${heureGenerer}`);
        lignes.push(`@cod_emet : ${this.CODE_EMETTEUR}`);
        lignes.push(`@code_dest : ${this.CODE_DEST}`);
        lignes.push(`@n_remise : ${numeroRemise}`);
        lignes.push(`@nbr_enr : ${beneficiaires.length}`);
        lignes.push('@taille : 40000');
        lignes.push(`@utilisateur : ${this.UTILISATEUR}`);
        lignes.push(`@tel : ${this.TELEPHONE}`);

        // Lignes de bénéficiaires
        beneficiaires.forEach(benef => {
            const ligne = `${this.CODE_EMETTEUR}|${now.getFullYear()}|${this.padZero(now.getMonth() + 1, 2)}|${numeroRemise}|${benef.ppr}|${benef.nomComplet.toUpperCase()}|${benef.rib}|${benef.montant.toFixed(2)}|`;
            lignes.push(ligne);
        });

        return lignes.join('\n');
    }

    /**
     * Génère le contenu UNL à partir des dossiers (version simplifiée)
     */
    static genererUNLFromDossiers(
        dossiers: DossierEstivageEte[],
        numeroUNL: number,
        montantParDossier: number = 1000
    ): string {
        const now = new Date();
        const dateGenerer = this.formatDate(now, 'ddMMyy');
        const heureGenerer = this.formatDate(now, 'HHmm');
        
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const dateEcheance = this.formatDate(lastDay, 'yyMMdd');

        const numeroRemise = this.padZero(numeroUNL, 2);
        const numeroFichier = this.padZero(numeroUNL, 3);

        const lignes: string[] = [];

        // En-tête
        lignes.push(`@nom_fic : bvov7110000000${dateEcheance}0${numeroFichier}.unl`);
        lignes.push('@des_fic : OV,');
        lignes.push(`@dat_gen : ${dateGenerer}`);
        lignes.push(`@heur_gen : ${heureGenerer}`);
        lignes.push(`@cod_emet : ${this.CODE_EMETTEUR}`);
        lignes.push(`@code_dest : ${this.CODE_DEST}`);
        lignes.push(`@n_remise : ${numeroRemise}`);
        lignes.push(`@nbr_enr : ${dossiers.length}`);
        lignes.push('@taille : 40000');
        lignes.push(`@utilisateur : ${this.UTILISATEUR}`);
        lignes.push(`@tel : ${this.TELEPHONE}`);

        // Lignes de dossiers
        dossiers.forEach(dossier => {
            const ligne = `${this.CODE_EMETTEUR}|${now.getFullYear()}|${this.padZero(now.getMonth() + 1, 2)}|${numeroRemise}|${dossier.matricule || dossier.matricule}|${(dossier.nomPrenom || '').toUpperCase()}|${dossier.rib || ''}|${montantParDossier.toFixed(2)}|`;
            lignes.push(ligne);
        });

        return lignes.join('\n');
    }

    /**
     * Crée un blob à partir du contenu UNL
     */
    static creerBlobUNL(contenu: string): Blob {
        return new Blob([contenu], { type: 'text/plain;charset=utf-8' });
    }

    /**
     * Génère le nom du fichier UNL
     */
    static genererNomFichier(numeroUNL: number, date?: Date): string {
        const now = date || new Date();
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const dateStr = this.formatDate(lastDay, 'yyMMdd');
        const numeroStr = this.padZero(numeroUNL, 3);
        return `bvov7110000000${dateStr}0${numeroStr}.unl`;
    }

    /**
     * Formate une date selon un pattern
     */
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

    /**
     * Ajoute des zéros devant un nombre
     */
    static padZero(num: number, length: number): string {
        return num.toString().padStart(length, '0');
    }
}