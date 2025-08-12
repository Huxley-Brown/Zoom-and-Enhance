# Zoom and Enhance Application

A web-based application that allows users to upload images, zoom in to select specific regions, and enhance those regions using AI image enhancement models with intelligent face detection and hybrid processing.

## 🎯 Project Overview

This application provides an intuitive interface for AI-powered image enhancement, featuring:

- **Smart Enhancement Strategy**: Automatic detection of faces to apply optimal AI models
- **Hybrid Processing**: Real-ESRGAN for backgrounds + CodeFormer for faces when detected
- **Interactive Image Viewer**: Smooth zoom, pan, and region selection tools
- **Privacy-First**: All processing runs on localhost for data security

## 🏗️ Project Structure

```
project-root/
├── frontend/                 # React TypeScript frontend
│   ├── src/
│   │   ├── components/      # React components
│   │   │   ├── ImageUpload/    # File upload interface
│   │   │   ├── ZoomViewer/     # Interactive image viewer
│   │   │   ├── RegionSelector/ # Selection tools
│   │   │   └── ResultsDisplay/ # Enhancement results
│   │   ├── services/        # API and business logic
│   │   ├── hooks/           # Custom React hooks
│   │   ├── utils/           # Utility functions
│   │   └── types/           # TypeScript type definitions
│   ├── public/              # Static assets
│   └── package.json
├── backend/                  # Node.js Express backend
│   ├── src/
│   │   ├── routes/          # API route handlers
│   │   ├── services/        # Business logic services
│   │   ├── middleware/      # Express middleware
│   │   ├── utils/           # Utility functions
│   │   └── types/           # TypeScript type definitions
│   ├── uploads/             # Temporary file storage
│   └── package.json
├── specs/                    # Project specifications
├── docs/                     # Technical documentation
└── README.md
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ 
- npm or yarn
- Replicate.com API key (for AI enhancement)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd zoom-enhance
   ```

2. **Install dependencies**
   ```bash
   # Install frontend dependencies
   cd frontend
   npm install
   
   # Install backend dependencies
   cd ../backend
   npm install
   ```

3. **Set up environment variables**
   ```bash
   # Copy example environment file
   cp backend/.env.example backend/.env
   
   # Edit with your API keys
   nano backend/.env
   ```

4. **Start development servers**
   ```bash
   # Terminal 1: Start backend (runs on http://localhost:3001)
   cd backend
   npm run dev
   
   # Terminal 2: Start frontend (runs on http://localhost:3000)
   cd frontend
   npm start
   ```

5. **Open the application**
   - Navigate to `http://localhost:3000` in your browser
   - Upload an image and start enhancing!

## 🎨 Key Features

### AI Enhancement Strategy
- **Hybrid Processing**: When faces are detected, uses CodeFormer for faces + Real-ESRGAN for background
- **General Processing**: When no faces detected, uses Real-ESRGAN for entire image
- **Client-Side Detection**: MediaPipe face detection runs in browser for privacy

### User Interface
- **Interactive Zoom Viewer**: Smooth zoom and pan with Fabric.js canvas
- **Region Selection**: Precise rectangular selection with resize handles
- **Responsive Design**: Mobile-first design with touch gesture support
- **Accessibility**: WCAG 2.1 AA compliant with screen reader support

### Performance
- **Parallel Processing**: Background and face regions enhanced simultaneously
- **Smart Caching**: Processed results cached for instant re-access
- **Memory Optimization**: Efficient handling of large images
- **Progressive Loading**: Smooth user experience during processing

## 🛠️ Technology Stack

### Frontend
- **React 18** with TypeScript
- **Tailwind CSS** for styling
- **Material-UI** for components
- **Fabric.js** for canvas manipulation
- **MediaPipe** for face detection

### Backend
- **Node.js** with Express.js
- **TypeScript** for type safety
- **Sharp.js** for image processing
- **Multer** for file uploads
- **Replicate.com** for AI models

### AI Models
- **Real-ESRGAN**: General image super-resolution
- **CodeFormer**: Face restoration and enhancement
- **MediaPipe**: Client-side face detection

## 📋 Development Roadmap

- [x] Project specifications and documentation
- [ ] Phase 1: Core infrastructure setup
- [ ] Phase 2: Image processing pipeline
- [ ] Phase 3: AI integration with hybrid strategy
- [ ] Phase 4: Enhancement and optimization
- [ ] Phase 5: Testing and quality assurance

## 🧰 Docker

Run dev stack:

```bash
./scripts/docker-build.sh start:dev
```

### Backup & Restore

Quick commands (containers must be running):

```bash
# Create timestamped DB + uploads backup into ./backups
./scripts/backup.sh

# Restore from specific files
./scripts/restore.sh backups/db_YYYYMMDD_HHMMSS.sql.gz backups/uploads_YYYYMMDD_HHMMSS.tar.gz
```

## 🔒 Security & Privacy

- **Localhost Only**: All data processing remains on your machine
- **No Tracking**: Privacy-first design with no analytics
- **Secure Upload**: Comprehensive file validation and sanitization
- **Auto-Cleanup**: Temporary files automatically removed after 24 hours

## 📖 Documentation

- [Project Specifications](./specs/README.md) - Detailed technical specifications
- [API Documentation](./docs/README.md) - Complete API reference and guides
- [User Guide](./docs/user-guide.md) - How to use the application
- [Developer Guide](./docs/developer-guide.md) - Development setup and architecture

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- Check the [troubleshooting guide](./docs/troubleshooting.md)
- Review [common issues](./docs/common-issues.md)
- Open an issue for bug reports or feature requests

---

**Built with ❤️ for enhancing your images with AI** 