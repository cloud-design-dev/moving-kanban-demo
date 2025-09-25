# Moving Kanban Board - OpenShift Manifests

This directory contains all the Kubernetes/OpenShift manifest files needed to deploy the Moving Kanban Board application with persistent storage for Veeam Kasten demonstrations.

## 📁 Manifest Files

### Core Application
- `namespace.yaml` - Creates the `moving-kanban` namespace with Kasten labels
- `deploy.sh` - Automated deployment script ✨
- `cleanup.sh` - Automated cleanup script 🧹

### Database (PostgreSQL)
- `postgres-secrets.yaml` - Database credentials (base64 encoded)
- `postgres-configmap.yaml` - Database initialization SQL script
- `postgres-statefulset.yaml` - PostgreSQL with persistent storage (2Gi PVC)
- `postgres-service.yaml` - Headless service for StatefulSet

### Backend API (Node.js)
- `backend-configmap.yaml` - Backend environment configuration
- `backend-deployment.yaml` - Backend API deployment (2 replicas)
- `backend-service.yaml` - Backend service (ClusterIP)

### Frontend (React)
- `frontend-configmap.yaml` - Frontend environment configuration
- `frontend-deployment.yaml` - Frontend deployment (2 replicas)
- `frontend-service.yaml` - Frontend service (ClusterIP)
- `frontend-route.yaml` - OpenShift Route for external access (TLS enabled)

## 🚀 Quick Start

```bash
# Login to OpenShift
oc login <your-cluster-url>

# Deploy everything
./deploy.sh

# Access the application (URL will be shown in deploy script output)
```

## 🎯 Kasten Integration Features

All manifests include proper labels and annotations for Veeam Kasten:

- **Namespace**: `kasten.io/backup: "true"` label
- **StatefulSet**: Backup annotations on pods and PVCs
- **Deployments**: Backup annotations on pods
- **PVCs**: Backup annotations for data persistence

## 📊 Storage Details

- **PostgreSQL Data**: 2Gi persistent volume (ReadWriteOnce)
- **Storage Class**: `ibmc-block-gold` (configurable)
- **Backup Scope**: Complete application state including:
  - Database tables and relationships
  - User data and task assignments
  - Configuration and secrets

## 🔧 Customization

### Change Storage Class
Edit `postgres-statefulset.yaml`:
```yaml
storageClassName: your-preferred-storage-class
```

### Update Container Images
Edit deployment files and replace:
```yaml
image: quay.io/your-registry/moving-kanban-backend:latest
image: quay.io/your-registry/moving-kanban-frontend:latest
```

### Modify Resources
Adjust CPU/memory limits in deployment files as needed.

## 🎮 Demo Commands

```bash
# Check deployment status
oc get pods,pvc,svc,route -n moving-kanban

# View database stats
curl https://$(oc get route moving-kanban-frontend -n moving-kanban -o jsonpath='{.spec.host}')/api/database/summary

# Scale for load testing
oc scale deployment frontend --replicas=5 -n moving-kanban

# Simulate database failure (for demo)
oc scale statefulset postgres --replicas=0 -n moving-kanban

# Monitor recovery
watch "oc get pods -n moving-kanban"
```

Perfect for Veeam Kasten backup and restore demonstrations! 🏆