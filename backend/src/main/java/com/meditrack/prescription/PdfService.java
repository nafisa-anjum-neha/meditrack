package com.meditrack.prescription;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.stereotype.Service;

/**
 * Renders branded prescription PDFs with raw PDFBox (standard 14 fonts, no
 * external font files required).
 */
@Slf4j
@Service
public class PdfService {

    private static final float PAGE_W = 595.28f;
    private static final float PAGE_H = 841.89f;
    private static final float MARGIN = 50f;
    private static final Color BRAND = new Color(13, 148, 136);
    private static final Color INK = new Color(15, 23, 42);
    private static final Color MUTED = new Color(100, 116, 139);
    private static final Color LINE = new Color(226, 232, 240);
    private static final Color HEADER_BG = new Color(240, 253, 250);
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("MMM d, yyyy")
            .withZone(ZoneId.of("Asia/Dhaka"));

    public byte[] prescriptionPdf(PrescriptionDtos.PrescriptionDto dto) {
        try (PDDocument document = new PDDocument()) {
            Canvas canvas = new Canvas(document);
            PDFont regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDFont bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

            // Header
            canvas.text(bold, 22, MARGIN, "MediTrack", BRAND);
            canvas.text(regular, 9, MARGIN, "DIGITAL PRESCRIPTION", MUTED);
            float dateWidth = canvas.width(bold, 10, "Issued " + DATE_FMT.format(dto.createdAt()));
            canvas.text(bold, 10, PAGE_W - MARGIN - dateWidth, "Issued " + DATE_FMT.format(dto.createdAt()), INK);
            canvas.moveDown(26);
            canvas.rule();

            // Patient / doctor block
            canvas.moveDown(14);
            canvas.text(regular, 10, MARGIN, "PATIENT", MUTED);
            canvas.text(bold, 13, MARGIN + 70, sanitize(dto.patientName()), INK);
            canvas.text(regular, 10, MARGIN + 300, "DATE", MUTED);
            canvas.text(regular, 12, MARGIN + 350, DATE_FMT.format(dto.createdAt()), INK);
            canvas.moveDown(16);
            canvas.text(regular, 10, MARGIN, "PRESCRIBED BY", MUTED);
            canvas.text(bold, 13, MARGIN + 110, "Dr. " + sanitize(dto.doctorName()), INK);
            if (dto.doctorSpecialization() != null) {
                canvas.text(regular, 11, MARGIN + 110 + canvas.width(bold, 13, "Dr. " + sanitize(dto.doctorName())) + 8,
                        "· " + sanitize(dto.doctorSpecialization()), MUTED);
            }
            canvas.moveDown(24);

            // Diagnosis
            canvas.text(bold, 11, MARGIN, "DIAGNOSIS", BRAND);
            canvas.moveDown(16);
            canvas.paragraph(regular, 11, sanitize(dto.diagnosis()), INK, PAGE_W - 2 * MARGIN);
            canvas.moveDown(16);

            // Medicines table
            canvas.text(bold, 11, MARGIN, "MEDICATIONS", BRAND);
            canvas.moveDown(16);

            float[] cols = {MARGIN, MARGIN + 170, MARGIN + 245, MARGIN + 325, MARGIN + 405};
            float rightEdge = PAGE_W - MARGIN;
            canvas.tableHeader(bold, cols, rightEdge, new String[] {"Medicine", "Dosage", "Frequency", "Duration"});
            canvas.moveDown(4);

            for (PrescriptionDtos.PrescriptionItemDto item : dto.items()) {
                float rowHeight = Math.max(18,
                        canvas.height(regular, 9, sanitize(item.medicineName()), cols[1] - cols[0] - 8));
                canvas.ensureSpace(rowHeight + 8);
                float top = canvas.y();
                canvas.text(regular, 9.5f, cols[0], sanitize(item.medicineName()), INK);
                canvas.text(regular, 9.5f, cols[1], sanitize(item.dosage()), INK);
                canvas.text(regular, 9.5f, cols[2], sanitize(item.frequency()), INK);
                canvas.text(regular, 9.5f, cols[3], sanitize(item.duration()), INK);
                if (item.instructions() != null && !item.instructions().isBlank()) {
                    canvas.text(regular, 8.5f, cols[0], "   " + sanitize(item.instructions()), MUTED);
                }
                canvas.ruleBelow(top - 3);
            }

            // Notes
            if (dto.notes() != null && !dto.notes().isBlank()) {
                canvas.moveDown(18);
                canvas.text(bold, 11, MARGIN, "NOTES", BRAND);
                canvas.moveDown(16);
                canvas.paragraph(regular, 10, sanitize(dto.notes()), INK, PAGE_W - 2 * MARGIN);
            }

            // Footer
            canvas.ensureSpace(46);
            canvas.moveDown(24);
            canvas.rule();
            canvas.moveDown(8);
            canvas.text(regular, 8.5f, MARGIN,
                    "Electronically issued via MediTrack — verify authenticity against the patient's record.",
                    MUTED);

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            document.save(out);
            return out.toByteArray();
        } catch (Exception ex) {
            log.error("Prescription PDF generation failed", ex);
            throw new IllegalStateException("Could not generate prescription PDF", ex);
        }
    }

    /** Minimal cursor-based canvas with page breaks. */
    private static final class Canvas {
        private final PDDocument document;
        private PDPageContentStream stream;
        private float y;

        Canvas(PDDocument document) throws Exception {
            this.document = document;
            newPage();
        }

        void newPage() throws Exception {
            PDPage page = new PDPage(new PDRectangle(PAGE_W, PAGE_H));
            document.addPage(page);
            stream = new PDPageContentStream(document, page);
            y = PAGE_H - MARGIN;
        }

        void ensureSpace(float needed) throws Exception {
            if (y - needed < MARGIN + 30) {
                stream.close();
                newPage();
            }
        }

        float y() {
            return y;
        }

        void moveDown(float dy) {
            y -= dy;
        }

        void text(PDFont font, float size, float x, String value, Color color) throws Exception {
            stream.beginText();
            stream.setFont(font, size);
            stream.setNonStrokingColor(color);
            stream.newLineAtOffset(x, y);
            stream.showText(value);
            stream.endText();
        }

        void paragraph(PDFont font, float size, String value, Color color, float maxWidth) throws Exception {
            for (String line : wrap(font, size, value, maxWidth)) {
                ensureSpace(size + 4);
                text(font, size, MARGIN, line, color);
                y -= size + 3;
            }
        }

        void rule() throws Exception {
            stream.setStrokingColor(LINE);
            stream.setLineWidth(1f);
            stream.moveTo(MARGIN, y);
            stream.lineTo(PAGE_W - MARGIN, y);
            stream.stroke();
        }

        void ruleBelow(float lineY) throws Exception {
            stream.setStrokingColor(LINE);
            stream.setLineWidth(0.7f);
            stream.moveTo(MARGIN, lineY);
            stream.lineTo(PAGE_W - MARGIN, lineY);
            stream.stroke();
        }

        void tableHeader(PDFont font, float[] cols, float rightEdge, String[] labels) throws Exception {
            float height = 18;
            stream.setNonStrokingColor(HEADER_BG);
            stream.addRect(MARGIN, y - height + 4, rightEdge - MARGIN, height);
            stream.fill();
            float baseline = y - height + 10;
            float savedY = y;
            y = baseline;
            for (int i = 0; i < labels.length; i++) {
                text(font, 9, cols[i] + 4, labels[i], BRAND);
            }
            y = savedY;
            y -= height;
        }

        float width(PDFont font, float size, String value) throws Exception {
            return font.getStringWidth(value) / 1000f * size;
        }

        float height(PDFont font, float size, String value, float maxWidth) throws Exception {
            return wrap(font, size, value, maxWidth).size() * (size + 2);
        }

        private java.util.List<String> wrap(PDFont font, float size, String value, float maxWidth)
                throws Exception {
            java.util.List<String> lines = new java.util.ArrayList<>();
            StringBuilder current = new StringBuilder();
            for (String word : value.split("\\s+")) {
                String candidate = current.isEmpty() ? word : current + " " + word;
                if (width(font, size, candidate) > maxWidth && !current.isEmpty()) {
                    lines.add(current.toString());
                    current = new StringBuilder(word);
                } else {
                    current = new StringBuilder(candidate);
                }
            }
            if (!current.isEmpty()) {
                lines.add(current.toString());
            }
            return lines.isEmpty() ? java.util.List.of("") : lines;
        }

        void close() throws Exception {
            stream.close();
        }
    }

    /** Maps common typography to characters supported by the standard fonts. */
    static String sanitize(String value) {
        if (value == null) {
            return "";
        }
        return value
                .replace('’', '\'')
                .replace('‘', '\'')
                .replace('“', '"')
                .replace('”', '"')
                .replace('–', '-')
                .replace('—', '-')
                .replace('•', '-')
                .replaceAll("[^\\x20-\\x7E\\xA0-\\xFF]", "?");
    }
}
