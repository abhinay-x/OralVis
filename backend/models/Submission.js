import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const submissionSchema = new mongoose.Schema({
  patientId: {
    type: String,
    required: [true, 'Patient ID is required'],
    trim: true
  },
  patientName: {
    type: String,
    required: [true, 'Patient name is required'],
    trim: true,
    maxlength: [100, 'Patient name cannot exceed 100 characters']
  },
  patientEmail: {
    type: String,
    required: [true, 'Patient email is required'],
    lowercase: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please enter a valid email'
    ]
  },
  note: {
    type: String,
    trim: true,
    maxlength: [500, 'Note cannot exceed 500 characters']
  },
  originalImageUrl: {
    type: String,
    required: [true, 'Original image is required']
  },
  originalImagePath: {
    type: String,
    required: [true, 'Original image path is required']
  },
  annotatedImageUrl: {
    type: String,
    default: null
  },
  annotatedImagePath: {
    type: String,
    default: null
  },
  annotationData: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
    validate: {
      validator: function(v) {
        if (v === null) return true;
        return typeof v === 'object';
      },
      message: 'Annotation data must be an object'
    }
  },
  reportUrl: {
    type: String,
    default: null
  },
  reportPath: {
    type: String,
    default: null
  },
  status: {
    type: String,
    enum: {
      values: ['uploaded', 'annotated', 'reported'],
      message: 'Status must be either uploaded, annotated, or reported'
    },
    default: 'uploaded'
  },
  uploadDate: {
    type: Date,
    default: Date.now
  },
  annotationDate: {
    type: Date,
    default: null
  },
  reportDate: {
    type: Date,
    default: null
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Created by user is required']
  },
  annotatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reportGeneratedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  // Medical findings and recommendations
  findings: {
    type: String,
    trim: true,
    maxlength: [1000, 'Findings cannot exceed 1000 characters']
  },
  recommendations: {
    type: String,
    trim: true,
    maxlength: [1000, 'Recommendations cannot exceed 1000 characters']
  },
  urgency: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  // File metadata
  fileMetadata: {
    originalName: String,
    mimeType: String,
    size: Number,
    dimensions: {
      width: Number,
      height: Number
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Enable pagination on the Submission model
submissionSchema.plugin(mongoosePaginate);

// Indexes for better query performance
submissionSchema.index({ patientId: 1 });
submissionSchema.index({ patientEmail: 1 });
submissionSchema.index({ status: 1 });
submissionSchema.index({ createdBy: 1 });
submissionSchema.index({ uploadDate: -1 });
submissionSchema.index({ status: 1, uploadDate: -1 });

// Virtual for formatted upload date
submissionSchema.virtual('formattedUploadDate').get(function() {
  return this.uploadDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
});

// Virtual for days since upload
submissionSchema.virtual('daysSinceUpload').get(function() {
  const now = new Date();
  const diffTime = Math.abs(now - this.uploadDate);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for status badge color
submissionSchema.virtual('statusColor').get(function() {
  const colors = {
    uploaded: 'blue',
    annotated: 'yellow',
    reported: 'green'
  };
  return colors[this.status] || 'gray';
});

// Pre-save middleware to update status dates
submissionSchema.pre('save', function(next) {
  if (this.isModified('status')) {
    const now = new Date();
    
    switch (this.status) {
      case 'annotated':
        if (!this.annotationDate) {
          this.annotationDate = now;
        }
        break;
      case 'reported':
        if (!this.reportDate) {
          this.reportDate = now;
        }
        break;
    }
  }
  next();
});

// Static method to get submissions by patient
submissionSchema.statics.findByPatient = function(patientId) {
  return this.find({ patientId }).sort({ uploadDate: -1 });
};

// Static method to get submissions by status
submissionSchema.statics.findByStatus = function(status) {
  return this.find({ status }).sort({ uploadDate: -1 });
};

// Static method to get pending submissions (uploaded but not annotated)
submissionSchema.statics.findPending = function() {
  return this.find({ status: 'uploaded' }).sort({ uploadDate: 1 });
};

// Static method to get submission statistics
submissionSchema.statics.getStats = async function() {
  const stats = await this.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 }
      }
    }
  ]);

  const result = {
    total: 0,
    uploaded: 0,
    annotated: 0,
    reported: 0
  };

  stats.forEach(stat => {
    result.total += stat.count;
    result[stat._id] = stat.count;
  });

  return result;
};

// Static method to get recent submissions
submissionSchema.statics.getRecent = function(limit = 10) {
  return this.find()
    .sort({ uploadDate: -1 })
    .limit(limit)
    .populate('createdBy', 'name email role')
    .populate('annotatedBy', 'name email')
    .populate('reportGeneratedBy', 'name email');
};

// Instance method to update status
submissionSchema.methods.updateStatus = function(newStatus, userId = null) {
  this.status = newStatus;
  
  if (newStatus === 'annotated' && userId) {
    this.annotatedBy = userId;
  } else if (newStatus === 'reported' && userId) {
    this.reportGeneratedBy = userId;
  }
  
  return this.save();
};

// Instance method to add annotation
submissionSchema.methods.addAnnotation = function(annotationData, userId) {
  this.annotationData = annotationData;
  this.status = 'annotated';
  this.annotatedBy = userId;
  this.annotationDate = new Date();
  
  return this.save();
};

export default mongoose.model('Submission', submissionSchema);
