import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { adminAPI } from '../../services/api';
import { ArrowLeft, User, Mail, Calendar, FileText, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

const UserDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const { data } = await adminAPI.getUserById(id);
        setUser(data.user);
        setSubmissions(data.submissions || []);
        setError(null);
      } catch (err) {
        const message = err.response?.data?.message || 'Failed to load user';
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner w-8 h-8 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading user...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600">{error}</p>
          <button onClick={() => navigate('/admin/users')} className="btn btn-outline mt-4">Back to Users</button>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <button onClick={() => navigate('/admin/users')} className="flex items-center text-sm text-gray-600 hover:text-gray-900 mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Users
        </button>

        {/* User Header */}
        <div className="card p-6 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-semibold text-lg">
                {user.name?.[0]?.toUpperCase() || 'U'}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{user.name}</h1>
                <div className="flex items-center space-x-3 text-sm text-gray-600">
                  <span className="capitalize">{user.role}</span>
                  {user.isActive ? (
                    <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-800">Active</span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800">Inactive</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 text-sm text-gray-700">
            <div className="flex items-center space-x-2">
              <Mail className="w-4 h-4" />
              <span>{user.email}</span>
            </div>
            {user.patientId && (
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4" />
                <span>Patient ID: {user.patientId}</span>
              </div>
            )}
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4" />
              <span>Joined {new Date(user.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        </div>

        {/* Submissions */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Submissions</h2>
            <Link to="/admin/submissions" className="text-primary-600 hover:text-primary-700 text-sm font-medium">All Submissions</Link>
          </div>

          {submissions.length === 0 ? (
            <div className="text-center py-8 text-gray-600">No submissions for this user</div>
          ) : (
            <div className="space-y-4">
              {submissions.map((s) => (
                <div key={s._id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex items-center space-x-4">
                    <img src={s.originalImageUrl} alt="Submission" className="w-12 h-12 object-cover rounded-lg" />
                    <div>
                      <div className="flex items-center space-x-2">
                        <h3 className="font-medium text-gray-900">{s.patientName}</h3>
                        <span className="status-badge">{s.status}</span>
                      </div>
                      <div className="text-xs text-gray-500 flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>{new Date(s.uploadDate).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  <Link to={`/admin/submissions/${s._id}`} className="btn btn-outline btn-sm inline-flex items-center space-x-1">
                    <Eye className="w-4 h-4" />
                    <span>View</span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UserDetail;
