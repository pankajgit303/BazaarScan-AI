/**
 * 1-Click PDF Customer Bill / Receipt Generator (A5 thermal-style invoice using jsPDF).
 */
import { jsPDF } from 'jspdf';
import type { Scan } from './types';

function formatReceiptDateIST(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatRs(amount: number): string {
  return `Rs. ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(amount)}`;
}

export function downloadPdfReceipt(scan: Scan, opts: { shopName: string; upiId?: string; shopPhone?: string }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const W = doc.internal.pageSize.getWidth(); // 148mm

  const shopName = opts.shopName.trim() || 'BazaarScan Shop';
  const invoiceId = `BS-${scan.id.slice(-6).toUpperCase()}`;
  const finalPrice = scan.soldPrice ?? scan.suggestedPrice ?? scan.costPrice;
  const isUdhaar = scan.paymentStatus === 'UDHAAR';

  // Top emerald header band
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, W, 36, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(shopName, 14, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('CUSTOMER RECEIPT / BILL', 14, 25);
  if (opts.shopPhone) {
    doc.text(`WhatsApp: +${opts.shopPhone}`, 14, 31);
  }

  // Invoice metadata block
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Invoice ID:', 14, 48);
  doc.setFont('helvetica', 'normal');
  doc.text(invoiceId, 42, 48);

  doc.setFont('helvetica', 'bold');
  doc.text('Date (IST):', 14, 55);
  doc.setFont('helvetica', 'normal');
  doc.text(formatReceiptDateIST(scan.soldAt), 42, 55);

  if (scan.customerName) {
    doc.setFont('helvetica', 'bold');
    doc.text('Customer:', 14, 62);
    doc.setFont('helvetica', 'normal');
    doc.text(scan.customerName, 42, 62);
  }

  // Payment Status Pill (top-right)
  doc.setFillColor(isUdhaar ? 245 : 16, isUdhaar ? 158 : 185, isUdhaar ? 11 : 129);
  doc.roundedRect(W - 48, 42, 34, 10, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(isUdhaar ? 'UDHAAR' : 'PAID', W - 31, 48.5, { align: 'center' });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 70, W - 14, 70);

  // Table header
  doc.setFillColor(248, 250, 252);
  doc.rect(14, 75, W - 28, 10, 'F');
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('ITEM DESCRIPTION', 18, 81.5);
  doc.text('QTY', W - 52, 81.5, { align: 'right' });
  doc.text('AMOUNT', W - 18, 81.5, { align: 'right' });

  // Item row
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  const titleLines = doc.splitTextToSize(scan.productName ?? 'Retail Product', 76);
  doc.text(titleLines, 18, 94);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const details = [scan.category, scan.material].filter(Boolean).join(' • ');
  const detailY = 94 + titleLines.length * 5.5;
  if (details) doc.text(details, 18, detailY);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.text('1', W - 52, 94, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text(formatRs(finalPrice), W - 18, 94, { align: 'right' });

  // Total box
  const totalY = Math.max(detailY + 14, 118);
  doc.setDrawColor(226, 232, 240);
  doc.line(14, totalY, W - 14, totalY);

  doc.setFillColor(236, 253, 245);
  doc.roundedRect(14, totalY + 6, W - 28, 16, 3, 3, 'F');
  doc.setTextColor(6, 95, 70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(isUdhaar ? 'TOTAL DUE (UDHAAR)' : 'TOTAL PAID', 19, totalY + 16);
  doc.setFontSize(14);
  doc.text(formatRs(finalPrice), W - 19, totalY + 16, { align: 'right' });

  // UPI info if configured
  if (opts.upiId) {
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Pay via UPI: ${opts.upiId}`, W / 2, totalY + 34, { align: 'center' });
  }

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 184, W - 14, 184);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Thank you for shopping with us!', W / 2, 193, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('Generated digitally with BazaarScan AI', W / 2, 199, { align: 'center' });

  doc.save(`receipt-${invoiceId}.pdf`);
}
