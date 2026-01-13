from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import logging

from .routers import sos_router, messages_router, sms_router, admin_router, sync_router
from .config import get_settings

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)

settings = get_settings()

app = FastAPI(
    title="Disaster Communication API",
    description="Offline-first disaster communication backend with SMS fallback",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS configuration for PWA
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",  # Vite dev server
        "http://localhost:5174",  # Admin dashboard
        "http://localhost:3000",
        "https://*.vercel.app",   # Production deployments
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(sos_router)
app.include_router(messages_router)
app.include_router(sms_router)
app.include_router(admin_router)
app.include_router(sync_router)


@app.get("/")
async def root():
    return {
        "name": "Disaster Communication API",
        "version": "1.0.0",
        "status": "operational",
        "endpoints": {
            "docs": "/docs",
            "sos": "/api/sos",
            "messages": "/api/messages",
            "sms": "/api/sms",
            "admin": "/api/admin",
            "sync": "/api/sync"
        }
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "environment": settings.environment
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
