
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from auth import require_admin
import models
import schemas

# Career statistics import
from career_stats import get_player_career_stats


router = APIRouter(
    prefix="/api/players",
    tags=["Players"]
)


# =========================
# CREATE PLAYER
# =========================

@router.post(
    "",
    response_model=schemas.PlayerResponse,
    status_code=201
)
def create_player(
    player: schemas.PlayerCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    existing_player = db.query(models.Player).filter(
        func.lower(models.Player.name) == player.name.lower(),
        func.lower(models.Player.team) == player.team.lower()
    ).first()

    if existing_player:
        raise HTTPException(
            status_code=400,
            detail="Player already exists in this team"
        )

    new_player = models.Player(
        **player.model_dump()
    )

    db.add(new_player)
    db.commit()
    db.refresh(new_player)

    return new_player


# =========================
# GET ALL PLAYERS
# =========================

@router.get(
    "",
    response_model=list[schemas.PlayerResponse]
)
def get_players(
    db: Session = Depends(get_db)
):
    return db.query(models.Player).order_by(
        models.Player.team,
        models.Player.name
    ).all()


# =========================
# GET PLAYERS BY TEAM
# =========================

@router.get(
    "/team/{team}",
    response_model=list[schemas.PlayerResponse]
)
def get_team_players(
    team: str,
    db: Session = Depends(get_db)
):
    return db.query(models.Player).filter(
        func.lower(models.Player.team) == team.lower()
    ).order_by(models.Player.name).all()


# =========================
# GET PLAYER CAREER STATS
# =========================

@router.get("/{player_id}/career-stats")
def player_career_statistics(
    player_id: int,
    db: Session = Depends(get_db)
):
    career_stats = get_player_career_stats(
        db=db,
        player_id=player_id
    )

    if career_stats is None:
        raise HTTPException(
            status_code=404,
            detail="Player not found"
        )

    return career_stats


# =========================
# GET SINGLE PLAYER
# =========================

@router.get(
    "/{player_id}",
    response_model=schemas.PlayerResponse
)
def get_player(
    player_id: int,
    db: Session = Depends(get_db)
):
    player = db.query(models.Player).filter(
        models.Player.id == player_id
    ).first()

    if not player:
        raise HTTPException(
            status_code=404,
            detail="Player not found"
        )

    return player


# =========================
# UPDATE PLAYER
# =========================

@router.put(
    "/{player_id}",
    response_model=schemas.PlayerResponse
)
def update_player(
    player_id: int,
    updated_player: schemas.PlayerUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    player = db.query(models.Player).filter(
        models.Player.id == player_id
    ).first()

    if not player:
        raise HTTPException(
            status_code=404,
            detail="Player not found"
        )

    update_data = updated_player.model_dump(
        exclude_unset=True
    )

    for field in ("name", "team", "role"):
        if field in update_data and update_data[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be null"
            )

    name = update_data.get("name", player.name)
    team = update_data.get("team", player.team)

    duplicate = db.query(models.Player).filter(
        func.lower(models.Player.name) == name.lower(),
        func.lower(models.Player.team) == team.lower(),
        models.Player.id != player_id
    ).first()

    if duplicate:
        raise HTTPException(
            status_code=400,
            detail="Player already exists in this team"
        )

    for key, value in update_data.items():
        setattr(player, key, value)

    db.commit()
    db.refresh(player)

    return player


# =========================
# DELETE PLAYER
# =========================

@router.delete("/{player_id}")
def delete_player(
    player_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    player = db.query(models.Player).filter(
        models.Player.id == player_id
    ).first()

    if not player:
        raise HTTPException(
            status_code=404,
            detail="Player not found"
        )

    assigned_match = db.query(models.MatchPlayer).filter(
        models.MatchPlayer.player_id == player_id
    ).first()

    if assigned_match:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a player assigned to a match"
        )

    db.delete(player)
    db.commit()

    return {
        "message": "Player deleted successfully",
        "player_id": player_id
    }
