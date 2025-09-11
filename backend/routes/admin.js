import express from 'express';
import { protect, adminOnly } from '../middleware/auth.js';
import { getSubmissionStats } from '../controllers/submissionController.js';
import { getUserStats } from '../controllers/authController.js';
import Submission from '../models/Submission.js';
import User from '../models/User.js';

const router = express.Router();

// All routes require admin authentication
router.use(protect);
router.use(adminOnly);

// @desc    Get admin dashboard data
// @route   GET /api/admin/dashboard
// @access  Private/Admin
router.get('/dashboard', async (req, res, next) => {
  try {
    // Get submission stats
    const submissionStats = await Submission.getStats();
    
    // Get user stats
    const userStats = await User.getStats();
    
    // Get recent submissions
    const recentSubmissions = await Submission.find()
      .sort({ uploadDate: -1 })
      .limit(5)
      .populate('createdBy', 'name email role')
      .populate('annotatedBy', 'name email');

    // Get pending submissions (uploaded but not annotated)
    const pendingSubmissions = await Submission.countDocuments({ status: 'uploaded' });

    // Get submissions by urgency
    const urgencyStats = await Submission.aggregate([
      {
        $group: {
          _id: '$urgency',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get monthly submission trends
    const monthlyTrends = await Submission.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$uploadDate' },
            month: { $month: '$uploadDate' }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': -1, '_id.month': -1 }
      },
      {
        $limit: 12
      }
    ]);

    res.status(200).json({
      success: true,
      dashboard: {
        submissions: submissionStats,
        users: userStats,
        pending: pendingSubmissions,
        recent: recentSubmissions,
        urgency: urgencyStats.reduce((acc, item) => {
          acc[item._id || 'medium'] = item.count;
          return acc;
        }, {}),
        trends: monthlyTrends
      }
    });
  } catch (error) {
    next(error);
  }
});

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
router.get('/users', async (req, res, next) => {
  try {
    const { page = 1, limit = 10, role, search } = req.query;

    let query = {};

    // Filter by role
    if (role && ['patient', 'admin'].includes(role)) {
      query.role = role;
    }

    // Search functionality
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { patientId: { $regex: search, $options: 'i' } }
      ];
    }

    console.log('Users query:', query);

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean(); // Use lean() for better performance

    const total = await User.countDocuments(query);

    console.log(`Found ${users.length} users out of ${total} total`);

    res.status(200).json({
      success: true,
      users,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalUsers: total,
        hasNextPage: page < Math.ceil(total / limit),
        hasPrevPage: page > 1
      }
    });
  } catch (error) {
    console.error('Users endpoint error:', error);
    next(error);
  }
});

// @desc    Get user details
// @route   GET /api/admin/users/:id
// @access  Private/Admin
router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get user's submissions if patient
    let submissions = [];
    if (user.role === 'patient') {
      submissions = await Submission.find({ createdBy: user._id })
        .sort({ uploadDate: -1 })
        .populate('annotatedBy', 'name email');
    }

    res.status(200).json({
      success: true,
      user,
      submissions
    });
  } catch (error) {
    next(error);
  }
});

// @desc    Update user status
// @route   PUT /api/admin/users/:id/status
// @access  Private/Admin
router.put('/users/:id/status', async (req, res, next) => {
  try {
    const { isActive } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      user
    });
  } catch (error) {
    next(error);
  }
});

export default router;
