import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { submissionsAPI } from '../../services/api';
import { 
  Search, 
  Filter, 
  Eye, 
  Calendar, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  FileText,
  User,
  Mail,
  ChevronRight
} from 'lucide-react';
import toast from 'react-hot-toast';

const AdminSubmissions = () => {
  // Resolve image/report URLs against backend host in production
  const rawBase = import.meta.env.VITE_API_BASE_URL || '/api';
  const backendBase = rawBase.replace(/\/?api$/, '');
  const resolveUrl = (u) => {
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    const path = u.startsWith('/') ? u : `/${u}`;
    return `${backendBase}${path}`;
  };
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [urgencyFilter, setUrgencyFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalDocs, setTotalDocs] = useState(0);

  useEffect(() => {
    fetchSubmissions();
  }, [currentPage, statusFilter, urgencyFilter]);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: 12,
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(urgencyFilter !== 'all' && { urgency: urgencyFilter })
      };

      const response = await submissionsAPI.getAll(params);
      setSubmissions(response.data.submissions);
      setTotalPages(response.data.pagination.totalPages);
      setTotalDocs(response.data.pagination.totalDocs);
    } catch (error) {
      console.error('Error fetching submissions:', error);
      toast.error('Failed to load submissions');
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'uploaded':
        return <Clock className="w-4 h-4 text-blue-600" />;
      case 'annotated':
        return <AlertCircle className="w-4 h-4 text-yellow-600" />;
      case 'reported':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      default:
        return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'uploaded':
        return 'Under Review';
      case 'annotated':
        return 'Annotated';
      case 'reported':
        return 'Report Ready';
      default:
        return 'Unknown';
    }
  };

  const getStatusBadge = (status) => {
    const baseClasses = "status-badge";
    switch (status) {
      case 'uploaded':
        return `${baseClasses} status-uploaded`;
      case 'annotated':
        return `${baseClasses} status-annotated`;
      case 'reported':
        return `${baseClasses} status-reported`;
      default:
        return `${baseClasses} bg-gray-100 text-gray-800`;
    }
  };

  const getUrgencyBadge = (urgency) => {
    const colors = {
      low: 'bg-green-100 text-green-800',
      medium: 'bg-yellow-100 text-yellow-800',
      high: 'bg-orange-100 text-orange-800',
      urgent: 'bg-red-100 text-red-800'
    };
    
    return `status-badge ${colors[urgency] || 'bg-gray-100 text-gray-800'}`;
  };

  const filteredSubmissions = submissions.filter(submission =>
    submission.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    submission.patientId.toLowerCase().includes(searchTerm.toLowerCase()) ||
    submission.patientEmail.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner w-8 h-8 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading submissions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            All Submissions
          </h1>
          <p className="text-gray-600">
            Manage and review all patient submissions ({totalDocs} total)
          </p>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card p-6 mb-8"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Search */}
            <div className="md:col-span-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search patients..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="input pl-10"
                />
              </div>
            </div>

            {/* Status Filter */}
            <div>
              <div className="relative">
                <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="input pl-10 appearance-none"
                >
                  <option value="all">All Status</option>
                  <option value="uploaded">Under Review</option>
                  <option value="annotated">Annotated</option>
                  <option value="reported">Report Ready</option>
                </select>
              </div>
            </div>

            {/* Urgency Filter */}
            <div>
              <select
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
                className="input appearance-none"
              >
                <option value="all">All Urgency</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
        </motion.div>

        {/* Submissions Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          {filteredSubmissions.length === 0 ? (
            <div className="card p-12 text-center">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {searchTerm ? 'No matching submissions' : 'No submissions found'}
              </h3>
              <p className="text-gray-600">
                {searchTerm 
                  ? 'Try adjusting your search criteria or filters'
                  : 'Submissions will appear here once patients start uploading images'
                }
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSubmissions.map((submission, index) => (
                <motion.div
                  key={submission._id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="card card-hover overflow-hidden"
                >
                  {/* Image */}
                  <div className="aspect-w-16 aspect-h-12 bg-gray-200">
                    <img
                      src={resolveUrl(submission.originalImageUrl)}
                      alt="Dental submission"
                      className="w-full h-48 object-cover"
                    />
                  </div>

                  {/* Content */}
                  <div className="p-6">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-1">
                          {submission.patientName}
                        </h3>
                        <div className="flex items-center space-x-2 text-sm text-gray-600">
                          <User className="w-4 h-4" />
                          <span>{submission.patientId}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end space-y-2">
                        <span className={getStatusBadge(submission.status)}>
                          {getStatusText(submission.status)}
                        </span>
                        {submission.urgency && (
                          <span className={getUrgencyBadge(submission.urgency)}>
                            {submission.urgency}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Patient Info */}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center space-x-2 text-sm text-gray-600">
                        <Mail className="w-4 h-4" />
                        <span className="truncate">{submission.patientEmail}</span>
                      </div>
                      <div className="flex items-center space-x-2 text-sm text-gray-600">
                        <Calendar className="w-4 h-4" />
                        <span>
                          {new Date(submission.uploadDate).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Note Preview */}
                    {submission.note && (
                      <div className="mb-4">
                        <p className="text-sm text-gray-700 line-clamp-2">
                          <strong>Note:</strong> {submission.note}
                        </p>
                      </div>
                    )}

                    {/* Progress */}
                    <div className="flex items-center space-x-2 mb-4">
                      {getStatusIcon(submission.status)}
                      <span className="text-sm font-medium text-gray-700">
                        {getStatusText(submission.status)}
                      </span>
                    </div>

                    {/* Action */}
                    <Link
                      to={`/admin/submissions/${submission._id}`}
                      className="w-full btn btn-primary flex items-center justify-center space-x-2"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Review & Annotate</span>
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-8 pt-6">
              <div className="text-sm text-gray-600">
                Showing page {currentPage} of {totalPages} ({totalDocs} total submissions)
              </div>
              
              <div className="flex space-x-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="btn btn-outline btn-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                
                {/* Page Numbers */}
                <div className="flex space-x-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNumber;
                    if (totalPages <= 5) {
                      pageNumber = i + 1;
                    } else if (currentPage <= 3) {
                      pageNumber = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNumber = totalPages - 4 + i;
                    } else {
                      pageNumber = currentPage - 2 + i;
                    }

                    return (
                      <button
                        key={pageNumber}
                        onClick={() => setCurrentPage(pageNumber)}
                        className={`btn btn-sm ${
                          currentPage === pageNumber
                            ? 'btn-primary'
                            : 'btn-outline'
                        }`}
                      >
                        {pageNumber}
                      </button>
                    );
                  })}
                </div>
                
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="btn btn-outline btn-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default AdminSubmissions;
