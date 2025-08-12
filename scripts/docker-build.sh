#!/bin/bash

# Docker Build and Deployment Script for Zoom-Enhance

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Detect Docker Compose command
DOCKER_COMPOSE="docker-compose"
if ! command -v docker-compose &> /dev/null; then
    if docker compose version &> /dev/null; then
        DOCKER_COMPOSE="docker compose"
    else
        print_error "Neither 'docker-compose' nor 'docker compose' found. Please install Docker Compose."
        exit 1
    fi
fi

# Check if Docker is running
check_docker() {
    print_status "Checking Docker..."
    if ! docker info > /dev/null 2>&1; then
        print_error "Docker is not running. Please start Docker and try again."
        exit 1
    fi
    print_success "Docker is running"
}

# Check if .env file exists
check_env() {
    if [ ! -f ".env" ]; then
        print_warning ".env file not found. Creating from .env.example..."
        cp .env.example .env
        print_warning "Please edit .env file with your configuration before running production build"
    fi
}

# Build development environment
build_dev() {
    print_status "Building development environment..."
    $DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.dev.yml build
    print_success "Development build completed"
}

# Build production environment
build_prod() {
    print_status "Building production environment..."
    $DOCKER_COMPOSE build
    print_success "Production build completed"
}

# Start development environment
start_dev() {
    print_status "Starting development environment..."
    $DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.dev.yml up -d
    print_status "Waiting for services to be healthy..."
    sleep 15
    print_status "Running database migrations..."
    $DOCKER_COMPOSE -f docker-compose.yml -f docker-compose.dev.yml exec backend npm run db:migrate || print_warning "Database migration failed - this is normal on first run"
    print_success "Development environment started"
    print_status "Frontend: http://localhost:3000"
    print_status "Backend: http://localhost:3001"
    print_status "Database: postgres://zoom_enhance_user@localhost:5432/zoom_enhance"
    print_status "Health: http://localhost:3001/health"
}

# Start production environment
start_prod() {
    print_status "Starting production environment..."
    $DOCKER_COMPOSE up -d
    print_status "Waiting for services to be healthy..."
    sleep 20
    print_status "Running database migrations..."
    $DOCKER_COMPOSE exec backend npm run db:migrate || print_warning "Database migration failed - this is normal on first run"
    print_success "Production environment started"
    print_status "Application: http://localhost"
    print_status "Backend: http://localhost:3001"
    print_status "Database: postgres://zoom_enhance_user@localhost:5432/zoom_enhance"
    print_status "Health: http://localhost:3001/health"
}

# Stop environment
stop() {
    print_status "Stopping all services..."
    $DOCKER_COMPOSE down
    print_success "All services stopped"
}

# Clean up containers and images
clean() {
    print_status "Cleaning up Docker resources..."
    $DOCKER_COMPOSE down --rmi all --volumes --remove-orphans
    print_success "Cleanup completed"
}

# Reset database
reset_db() {
    print_status "Resetting database..."
    $DOCKER_COMPOSE exec backend npm run db:fresh
    print_success "Database reset completed"
}

# Run database migrations
migrate() {
    print_status "Running database migrations..."
    $DOCKER_COMPOSE exec backend npm run db:migrate
    print_success "Database migrations completed"
}

# Show logs
logs() {
    if [ -z "$2" ]; then
        $DOCKER_COMPOSE logs -f
    else
        $DOCKER_COMPOSE logs -f "$2"
    fi
}

# Show status
status() {
    print_status "Docker containers status:"
    $DOCKER_COMPOSE ps
    echo ""
    print_status "Docker images:"
    docker images | grep zoom-enhance || echo "No zoom-enhance images found"
}

# Main script logic
case "$1" in
    "build:dev")
        check_docker
        check_env
        build_dev
        ;;
    "build:prod")
        check_docker
        check_env
        build_prod
        ;;
    "start:dev")
        check_docker
        check_env
        start_dev
        ;;
    "start:prod")
        check_docker
        check_env
        start_prod
        ;;
    "stop")
        stop
        ;;
    "clean")
        clean
        ;;
    "reset:db")
        reset_db
        ;;
    "migrate")
        migrate
        ;;
    "logs")
        logs "$@"
        ;;
    "status")
        status
        ;;
    "restart:dev")
        stop
        start_dev
        ;;
    "restart:prod")
        stop
        start_prod
        ;;
    *)
        echo "Zoom-Enhance Docker Management Script"
        echo ""
        echo "Usage: $0 {command}"
        echo ""
        echo "Commands:"
        echo "  build:dev     Build development environment"
        echo "  build:prod    Build production environment"
        echo "  start:dev     Start development environment"
        echo "  start:prod    Start production environment"
        echo "  restart:dev   Restart development environment"
        echo "  restart:prod  Restart production environment"
        echo "  stop          Stop all services"
        echo "  clean         Clean up containers and images"
        echo "  reset:db      Reset database (drop, migrate, seed)"
        echo "  migrate       Run database migrations"
        echo "  logs [service] Show logs (optional: specify service)"
        echo "  status        Show containers and images status"
        echo ""
        echo "Examples:"
        echo "  $0 build:prod"
        echo "  $0 start:dev"
        echo "  $0 migrate"
        echo "  $0 logs backend"
        echo "  $0 status"
        exit 1
        ;;
esac 