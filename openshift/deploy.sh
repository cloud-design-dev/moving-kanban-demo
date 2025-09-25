#!/bin/bash

# Moving Kanban Board - OpenShift Deployment Script
# Perfect for Veeam Kasten Demo

set -e

echo "🚀 Deploying Moving Kanban Board to OpenShift..."

# Check if oc command is available
if ! command -v oc &> /dev/null; then
    echo "❌ OpenShift CLI (oc) not found. Please install it first."
    exit 1
fi

# Check if logged into OpenShift
if ! oc whoami &> /dev/null; then
    echo "❌ Not logged into OpenShift. Please run 'oc login' first."
    exit 1
fi

echo "📝 Current OpenShift user: $(oc whoami)"
echo "🌐 Current OpenShift server: $(oc whoami --show-server)"

# Create namespace
echo "📦 Creating namespace..."
oc apply -f namespace.yaml

# Apply secrets and configmaps
echo "🔐 Creating secrets and configuration..."
oc apply -f postgres-secrets.yaml
oc apply -f postgres-configmap.yaml
oc apply -f backend-configmap.yaml
oc apply -f frontend-configmap.yaml

# Deploy PostgreSQL (StatefulSet with PVC)
echo "🗄️  Deploying PostgreSQL database..."
oc apply -f postgres-statefulset.yaml
oc apply -f postgres-service.yaml

# Wait for PostgreSQL to be ready
echo "⏳ Waiting for PostgreSQL to be ready..."
oc wait --for=condition=ready pod -l app.kubernetes.io/component=database -n moving-kanban --timeout=300s

# Deploy backend
echo "⚙️  Deploying backend API..."
oc apply -f backend-deployment.yaml
oc apply -f backend-service.yaml

# Deploy frontend
echo "🌐 Deploying frontend..."
oc apply -f frontend-deployment.yaml
oc apply -f frontend-service.yaml

# Create route for external access
echo "🔗 Creating external route..."
oc apply -f frontend-route.yaml

# Wait for deployments
echo "⏳ Waiting for deployments to be ready..."
oc wait --for=condition=available deployment/backend -n moving-kanban --timeout=300s
oc wait --for=condition=available deployment/frontend -n moving-kanban --timeout=300s

# Get application URL
echo ""
echo "✅ Deployment completed successfully!"
echo ""
echo "📊 Application Status:"
oc get pods -n moving-kanban
echo ""
echo "🔗 Application URL:"
ROUTE_URL=$(oc get route moving-kanban-frontend -n moving-kanban -o jsonpath='{.spec.host}')
echo "   https://$ROUTE_URL"
echo ""
echo "🔍 Database Stats API:"
echo "   https://$ROUTE_URL/api/database/health"
echo "   https://$ROUTE_URL/api/database/summary"
echo ""
echo "💡 Veeam Kasten Demo Tips:"
echo "   1. Open the application in your browser"
echo "   2. Click 'DB Stats' to see current database state"
echo "   3. Use Kasten to backup the 'moving-kanban' namespace"
echo "   4. Create/modify tasks to generate data"
echo "   5. Simulate disaster and restore with Kasten"
echo ""
echo "🎯 Ready for your Veeam Kasten demonstration!"