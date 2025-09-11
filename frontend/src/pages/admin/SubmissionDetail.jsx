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
  RotateCw,
  Hand,
  ZoomIn,
  ZoomOut,
  RefreshCcw
} from 'lucide-react';
import toast from 'react-hot-toast';

const SubmissionDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const canvasContainerRef = useRef(null);
  const fabricCanvasRef = useRef(null);
  const isMountedRef = useRef(false);
  
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [activeTool, setActiveTool] = useState('select');
  const [strokeColor, setStrokeColor] = useState('#ff0000');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [findings, setFindings] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [urgency, setUrgency] = useState('medium');
  const [annotations, setAnnotations] = useState([]);
  const activeToolRef = useRef('select');
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const historyRef = useRef([]);
  const historyIndexRef = useRef(-1);
  const selectionRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    fetchSubmission();

    return () => {
      isMountedRef.current = false;
      if (fabricCanvasRef.current) {
        try {
          fabricCanvasRef.current.dispose();
        } catch (e) {
          // ignore dispose errors
        }
        fabricCanvasRef.current = null;
      }
    };
  }, [id]);

  const resetView = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    canvas.requestRenderAll();
  };

  const setupPan = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    let isDragging = false;
    let lastPosX = 0, lastPosY = 0;

    const onMouseDown = (opt) => {
      if (activeToolRef.current !== 'hand') return;
      isDragging = true;
      const e = opt.e;
      lastPosX = e.clientX;
      lastPosY = e.clientY;
      canvas.setCursor('grabbing');
      canvas.forEachObject((o) => { o.selectable = false; o.evented = false; });
      // Prevent object hit testing and selection while panning
      canvas.skipTargetFind = true;
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    };
    const onMouseMove = (opt) => {
      if (!isDragging || activeToolRef.current !== 'hand') return;
      const e = opt.e;
      const dx = e.clientX - lastPosX;
      const dy = e.clientY - lastPosY;
      canvas.relativePan(new fabric.Point(dx, dy));
      lastPosX = e.clientX;
      lastPosY = e.clientY;
      canvas.requestRenderAll();
    };
    const onMouseUp = () => {
      if (activeToolRef.current !== 'hand') return;
      isDragging = false;
      canvas.setCursor('grab');
      // Restore interactivity when pan stops
      canvas.forEachObject((o) => { o.selectable = true; o.evented = true; });
      canvas.skipTargetFind = false;
      canvas.requestRenderAll();
    };

    // Attach handlers (they will no-op when tool changes)
    canvas.off('mouse:down');
    canvas.off('mouse:move');
    canvas.off('mouse:up');
    canvas.on('mouse:down', onMouseDown);
    canvas.on('mouse:move', onMouseMove);
    canvas.on('mouse:up', onMouseUp);
    canvas.setCursor('grab');
  };

  // Update brush when properties change
  useEffect(() => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    if (canvas.freeDrawingBrush) {
      canvas.freeDrawingBrush.width = strokeWidth;
      canvas.freeDrawingBrush.color = strokeColor;
    }
    // Update selected object stroke properties if present
    const sel = selectionRef.current;
    if (sel) {
      if (sel.set) {
        sel.set({ stroke: strokeColor, strokeWidth: strokeWidth });
        canvas.requestRenderAll();
      }
    }
  }, [strokeWidth, strokeColor]);

  useEffect(() => {
    if (submission && canvasRef.current) {
      initializeFabricCanvas();
    }
    // cleanup handled in outer effect
  }, [submission]);

  const fetchSubmission = async () => {
    try {
      setLoading(true);
      const response = await submissionsAPI.getById(id);
      const submissionData = response.data?.submission;
      
      setSubmission(submissionData);
      setFindings(submissionData?.findings || '');
      setRecommendations(submissionData?.recommendations || '');
      setUrgency(submissionData?.urgency || 'medium');
      setAnnotations(submissionData?.annotationData?.annotations || []);
    } catch (error) {
      console.error('Error fetching submission:', error);
      toast.error('Failed to load submission');
      navigate('/admin/submissions');
    } finally {
      setLoading(false);
    }
  };

  const initializeFabricCanvas = () => {
    // Ensure the canvas DOM node is attached
    if (!canvasRef.current || !canvasRef.current.isConnected) return;

    if (fabricCanvasRef.current) {
      try { fabricCanvasRef.current.dispose(); } catch (e) {}
      fabricCanvasRef.current = null;
    }

    // Compute container-based size for accurate pointer math
    const containerEl = canvasContainerRef.current || canvasRef.current.parentElement;
    const containerWidth = Math.max(400, containerEl?.clientWidth || 800);
    const containerHeight = Math.max(300, Math.min(700, Math.round(containerWidth * 0.65)));

    const canvas = new fabric.Canvas(canvasRef.current, {
      width: containerWidth,
      height: containerHeight,
      backgroundColor: 'white'
    });

    fabricCanvasRef.current = canvas;
    // Ensure background participates in viewport transforms (pan/zoom)
    canvas.backgroundVpt = true;
    canvas.perPixelTargetFind = false;

    // Helper to resolve relative URLs (e.g., /uploads/...) against backend base
    const rawBase = import.meta.env.VITE_API_BASE_URL || '/api';
    const backendBase = rawBase.replace(/\/?api$/, '');
    const resolveUrl = (u) => {
      if (!u) return '';
      if (/^https?:\/\//i.test(u)) return u;
      const path = u.startsWith('/') ? u : `/${u}`;
      return `${backendBase}${path}`;
    };

    // Load the image
    fabric.Image.fromURL(resolveUrl(submission.originalImageUrl), (img) => {
      // If unmounted or canvas changed, skip
      if (!isMountedRef.current || !fabricCanvasRef.current) return;
      const currentCanvas = fabricCanvasRef.current;
      // Scale image to fit canvas
      const canvasWidth = currentCanvas.getWidth();
      const canvasHeight = currentCanvas.getHeight();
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
      
      currentCanvas.setBackgroundImage(img, () => {
        // make sure bg respects viewport transforms
        currentCanvas.backgroundVpt = true;
        currentCanvas.renderAll();
      });
      
      // Load existing annotations
      if (annotations && annotations.length > 0) {
        loadAnnotations(currentCanvas);
      }
      // Save initial state
      safeSaveCanvasState(currentCanvas);
    });

    // Set up drawing mode
    canvas.isDrawingMode = false;
    canvas.freeDrawingBrush.width = strokeWidth;
    canvas.freeDrawingBrush.color = strokeColor;

    // Handle object modifications
    canvas.on('object:modified', () => {
      if (!isMountedRef.current) return;
      safeSaveCanvasState(canvas);
    });

    canvas.on('path:created', () => {
      if (!isMountedRef.current) return;
      safeSaveCanvasState(canvas);
    });

    // Track selection
    const updateSelectionRef = () => {
      const active = canvas.getActiveObject();
      selectionRef.current = active;
    };
    canvas.on('selection:created', updateSelectionRef);
    canvas.on('selection:updated', updateSelectionRef);
    canvas.on('selection:cleared', () => { selectionRef.current = null; });

    // Wheel zoom
    canvas.on('mouse:wheel', function(opt) {
      const delta = opt.e.deltaY;
      let zoom = canvas.getZoom();
      zoom *= 0.999 ** delta;
      zoom = Math.min(Math.max(zoom, 0.1), 3);
      const point = new fabric.Point(opt.e.offsetX, opt.e.offsetY);
      canvas.zoomToPoint(point, zoom);
      opt.e.preventDefault();
      opt.e.stopPropagation();
    });
  };

  const loadAnnotations = (canvas) => {
    if (!annotations || annotations.length === 0) {
      return;
    }
    try {
      // If we stored Fabric object JSON (from canvas.toJSON().objects), enliven them
      fabric.util.enlivenObjects(annotations, (objects) => {
        objects.forEach(obj => canvas.add(obj));
        canvas.renderAll();
      });
    } catch (e) {
      // Fallback for legacy custom annotations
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
    }
  };

  const safeSaveCanvasState = (canvas) => {
    if (!canvas) return;
    const canvasData = canvas.toJSON();
    const objectsOnly = { objects: canvasData.objects || [] };
    setAnnotations(objectsOnly.objects);
    // push to history (truncate redo stack)
    const next = historyRef.current.slice(0, historyIndexRef.current + 1);
    next.push(objectsOnly);
    historyRef.current = next;
    historyIndexRef.current = historyIndexRef.current + 1;
    setHistory(next);
    setHistoryIndex(historyIndexRef.current);
  };

  const undo = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    if (historyIndexRef.current <= 0) return;
    const targetState = historyRef.current[historyIndexRef.current - 1];
    const bg = canvas.backgroundImage;
    canvas.getObjects().forEach(o => canvas.remove(o));
    canvas.loadFromJSON(targetState, () => {
      canvas.setBackgroundImage(bg, canvas.renderAll.bind(canvas));
      historyIndexRef.current = historyIndexRef.current - 1;
      setHistoryIndex(historyIndexRef.current);
      setAnnotations(targetState.objects || []);
    });
  };

  const redo = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    const targetState = historyRef.current[historyIndexRef.current + 1];
    const bg = canvas.backgroundImage;
    canvas.getObjects().forEach(o => canvas.remove(o));
    canvas.loadFromJSON(targetState, () => {
      canvas.setBackgroundImage(bg, canvas.renderAll.bind(canvas));
      historyIndexRef.current = historyIndexRef.current + 1;
      setHistoryIndex(historyIndexRef.current);
      setAnnotations(targetState.objects || []);
    });
  };

  const setDrawingTool = (tool) => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;

    setActiveTool(tool);
    activeToolRef.current = tool;

    switch (tool) {
      case 'select':
        canvas.isDrawingMode = false;
        canvas.selection = true;
        canvas.defaultCursor = 'default';
        canvas.setCursor('default');
        canvas.forEachObject((o) => { o.selectable = true; o.evented = true; });
        break;
      case 'freehand':
        canvas.isDrawingMode = true;
        canvas.selection = false;
        canvas.freeDrawingBrush.width = strokeWidth;
        canvas.freeDrawingBrush.color = strokeColor;
        canvas.setCursor('crosshair');
        canvas.forEachObject((o) => { o.selectable = false; o.evented = false; });
        break;
      case 'hand':
        canvas.isDrawingMode = false;
        canvas.selection = false;
        setupPan();
        canvas.setCursor('grab');
        canvas.defaultCursor = 'grab';
        canvas.skipTargetFind = true;
        break;
      case 'rectangle':
      case 'circle':
      case 'arrow':
        canvas.isDrawingMode = false;
        canvas.selection = false;
        setupShapeDrawing(tool);
        canvas.setCursor('crosshair');
        canvas.forEachObject((o) => { o.selectable = false; o.evented = false; });
        canvas.skipTargetFind = false;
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
      if (activeToolRef.current !== shapeType) return;
      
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
          strokeWidth: strokeWidth,
          selectable: true,
          evented: true
        });
      } else if (shapeType === 'circle') {
        shape = new fabric.Circle({
          left: origX,
          top: origY,
          originX: 'center',
          originY: 'center',
          radius: 0,
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: strokeWidth,
          selectable: true,
          evented: true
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
      if (!isDown || activeToolRef.current !== shapeType) return;
      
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
        const dx = pointer.x - origX;
        const dy = pointer.y - origY;
        const radius = Math.sqrt(dx * dx + dy * dy) / 2;
        const centerX = origX + dx / 2;
        const centerY = origY + dy / 2;
        shape.set({
          radius,
          left: centerX,
          top: centerY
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
      if (activeToolRef.current !== shapeType) return;
      
      isDown = false;
      safeSaveCanvasState(canvas);
      
      // Remove event listeners
      canvas.off('mouse:down', onMouseDown);
      canvas.off('mouse:move', onMouseMove);
      canvas.off('mouse:up', onMouseUp);
      // Allow selecting objects again after drawing one
      canvas.forEachObject((o) => { o.selectable = true; o.evented = true; });
    };

    canvas.on('mouse:down', onMouseDown);
    canvas.on('mouse:move', onMouseMove);
    canvas.on('mouse:up', onMouseUp);
  };

  const clearCanvas = () => {
    const canvas = fabricCanvasRef.current;
    if (!canvas) return;
    // Remove only drawn objects; keep background
    const objects = canvas.getObjects();
    objects.forEach(o => canvas.remove(o));
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setAnnotations([]);
    safeSaveCanvasState(canvas);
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
      
      const payload = {
        annotationData: {
          annotations,
          annotatedImageData
        },
        findings,
        recommendations,
        urgency
      };

      await submissionsAPI.annotate(id, payload);
      
      toast.success('Annotations saved successfully');
      
      // Refresh submission data
      await fetchSubmission();
      // optimistically set status to annotated
      setSubmission((prev) => prev ? { ...prev, status: 'annotated' } : prev);
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to save annotations';
      console.error('Error saving annotations:', error);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const generateReport = async () => {
    try {
      if (submission?.status !== 'annotated') {
        toast.error('Submission must be annotated before generating report');
        return;
      }
      setGenerating(true);
      await submissionsAPI.generatePDF(id);
      toast.success('Report generated successfully');
      await fetchSubmission();
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to generate report';
      console.error('Error generating report:', error);
      toast.error(message);
    } finally {
      setGenerating(false);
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
                  disabled={generating}
                  className="btn btn-success disabled:opacity-50"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  {generating ? 'Generating...' : 'Generate Report'}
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
                  <button type="button"
                    onClick={undo}
                    className="btn btn-outline btn-sm"
                    title="Undo"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button type="button"
                    onClick={redo}
                    className="btn btn-outline btn-sm"
                    title="Redo"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>
                  <button type="button"
                    onClick={resetView}
                    className="btn btn-outline btn-sm"
                    title="Reset View"
                  >
                    <RefreshCcw className="w-4 h-4" />
                  </button>
                  <button type="button"
                    onClick={zoomOut}
                    className="btn btn-outline btn-sm"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button type="button"
                    onClick={zoomIn}
                    className="btn btn-outline btn-sm"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button type="button"
                    onClick={clearCanvas}
                    className="btn btn-outline btn-sm text-red-600 hover:text-red-700"
                    title="Clear All Annotations"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Drawing Tools */}
              <div className="flex items-center space-x-4 mb-6">
                <div className="flex items-center space-x-2">
                  {[
                    { tool: 'select', icon: ArrowRight, label: 'Select' },
                    { tool: 'hand', icon: Hand, label: 'Pan (Hand)' },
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
              <div ref={canvasContainerRef} className="border border-gray-300 rounded-lg overflow-hidden bg-white">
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
