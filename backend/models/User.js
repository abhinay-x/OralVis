import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
      'Please enter a valid email'
    ]
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  role: {
    type: String,
    enum: ['patient', 'admin'],
    default: 'patient'
  },
  patientId: {
    type: String,
    sparse: true,
    unique: true,
    // Not explicitly required; it will be auto-generated in a pre('validate') hook for patients
  },
  avatar: {
    type: String,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date,
    default: null
  },
  resetPasswordToken: String,
  resetPasswordExpire: Date
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index for better query performance
userSchema.index({ email: 1 });
userSchema.index({ patientId: 1 });
userSchema.index({ role: 1 });

// Virtual for user's submissions
userSchema.virtual('submissions', {
  ref: 'Submission',
  localField: '_id',
  foreignField: 'createdBy'
});

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return next();

  try {
    // Hash password with cost of 12
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Pre-save middleware to generate patient ID
// Generate patient ID before validation so required validators pass
// Use a synchronous generator to avoid async timing issues during validation
userSchema.pre('validate', function(next) {
  if (this.role === 'patient' && !this.patientId) {
    // High-entropy unique ID: P + epoch ms + 4-digit random
    const rand = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    this.patientId = `P${Date.now()}${rand}`;
  }
  next();
});

// Ensure there is only one admin in the system
userSchema.pre('validate', async function(next) {
  try {
    // Only check for existing admin if this user is being set to admin role
    if (this.isModified('role') && this.role === 'admin') {
      const existingAdmin = await mongoose.model('User').findOne({ 
        role: 'admin', 
        _id: { $ne: this._id } 
      });
      if (existingAdmin) {
        return next(new Error('Only one admin account is allowed'));
      }
    }
    next();
  } catch (err) {
    // Log the error for debugging but don't block patient registration
    console.error('Admin validation error:', err);
    next();
  }
});

// Instance method to check password
userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Instance method to update last login
userSchema.methods.updateLastLogin = function() {
  this.lastLogin = new Date();
  return this.save({ validateBeforeSave: false });
};

// Static method to find user by email
userSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase() });
};

// Static method to find active users
userSchema.statics.findActive = function() {
  return this.find({ isActive: true });
};

// Static method to get user stats
userSchema.statics.getStats = async function() {
  const stats = await this.aggregate([
    {
      $group: {
        _id: '$role',
        count: { $sum: 1 }
      }
    }
  ]);

  const result = {
    total: 0,
    patients: 0,
    admins: 0
  };

  stats.forEach(stat => {
    result.total += stat.count;
    if (stat._id === 'patient') result.patients = stat.count;
    if (stat._id === 'admin') result.admins = stat.count;
  });

  return result;
};

// Transform output to remove sensitive data
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  delete user.resetPasswordToken;
  delete user.resetPasswordExpire;
  return user;
};

export default mongoose.model('User', userSchema);
