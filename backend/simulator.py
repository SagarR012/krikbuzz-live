import asyncio
import random
import logging

from database import SessionLocal
from models import Match, Ball
from websocket_manager import manager


# Match configuration
BALL_DELAY = 3
MAX_OVERS = 5
MAX_BALLS = MAX_OVERS * 6
MAX_WICKETS = 10

active_matches = set()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def generate_ball():

    event = random.choices(
        [
            "dot",
            "single",
            "double",
            "triple",
            "four",
            "six",
            "wicket"
        ],
        weights=[25, 30, 12, 3, 15, 8, 7],
        k=1
    )[0]

    events = {
        "dot": (0, "Dot ball! Good bowling."),
        "single": (1, "Quick single taken."),
        "double": (2, "Good running! Two runs."),
        "triple": (3, "Excellent running! Three runs."),
        "four": (4, "FOUR! Brilliant boundary!"),
        "six": (6, "SIX! Massive hit into the stands!"),
        "wicket": (0, "OUT! A huge breakthrough!")
    }

    runs, commentary = events[event]

    return event, runs, commentary


def calculate_overs(ball_count):

    completed_overs = ball_count // 6
    remaining_balls = ball_count % 6

    return float(f"{completed_overs}.{remaining_balls}")


def calculate_crr(score, balls_completed):

    if balls_completed == 0:
        return 0.0

    return round((score * 6) / balls_completed, 2)


def calculate_rrr(runs_required, balls_remaining):

    if balls_remaining <= 0:
        return None if runs_required > 0 else 0.0

    return round(
        (runs_required * 6) / balls_remaining, 2
    )


async def broadcast_event(match_id, data):

    await manager.broadcast(match_id, data)


async def simulate_match(match_id: int):

    # Prevent duplicate simulations
    if match_id in active_matches:
        logger.warning(
            "Match %s is already running!", match_id
        )
        return

    active_matches.add(match_id)

    try:

        first_innings_score = None
        first_innings_wickets = None
        first_innings_overs = None

        second_innings_score = 0
        target = 0

        # Get match information
        with SessionLocal() as db:

            match = db.get(Match, match_id)

            if not match:
                logger.error(
                    "Match %s not found", match_id
                )
                return

            first_team = match.team1
            second_team = match.team2

            match.first_innings_score = None
            match.first_innings_wickets = None
            match.first_innings_overs = None
            match.current_innings = 1
            match.target = 0
            match.winner = None

            db.commit()

        # Common scoreboard data
        def scoreboard_data():

            balls_remaining = max(
                MAX_BALLS - balls_completed, 0
            )

            runs_required = (
                max(target - score, 0)
                if innings == 2
                else 0
            )

            return {
                "match_id": match_id,
                "team1": first_team,
                "team2": second_team,
                "innings": innings,
                "current_innings": innings,
                "batting_team": batting_team,
                "score": score,
                "wickets": wickets,
                "overs": calculate_overs(
                    balls_completed
                ),
                "first_innings_score":
                    first_innings_score,
                "first_innings_wickets":
                    first_innings_wickets,
                "first_innings_overs":
                    first_innings_overs,
                "target": target,
                "crr": calculate_crr(
                    score, balls_completed
                ),
                "rrr": calculate_rrr(
                    runs_required, balls_remaining
                ) if innings == 2 else None,
                "runs_required": runs_required,
                "balls_remaining": balls_remaining,
                "max_overs": MAX_OVERS,
                "status": "live"
            }

        # Start both innings
        for innings in [1, 2]:

            score = 0
            wickets = 0
            balls_completed = 0

            batting_team = (
                first_team
                if innings == 1
                else second_team
            )

            target = (
                first_innings_score + 1
                if innings == 2
                else 0
            )

            # Update current innings in database
            with SessionLocal() as db:

                match = db.get(Match, match_id)

                if not match:
                    return

                match.batting_team = batting_team
                match.score = 0
                match.wickets = 0
                match.overs = 0.0
                match.status = "live"

                match.current_innings = innings
                match.target = target

                db.commit()

            # Broadcast innings start
            await broadcast_event(match_id, {
                **scoreboard_data(),
                "type": "innings_start"
            })

            logger.info(
                "Match %s | Innings %s | %s batting",
                match_id,
                innings,
                batting_team
            )

            # Simulate each ball
            for ball_count in range(1, MAX_BALLS + 1):

                await asyncio.sleep(BALL_DELAY)

                event, runs, commentary = generate_ball()

                score += runs
                balls_completed = ball_count

                if event == "wicket":
                    wickets += 1

                overs = calculate_overs(balls_completed)

                ball_number = ((ball_count - 1) % 6) + 1
                over_number = (ball_count - 1) // 6

                # Save ball and match information
                with SessionLocal() as db:

                    match = db.get(Match, match_id)

                    if not match:
                        return

                    match.score = score
                    match.wickets = wickets
                    match.overs = overs
                    match.batting_team = batting_team
                    match.current_innings = innings
                    match.status = "live"
                    match.target = target

                    ball = Ball(
                        match_id=match_id,
                        over_number=over_number,
                        ball_number=ball_number,
                        runs=runs,
                        event=event,
                        commentary=(
                            f"Innings {innings}: "
                            f"{commentary}"
                        )
                    )

                    db.add(ball)
                    db.commit()

                # Broadcast live scoreboard
                await broadcast_event(match_id, {
                    **scoreboard_data(),
                    "type": "score_update",
                    "runs": runs,
                    "event": event,
                    "ball_number": ball_number,
                    "over_number": over_number,
                    "commentary": commentary
                })

                logger.info(
                    "Match %s | Innings %s | "
                    "%s | %s/%s | Overs %s",
                    match_id,
                    innings,
                    batting_team,
                    score,
                    wickets,
                    overs
                )

                # Stop if all wickets are lost
                if wickets >= MAX_WICKETS:
                    break

                # Stop if target is achieved
                if innings == 2 and score >= target:
                    break

            # Save first innings scoreboard
            if innings == 1:

                first_innings_score = score
                first_innings_wickets = wickets
                first_innings_overs = calculate_overs(
                    balls_completed
                )

                with SessionLocal() as db:

                    match = db.get(Match, match_id)

                    if not match:
                        return

                    match.first_innings_score = (
                        first_innings_score
                    )

                    match.first_innings_wickets = (
                        first_innings_wickets
                    )

                    match.first_innings_overs = (
                        first_innings_overs
                    )

                    match.target = first_innings_score + 1

                    db.commit()

                logger.info(
                    "First innings completed: %s %s/%s",
                    first_team,
                    first_innings_score,
                    first_innings_wickets
                )

                # Broadcast innings break
                await broadcast_event(match_id, {
                    **scoreboard_data(),
                    "type": "innings_break",
                    "target": first_innings_score + 1
                })

            else:

                second_innings_score = score

        # Calculate final result
        if second_innings_score > first_innings_score:

            winner = second_team

            result = (
                f"{second_team} won by "
                f"{MAX_WICKETS - wickets} wickets"
            )

        elif second_innings_score < first_innings_score:

            winner = first_team

            result = (
                f"{first_team} won by "
                f"{first_innings_score - second_innings_score}"
                " runs"
            )

        else:

            winner = "Tie"
            result = "Match tied!"

        # Save final match result
        with SessionLocal() as db:

            match = db.get(Match, match_id)

            if not match:
                return

            match.winner = winner
            match.status = "completed"
            match.current_innings = 2
            match.target = first_innings_score + 1

            db.commit()

        # Broadcast final scoreboard
        await broadcast_event(match_id, {
            **scoreboard_data(),
            "type": "match_completed",
            "winner": winner,
            "result": result,
            "second_innings_score": second_innings_score,
            "rrr": None,
            "status": "completed"
        })

        logger.info(
            "Match %s completed | %s",
            match_id,
            result
        )

    except Exception:

        logger.exception(
            "Simulation error for match %s",
            match_id
        )

        try:

            with SessionLocal() as db:

                match = db.get(Match, match_id)

                if match:
                    match.status = "interrupted"
                    db.commit()

            await broadcast_event(match_id, {
                "type": "match_interrupted",
                "match_id": match_id,
                "status": "interrupted",
                "message": "Match simulation interrupted."
            })

        except Exception:

            logger.exception(
                "Could not update interrupted match status"
            )

    finally:

        active_matches.discard(match_id)

        logger.info(
            "Simulation task released for match %s",
            match_id
        )