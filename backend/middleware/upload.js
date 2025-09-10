import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import sharp from 'sharp';
import { AppError } from './errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure upload directories exist
const uploadDir = path.join(__dirname, '../uploads');
const imagesDir = path.join(uploadDir, 'images');
const reportsDir = path.join(uploadDir, 'reports');

[uploadDir, imagesDir, reportsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, imagesDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `dental-image-${uniqueSuffix}${ext}`);
  }
});

// File filter function
const fileFilter = (req, file, cb) => {
  // Check file type
  const allowedTypes = /jpeg|jpg|png|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new AppError('Only image files (JPEG, JPG, PNG, WebP) are allowed', 400));
  }
};

// Multer configuration
const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB default
    files: 1
  },
  fileFilter: fileFilter
});

// Image processing middleware
export const processImage = async (req, res, next) => {
  if (!req.file) {
    return next();
  }

  try {
    const inputPath = req.file.path;
    const outputPath = path.join(imagesDir, `processed-${req.file.filename}`);

    // Get image metadata
    const metadata = await sharp(inputPath).metadata();

    // Process image: resize if too large, optimize quality
    await sharp(inputPath)
      .resize(2048, 2048, {
        fit: 'inside',
        withoutEnlargement: true
      })
      .jpeg({
        quality: 85,
        progressive: true
      })
      .toFile(outputPath);

    // Update file info
    req.file.processedPath = outputPath;
    req.file.processedFilename = `processed-${req.file.filename}`;
    req.file.metadata = {
      width: metadata.width,
      height: metadata.height,
      format: metadata.format,
      size: metadata.size
    };

    // Remove original file
    fs.unlinkSync(inputPath);

    next();
  } catch (error) {
    console.error('Image processing error:', error);
    next(new AppError('Error processing image', 500));
  }
};

// Single file upload middleware
export const uploadSingle = upload.single('image');

// Multiple files upload middleware (for future use)
export const uploadMultiple = upload.array('images', 5);

export default upload;
