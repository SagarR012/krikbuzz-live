
import asyncio

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import Match, Ball, User, Player, MatchPlayer

from schemas import (
    MatchCreate,
    MatchResponse,
    BallResponse,
    MatchPlayerCreate,
    MatchPlayerResponse
)

from auth import get_current_user
from simulator import simulate_match, active_matches


router = APIRouter(
    prefix="/api/matches",
    tags=["Matches"]
)


# =========================
# CREATE MATCH
# =========================

@router.post("", response_model=MatchResponse, status_code=201)
def create_match(
    match: MatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    team1 = match.team1.strip()
    team2 = match.team2.strip()

    if not team1 or not team2 or team1.lower() == team2.lower():
        raise HTTPException(
            status_code=400,
            detail="Enter two different teams"
        )

    new_match = Match(
        team1=team1,
        team2=team2,
        batting_team=team1,
        score=0,
        wickets=0,
        overs=0.0,
        status="upcoming"
    )

    db.add(new_match)
    db.commit()
    db.refresh(new_match)

    return new_match


# =========================
# GET ALL MATCHES
# =========================

@router.get("", response_model=list[MatchResponse])
def get_matches(db: Session = Depends(get_db)):
    return db.query(Match).order_by(
        Match.id.desc()
    ).all()


# =========================
# GET LIVE MATCHES
# =========================

@router.get("/live", response_model=list[MatchResponse])
def get_live_matches(db: Session = Depends(get_db)):
    return db.query(Match).filter(
        Match.status == "live"
    ).all()


# =========================
# GET SPECIFIC MATCH
# =========================

@router.get("/{match_id}", response_model=MatchResponse)
def get_match(
    match_id: int,
    db: Session = Depends(get_db)
):
    match = db.query(Match).filter(
        Match.id == match_id
    ).first()

    if not match:
        raise HTTPException(
            status_code=404,
            detail="Match not found"
        )

    return match


# =========================
# BALL-BY-BALL COMMENTARY
# =========================

@router.get(
    "/{match_id}/balls",
    response_model=list[BallResponse]
)
def get_match_balls(
    match_id: int,
    db: Session = Depends(get_db)
):
    match = get_match(match_id, db)

    return db.query(Ball).filter(
        Ball.match_id == match.id
    ).order_by(Ball.id.asc()).all()


# =========================
# VALIDATE PLAYER ASSIGNMENT
# =========================

def validate_assignment(
    match,
    player,
    data,
    db,
    exclude_id=None
):
    if match.status != "upcoming":
        raise HTTPException(
            status_code=400,
            detail="Squad can only be modified before the match starts"
        )

    team = data.team.strip().lower()

    teams = {
        match.team1.lower(): match.team1,
        match.team2.lower(): match.team2
    }

    if team not in teams:
        raise HTTPException(
            status_code=400,
            detail="Team does not belong to this match"
        )

    if player.team.strip().lower() != team:
        raise HTTPException(
            status_code=400,
            detail="Player does not belong to the selected team"
        )

    team_name = teams[team]

    query = db.query(MatchPlayer).filter(
        MatchPlayer.match_id == match.id,
        MatchPlayer.team == team_name
    )

    if exclude_id is not None:
        query = query.filter(
            MatchPlayer.id != exclude_id
        )

    if not data.is_playing and (
        data.is_captain or data.is_wicketkeeper
    ):
        raise HTTPException(
            status_code=400,
            detail="Captain and wicketkeeper must be playing"
        )

    if data.is_playing:
        playing = query.filter(
            MatchPlayer.is_playing == True
        )

        if playing.count() >= 11:
            raise HTTPException(
                status_code=400,
                detail="Playing XI is already full"
            )

        if data.batting_order is not None:
            if playing.filter(
                MatchPlayer.batting_order == data.batting_order
            ).first():
                raise HTTPException(
                    status_code=400,
                    detail="Batting order already assigned"
                )

    if data.is_captain and query.filter(
        MatchPlayer.is_captain == True
    ).first():
        raise HTTPException(
            status_code=400,
            detail="Captain already assigned"
        )

    if data.is_wicketkeeper and query.filter(
        MatchPlayer.is_wicketkeeper == True
    ).first():
        raise HTTPException(
            status_code=400,
            detail="Wicketkeeper already assigned"
        )

    return team_name


# =========================
# ASSIGN PLAYER TO MATCH
# =========================

@router.post(
    "/{match_id}/players",
    response_model=MatchPlayerResponse,
    status_code=201
)
def assign_player(
    match_id: int,
    data: MatchPlayerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    match = get_match(match_id, db)

    player = db.query(Player).filter(
        Player.id == data.player_id
    ).first()

    if not player:
        raise HTTPException(
            status_code=404,
            detail="Player not found"
        )

    existing = db.query(MatchPlayer).filter(
        MatchPlayer.match_id == match_id,
        MatchPlayer.player_id == data.player_id
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Player already assigned to this match"
        )

    team_name = validate_assignment(
        match, player, data, db
    )

    match_player = MatchPlayer(
        match_id=match_id,
        player_id=data.player_id,
        team=team_name,
        batting_order=data.batting_order,
        is_playing=data.is_playing,
        is_captain=data.is_captain,
        is_wicketkeeper=data.is_wicketkeeper
    )

    db.add(match_player)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Player assignment conflict"
        )

    db.refresh(match_player)

    return match_player


# =========================
# GET MATCH PLAYERS
# =========================

@router.get(
    "/{match_id}/players",
    response_model=list[MatchPlayerResponse]
)
def get_match_players(
    match_id: int,
    db: Session = Depends(get_db)
):
    get_match(match_id, db)

    return db.query(MatchPlayer).filter(
        MatchPlayer.match_id == match_id
    ).order_by(
        MatchPlayer.team,
        MatchPlayer.batting_order
    ).all()


# =========================
# UPDATE MATCH PLAYER
# =========================

@router.put(
    "/{match_id}/players/{player_id}",
    response_model=MatchPlayerResponse
)
def update_match_player(
    match_id: int,
    player_id: int,
    data: MatchPlayerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    match = get_match(match_id, db)

    if data.player_id != player_id:
        raise HTTPException(
            status_code=400,
            detail="Player ID mismatch"
        )

    assignment = db.query(MatchPlayer).filter(
        MatchPlayer.match_id == match_id,
        MatchPlayer.player_id == player_id
    ).first()

    if not assignment:
        raise HTTPException(
            status_code=404,
            detail="Player assignment not found"
        )

    player = db.query(Player).filter(
        Player.id == player_id
    ).first()

    if not player:
        raise HTTPException(
            status_code=404,
            detail="Player not found"
        )

    team_name = validate_assignment(
        match, player, data, db,
        exclude_id=assignment.id
    )

    assignment.team = team_name
    assignment.batting_order = data.batting_order
    assignment.is_playing = data.is_playing
    assignment.is_captain = data.is_captain
    assignment.is_wicketkeeper = data.is_wicketkeeper

    db.commit()
    db.refresh(assignment)

    return assignment


# =========================
# REMOVE MATCH PLAYER
# =========================

@router.delete("/{match_id}/players/{player_id}")
def remove_match_player(
    match_id: int,
    player_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    match = get_match(match_id, db)

    if match.status != "upcoming":
        raise HTTPException(
            status_code=400,
            detail="Cannot remove players after match starts"
        )

    assignment = db.query(MatchPlayer).filter(
        MatchPlayer.match_id == match_id,
        MatchPlayer.player_id == player_id
    ).first()

    if not assignment:
        raise HTTPException(
            status_code=404,
            detail="Player assignment not found"
        )

    db.delete(assignment)
    db.commit()

    return {
        "message": "Player removed successfully",
        "match_id": match_id,
        "player_id": player_id
    }


# =========================
# START MATCH SIMULATION
# =========================

@router.post("/{match_id}/start")
async def start_match(
    match_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    match = get_match(match_id, db)

    if match.status == "live" or match_id in active_matches:
        raise HTTPException(
            status_code=400,
            detail="Match is already running"
        )

    if match.status == "completed":
        raise HTTPException(
            status_code=400,
            detail="Match is already completed"
        )

    if match.status != "upcoming":
        raise HTTPException(
            status_code=400,
            detail="Please create a new match"
        )

    match.status = "live"
    db.commit()

    asyncio.create_task(simulate_match(match_id))

    return {
        "message": "Match simulation started",
        "match_id": match_id,
        "status": "live"
    }
