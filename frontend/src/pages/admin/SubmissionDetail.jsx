import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { fabric } from 'fabric';
import { submissionsAPI } from '../../services/api';
import { 
  ArrowLeft, 
  Save, 
  Download, 
  Trash2, 
  Square, 
  Circle, 
  ArrowRight, 
  Edit3,
  FileText,
  User,
  Mail,
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle,
  Palette,
  RotateCcw,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import toast from 'react-hot-toast';

const SubmissionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const fabricCanvasRef = useRef(null);
  
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activetool, setActiveTool] = useState('select');
  const [strokeColor, setStrokeColor] = useState('#ff0000');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [findings, setFindings] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [urgency, setUrgency] = useState('medium');
  const [annotations, setAnnotations] = useState([]);

  useEffect(() => {
    fetchSubmission();
  }, [id]);

  useEffect(() => {
    if (submission && canvasRef.current) {
      initializeFabricCanvas();
    }
    
    return () => {
      if (fabricCanvasRef.current) {
        fabricCanvasRef.current.dispose();
      }
    };
  }, [submission]);

  const fetchSubmission = async () => {
    try {
      setLoading(true);
      const response = await submissionsAPI.getById(id);
      const submissionData = response.data;
      
      setSubmission(submissionData);
      setFindings(submissionData.findings || '');
      setRecommendations(submissionData.recommendations || '');
      setUrgency(submissionData.urgency || 'medium');
      setAnnotations(submissionData.annotations || []);
    } catch (error) {
      console.error('Error fetching submission:', error);
      toast.error('Failed to load submission');
      navigate('/admin/submissions');
    } finally {
      setLoading(false);
    }
  };

  const initializeFabricCanvas = () => {
    if (fabricCanvasRef.current) {
      fabricCanvasRef.current.dispose();
    }

    const canvas = new fabric.Canvas(canvasRef.current, {
      width: 800,
      height: 600,
      backgroundColor: 'white'
    });

    fabricCanvasRef.current = canvas;

    // Load the image
    fabric.Image.fromURL(submission.originalImageUrl, (img) => {
      // Scale image to fit canvas
      const canvasWidth = canvas.getWidth();
      const canvasHeight = canvas.getHeight();
      const imgWidth = img.width;
      const imgHeight = img.height;
      
      const scaleX = canvasWidth / imgWidth;
      const scaleY = canvasHeight / imgHeight;
      const scale = Math.min(scaleX, scaleY);
      
      img.scale(scale);
      img.set({
        left: (canvasWidth - img.width * scale) / 2,
        top: (canvasHeight - img.height * scale) / 2,
        selectable: false,
        evented: false
      });
      
      canvas.setBackgroundImage(img, canvas.renderAll.bind(canvas));
      
      // Load existing annotations
      if (annotations && annotations.length > 0) {
        loadAnnotations(canvas);
      }
    });

    // Set up drawing mode
    canvas.isDrawingMode = false;
    canvas.freeDrawingBrush.width = strokeWidth;
    canvas.freeDrawingBrush.color = strokeColor;

    // Handle object modifications
    canvas.on('object:modified', () => {
      saveCanvasState();
    });

    canvas.on('path:created', () => {
      saveCanvasState();
    });
  };

  const loadAnnotations = (canvas) => {
    annotations.forEach(annotation => {
      if (annotation.type === 'rectangle') {
        const rect = new fabric.Rect({
          left: annotation.left,
          top: annotation.top,
          width: annotation.width,
          height: annotation.height,
          fill: 'transparent',
          stroke: annotation.stroke,
          strokeWidth: annotation.strokeWidth
        });
        canvas.add(rect);
      } else if (annotation.type === 'circle') {
        const circle = new fabric.Circle({
          left: annotation.left,
          top: annotation.top,
          radius: annotation.radius,
          fill: 'transparent',
          stroke: annotation.stroke,
          strokeWidth: annotation.strokeWidth
        });
        canvas.add(circle);
      } else if (annotation.type === 'arrow') {
        const line = new fabric.Line([
          annotation.x1, annotation.y1, annotation.x2, annotation.y2
        ], {
          stroke: annotation.stroke,
          strokeWidth: annotation.strokeWidth,
          selectable: true
        });
        canvas.add(line);
      }
    });
    canvas.renderAll();
  };

  const saveCanvasState = () => {
    if (fabricCanvasRef.current) {
      const canvasData = fabricCanvasRef.current.toJSON();
      setAnnotations(canvasData.objects || []);
    }
  };

  const setDrawingTool = (tool) => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    setActiveTool(tool);

    switch (tool) {
      case 'select':
        canvas.isDrawingMode = false;
        canvas.selection = true;
        break;
      case 'freehand':
        canvas.isDrawingMode = true;
        canvas.selection = false;
        canvas.freeDrawingBrush.width = strokeWidth;
        canvas.freeDrawingBrush.color = strokeColor;
        break;
      case 'rectangle':
      case 'circle':
      case 'arrow':
        canvas.isDrawingMode = false;
        canvas.selection = false;
        setupShapeDrawing(tool);
        break;
      default:
        break;
    }
  };

  const setupShapeDrawing = (shapeType) => {
    const canvas = fabricCanvasRef.current;
    let isDown = false;
    let origX, origY;
    let shape;

    const onMouseDown = (o) => {
      if (activetool !== shapeType) return;
      
      isDown = true;
      const pointer = canvas.getPointer(o.e);
      origX = pointer.x;
      origY = pointer.y;

      if (shapeType === 'rectangle') {
        shape = new fabric.Rect({
          left: origX,
          top: origY,
          width: 0,
          height: 0,
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: strokeWidth
        });
      } else if (shapeType === 'circle') {
        shape = new fabric.Circle({
          left: origX,
          top: origY,
          radius: 0,
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: strokeWidth
        });
      } else if (shapeType === 'arrow') {
        shape = new fabric.Line([origX, origY, origX, origY], {
          stroke: strokeColor,
          strokeWidth: strokeWidth,
          selectable: true
        });
      }

      canvas.add(shape);
    };

    const onMouseMove = (o) => {
      if (!isDown || activeTool !== shapeType) return;
      
      const pointer = canvas.getPointer(o.e);

      if (shapeType === 'rectangle') {
        const width = Math.abs(pointer.x - origX);
        const height = Math.abs(pointer.y - origY);
        shape.set({
          width: width,
          height: height,
          left: Math.min(origX, pointer.x),
          top: Math.min(origY, pointer.y)
        });
      } else if (shapeType === 'circle') {
        const radius = Math.abs(pointer.x - origX) / 2;
        shape.set({
          radius: radius,
          left: Math.min(origX, pointer.x),
          top: Math.min(origY, pointer.y)
        });
      } else if (shapeType === 'arrow') {
        shape.set({
          x2: pointer.x,
          y2: pointer.y
        });
      }

      canvas.renderAll();
    };

    const onMouseUp = () => {
      if (activeTool !== shapeType) return;
      
      isDown = false;
      saveCanvasState();
      
      // Remove event listeners
      canvas.off('mouse:down', onMouseDown);
      canvas.off('mouse:move', onMouseMove);
      canvas.off('mouse:up', onMouseUp);
    };

    canvas.on('mouse:down', onMouseDown);
    canvas.on('mouse:move', onMouseMove);
    canvas.on('mouse:up', onMouseUp);
  };

  const clearCanvas = () => {
    if (fabricCanvasRef.current) {
      fabricCanvasRef.current.clear();
      initializeFabricCanvas();
      setAnnotations([]);
    }
  };

  const zoomIn = () => {
    const canvas = fabricCanvasRef.current;
    if (canvas) {
      const zoom = canvas.getZoom();
      canvas.setZoom(Math.min(zoom * 1.1, 3));
    }
  };

  const zoomOut = () => {
    const canvas = fabricCanvasRef.current;
    if (canvas) {
      const zoom = canvas.getZoom();
      canvas.setZoom(Math.max(zoom * 0.9, 0.1));
    }
  };

  const saveAnnotations = async () => {
    try {
      setSaving(true);
      
      // Get canvas as image data
      const canvas = fabricCanvasRef.current;
      const annotatedImageData = canvas.toDataURL('image/png');
      
      const annotationData = {
        findings,
        recommendations,
        urgency,
        annotations,
        annotatedImageData
      };

      await submissionsAPI.annotate(id, annotationData);
      
      toast.success('Annotations saved successfully');
      
      // Refresh submission data
      await fetchSubmission();
    } catch (error) {
      console.error('Error saving annotations:', error);
      toast.error('Failed to save annotations');
    } finally {
      setSaving(false);
    }
  };

  const generateReport = async () => {
    try {
      const response = await submissionsAPI.generateReport(id);
      toast.success('Report generated successfully');
      
      // Refresh submission data to show updated status
      await fetchSubmission();
    } catch (error) {
      console.error('Error generating report:', error);
      toast.error('Failed to generate report');
    }
  };

  const downloadReport = async () => {
    try {
      const response = await submissionsAPI.downloadReport(id);
      
      // Create blob and download
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `report-${submission.patientName}-${submission.patientId}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast.success('Report downloaded successfully');
    } catch (error) {
      console.error('Error downloading report:', error);
      toast.error('Failed to download report');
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

  if (!submission) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Submission Not Found</h2>
          <p className="text-gray-600 mb-4">The requested submission could not be found.</p>
          <button
            onClick={() => navigate('/admin/submissions')}
            className="btn btn-primary"
          >
            Back to Submissions
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/admin/submissions')}
                className="btn btn-outline btn-sm"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Submissions
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  {submission.patientName}
                </h1>
                <p className="text-gray-600">Patient ID: {submission.patientId}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              {submission.status === 'reported' && (
                <button
                  onClick={downloadReport}
                  className="btn btn-outline"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Report
                </button>
              )}
              
              <button
                onClick={saveAnnotations}
                disabled={saving}
                className="btn btn-primary"
              >
                {saving ? (
                  <>
                    <div className="loading-spinner w-4 h-4 mr-2"></div>
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Annotations
                  </>
                )}
              </button>
              
              {submission.status === 'annotated' && (
                <button
                  onClick={generateReport}
                  className="btn btn-success"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Generate Report
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Canvas Area */}
          <div className="lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="card p-6"
            >
              {/* Toolbar */}
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200">
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-semibold text-gray-900">Annotation Tools</h3>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={zoomOut}
                    className="btn btn-outline btn-sm"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    onClick={zoomIn}
                    className="btn btn-outline btn-sm"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    onClick={clearCanvas}
                    className="btn btn-outline btn-sm text-red-600 hover:text-red-700"
                    title="Clear All"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Drawing Tools */}
              <div className="flex items-center space-x-4 mb-6">
                <div className="flex items-center space-x-2">
                  {[
                    { tool: 'select', icon: ArrowRight, label: 'Select' },
                    { tool: 'freehand', icon: Edit3, label: 'Freehand' },
                    { tool: 'rectangle', icon: Square, label: 'Rectangle' },
                    { tool: 'circle', icon: Circle, label: 'Circle' },
                    { tool: 'arrow', icon: ArrowRight, label: 'Arrow' }
                  ].map(({ tool, icon: Icon, label }) => (
                    <button
                      key={tool}
                      onClick={() => setDrawingTool(tool)}
                      className={`btn btn-sm ${
                        activeTool === tool ? 'btn-primary' : 'btn-outline'
                      }`}
                      title={label}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  ))}
                </div>

                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2">
                    <Palette className="w-4 h-4 text-gray-600" />
                    <input
                      type="color"
                      value={strokeColor}
                      onChange={(e) => setStrokeColor(e.target.value)}
                      className="w-8 h-8 rounded border border-gray-300"
                    />
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-600">Width:</span>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(parseInt(e.target.value))}
                      className="w-20"
                    />
                    <span className="text-sm text-gray-600 w-6">{strokeWidth}px</span>
                  </div>
                </div>
              </div>

              {/* Canvas */}
              <div className="border border-gray-300 rounded-lg overflow-hidden bg-white">
                <canvas
                  ref={canvasRef}
                  className="block max-w-full"
                />
              </div>
            </motion.div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Patient Info */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="card p-6"
            >
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Patient Information</h3>
              
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <User className="w-5 h-5 text-gray-400" />
                  <div>
                    <p className="text-sm text-gray-600">Name</p>
                    <p className="font-medium">{submission.patientName}</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-3">
                  <Mail className="w-5 h-5 text-gray-400" />
                  <div>
                    <p className="text-sm text-gray-600">Email</p>
                    <p className="font-medium">{submission.patientEmail}</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-3">
                  <Calendar className="w-5 h-5 text-gray-400" />
                  <div>
                    <p className="text-sm text-gray-600">Upload Date</p>
                    <p className="font-medium">
                      {new Date(submission.uploadDate).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                </div>

                {submission.note && (
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Patient Note</p>
                    <p className="text-sm bg-gray-50 p-3 rounded-lg">{submission.note}</p>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Analysis Form */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="card p-6"
            >
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Analysis & Report</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Urgency Level
                  </label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    className="input"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Clinical Findings
                  </label>
                  <textarea
                    value={findings}
                    onChange={(e) => setFindings(e.target.value)}
                    placeholder="Describe your clinical findings..."
                    rows={4}
                    className="input"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Recommendations
                  </label>
                  <textarea
                    value={recommendations}
                    onChange={(e) => setRecommendations(e.target.value)}
                    placeholder="Provide treatment recommendations..."
                    rows={4}
                    className="input"
                  />
                </div>
              </div>
            </motion.div>

            {/* Status */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="card p-6"
            >
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Status</h3>
              
              <div className="flex items-center space-x-3">
                {submission.status === 'uploaded' && <Clock className="w-5 h-5 text-blue-600" />}
                {submission.status === 'annotated' && <AlertCircle className="w-5 h-5 text-yellow-600" />}
                {submission.status === 'reported' && <CheckCircle className="w-5 h-5 text-green-600" />}
                
                <span className="font-medium">
                  {submission.status === 'uploaded' && 'Under Review'}
                  {submission.status === 'annotated' && 'Annotated - Ready for Report'}
                  {submission.status === 'reported' && 'Report Generated'}
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubmissionDetail;
