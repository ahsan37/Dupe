#!/usr/bin/env python3
"""
Local development runner for the HDBSCAN clustering service
"""

import uvicorn
from src.main import app

if __name__ == "__main__":
    print("Starting HDBSCAN Clustering Service...")
    print("Access the API at: http://localhost:8001")
    print("API documentation: http://localhost:8001/docs")
    
    uvicorn.run(
        "src.main:app",  # Use import string
        host="0.0.0.0",
        port=8001,
        reload=True,
        log_level="info"
    ) 