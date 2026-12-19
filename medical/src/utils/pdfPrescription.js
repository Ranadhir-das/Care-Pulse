// Lazy-loaded jsPDF prescription generator + WhatsApp share helper (zero initial bundle lag!)

const hexToRgb = (hex) => {
  const clean = (hex || '#2563eb').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [37, 99, 235];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
};

async function createPrescriptionDoc(rx) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const clinic = rx.clinic_snapshot || {};
  const doctor = rx.doctor_snapshot || {};
  const patient = rx.patient_snapshot || {};
  const vitals = rx.vitals || {};
  const meds = Array.isArray(rx.medications) ? rx.medications : [];
  const accent = hexToRgb(clinic.rx_accent_color || '#2563eb');

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Top accent bar
  doc.setFillColor(...accent);
  doc.rect(0, 0, pageW, 7, 'F');

  // Clinic / Pharmacy Letterhead
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...accent);
  doc.text(clinic.name || 'CarePulse Partner Clinic', 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  if (clinic.rx_tagline) doc.text(clinic.rx_tagline, 14, 24);
  const addrLine = [clinic.address, clinic.city, clinic.pincode].filter(Boolean).join(', ');
  if (addrLine) doc.text(addrLine, 14, 29);
  const contactLine = [
    clinic.phone ? `Phone: ${clinic.phone}` : '',
    clinic.license_no ? `Lic No: ${clinic.license_no}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) doc.text(contactLine, 14, 34);
  if (clinic.rx_header_note) {
    doc.setFont('helvetica', 'italic');
    doc.text(clinic.rx_header_note, 14, 39);
  }

  // Right-side Rx Meta Box
  doc.setFillColor(241, 246, 255);
  doc.roundedRect(pageW - 68, 12, 54, 26, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...accent);
  doc.text('DIGITAL PRESCRIPTION', pageW - 64, 18);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.text(`Rx No: ${rx.rx_number || '—'}`, pageW - 64, 24);
  doc.text(`Date: ${patient.visit_date || new Date().toISOString().slice(0, 10)}`, pageW - 64, 29);
  if (patient.token_number) doc.text(`Token: #${patient.token_number}`, pageW - 64, 34);

  // Divider
  doc.setDrawColor(203, 213, 225);
  doc.line(14, 43, pageW - 14, 43);

  // Doctor & Patient Details Row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Dr. ${doctor.name || 'Consulting Specialist'}`, 14, 50);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    [doctor.qualification, doctor.specialization, doctor.room_label].filter(Boolean).join(' · '),
    14,
    55
  );
  if (doctor.registration_no) doc.text(`Reg. No: ${doctor.registration_no}`, 14, 60);

  // Patient block (right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Patient: ${patient.name || '—'}`, pageW - 88, 50);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    [
      patient.age ? `Age: ${patient.age} yrs` : '',
      patient.gender ? `Gender: ${patient.gender}` : '',
    ]
      .filter(Boolean)
      .join('  |  '),
    pageW - 88,
    55
  );
  if (patient.phone) doc.text(`Phone: ${patient.phone}`, pageW - 88, 60);

  let y = 66;
  doc.line(14, y, pageW - 14, y);
  y += 6;

  // Vitals Strip
  const vitalParts = [
    vitals.bp && `BP: ${vitals.bp}`,
    vitals.pulse && `Pulse: ${vitals.pulse}`,
    vitals.temp && `Temp: ${vitals.temp}`,
    vitals.weight && `Wt: ${vitals.weight}`,
    vitals.spo2 && `SpO2: ${vitals.spo2}`,
  ].filter(Boolean);

  if (vitalParts.length > 0) {
    doc.setFillColor(248, 251, 255);
    doc.roundedRect(14, y - 3, pageW - 28, 9, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...accent);
    doc.text('VITALS:', 17, y + 3);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(vitalParts.join('    |    '), 33, y + 3);
    y += 12;
  }

  // Symptoms & Diagnosis
  if (rx.symptoms) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Chief Complaints / Symptoms:', 14, y);
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(rx.symptoms, pageW - 28);
    doc.text(lines, 14, y + 5);
    y += 5 + lines.length * 4.5 + 3;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...accent);
  doc.text('Diagnosis:', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  const diagLines = doc.splitTextToSize(rx.diagnosis || '—', pageW - 28);
  doc.text(diagLines, 14, y + 5);
  y += 5 + diagLines.length * 4.5 + 5;

  // Rx Medicines Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...accent);
  doc.text('Rx', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    head: [['#', 'Medicine', 'Dosage', 'Frequency', 'Duration', 'Timing']],
    body: meds.map((m, idx) => [
      String(idx + 1),
      m.name || '—',
      m.dosage || '—',
      m.frequency || '—',
      m.duration || '—',
      m.timing || '—',
    ]),
    styles: { fontSize: 9, cellPadding: 3, textColor: [15, 23, 42] },
    headStyles: { fillColor: accent, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 251, 255] },
    margin: { left: 14, right: 14 },
  });

  y = (doc.lastAutoTable?.finalY || y + 20) + 8;

  // Lab Tests, Advice & Follow-Up Box
  if (rx.lab_tests) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Recommended Lab Tests / Investigations:', 14, y);
    doc.setFont('helvetica', 'normal');
    const labLines = doc.splitTextToSize(rx.lab_tests, pageW - 28);
    doc.text(labLines, 14, y + 5);
    y += 5 + labLines.length * 4.5 + 4;
  }

  if (rx.advice) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Clinical Advice:', 14, y);
    doc.setFont('helvetica', 'normal');
    const advLines = doc.splitTextToSize(rx.advice, pageW - 28);
    doc.text(advLines, 14, y + 5);
    y += 5 + advLines.length * 4.5 + 5;
  }

  if (rx.follow_up_date) {
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(...accent);
    doc.roundedRect(14, y, pageW - 28, 14, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...accent);
    doc.text(`NEXT FOLLOW-UP CHECK-UP: ${rx.follow_up_date}`, 18, y + 6);
    if (rx.follow_up_note) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      doc.text(rx.follow_up_note.slice(0, 105), 18, y + 11.5);
    }
  }

  // Signature & Footer
  doc.setDrawColor(203, 213, 225);
  doc.line(pageW - 72, pageH - 28, pageW - 14, pageH - 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Dr. ${doctor.name || ''}`, pageW - 72, pageH - 23);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(doctor.qualification || '', pageW - 72, pageH - 19);

  doc.setFontSize(8);
  doc.text(
    clinic.rx_footer_note || 'Generated via CarePulse Digital Healthcare Platform.',
    14,
    pageH - 10
  );

  return doc;
}

export async function downloadPrescriptionPdf(rx) {
  const doc = await createPrescriptionDoc(rx);
  doc.save(`${rx.rx_number || 'CarePulse-Prescription'}.pdf`);
}

export async function printPrescriptionPdf(rx) {
  const doc = await createPrescriptionDoc(rx);
  doc.autoPrint();
  const blobUrl = doc.output('bloburl');
  window.open(blobUrl, '_blank', 'noopener,noreferrer');
}

export function buildWhatsAppPrescriptionUrl(rx) {
  const clinic = rx.clinic_snapshot || {};
  const doctor = rx.doctor_snapshot || {};
  const patient = rx.patient_snapshot || {};
  const meds = Array.isArray(rx.medications) ? rx.medications : [];

  const rawPhone = String(patient.phone || '').replace(/[^\d]/g, '');
  const phone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;

  const lines = [
    `*${clinic.name || 'CarePulse Clinic'} — Digital Prescription*`,
    `Rx No: *${rx.rx_number || '—'}*  |  Date: ${patient.visit_date || ''}`,
    `Patient: *${patient.name || 'Patient'}*`,
    `Doctor: *Dr. ${doctor.name || ''}* (${doctor.specialization || ''})`,
    '',
    `*Diagnosis:* ${rx.diagnosis || '—'}`,
    '',
    '*Prescribed Medicines:*',
    ...meds.map(
      (m, i) =>
        `${i + 1}. ${m.name}${m.dosage ? ` (${m.dosage})` : ''} — ${m.frequency} for ${m.duration}${m.timing ? ` [${m.timing}]` : ''}`
    ),
  ];

  if (rx.lab_tests) {
    lines.push('', `*Lab Tests:* ${rx.lab_tests}`);
  }
  if (rx.advice) {
    lines.push('', `*Advice:* ${rx.advice}`);
  }
  if (rx.follow_up_date) {
    lines.push(
      '',
      `*Follow-Up Reminder:* Please visit again on *${rx.follow_up_date}*${rx.follow_up_note ? ` (${rx.follow_up_note})` : ''}`
    );
  }
  lines.push('', 'View & download full PDF anytime in your CarePulse Patient Dashboard.');

  const text = encodeURIComponent(lines.join('\n'));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
