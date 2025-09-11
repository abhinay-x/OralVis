import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { submissionsAPI } from '../../services/api';
import { ArrowLeft, Calendar, Clock, CheckCircle, AlertCircle, Download, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

const SubmissionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Resolve relative URLs (e.g., /uploads/...) against backend base
  const rawBase = import.meta.env.VITE_API_BASE_URL || '/api';
  const backendBase = rawBase.replace(/\/?api$/, '');
  const resolveUrl = (u) => {
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    const path = u.startsWith('/') ? u : `/${u}`;
    return `${backendBase}${path}`;
  };

  useEffect(() => {
    const fetch = async () => {
      try {
        setLoading(true);
        const { data } = await submissionsAPI.getById(id);
        setSubmission(data.submission);
        setError(null);
      } catch (err) {
        const message = err.response?.data?.message || 'Failed to load submission';
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [id]);

  const handleDownloadReport = async () => {
    try {
      const response = await submissionsAPI.downloadReport(id);
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dental-report-${id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Report downloaded successfully');
    } catch (err) {
      const message = err.response?.data?.message || 'Failed to download report';
      toast.error(message);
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

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner w-8 h-8 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading submission...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600">{error}</p>
          <button onClick={() => navigate(-1)} className="btn btn-outline mt-4">Go Back</button>
        </div>
      </div>
    );
  }

  if (!submission) return null;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <button onClick={() => navigate('/submissions')} className="flex items-center text-sm text-gray-600 hover:text-gray-900 mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Submissions
        </button>

        <div className="card p-6">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Image */}
            <div className="md:w-1/2">
              <img
                src={resolveUrl(submission.originalImageUrl)}
                alt="Dental submission"
                className="w-full rounded-lg border border-gray-200"
              />
            </div>

            {/* Details */}
            <div className="md:w-1/2 space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{submission.patientName}</h1>
                <div className="mt-2 flex items-center space-x-3">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-800">
                    <FileText className="w-3 h-3 mr-1" /> ID: {submission.patientId}
                  </span>
                  <span className="inline-flex items-center space-x-2 text-sm text-gray-700">
                    {getStatusIcon(submission.status)}
                    <span>{getStatusText(submission.status)}</span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-gray-700">
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4" />
                  <span>
                    Uploaded: {new Date(submission.uploadDate).toLocaleString()}
                  </span>
                </div>
                {submission.reportDate && (
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span>
                      Report: {new Date(submission.reportDate).toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              {submission.note && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-700">
                    <strong>Note:</strong> {submission.note}
                  </p>
                </div>
              )}

              {submission.status === 'reported' && (
                <button onClick={handleDownloadReport} className="btn btn-primary inline-flex items-center space-x-2">
                  <Download className="w-4 h-4" />
                  <span>Download Report</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubmissionDetail;
