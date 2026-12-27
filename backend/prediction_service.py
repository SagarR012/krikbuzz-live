from sqlalchemy.orm import Session
from sqlalchemy import func

from models import User, Prediction, BallPrediction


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


# =========================
# UPDATE USER POINTS
# =========================

def award_points(db: Session, user_id: int, points: int):

    if points <= 0:
        return

    db.query(User).filter(
        User.id == user_id
    ).update(
        {
            User.points: func.coalesce(User.points, 0) + points
        },
        synchronize_session=False
    )


# =========================
# SETTLE BALL PREDICTIONS
# =========================

def settle_ball_predictions(
    db: Session,
    match_id: int,
    delivery_number: int,
    actual_outcome: str
):

    actual_outcome = actual_outcome.strip().lower()

    predictions = db.query(BallPrediction).filter(
        BallPrediction.match_id == match_id,
        BallPrediction.delivery_number == delivery_number,
        BallPrediction.status == "pending"
    ).with_for_update().all()

    results = []

    for prediction in predictions:

        correct = (
            prediction.predicted_outcome == actual_outcome
        )

        points = (
            BALL_POINTS.get(actual_outcome, 0)
            if correct else 0
        )

        prediction.actual_outcome = actual_outcome
        prediction.points = points
        prediction.status = (
            "correct" if correct else "incorrect"
        )

        award_points(
            db,
            prediction.user_id,
            points
        )

        results.append({
            "prediction_id": prediction.id,
            "user_id": prediction.user_id,
            "delivery_number": delivery_number,
            "actual_outcome": actual_outcome,
            "status": prediction.status,
            "points": points
        })

    db.flush()

    return results


# =========================
# SETTLE WINNER PREDICTIONS
# =========================

def settle_winner_predictions(
    db: Session,
    match_id: int,
    winner: str
):

    predictions = db.query(Prediction).filter(
        Prediction.match_id == match_id
    ).with_for_update().all()

    results = []

    for prediction in predictions:

        if prediction.points and prediction.points > 0:
            continue

        correct = (
            prediction.predicted_winner == winner
        )

        points = WINNER_POINTS if correct else 0

        prediction.points = points

        award_points(
            db,
            prediction.user_id,
            points
        )

        results.append({
            "prediction_id": prediction.id,
            "user_id": prediction.user_id,
            "predicted_winner": prediction.predicted_winner,
            "actual_winner": winner,
            "status": "correct" if correct else "incorrect",
            "points": points
        })

    db.flush()

    return results


# =========================
# CANCEL UNPLAYED PREDICTIONS
# =========================

def cancel_pending_predictions(
    db: Session,
    match_id: int
):

    predictions = db.query(BallPrediction).filter(
        BallPrediction.match_id == match_id,
        BallPrediction.status == "pending"
    ).with_for_update().all()

    for prediction in predictions:

        prediction.status = "cancelled"
        prediction.points = 0

    db.flush()

    return len(predictions)