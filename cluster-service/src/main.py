from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from src.hdbscan_service import router as hdbscan_router
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="HDBSCAN Clustering Microservice",
    description="Standalone microservice for HDBSCAN clustering operations",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],  
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(hdbscan_router, prefix="/hdbscan", tags=["clustering"])

@app.get("/")
async def root():
    """Root endpoint with service information"""
    return {
        "service": "HDBSCAN Clustering Microservice",
        "version": "1.0.0",
        "status": "running",
        "endpoints": {
            "POST /hdbscan/cluster": "Perform HDBSCAN clustering",
            "GET /health": "Health check",
            "GET /docs": "API documentation"
        }
    }

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "service": "hdbscan-clustering-microservice"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001) 