#!/bin/bash

# Moving Kanban Board - OpenShift Cleanup Script

set -e

echo "🧹 Cleaning up Moving Kanban Board from OpenShift..."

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

# Confirm deletion
read -p "⚠️  Are you sure you want to delete the entire 'moving-kanban' namespace and all data? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "❌ Cleanup cancelled."
    exit 1
fi

# Delete the entire namespace (this removes everything)
echo "🗑️  Deleting moving-kanban namespace and all resources..."
oc delete namespace moving-kanban --ignore-not-found=true

echo "⏳ Waiting for namespace deletion..."
while oc get namespace moving-kanban &> /dev/null; do
    echo "   Still cleaning up..."
    sleep 5
done

echo ""
echo "✅ Cleanup completed successfully!"
echo "🎯 All Moving Kanban Board resources have been removed."