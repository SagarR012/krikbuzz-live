
import asyncio
import logging

from sqlalchemy import text
from database import SessionLocal
from models import Match, Player, MatchPlayer
from simulator import simulate_match, normalize_role

logger = logging.getLogger(__name__)

DEMO_TEAMS = ("India", "Australia")
MATCH_INTERVAL = 10
RETRY_INTERVAL = 5

demo_task = None


# =========================
# CREATE AUTOMATIC DEMO MATCH
# =========================

def create_demo_match():

    with SessionLocal() as db:

        rosters = {}

        for team in DEMO_TEAMS:

            players = (
                db.query(Player)
                .filter(Player.team == team)
                .order_by(Player.id)
                .all()
            )

            if len(players) < 11:
                raise ValueError(
                    f"{team} requires at least 11 players"
                )

            bowlers = [
                p for p in players
                if normalize_role(p.role)
                in ("bowler", "allrounder")
            ]

            if len(bowlers) < 2:
                raise ValueError(
                    f"{team} requires at least two bowlers"
                )

            selected = bowlers[:2]

            selected += [
                p for p in players
                if p not in selected
            ][:9]

            selected.sort(
                key=lambda p: normalize_role(p.role) == "bowler"
            )

            rosters[team] = selected

        match = Match(
            team1=DEMO_TEAMS[0],
            team2=DEMO_TEAMS[1],
            batting_team=DEMO_TEAMS[0],
            score=0,
            wickets=0,
            overs=0.0,
            status="upcoming",
            current_innings=1,
            target=0
        )

        db.add(match)
        db.flush()

        match_id = match.id

        for team, players in rosters.items():

            for order, player in enumerate(players, 1):

                db.add(
                    MatchPlayer(
                        match_id=match_id,
                        player_id=player.id,
                        team=team,
                        batting_order=order,
                        is_playing=True,
                        is_captain=(order == 1),
                        is_wicketkeeper=(
                            normalize_role(player.role)
                            in (
                                "wicketkeeper",
                                "wicketkeeperbatsman",
                                "wicketkeeperbatter"
                            )
                        )
                    )
                )

        db.execute(
            text("""
                INSERT INTO demo_matches (match_id)
                VALUES (:match_id)
            """),
            {"match_id": match_id}
        )

        db.commit()

        logger.info(
            "Automatic demo match created: %s",
            match_id
        )

        return match_id


# =========================
# RECOVER INTERRUPTED MATCHES
# =========================

def initialize_demo_service():

    with SessionLocal() as db:

        db.execute(text("""
            CREATE TABLE IF NOT EXISTS demo_matches (
                match_id INTEGER PRIMARY KEY
                REFERENCES matches(id) ON DELETE CASCADE
            )
        """))

        db.execute(text("""
            UPDATE matches
            SET status = 'interrupted'
            WHERE id IN (
                SELECT match_id FROM demo_matches
            )
            AND status IN ('live', 'upcoming')
        """))

        db.commit()


# =========================
# CONTINUOUS DEMO LOOP
# =========================

async def demo_match_loop():

    logger.info("Always-live demo service started")

    # PostgreSQL lock prevents multiple backend
    # workers from running duplicate demo loops.
    from database import engine

    with engine.connect() as lock_connection:

        acquired = lock_connection.execute(
            text("SELECT pg_try_advisory_lock(726301)")
        ).scalar()

        lock_connection.commit()

        if not acquired:
            logger.info("Demo service already running")
            return

        try:

            initialize_demo_service()

            while True:

                match_id = None

                try:

                    match_id = create_demo_match()

                    await simulate_match(match_id)

                    logger.info(
                        "Demo match %s finished",
                        match_id
                    )

                    await asyncio.sleep(MATCH_INTERVAL)

                except asyncio.CancelledError:

                    if match_id is not None:

                        with SessionLocal() as db:

                            match = db.get(Match, match_id)

                            if match and match.status in (
                                "live", "upcoming"
                            ):
                                match.status = "interrupted"
                                db.commit()

                    raise

                except Exception:

                    logger.exception(
                        "Automatic demo match failed"
                    )

                    await asyncio.sleep(RETRY_INTERVAL)

        finally:

            lock_connection.execute(
                text("SELECT pg_advisory_unlock(726301)")
            )

            lock_connection.commit()


# =========================
# START DEMO SERVICE
# =========================

async def start_demo_service():

    global demo_task

    if demo_task is None or demo_task.done():

        demo_task = asyncio.create_task(
            demo_match_loop()
        )


# =========================
# STOP DEMO SERVICE
# =========================

async def stop_demo_service():

    global demo_task

    if demo_task is not None:

        demo_task.cancel()

        try:
            await demo_task

        except asyncio.CancelledError:
            pass

        finally:
            demo_task = None
