# OralVis Healthcare - Dental Image Analysis Platform

A comprehensive MERN stack application for dental healthcare providers to manage patient submissions, annotate dental images, and generate professional reports.

## 🚀 Features

### Patient Features
- **Secure Registration & Login** - JWT-based authentication
- **Image Upload** - Upload dental photos with patient information
- **Submission Tracking** - View upload history and status
- **Report Download** - Access generated PDF reports

### Admin Features
- **Dashboard Overview** - Comprehensive submission management
- **Image Annotation** - Advanced canvas-based annotation tools
  - Rectangle shapes
  - Circle shapes
  - Arrow indicators
  - Freehand drawing
- **PDF Report Generation** - Professional reports with annotations
- **Patient Management** - View and manage all submissions

## 🛠️ Tech Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **JWT** - Authentication
- **Multer** - File upload handling
- **PDFKit** - PDF generation
- **AWS S3** - File storage (optional)

### Frontend
- **React 18** - UI framework
- **Tailwind CSS** - Modern styling
- **Framer Motion** - Smooth animations
- **Canvas API** - Image annotation
- **Axios** - API communication

## 📁 Project Structure

```
oralvis/
├── backend/                 # Node.js Express server
│   ├── controllers/        # Route controllers
│   ├── middleware/         # Custom middleware
│   ├── models/            # MongoDB schemas
│   ├── routes/            # API routes
│   ├── utils/             # Utility functions
│   └── uploads/           # Local file storage
├── frontend/              # React application
│   ├── src/
│   │   ├── components/    # Reusable components
│   │   ├── pages/         # Page components
│   │   ├── context/       # React contexts
│   │   ├── services/      # API services
│   │   └── utils/         # Helper functions
│   └── public/            # Static assets
└── docs/                  # Documentation
```

## 🚦 Getting Started

### Prerequisites
- Node.js (v16+)
- MongoDB (local or Atlas)
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd oralvis
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Configure your environment variables
   npm run dev
   ```

3. **Frontend Setup**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## 🔐 Environment Variables

### Backend (.env)
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/oralvis
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRE=7d

# AWS S3 (Optional)
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_BUCKET_NAME=your_bucket_name
AWS_REGION=us-east-1
```

### Frontend (.env)
```
VITE_API_URL=http://localhost:5000/api
VITE_APP_NAME=OralVis Healthcare
```

## 📊 Database Schema

### User Model
```javascript
{
  name: String,
  email: String (unique),
  password: String (hashed),
  role: String (enum: ['patient', 'admin']),
  patientId: String,
  createdAt: Date,
  updatedAt: Date
}
```

### Submission Model
```javascript
{
  patientId: String,
  patientName: String,
  patientEmail: String,
  note: String,
  originalImageUrl: String,
  annotatedImageUrl: String,
  annotationData: Object,
  reportUrl: String,
  status: String (enum: ['uploaded', 'annotated', 'reported']),
  uploadDate: Date,
  createdBy: ObjectId
}
```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user

### Patient Routes
- `POST /api/submissions` - Upload new submission
- `GET /api/submissions/my` - Get patient's submissions
- `GET /api/submissions/:id/report` - Download report

### Admin Routes
- `GET /api/submissions` - Get all submissions
- `GET /api/submissions/:id` - Get specific submission
- `PUT /api/submissions/:id/annotate` - Save annotation
- `POST /api/submissions/:id/generate-pdf` - Generate PDF

## 🎨 UI/UX Design

### Design System
- **Primary Colors**: Medical blue (#0066CC), Clean white (#FFFFFF)
- **Secondary Colors**: Success green (#10B981), Warning amber (#F59E0B)
- **Typography**: Inter font family for clean, professional look
- **Components**: Glassmorphism effects, smooth animations
- **Layout**: Responsive design, mobile-first approach

### Key Features
- **Modern Dashboard** - Clean, intuitive interface
- **Drag & Drop Upload** - Easy file handling
- **Real-time Annotations** - Smooth canvas interactions
- **Professional Reports** - Medical-grade PDF generation
- **Responsive Design** - Works on all devices

## 🧪 Testing

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

## 🚀 Deployment

### Backend (Railway/Render)
1. Connect GitHub repository
2. Set environment variables
3. Deploy automatically

### Frontend (Vercel/Netlify)
1. Connect GitHub repository
2. Set build command: `npm run build`
3. Set output directory: `dist`

## 📝 License

This project is licensed under the MIT License.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📞 Support

For support, email support@oralvis.com or create an issue in the repository.
