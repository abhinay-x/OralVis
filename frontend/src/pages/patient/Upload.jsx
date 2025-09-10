import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { useAuth } from '../../context/AuthContext';
import { submissionsAPI } from '../../services/api';
import { 
  Upload as UploadIcon, 
  Image, 
  X, 
  Check, 
  AlertCircle,
  FileImage,
  ArrowRight
} from 'lucide-react';
import toast from 'react-hot-toast';

const Upload = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    patientName: user?.name || '',
    patientEmail: user?.email || '',
    note: ''
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});

  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    if (rejectedFiles.length > 0) {
      const error = rejectedFiles[0].errors[0];
      if (error.code === 'file-too-large') {
        toast.error('File size must be less than 10MB');
      } else if (error.code === 'file-invalid-type') {
        toast.error('Only JPEG, PNG, and WebP images are allowed');
      }
      return;
    }

    const file = acceptedFiles[0];
    if (file) {
      setSelectedFile(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreview(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp']
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: false
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.patientName.trim()) {
      newErrors.patientName = 'Patient name is required';
    }

    if (!formData.patientEmail.trim()) {
      newErrors.patientEmail = 'Patient email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.patientEmail)) {
      newErrors.patientEmail = 'Please enter a valid email';
    }

    if (!selectedFile) {
      newErrors.file = 'Please select an image to upload';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    try {
      setUploading(true);

      const submitData = new FormData();
      submitData.append('image', selectedFile);
      submitData.append('patientName', formData.patientName);
      submitData.append('patientEmail', formData.patientEmail);
      submitData.append('note', formData.note);

      await submissionsAPI.create(submitData);

      toast.success('Image uploaded successfully!');
      navigate('/dashboard');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error.response?.data?.message || 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    setPreview(null);
    if (errors.file) {
      setErrors(prev => ({
        ...prev,
        file: ''
      }));
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Upload Dental Image
          </h1>
          <p className="text-gray-600">
            Submit your dental image for professional analysis and reporting
          </p>
        </motion.div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Patient Information */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="card p-6"
          >
            <h2 className="text-xl font-semibold text-gray-900 mb-6">
              Patient Information
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="patientName" className="block text-sm font-medium text-gray-700 mb-2">
                  Patient Name *
                </label>
                <input
                  type="text"
                  id="patientName"
                  name="patientName"
                  value={formData.patientName}
                  onChange={handleInputChange}
                  className={`input ${errors.patientName ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`}
                  placeholder="Enter patient name"
                />
                {errors.patientName && (
                  <p className="mt-1 text-sm text-red-600">{errors.patientName}</p>
                )}
              </div>

              <div>
                <label htmlFor="patientEmail" className="block text-sm font-medium text-gray-700 mb-2">
                  Patient Email *
                </label>
                <input
                  type="email"
                  id="patientEmail"
                  name="patientEmail"
                  value={formData.patientEmail}
                  onChange={handleInputChange}
                  className={`input ${errors.patientEmail ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`}
                  placeholder="Enter patient email"
                />
                {errors.patientEmail && (
                  <p className="mt-1 text-sm text-red-600">{errors.patientEmail}</p>
                )}
              </div>
            </div>

            <div className="mt-6">
              <label htmlFor="note" className="block text-sm font-medium text-gray-700 mb-2">
                Additional Notes
              </label>
              <textarea
                id="note"
                name="note"
                rows={3}
                value={formData.note}
                onChange={handleInputChange}
                className="input resize-none"
                placeholder="Any additional information about the dental condition or symptoms..."
              />
            </div>
          </motion.div>

          {/* Image Upload */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="card p-6"
          >
            <h2 className="text-xl font-semibold text-gray-900 mb-6">
              Dental Image Upload
            </h2>

            {!selectedFile ? (
              <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                  isDragActive
                    ? 'border-primary-400 bg-primary-50'
                    : errors.file
                    ? 'border-red-300 bg-red-50'
                    : 'border-gray-300 hover:border-gray-400'
                }`}
              >
                <input {...getInputProps()} />
                
                <div className="space-y-4">
                  <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center ${
                    isDragActive ? 'bg-primary-100' : 'bg-gray-100'
                  }`}>
                    <UploadIcon className={`w-8 h-8 ${
                      isDragActive ? 'text-primary-600' : 'text-gray-600'
                    }`} />
                  </div>
                  
                  <div>
                    <p className="text-lg font-medium text-gray-900">
                      {isDragActive ? 'Drop your image here' : 'Upload dental image'}
                    </p>
                    <p className="text-gray-600 mt-1">
                      Drag and drop your image, or click to browse
                    </p>
                  </div>
                  
                  <div className="text-sm text-gray-500">
                    <p>Supported formats: JPEG, PNG, WebP</p>
                    <p>Maximum size: 10MB</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <img
                    src={preview}
                    alt="Preview"
                    className="w-full max-w-md mx-auto rounded-lg shadow-md"
                  />
                  <button
                    type="button"
                    onClick={removeFile}
                    className="absolute top-2 right-2 w-8 h-8 bg-red-600 text-white rounded-full flex items-center justify-center hover:bg-red-700 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="flex items-center justify-center space-x-2 text-green-600">
                  <Check className="w-5 h-5" />
                  <span className="font-medium">Image selected: {selectedFile.name}</span>
                </div>
                
                <div className="text-center">
                  <button
                    type="button"
                    onClick={removeFile}
                    className="text-sm text-gray-600 hover:text-gray-800"
                  >
                    Choose different image
                  </button>
                </div>
              </div>
            )}

            {errors.file && (
              <div className="mt-4 flex items-center space-x-2 text-red-600">
                <AlertCircle className="w-4 h-4" />
                <p className="text-sm">{errors.file}</p>
              </div>
            )}
          </motion.div>

          {/* Guidelines */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="card p-6 bg-blue-50 border-blue-200"
          >
            <div className="flex items-start space-x-3">
              <FileImage className="w-6 h-6 text-blue-600 mt-1" />
              <div>
                <h3 className="font-semibold text-blue-900 mb-2">
                  Image Quality Guidelines
                </h3>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• Ensure good lighting and clear focus</li>
                  <li>• Capture the area of concern clearly</li>
                  <li>• Avoid blurry or dark images</li>
                  <li>• Include relevant dental structures</li>
                  <li>• Remove any personal identifying information from the image</li>
                </ul>
              </div>
            </div>
          </motion.div>

          {/* Submit Button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="flex justify-end space-x-4"
          >
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            
            <button
              type="submit"
              disabled={uploading}
              className="btn btn-primary flex items-center space-x-2"
            >
              {uploading ? (
                <>
                  <div className="loading-spinner w-4 h-4" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <span>Submit for Analysis</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </motion.div>
        </form>
      </div>
    </div>
  );
};

export default Upload;
