# Local Development Setup

## Prerequisites

- Node.js 18+ and npm
- Git
- Text editor (VS Code recommended)
- API keys for AI services (Replicate, etc.)

## Quick Start

```bash
# Clone the repository
git clone <repository-url>
cd zoom-enhance

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your API keys

# Start development servers
npm run dev
```

## Environment Variables

Create a `.env` file in the project root:

```bash
# Server Configuration
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_DIR=./uploads
TEMP_DIR=./temp

# AI Service Keys
REPLICATE_API_TOKEN=your_replicate_token_here
STABILITY_API_KEY=your_stability_key_here
OPENAI_API_KEY=your_openai_key_here

# Default AI Provider
DEFAULT_AI_PROVIDER=replicate
AI_TIMEOUT=300000

# Session Secret
SESSION_SECRET=your_secure_session_secret_here
```

## Development Scripts

```bash
# Frontend development (React)
npm run dev:frontend          # Start React dev server
npm run build:frontend        # Build for production
npm run test:frontend         # Run frontend tests

# Backend development (Express)
npm run dev:backend           # Start backend with nodemon
npm run start:backend         # Start backend in production mode
npm run test:backend          # Run backend tests

# Full stack development
npm run dev                   # Start both frontend and backend
npm run build                 # Build both for production
npm run test                  # Run all tests

# Linting and formatting
npm run lint                  # Run ESLint
npm run lint:fix             # Fix ESLint errors
npm run format               # Format with Prettier
```

## Project Structure

```
zoom-enhance/
├── frontend/                 # React application
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── hooks/          # Custom hooks
│   │   ├── services/       # API services
│   │   ├── utils/          # Utility functions
│   │   └── styles/         # CSS/styling
│   ├── public/             # Static assets
│   └── package.json
├── backend/                  # Express.js server
│   ├── src/
│   │   ├── routes/         # API routes
│   │   ├── middleware/     # Express middleware
│   │   ├── services/       # Business logic
│   │   ├── models/         # Data models
│   │   └── utils/          # Utility functions
│   ├── uploads/            # File uploads
│   ├── temp/              # Temporary files
│   └── package.json
├── docs/                     # Documentation
├── specs/                    # Project specifications
├── .env                     # Environment variables
├── .gitignore
└── README.md
```

## Development Workflow

### 1. Start Development Environment

```bash
# Terminal 1: Start backend
cd backend
npm run dev

# Terminal 2: Start frontend
cd frontend
npm run dev
```

### 2. Making Changes

1. Create feature branch: `git checkout -b feature/your-feature`
2. Make changes and test locally
3. Run linting: `npm run lint`
4. Run tests: `npm run test`
5. Commit changes: `git commit -m "Add feature"`
6. Push and create PR

### 3. Testing Images

Place test images in `backend/test-images/` for development:

```
backend/test-images/
├── portrait.jpg          # For face enhancement testing
├── landscape.jpg         # For general enhancement
├── low-quality.png       # For restoration testing
└── anime.png            # For illustration enhancement
```

## API Testing

### Using cURL

```bash
# Upload an image
curl -X POST http://localhost:3001/api/upload \
  -F "image=@test-image.jpg"

# Start enhancement
curl -X POST http://localhost:3001/api/enhance \
  -H "Content-Type: application/json" \
  -d '{
    "imageId": "image-id",
    "region": {"x": 100, "y": 100, "width": 200, "height": 200},
    "options": {"model": "real-esrgan", "scale": 2}
  }'

# Check enhancement status
curl http://localhost:3001/api/enhance/job-id/status
```

### Using Postman

Import the included Postman collection: `docs/postman/zoom-enhance-api.json`

## Common Issues and Solutions

### Port Already in Use

```bash
# Find process using port 3001
lsof -i :3001

# Kill the process
kill -9 <PID>
```

### Node Modules Issues

```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Environment Variables Not Loading

1. Ensure `.env` file is in project root
2. Check file is not gitignored
3. Restart development server
4. Verify syntax (no quotes needed for values)

### CORS Issues

Update CORS configuration in `backend/src/app.js`:

```javascript
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));
```

### File Upload Issues

1. Check upload directory exists and is writable
2. Verify file size limits in multer configuration
3. Ensure correct Content-Type headers

## Development Tools

### Recommended VS Code Extensions

```json
{
  "recommendations": [
    "esbenp.prettier-vscode",
    "dbaeumer.vscode-eslint",
    "bradlc.vscode-tailwindcss",
    "ms-vscode.vscode-typescript-next",
    "ms-vscode.vscode-json"
  ]
}
```

### Browser DevTools

- Install React DevTools extension
- Use Network tab for API debugging
- Check Console for errors
- Use Application tab for localStorage/sessionStorage

### Debugging

#### Backend Debugging

```javascript
// Add to package.json scripts
"debug": "node --inspect-brk=9229 src/app.js"

// VS Code launch.json
{
  "type": "node",
  "request": "attach",
  "name": "Attach to Backend",
  "port": 9229,
  "restart": true,
  "localRoot": "${workspaceFolder}/backend",
  "remoteRoot": "${workspaceFolder}/backend"
}
```

#### Frontend Debugging

Use browser DevTools or VS Code debugger with Chrome extension.

## Database Setup (Optional)

For persistent data storage:

```bash
# Install and start MongoDB
brew install mongodb-community
brew services start mongodb-community

# Or use Docker
docker run -d -p 27017:27017 mongo:latest
```

## Performance Monitoring

### Enable Logging

```javascript
// backend/src/utils/logger.js
const winston = require('winston');

const logger = winston.createLogger({
  level: 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'app.log' })
  ]
});
```

### Memory Usage

```bash
# Monitor memory usage
node --max-old-space-size=4096 src/app.js

# Check heap usage
process.memoryUsage()
```

## Hot Reload Configuration

### Backend (Nodemon)

```json
// backend/nodemon.json
{
  "watch": ["src"],
  "ext": "js,json",
  "ignore": ["src/**/*.test.js"],
  "exec": "node src/app.js"
}
```

### Frontend (Vite/Webpack)

Hot reload should work out of the box with Create React App or Vite.

## Environment-Specific Configuration

### Development

```javascript
// backend/src/config/development.js
module.exports = {
  database: {
    uri: 'mongodb://localhost:27017/zoom-enhance-dev'
  },
  logging: {
    level: 'debug'
  },
  ai: {
    timeout: 60000,
    retries: 1
  }
};
```

### Testing

```javascript
// backend/src/config/test.js
module.exports = {
  database: {
    uri: 'mongodb://localhost:27017/zoom-enhance-test'
  },
  logging: {
    level: 'error'
  },
  ai: {
    timeout: 10000,
    retries: 0
  }
};
```

## Next Steps

1. Set up your development environment using this guide
2. Review the [Frontend Specifications](../specs/03-frontend-specifications.md)
3. Review the [Backend Specifications](../specs/04-backend-specifications.md)
4. Check the [AI Integration Documentation](../ai-services/replicate.md)
5. Start building! 🚀 