import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const generatePDF = async (submission) => {
  return new Promise((resolve, reject) => {
    try {
      // Create PDF document
      const doc = new PDFDocument({ 
        size: 'A4',
        margin: 50,
        info: {
          Title: `Oral Health Screening Report - ${submission.patientId}`,
          Author: 'OralVis Healthcare',
          Subject: 'Dental Screening Report',
          Creator: 'OralVis Healthcare System'
        }
      });

      // Generate filename
      const filename = `report-${submission.patientId}-${Date.now()}.pdf`;
      const reportsDir = path.join(__dirname, '../uploads/reports');
      
      // Ensure reports directory exists
      if (!fs.existsSync(reportsDir)) {
        fs.mkdirSync(reportsDir, { recursive: true });
      }

      const filepath = path.join(reportsDir, filename);
      const stream = fs.createWriteStream(filepath);
      doc.pipe(stream);

      // Header
      doc.fontSize(24)
         .fillColor('#0066CC')
         .text('ORAL HEALTH SCREENING REPORT', { align: 'center' });

      doc.moveDown(0.5);
      
      // Add horizontal line
      doc.strokeColor('#0066CC')
         .lineWidth(2)
         .moveTo(50, doc.y)
         .lineTo(545, doc.y)
         .stroke();

      doc.moveDown(1);

      // Patient Information Section
      doc.fontSize(16)
         .fillColor('#333333')
         .text('PATIENT INFORMATION', { underline: true });

      doc.moveDown(0.5);

      const patientInfo = [
        ['Patient Name:', submission.patientName],
        ['Patient ID:', submission.patientId],
        ['Email:', submission.patientEmail],
        ['Upload Date:', new Date(submission.uploadDate).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })],
        ['Report Date:', new Date().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })]
      ];

      doc.fontSize(12);
      patientInfo.forEach(([label, value]) => {
        doc.fillColor('#666666')
           .text(label, 50, doc.y, { width: 120, continued: true })
           .fillColor('#333333')
           .text(value, { width: 400 });
        doc.moveDown(0.3);
      });

      doc.moveDown(1);

      // Images Section
      doc.fontSize(16)
         .fillColor('#333333')
         .text('DENTAL IMAGES', { underline: true });

      doc.moveDown(0.5);

      // Original Image
      if (submission.originalImagePath && fs.existsSync(submission.originalImagePath)) {
        doc.fontSize(14)
           .fillColor('#666666')
           .text('Original Image:');
        
        doc.moveDown(0.3);
        
        try {
          doc.image(submission.originalImagePath, {
            fit: [250, 200],
            align: 'left'
          });
        } catch (imageError) {
          doc.fontSize(12)
             .fillColor('#CC0000')
             .text('Error loading original image');
        }
      }

      // Annotated Image (if available)
      if (submission.annotatedImagePath && fs.existsSync(submission.annotatedImagePath)) {
        doc.moveDown(1);
        
        doc.fontSize(14)
           .fillColor('#666666')
           .text('Annotated Image:');
        
        doc.moveDown(0.3);
        
        try {
          doc.image(submission.annotatedImagePath, {
            fit: [250, 200],
            align: 'left'
          });
        } catch (imageError) {
          doc.fontSize(12)
             .fillColor('#CC0000')
             .text('Error loading annotated image');
        }
      }

      doc.moveDown(2);

      // Clinical Findings Section
      if (submission.findings) {
        doc.fontSize(16)
           .fillColor('#333333')
           .text('CLINICAL FINDINGS', { underline: true });

        doc.moveDown(0.5);

        doc.fontSize(12)
           .fillColor('#333333')
           .text(submission.findings, {
             width: 495,
             align: 'justify'
           });

        doc.moveDown(1);
      }

      // Treatment Recommendations Section
      if (submission.recommendations) {
        doc.fontSize(16)
           .fillColor('#333333')
           .text('TREATMENT RECOMMENDATIONS', { underline: true });

        doc.moveDown(0.5);

        doc.fontSize(12)
           .fillColor('#333333')
           .text(submission.recommendations, {
             width: 495,
             align: 'justify'
           });

        doc.moveDown(1);
      }

      // Urgency Level
      if (submission.urgency) {
        const urgencyColors = {
          low: '#10B981',
          medium: '#F59E0B',
          high: '#EF4444',
          urgent: '#DC2626'
        };

        doc.fontSize(14)
           .fillColor('#333333')
           .text('Priority Level: ', { continued: true })
           .fillColor(urgencyColors[submission.urgency] || '#666666')
           .text(submission.urgency.toUpperCase());

        doc.moveDown(1);
      }

      // Notes Section
      if (submission.note) {
        doc.fontSize(16)
           .fillColor('#333333')
           .text('ADDITIONAL NOTES', { underline: true });

        doc.moveDown(0.5);

        doc.fontSize(12)
           .fillColor('#333333')
           .text(submission.note, {
             width: 495,
             align: 'justify'
           });

        doc.moveDown(1);
      }

      // Footer
      doc.moveDown(2);
      
      // Add horizontal line
      doc.strokeColor('#CCCCCC')
         .lineWidth(1)
         .moveTo(50, doc.y)
         .lineTo(545, doc.y)
         .stroke();

      doc.moveDown(0.5);

      doc.fontSize(10)
         .fillColor('#666666')
         .text('This report was generated by OralVis Healthcare System', { align: 'center' });

      doc.text(`Report ID: ${submission._id}`, { align: 'center' });
      
      if (submission.annotatedBy) {
        doc.text(`Reviewed by: Dr. ${submission.annotatedBy.name}`, { align: 'center' });
      }

      doc.moveDown(0.3);

      doc.fontSize(8)
         .fillColor('#999999')
         .text('This is a computer-generated report. Please consult with a qualified dental professional for proper diagnosis and treatment.', {
           align: 'center',
           width: 495
         });

      // Finalize PDF
      doc.end();

      stream.on('finish', () => {
        resolve(filepath);
      });

      stream.on('error', (error) => {
        reject(error);
      });

    } catch (error) {
      reject(error);
    }
  });
};
