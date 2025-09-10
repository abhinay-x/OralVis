import express from 'express';
import { body } from 'express-validator';
import {
  createSubmission,
  getSubmissions,
  getSubmission,
  annotateSubmission,
  generateReport,
  downloadReport,
  deleteSubmission,
  getSubmissionStats
} from '../controllers/submissionController.js';
import { protect, adminOnly, patientOnly } from '../middleware/auth.js';
import { uploadSingle, processImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

// Validation rules
const createSubmissionValidation = [
  body('patientName')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Patient name must be between 2 and 100 characters'),
  body('patientEmail')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid patient email'),
  body('patientId')
    .optional()
    .trim()
    .isLength({ min: 1, max: 20 })
    .withMessage('Patient ID must be between 1 and 20 characters'),
  body('note')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Note cannot exceed 500 characters')
];

const annotationValidation = [
  body('annotationData')
    .notEmpty()
    .withMessage('Annotation data is required'),
  body('findings')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Findings cannot exceed 1000 characters'),
  body('recommendations')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Recommendations cannot exceed 1000 characters'),
  body('urgency')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Urgency must be low, medium, high, or urgent')
];

// Routes accessible by both patients and admins
router.get('/', protect, getSubmissions);
router.get('/stats', protect, adminOnly, getSubmissionStats);
router.get('/:id', protect, getSubmission);
router.get('/:id/report', protect, downloadReport);

// Patient-only routes
router.post('/', protect, patientOnly, uploadSingle, processImage, createSubmissionValidation, validate, createSubmission);

// Admin-only routes
router.put('/:id/annotate', protect, adminOnly, annotationValidation, validate, annotateSubmission);
router.post('/:id/generate-pdf', protect, adminOnly, generateReport);
router.delete('/:id', protect, adminOnly, deleteSubmission);

export default router;
