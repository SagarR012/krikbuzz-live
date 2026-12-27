
from typing import Literal
from pydantic import BaseModel, EmailStr, Field, ConfigDict


# =========================
# USER SCHEMAS
# =========================

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: int
    username: str
    email: EmailStr
    points: int
    role: Literal["fan", "admin"] = "fan"

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    token: str
    user: UserResponse
    access_token: str
    token_type: str = "bearer"


# =========================
# LIVE PLAYER STATISTICS
# =========================

class LivePlayerStats(BaseModel):
    match_player_id: int
    name: str
    role: str

    # Batting statistics
    runs: int = 0
    balls_faced: int = 0
    fours: int = 0
    sixes: int = 0
    strike_rate: float = 0.0

    is_out: bool = False
    dismissal: str | None = None

    # Bowling statistics
    overs: float = 0.0
    balls_bowled: int = 0
    maidens: int = 0
    runs_conceded: int = 0
    wickets: int = 0
    wides: int = 0
    no_balls: int = 0
    economy: float = 0.0

    # Fielding statistics
    catches: int = 0
    run_outs: int = 0
    stumpings: int = 0

    model_config = ConfigDict(from_attributes=True)


# =========================
# MATCH SCHEMAS
# =========================

class MatchCreate(BaseModel):
    team1: str = Field(min_length=2, max_length=100)
    team2: str = Field(min_length=2, max_length=100)


class MatchResponse(BaseModel):
    id: int
    team1: str
    team2: str

    # Current innings scoreboard
    batting_team: str | None
    bowling_team: str | None = None

    score: int
    wickets: int
    overs: float

    # First innings scoreboard
    first_innings_score: int | None = None
    first_innings_wickets: int | None = None
    first_innings_overs: float | None = None

    # Innings and target
    current_innings: int = 1
    target: int = 0

    # Match calculations
    crr: float = 0.0
    rrr: float | None = None
    runs_required: int = 0
    balls_remaining: int = 30
    max_overs: int = 5

    # Current playing players
    striker: str | None = None
    non_striker: str | None = None
    current_bowler: str | None = None

    # Live player statistics
    striker_stats: LivePlayerStats | None = None
    non_striker_stats: LivePlayerStats | None = None
    bowler_stats: LivePlayerStats | None = None

    # Match status and result
    status: str
    winner: str | None = None
    result: str | None = None

    model_config = ConfigDict(from_attributes=True)


# =========================
# BALL RESPONSE
# =========================

class BallResponse(BaseModel):
    id: int
    match_id: int
    over_number: int
    ball_number: int
    runs: int
    event: str
    commentary: str

    model_config = ConfigDict(from_attributes=True)


# =========================
# PLAYER CREATE SCHEMA
# =========================

class PlayerCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    team: str = Field(min_length=2, max_length=100)
    role: str = Field(min_length=2, max_length=50)

    batting_style: str | None = Field(
        default=None, max_length=100
    )

    bowling_style: str | None = Field(
        default=None, max_length=100
    )

    jersey_number: int | None = Field(
        default=None, ge=0, le=999
    )


# =========================
# PLAYER UPDATE SCHEMA
# =========================

class PlayerUpdate(BaseModel):
    name: str | None = Field(
        default=None, min_length=2, max_length=100
    )

    team: str | None = Field(
        default=None, min_length=2, max_length=100
    )

    role: str | None = Field(
        default=None, min_length=2, max_length=50
    )

    batting_style: str | None = Field(
        default=None, max_length=100
    )

    bowling_style: str | None = Field(
        default=None, max_length=100
    )

    jersey_number: int | None = Field(
        default=None, ge=0, le=999
    )


# =========================
# PLAYER RESPONSE SCHEMA
# =========================

class PlayerResponse(BaseModel):
    id: int
    name: str
    team: str
    role: str

    batting_style: str | None = None
    bowling_style: str | None = None
    jersey_number: int | None = None

    model_config = ConfigDict(from_attributes=True)


# =========================
# MATCH PLAYER CREATE
# =========================

class MatchPlayerCreate(BaseModel):
    player_id: int = Field(gt=0)

    team: str = Field(
        min_length=2, max_length=100
    )

    batting_order: int | None = Field(
        default=None, ge=1, le=11
    )

    is_playing: bool = True
    is_captain: bool = False
    is_wicketkeeper: bool = False


# =========================
# MATCH PLAYER RESPONSE
# =========================

class MatchPlayerResponse(BaseModel):
    id: int
    match_id: int
    player_id: int
    team: str

    batting_order: int | None = None

    is_playing: bool
    is_captain: bool
    is_wicketkeeper: bool

    model_config = ConfigDict(from_attributes=True)


# =========================
# PLAYER STATISTICS
# =========================

class PlayerStatsResponse(BaseModel):
    id: int
    match_player_id: int
    innings: int

    # Batting statistics
    runs: int = 0
    balls_faced: int = 0
    fours: int = 0
    sixes: int = 0

    is_out: bool = False
    dismissal: str | None = None

    # Bowling statistics
    balls_bowled: int = 0
    maidens: int = 0
    runs_conceded: int = 0
    wickets: int = 0
    wides: int = 0
    no_balls: int = 0

    # Fielding statistics
    catches: int = 0
    run_outs: int = 0
    stumpings: int = 0

    model_config = ConfigDict(from_attributes=True)
