
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel

from database import get_db
from models import User, Match, Ball, Prediction, BallPrediction
from auth import get_current_user


router = APIRouter(
    prefix="/api/predictions",
    tags=["Predictions"]
)


BALL_POINTS = {
    "dot": 10,
    "single": 10,
    "double": 15,
    "triple": 20,
    "four": 20,
    "six": 25,
    "wicket": 30
}

WINNER_POINTS = 50


# Request schemas

class WinnerPredictionRequest(BaseModel):
    match_id: int
    predicted_winner: str


class BallPredictionRequest(BaseModel):
    match_id: int
    predicted_outcome: str


# =========================
# MATCH WINNER PREDICTION
# =========================

@router.post("/winner")
def predict_winner(
    data: WinnerPredictionRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    match = db.query(Match).filter(
        Match.id == data.match_id
    ).with_for_update().first()

    if not match:
        raise HTTPException(404, "Match not found")

    if match.status.lower() not in ["upcoming", "live"]:
        raise HTTPException(400, "Predictions are closed")

    if match.current_innings != 1:
        raise HTTPException(400, "Winner predictions are closed")

    if data.predicted_winner not in [match.team1, match.team2]:
        raise HTTPException(400, "Invalid team")

    existing = db.query(Prediction).filter(
        Prediction.match_id == data.match_id,
        Prediction.user_id == user.id
    ).first()

    if existing:
        raise HTTPException(409, "You already predicted this match")

    prediction = Prediction(
        match_id=data.match_id,
        user_id=user.id,
        predicted_winner=data.predicted_winner,
        points=0
    )

    db.add(prediction)
    db.commit()
    db.refresh(prediction)

    return {
        "message": "Winner prediction submitted successfully",
        "prediction_id": prediction.id,
        "predicted_winner": prediction.predicted_winner
    }


# =========================
# NEXT BALL PREDICTION
# =========================

@router.post("/next-ball")
def predict_next_ball(
    data: BallPredictionRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    outcome = data.predicted_outcome.strip().lower()

    if outcome not in BALL_POINTS:
        raise HTTPException(400, "Invalid ball outcome")

    match = db.query(Match).filter(
        Match.id == data.match_id
    ).with_for_update().first()

    if not match:
        raise HTTPException(404, "Match not found")

    if match.status.lower() != "live":
        raise HTTPException(400, "Match is not live")

    total_deliveries = db.query(func.count(Ball.id)).filter(
        Ball.match_id == data.match_id
    ).scalar()

    next_delivery = total_deliveries + 1

    existing = db.query(BallPrediction).filter(
        BallPrediction.match_id == data.match_id,
        BallPrediction.user_id == user.id,
        BallPrediction.delivery_number == next_delivery
    ).first()

    if existing:
        raise HTTPException(
            409,
            "You already predicted this delivery"
        )

    prediction = BallPrediction(
        match_id=data.match_id,
        user_id=user.id,
        delivery_number=next_delivery,
        predicted_outcome=outcome,
        status="pending",
        points=0
    )

    db.add(prediction)
    db.commit()
    db.refresh(prediction)

    return {
        "message": "Ball prediction submitted successfully",
        "prediction_id": prediction.id,
        "delivery_number": next_delivery,
        "predicted_outcome": outcome,
        "possible_points": BALL_POINTS[outcome]
    }


# =========================
# MY PREDICTIONS
# =========================

@router.get("/my")
def my_predictions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    winner_predictions = db.query(Prediction).filter(
        Prediction.user_id == user.id
    ).order_by(Prediction.id.desc()).all()

    ball_predictions = db.query(BallPrediction).filter(
        BallPrediction.user_id == user.id
    ).order_by(BallPrediction.id.desc()).all()

    return {
        "total_points": user.points or 0,
        "winner_predictions": winner_predictions,
        "ball_predictions": ball_predictions
    }


# =========================
# LEADERBOARD
# =========================

@router.get("/leaderboard")
def leaderboard(db: Session = Depends(get_db)):

    users = db.query(User).filter(
        User.role == "fan"
    ).order_by(
        func.coalesce(User.points, 0).desc(),
        User.id.asc()
    ).limit(100).all()

    return [
        {
            "rank": index + 1,
            "user_id": user.id,
            "username": user.username,
            "points": user.points or 0
        }
        for index, user in enumerate(users)
    ]
