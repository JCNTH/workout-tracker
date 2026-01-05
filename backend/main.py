from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import (
    auth,
    profile,
    weight,
    foods,
    food_diary,
    exercises,
    workouts,
    templates,
    splits,
    analytics,
    coach,
    programs,
)
from services.supabase_service import SupabaseService


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    # Startup: Initialize services
    SupabaseService.initialize()
    yield
    # Shutdown: Cleanup if needed


app = FastAPI(
    title="Pulse API",
    description="Backend API for Pulse workout and nutrition tracker",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",  # Next.js dev server
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(profile.router, prefix="/api/profile", tags=["Profile"])
app.include_router(weight.router, prefix="/api/weight", tags=["Weight"])
app.include_router(foods.router, prefix="/api/foods", tags=["Foods"])
app.include_router(food_diary.router, prefix="/api/food-diary", tags=["Food Diary"])
app.include_router(exercises.router, prefix="/api/exercises", tags=["Exercises"])
app.include_router(workouts.router, prefix="/api/workouts", tags=["Workouts"])
app.include_router(templates.router, prefix="/api/templates", tags=["Templates"])
app.include_router(splits.router, prefix="/api/splits", tags=["Splits"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["Analytics"])
app.include_router(coach.router, prefix="/api/coach", tags=["AI Coach"])
app.include_router(programs.router, prefix="/api/programs", tags=["Training Programs"])


@app.get("/")
async def root():
    """Root endpoint."""
    return {"message": "Pulse API", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

