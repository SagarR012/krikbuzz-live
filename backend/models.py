
from sqlalchemy import (
    Column, Integer, String, Float,
    ForeignKey, DateTime, Boolean, UniqueConstraint
)
from sqlalchemy.sql import func
from database import Base


# =========================
# USER MODEL
# =========================

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    points = Column(Integer, default=0)
    role = Column(String(20), default="fan", server_default="fan", nullable=False)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now()
    )


# =========================
# MATCH MODEL
# =========================

class Match(Base):
    __tablename__ = "matches"

    id = Column(Integer, primary_key=True, index=True)
    team1 = Column(String(100), nullable=False)
    team2 = Column(String(100), nullable=False)

    # Current innings score
    batting_team = Column(String(100))
    score = Column(Integer, default=0)
    wickets = Column(Integer, default=0)
    overs = Column(Float, default=0.0)

    # First innings scoreboard
    first_innings_score = Column(Integer, nullable=True)
    first_innings_wickets = Column(Integer, nullable=True)
    first_innings_overs = Column(Float, nullable=True)

    # Current innings number
    current_innings = Column(
        Integer, default=1, server_default="1", nullable=False
    )

    # Target for second innings
    target = Column(
        Integer, default=0, server_default="0", nullable=False
    )

    # Match status and result
    status = Column(String(50), default="upcoming")
    winner = Column(String(100), nullable=True)


# =========================
# BALL MODEL
# =========================

class Ball(Base):
    __tablename__ = "balls"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(
        Integer, ForeignKey("matches.id"), nullable=False
    )
    over_number = Column(Integer)
    ball_number = Column(Integer)
    runs = Column(Integer, default=0)
    event = Column(String(100))
    commentary = Column(String(500))
    created_at = Column(
        DateTime(timezone=True), server_default=func.now()
    )


# =========================
# PREDICTION MODEL
# =========================

class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(
        Integer, ForeignKey("matches.id"), nullable=False
    )
    user_id = Column(
        Integer, ForeignKey("users.id"), nullable=False
    )
    predicted_winner = Column(String(100))
    points = Column(Integer, default=0)


# =========================
# CHAT MODEL
# =========================

class Chat(Base):
    __tablename__ = "chat"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(
        Integer, ForeignKey("matches.id"), nullable=False
    )
    user_id = Column(
        Integer, ForeignKey("users.id"), nullable=False
    )
    message = Column(String(1000), nullable=False)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now()
    )


# =========================
# PLAYER MODEL (NEW)
# =========================

class Player(Base):
    __tablename__ = "players"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(100), nullable=False)
    team = Column(String(100), nullable=False)

    # Batsman, Bowler, All-rounder, Wicketkeeper
    role = Column(String(50), nullable=False)

    batting_style = Column(String(100), nullable=True)
    bowling_style = Column(String(100), nullable=True)

    jersey_number = Column(Integer, nullable=True)

    created_at = Column(
        DateTime(timezone=True), server_default=func.now()
    )


# =========================
# MATCH PLAYER MODEL (NEW)
# =========================

class MatchPlayer(Base):
    __tablename__ = "match_players"

    __table_args__ = (
        UniqueConstraint(
            "match_id", "player_id",
            name="uq_match_player"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    match_id = Column(
        Integer, ForeignKey("matches.id"), nullable=False
    )

    player_id = Column(
        Integer, ForeignKey("players.id"), nullable=False
    )

    team = Column(String(100), nullable=False)

    batting_order = Column(Integer, nullable=True)

    is_playing = Column(Boolean, default=True, nullable=False)
    is_captain = Column(Boolean, default=False, nullable=False)
    is_wicketkeeper = Column(Boolean, default=False, nullable=False)


# =========================
# PLAYER STATISTICS (NEW)
# =========================

class PlayerStats(Base):
    __tablename__ = "player_stats"

    __table_args__ = (
        UniqueConstraint(
            "match_player_id", "innings",
            name="uq_player_innings_stats"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    match_player_id = Column(
        Integer,
        ForeignKey("match_players.id"),
        nullable=False
    )

    innings = Column(Integer, default=1, nullable=False)

    # Batting statistics
    runs = Column(Integer, default=0)
    balls_faced = Column(Integer, default=0)
    fours = Column(Integer, default=0)
    sixes = Column(Integer, default=0)

    is_out = Column(Boolean, default=False)
    dismissal = Column(String(255), nullable=True)

    # Bowling statistics
    balls_bowled = Column(Integer, default=0)
    maidens = Column(Integer, default=0)
    runs_conceded = Column(Integer, default=0)
    wickets = Column(Integer, default=0)
    wides = Column(Integer, default=0)
    no_balls = Column(Integer, default=0)

    # Fielding statistics
    catches = Column(Integer, default=0)
    run_outs = Column(Integer, default=0)
    stumpings = Column(Integer, default=0)
# =========================
# NEXT BALL PREDICTION MODEL
# =========================

class BallPrediction(Base):
    __tablename__ = "ball_predictions"

    __table_args__ = (
        UniqueConstraint(
            "match_id",
            "user_id",
            "delivery_number",
            name="uq_ball_prediction"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    match_id = Column(
        Integer,
        ForeignKey("matches.id"),
        nullable=False
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    delivery_number = Column(
        Integer,
        nullable=False
    )

    predicted_outcome = Column(
        String(30),
        nullable=False
    )

    actual_outcome = Column(
        String(30),
        nullable=True
    )

    points = Column(
        Integer,
        default=0,
        nullable=False
    )

    status = Column(
        String(20),
        default="pending",
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )