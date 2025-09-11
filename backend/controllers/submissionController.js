import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import Submission from '../models/Submission.js';
import User from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { generatePDF } from '../utils/pdfGenerator.js';
import { analyzeImage } from '../utils/aiAnalyzer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// @desc    Create new submission
// @route   POST /api/submissions
// @access  Private/Patient
export const createSubmission = async (req, res, next) => {
  try {
    const { patientId, patientName, patientEmail, note } = req.body;

    if (!req.file) {
      return next(new AppError('Please upload an image', 400));
    }

    // Validate required fields
    if (!patientName || !patientEmail) {
      return next(new AppError('Patient name and email are required', 400));
    }

    // Use patient ID from user or provided patientId
    const finalPatientId = req.user.role === 'patient' ? req.user.patientId : patientId;

    if (!finalPatientId) {
      return next(new AppError('Patient ID is required', 400));
    }

    // Create image URL
    const imageUrl = `/uploads/images/${req.file.processedFilename || req.file.filename}`;
    const imagePath = req.file.processedPath || req.file.path;

    // Create submission
    const submission = await Submission.create({
      patientId: finalPatientId,
      patientName,
      patientEmail,
      note: note || '',
      originalImageUrl: imageUrl,
      originalImagePath: imagePath,
      createdBy: req.user._id,
      fileMetadata: {
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        dimensions: req.file.metadata
      }
    });

    // Populate creator info
    await submission.populate('createdBy', 'name email role');

    // Kick off AI analysis (non-blocking for initial response)
    (async () => {
      try {
        const analysis = await analyzeImage({
          imagePath,
          patientName,
          patientEmail,
          patientId: finalPatientId
        });

        submission.findings = analysis.findings;
        submission.recommendations = analysis.recommendations;
        submission.urgency = analysis.urgency || 'medium';
        submission.annotationData = analysis.annotationData;
        submission.status = 'annotated';
        submission.annotatedBy = null; // system/auto
        submission.annotationDate = new Date();
        await submission.save();
      } catch (aiErr) {
        console.error('AI analysis failed:', aiErr.message || aiErr);
      }
    })();

    res.status(201).json({
      success: true,
      message: 'Submission created successfully. Analysis in progress.',
      submission
    });
  } catch (error) {
    // Clean up uploaded file if submission creation fails
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkError) {
        console.error('Error deleting file:', unlinkError);
      }
    }
    next(error);
  }
};

// @desc    Get all submissions (Admin) or user's submissions (Patient)
// @route   GET /api/submissions
// @access  Private
export const getSubmissions = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 10, search } = req.query;

    let query = {};

    // If patient, only show their submissions
    if (req.user.role === 'patient') {
      query.createdBy = req.user._id;
    }

    // Filter by status
    if (status && ['uploaded', 'annotated', 'reported'].includes(status)) {
      query.status = status;
    }

    // Filter by urgency (optional)
    if (req.query.urgency && ['low', 'medium', 'high', 'urgent'].includes(req.query.urgency)) {
      query.urgency = req.query.urgency;
    }

    // Search functionality
    if (search) {
      query.$or = [
        { patientName: { $regex: search, $options: 'i' } },
        { patientId: { $regex: search, $options: 'i' } },
        { patientEmail: { $regex: search, $options: 'i' } }
      ];
    }

    console.log('Submissions query:', query);

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { uploadDate: -1 },
      populate: [
        { path: 'createdBy', select: 'name email role' },
        { path: 'annotatedBy', select: 'name email' },
        { path: 'reportGeneratedBy', select: 'name email' }
      ]
    };

    // Support both plugin-based and manual pagination
    let submissions;
    if (typeof Submission.paginate === 'function') {
      submissions = await Submission.paginate(query, options);
    } else {
      const pageNum = parseInt(page) || 1;
      const limitNum = parseInt(limit) || 10;

      const findQuery = Submission.find(query)
        .sort(options.sort)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum);

      // Apply populate manually when not using the plugin
      if (Array.isArray(options.populate)) {
        options.populate.forEach(pop => findQuery.populate(pop));
      }

      const [docs, totalDocs] = await Promise.all([
        findQuery,
        Submission.countDocuments(query)
      ]);

      const totalPages = Math.max(1, Math.ceil(totalDocs / limitNum));
      submissions = {
        docs,
        page: pageNum,
        totalPages,
        totalDocs,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      };
    }

    res.status(200).json({
      success: true,
      submissions: submissions.docs,
      pagination: {
        currentPage: submissions.page,
        totalPages: submissions.totalPages,
        totalDocs: submissions.totalDocs,
        hasNextPage: submissions.hasNextPage,
        hasPrevPage: submissions.hasPrevPage
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single submission
// @route   GET /api/submissions/:id
// @access  Private
export const getSubmission = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('annotatedBy', 'name email')
      .populate('reportGeneratedBy', 'name email');

    if (!submission) {
      return next(new AppError('Submission not found', 404));
    }

    // Check if patient can access this submission
    if (req.user.role === 'patient' && submission.createdBy._id.toString() !== req.user._id.toString()) {
      return next(new AppError('Not authorized to access this submission', 403));
    }

    res.status(200).json({
      success: true,
      submission
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update submission annotation
// @route   PUT /api/submissions/:id/annotate
// @access  Private/Admin
export const annotateSubmission = async (req, res, next) => {
  try {
    const { annotationData, findings, recommendations, urgency } = req.body;

    const submission = await Submission.findById(req.params.id);

    if (!submission) {
      return next(new AppError('Submission not found', 404));
    }

    if (submission.status === 'reported') {
      return next(new AppError('Cannot annotate a submission that already has a report', 400));
    }

    // Update submission with annotation data
    submission.annotationData = annotationData;
    submission.findings = findings;
    submission.recommendations = recommendations;
    submission.urgency = urgency || 'medium';
    submission.status = 'annotated';
    submission.annotatedBy = req.user._id;
    submission.annotationDate = new Date();

    await submission.save();

    // Populate related fields
    await submission.populate([
      { path: 'createdBy', select: 'name email role' },
      { path: 'annotatedBy', select: 'name email' }
    ]);

    res.status(200).json({
      success: true,
      message: 'Submission annotated successfully',
      submission
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate PDF report
// @route   POST /api/submissions/:id/generate-pdf
// @access  Private/Admin
export const generateReport = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('annotatedBy', 'name email');

    if (!submission) {
      return next(new AppError('Submission not found', 404));
    }

    if (submission.status !== 'annotated') {
      return next(new AppError('Submission must be annotated before generating report', 400));
    }

    // Generate PDF
    const pdfPath = await generatePDF(submission);
    const pdfUrl = `/uploads/reports/${path.basename(pdfPath)}`;

    // Update submission
    submission.reportUrl = pdfUrl;
    submission.reportPath = pdfPath;
    submission.status = 'reported';
    submission.reportGeneratedBy = req.user._id;
    submission.reportDate = new Date();

    await submission.save();

    res.status(200).json({
      success: true,
      message: 'PDF report generated successfully',
      reportUrl: pdfUrl,
      submission
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Download PDF report
// @route   GET /api/submissions/:id/report
// @access  Private
export const downloadReport = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id);

    if (!submission) {
      return next(new AppError('Submission not found', 404));
    }

    // Check if patient can access this report
    if (req.user.role === 'patient' && submission.createdBy.toString() !== req.user._id.toString()) {
      return next(new AppError('Not authorized to access this report', 403));
    }

    if (!submission.reportPath || !fs.existsSync(submission.reportPath)) {
      return next(new AppError('Report not found or not yet generated', 404));
    }

    const filename = `dental-report-${submission.patientId}-${Date.now()}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    const fileStream = fs.createReadStream(submission.reportPath);
    fileStream.pipe(res);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete submission
// @route   DELETE /api/submissions/:id
// @access  Private/Admin
export const deleteSubmission = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id);

    if (!submission) {
      return next(new AppError('Submission not found', 404));
    }

    // Delete associated files
    const filesToDelete = [
      submission.originalImagePath,
      submission.annotatedImagePath,
      submission.reportPath
    ].filter(Boolean);

    filesToDelete.forEach(filePath => {
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (error) {
          console.error(`Error deleting file ${filePath}:`, error);
        }
      }
    });

    await submission.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Submission deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get submission statistics
// @route   GET /api/submissions/stats
// @access  Private/Admin
export const getSubmissionStats = async (req, res, next) => {
  try {
    const stats = await Submission.getStats();
    
    // Get recent submissions
    const recentSubmissions = await Submission.getRecent(5);

    // Get submissions by urgency
    const urgencyStats = await Submission.aggregate([
      {
        $group: {
          _id: '$urgency',
          count: { $sum: 1 }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      stats: {
        ...stats,
        urgency: urgencyStats.reduce((acc, item) => {
          acc[item._id || 'medium'] = item.count;
          return acc;
        }, {}),
        recent: recentSubmissions
      }
    });
  } catch (error) {
    next(error);
  }
};
