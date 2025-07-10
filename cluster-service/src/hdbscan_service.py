from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import hdbscan
import numpy as np
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

class ClusterRequest(BaseModel):
    embeddings: List[List[float]]  # UMAP-reduced embeddings
    point_ids: List[str]  # Corresponding point IDs
    metadata: List[Dict[str, Any]]  # Metadata for each point
    config: Dict[str, Any] = {}  # HDBSCAN configuration

class ClusterResponse(BaseModel):
    points: List[Dict[str, Any]]  # Unified points with clusterId
    cluster_summary: Dict[str, Any]  # Summary statistics
    algorithm_info: Dict[str, Any]  # Algorithm details

class HDBSCANClusterer:
    """
    Wrapper around the hdbscan library for our use case
    """
    
    def __init__(self):
        self.clusterer = None
        self.last_result = None
    
    def cluster(self, embeddings: np.ndarray, config: Dict[str, Any]) -> Dict[str, Any]:
        """
        Perform HDBSCAN clustering on embeddings
        
        Args:
            embeddings: numpy array of shape (n_samples, n_features)
            config: configuration dictionary
            
        Returns:
            dictionary with cluster labels and metadata
        """
        try:
            min_cluster_size = config.get('min_cluster_size', 5)
            min_samples = config.get('min_samples', None)
            cluster_selection_epsilon = config.get('cluster_selection_epsilon', 0.0)
            metric = config.get('metric', 'euclidean')
            
            logger.info(f"HDBSCAN config: min_cluster_size={min_cluster_size}, "
                       f"min_samples={min_samples}, metric={metric}")
            
            self.clusterer = hdbscan.HDBSCAN(
                min_cluster_size=min_cluster_size,
                min_samples=min_samples,
                cluster_selection_epsilon=cluster_selection_epsilon,
                metric=metric
            )
            
            cluster_labels = self.clusterer.fit_predict(embeddings)
            
            probabilities = self.clusterer.probabilities_
            
            self.last_result = {
                'labels': cluster_labels,
                'probabilities': probabilities,
                'n_clusters': len(set(cluster_labels)) - (1 if -1 in cluster_labels else 0),
                'n_noise': sum(1 for label in cluster_labels if label == -1),
                'cluster_persistence': getattr(self.clusterer, 'cluster_persistence_', None)
            }
            
            return self.last_result
            
        except Exception as e:
            logger.error(f"HDBSCAN clustering failed: {str(e)}")
            raise RuntimeError(f"Clustering failed: {str(e)}")

clusterer = HDBSCANClusterer()

@router.post("/cluster", response_model=ClusterResponse)
async def cluster_embeddings(request: ClusterRequest):
    """
    Perform HDBSCAN clustering on reduced embeddings
    Returns unified point structure with clusterId (-1 for noise)
    """
    try:
        logger.info(f"Clustering {len(request.embeddings)} points with {len(request.embeddings[0])} dimensions")
        
        # Validate input
        if not request.embeddings:
            raise HTTPException(status_code=400, detail="No embeddings provided")
            
        if len(request.embeddings) != len(request.point_ids):
            raise HTTPException(status_code=400, detail="Embeddings and point_ids length mismatch")
            
        if len(request.embeddings) != len(request.metadata):
            raise HTTPException(status_code=400, detail="Embeddings and metadata length mismatch")
        
        # Convert to numpy array
        embeddings = np.array(request.embeddings)
        
        # Perform clustering
        result = clusterer.cluster(embeddings, request.config)
        
        # Create unified points structure
        points = []
        for i, (point_id, metadata, label, prob) in enumerate(zip(
            request.point_ids, 
            request.metadata, 
            result['labels'], 
            result['probabilities']
        )):
            points.append({
                "id": point_id,
                "clusterId": int(label),  # -1 for noise, >= 0 for clusters
                "probability": float(prob),
                "metadata": metadata,
                "coordinates": request.embeddings[i]  # Include reduced coordinates
            })
        
        # Calculate cluster summary
        cluster_sizes = {}
        for label in set(result['labels']):
            if label != -1:
                cluster_sizes[f"cluster_{label}"] = sum(1 for l in result['labels'] if l == label)
        
        cluster_summary = {
            "n_clusters": result['n_clusters'],
            "n_noise_points": result['n_noise'],
            "n_total_points": len(result['labels']),
            "cluster_sizes": cluster_sizes,
            "noise_ratio": result['n_noise'] / len(result['labels']) if len(result['labels']) > 0 else 0
        }
        
        # Algorithm information
        algorithm_info = {
            "algorithm": "HDBSCAN",
            "parameters": request.config,
            "input_dimensions": len(request.embeddings[0]),
            "library_version": "0.8.33"
        }
        
        logger.info(f"Clustering complete: {result['n_clusters']} clusters, {result['n_noise']} noise points")
        
        return ClusterResponse(
            points=points,
            cluster_summary=cluster_summary,
            algorithm_info=algorithm_info
        )
        
    except Exception as e:
        logger.error(f"Clustering failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Clustering failed: {str(e)}")

@router.get("/status")
async def get_clustering_status():
    """Get current clustering status and configuration"""
    return {
        "clusterer_ready": clusterer.clusterer is not None,
        "last_result_available": clusterer.last_result is not None,
        "supported_metrics": ["euclidean", "manhattan", "cosine", "hamming"],
        "version": "0.8.33"
    } 