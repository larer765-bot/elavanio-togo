import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { TontineBooklet, Client, LoanApplication, LoanProduct, AuditLog } from '@/types/elavanio';

export function exportTontinePDF(booklet: TontineBooklet, client?: Client) {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(18);
  doc.setTextColor(15, 39, 87); // #0F2757
  doc.text('ELAVANIO TOGO - LIVRET DE TONTINE', 14, 20);

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Code Livret: ${booklet.code}`, 14, 28);
  doc.text(`Mois: ${booklet.monthLabel}`, 14, 34);
  doc.text(`Client: ${client ? client.fullName : booklet.clientId} (${client?.code || ''})`, 14, 40);
  doc.text(`Mise Quotidienne: ${booklet.dailyMiseFcfa.toLocaleString()} FCFA`, 14, 46);

  const totalCotise = booklet.checkedBoxes.length * booklet.dailyMiseFcfa;
  doc.text(`Total Cotisé: ${totalCotise.toLocaleString()} FCFA (${booklet.checkedBoxes.length}/31 cases)`, 14, 52);

  // Table of 31 days
  const tableData = [];
  for (let day = 1; day <= 31; day++) {
    const isChecked = booklet.checkedBoxes.includes(day);
    tableData.push([
      `Jour ${day}`,
      isChecked ? 'Payé' : 'Non Payé',
      isChecked ? `${booklet.dailyMiseFcfa.toLocaleString()} FCFA` : '0 FCFA'
    ]);
  }

  autoTable(doc, {
    startY: 60,
    head: [['Jour', 'Statut', 'Montant']],
    body: tableData,
    headStyles: { fillColor: [15, 39, 87] },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  doc.save(`tontine_${booklet.code}.pdf`);
}

export function exportTontineExcel(booklet: TontineBooklet, client?: Client) {
  const rows = [];
  for (let day = 1; day <= 31; day++) {
    const isChecked = booklet.checkedBoxes.includes(day);
    rows.push({
      Jour: `Jour ${day}`,
      Statut: isChecked ? 'Payé' : 'Non Payé',
      'Montant (FCFA)': isChecked ? booklet.dailyMiseFcfa : 0
    });
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Livret Tontine');

  XLSX.writeFile(workbook, `tontine_${booklet.code}.xlsx`);
}

export function exportLoanPDF(loan: LoanApplication, client?: Client, product?: LoanProduct) {
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.setTextColor(15, 39, 87);
  doc.text('ELAVANIO TOGO - DOSSIER DE CRÉDIT', 14, 20);

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Référence Dossier: ${loan.reference}`, 14, 28);
  doc.text(`Client: ${client ? client.fullName : loan.clientId}`, 14, 34);
  doc.text(`Produit: ${product ? product.name : loan.productId}`, 14, 40);
  doc.text(`Montant Demandé: ${loan.amountFcfa.toLocaleString()} FCFA`, 14, 46);
  doc.text(`Statut Actuel: ${loan.status}`, 14, 52);
  doc.text(`Date de Demande: ${new Date(loan.requestedAt).toLocaleDateString('fr-FR')}`, 14, 58);

  if (product) {
    const rate = product.interestRatePercent;
    const duration = product.durationValue;
    const totalInterest = (loan.amountFcfa * rate * duration) / 100;
    const totalToRepay = loan.amountFcfa + totalInterest;

    const scheduleData = [];
    const monthlyPayment = totalToRepay / duration;

    for (let i = 1; i <= duration; i++) {
      scheduleData.push([
        `Échéance ${i}`,
        `${Math.round(monthlyPayment).toLocaleString()} FCFA`,
        `${Math.round(loan.amountFcfa / duration).toLocaleString()} FCFA`,
        `${Math.round(totalInterest / duration).toLocaleString()} FCFA`
      ]);
    }

    autoTable(doc, {
      startY: 68,
      head: [['Échéance', 'Mensualité (FCFA)', 'Capital', 'Intérêts']],
      body: scheduleData,
      headStyles: { fillColor: [15, 39, 87] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
  }

  doc.save(`credit_${loan.reference}.pdf`);
}

export function exportLoanExcel(loan: LoanApplication, client?: Client, product?: LoanProduct) {
  const rows = [];

  if (product) {
    const rate = product.interestRatePercent;
    const duration = product.durationValue;
    const totalInterest = (loan.amountFcfa * rate * duration) / 100;
    const totalToRepay = loan.amountFcfa + totalInterest;
    const monthlyPayment = totalToRepay / duration;

    for (let i = 1; i <= duration; i++) {
      rows.push({
        Échéance: `Échéance ${i}`,
        'Mensualité (FCFA)': Math.round(monthlyPayment),
        'Capital (FCFA)': Math.round(loan.amountFcfa / duration),
        'Intérêts (FCFA)': Math.round(totalInterest / duration)
      });
    }
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Échéancier Crédit');

  XLSX.writeFile(workbook, `credit_${loan.reference}.xlsx`);
}

export function exportLogsExcel(logs: AuditLog[]) {
  const rows = logs.map((log) => ({
    Date: new Date(log.timestamp).toLocaleString('fr-FR'),
    Agent: log.actorName,
    Rôle: log.actorRole,
    Module: log.module,
    Action: log.action,
    Résumé: log.summary,
    Détails: log.details || ''
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Journal d Audit');

  XLSX.writeFile(workbook, `audit_logs_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
