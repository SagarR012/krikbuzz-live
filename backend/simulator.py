from sqlalchemy import func

from prediction_service import (
    settle_ball_predictions,
    settle_winner_predictions,
    cancel_pending_predictions
)
import asyncio
import random
import logging

from database import SessionLocal
from models import Match, Ball, Player, MatchPlayer, PlayerStats
from websocket_manager import manager


# =========================
# MATCH CONFIGURATION
# =========================

BALL_DELAY = 3
MAX_OVERS = 5
MAX_BALLS = MAX_OVERS * 6
MAX_WICKETS = 10

active_matches = set()
live_match_data = {}

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# =========================
# GENERATE BALL EVENT
# =========================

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


# =========================
# NORMALIZE PLAYER ROLE
# =========================

def normalize_role(role):

    return (
        role.lower()
        .replace("-", "")
        .replace(" ", "")
    )


# =========================
# GENERATE WICKET DISMISSAL
# =========================

def generate_dismissal(striker, bowler, fielding_team):

    dismissal_type = random.choices(
        [
            "caught",
            "bowled",
            "lbw",
            "run_out",
            "stumped"
        ],
        weights=[45, 25, 20, 7, 3],
        k=1
    )[0]

    batsman_name = striker[1]
    bowler_name = bowler[1]

    fielder = None

    if dismissal_type == "caught":

        fielder = random.choice(fielding_team)

        dismissal = (
            f"c {fielder[1]} b {bowler_name}"
        )

        if fielder[0] == bowler[0]:

            dismissal = f"c & b {bowler_name}"

            commentary = (
                f"OUT! {batsman_name} is caught "
                f"and bowled by {bowler_name}!"
            )

        else:

            commentary = (
                f"OUT! {batsman_name} is caught by "
                f"{fielder[1]}, bowled by {bowler_name}!"
            )

    elif dismissal_type == "bowled":

        dismissal = f"b {bowler_name}"

        commentary = (
            f"OUT! Bowled! {bowler_name} "
            f"knocks over {batsman_name}'s stumps!"
        )

    elif dismissal_type == "lbw":

        dismissal = f"lbw b {bowler_name}"

        commentary = (
            f"OUT! LBW! {batsman_name} is trapped "
            f"leg before wicket by {bowler_name}!"
        )

    elif dismissal_type == "run_out":

        fielder = random.choice(fielding_team)

        dismissal = f"run out ({fielder[1]})"

        commentary = (
            f"OUT! Run out! Brilliant fielding "
            f"by {fielder[1]}. "
            f"{batsman_name} is short of the crease!"
        )

    else:

        keepers = [
            player for player in fielding_team
            if normalize_role(player[2])
            in ("wicketkeeper", "wicketkeeperbatsman",
                "wicketkeeperbatter")
        ]

        if keepers:

            fielder = keepers[0]

            dismissal = (
                f"st {fielder[1]} b {bowler_name}"
            )

            commentary = (
                f"OUT! Stumped! {fielder[1]} "
                f"removes the bails to dismiss "
                f"{batsman_name}, bowled by {bowler_name}!"
            )

        else:

            dismissal_type = "bowled"

            dismissal = f"b {bowler_name}"

            commentary = (
                f"OUT! {batsman_name} is "
                f"bowled by {bowler_name}!"
            )

    return (
        dismissal_type,
        dismissal,
        fielder,
        commentary
    )


# =========================
# SCORE CALCULATIONS
# =========================

def calculate_overs(ball_count):

    completed_overs = ball_count // 6
    remaining_balls = ball_count % 6

    return float(
        f"{completed_overs}.{remaining_balls}"
    )


def calculate_crr(score, balls_completed):

    if balls_completed == 0:
        return 0.0

    return round(
        (score * 6) / balls_completed, 2
    )


def calculate_rrr(runs_required, balls_remaining):

    if balls_remaining <= 0:
        return None if runs_required > 0 else 0.0

    return round(
        (runs_required * 6) / balls_remaining, 2
    )


# =========================
# PLAYER STATISTICS
# =========================

def get_player_stats(db, player, innings):

    if player is None:
        return None

    stats = db.query(PlayerStats).filter_by(
        match_player_id=player[0],
        innings=innings
    ).first()

    if not stats:
        return None

    return {
        "match_player_id": player[0],
        "name": player[1],
        "role": player[2],

        # Batting statistics
        "runs": stats.runs,
        "balls_faced": stats.balls_faced,
        "fours": stats.fours,
        "sixes": stats.sixes,
        "is_out": stats.is_out,
        "dismissal": stats.dismissal,

        "strike_rate": round(
            stats.runs * 100 / stats.balls_faced, 2
        ) if stats.balls_faced else 0.0,

        # Bowling statistics
        "overs": calculate_overs(
            stats.balls_bowled
        ),

        "balls_bowled": stats.balls_bowled,
        "maidens": stats.maidens,
        "runs_conceded": stats.runs_conceded,
        "wickets": stats.wickets,
        "wides": stats.wides,
        "no_balls": stats.no_balls,

        "economy": round(
            stats.runs_conceded * 6 /
            stats.balls_bowled, 2
        ) if stats.balls_bowled else 0.0,

        # Fielding statistics
        "catches": stats.catches,
        "run_outs": stats.run_outs,
        "stumpings": stats.stumpings
    }


# =========================
# LIVE MATCH DATA
# =========================

def get_live_match_data(match_id):

    return live_match_data.get(match_id, {})


# =========================
# WEBSOCKET BROADCAST
# =========================

async def broadcast_event(match_id, data):

    live_match_data[match_id] = {
        **live_match_data.get(match_id, {}),
        **data
    }

    await manager.broadcast(match_id, data)


# =========================
# MATCH SIMULATOR
# =========================

async def simulate_match(match_id: int):

    if match_id in active_matches:

        logger.warning(
            "Match %s is already running!",
            match_id
        )

        return

    active_matches.add(match_id)

    try:

        first_innings_score = None
        first_innings_wickets = None
        first_innings_overs = None

        second_innings_score = 0
        target = 0

        # =========================
        # LOAD MATCH AND PLAYING XI
        # =========================

        with SessionLocal() as db:

            match = db.get(Match, match_id)

            if not match:

                logger.error(
                    "Match %s not found",
                    match_id
                )

                return

            first_team = match.team1
            second_team = match.team2

            # Prevent duplicate deliveries
            if db.query(Ball).filter_by(
                match_id=match_id
            ).first():

                logger.warning(
                    "Match %s already has deliveries",
                    match_id
                )

                return

            roster = {}

            for team in (first_team, second_team):

                rows = (
                    db.query(MatchPlayer, Player)
                    .join(
                        Player,
                        Player.id == MatchPlayer.player_id
                    )
                    .filter(
                        MatchPlayer.match_id == match_id,
                        MatchPlayer.team == team,
                        MatchPlayer.is_playing.is_(True)
                    )
                    .all()
                )

                rows.sort(
                    key=lambda row: (
                        row[0].batting_order is None,
                        row[0].batting_order or 0,
                        row[0].id
                    )
                )

                if len(rows) != 11:

                    raise ValueError(
                        f"{team} requires exactly "
                        "11 playing players"
                    )

                eligible = [
                    p for mp, p in rows
                    if normalize_role(p.role)
                    in ("bowler", "allrounder")
                ]

                if len(eligible) < 2:

                    raise ValueError(
                        f"{team} requires at least "
                        "two bowlers or all-rounders"
                    )

                roster[team] = [
                    (mp.id, player.name, player.role)
                    for mp, player in rows
                ]

            match.first_innings_score = None
            match.first_innings_wickets = None
            match.first_innings_overs = None
            match.current_innings = 1
            match.target = 0
            match.winner = None

            db.commit()

        live_match_data.pop(match_id, None)

        # =========================
        # LIVE SCOREBOARD DATA
        # =========================

        def scoreboard_data():

            balls_remaining = max(
                MAX_BALLS - balls_completed, 0
            )

            runs_required = (
                max(target - score, 0)
                if innings == 2
                else 0
            )

            innings_finished = (
                balls_completed >= MAX_BALLS
                or wickets >= MAX_WICKETS
                or (
                    innings == 2
                    and score >= target
                )
            )

            current_bowler = (
                bowling[
                    (balls_completed // 6)
                    % len(bowling)
                ]
                if not innings_finished
                else None
            )

            with SessionLocal() as db:

                striker_stats = (
                    get_player_stats(
                        db, striker, innings
                    )
                    if not innings_finished
                    else None
                )

                non_striker_stats = (
                    get_player_stats(
                        db, non_striker, innings
                    )
                    if not innings_finished
                    else None
                )

                bowler_stats = get_player_stats(
                    db,
                    current_bowler,
                    innings
                )

            return {
                "match_id": match_id,
                "team1": first_team,
                "team2": second_team,

                "innings": innings,
                "current_innings": innings,

                "batting_team": batting_team,
                "bowling_team": bowling_team,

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
                    score,
                    balls_completed
                ),

                "rrr": calculate_rrr(
                    runs_required,
                    balls_remaining
                ) if innings == 2 else None,

                "runs_required": runs_required,
                "balls_remaining": balls_remaining,
                "max_overs": MAX_OVERS,

                "striker": (
                    striker[1]
                    if not innings_finished
                    else None
                ),

                "non_striker": (
                    non_striker[1]
                    if not innings_finished
                    else None
                ),

                "current_bowler": (
                    current_bowler[1]
                    if current_bowler
                    else None
                ),

                "striker_stats": striker_stats,
                "non_striker_stats": non_striker_stats,
                "bowler_stats": bowler_stats,

                "status": "live"
            }

        # =========================
        # START BOTH INNINGS
        # =========================

        for innings in [1, 2]:

            score = 0
            wickets = 0
            balls_completed = 0

            batting_team = (
                first_team
                if innings == 1
                else second_team
            )

            bowling_team = (
                second_team
                if innings == 1
                else first_team
            )

            target = (
                first_innings_score + 1
                if innings == 2
                else 0
            )

            batting = roster[batting_team]

            bowling = [
                p for p in roster[bowling_team]
                if normalize_role(p[2])
                in ("bowler", "allrounder")
            ]

            if len(bowling) < 2:

                raise ValueError(
                    f"{bowling_team} requires "
                    "at least two bowlers"
                )

            # Opening batsmen
            striker, non_striker = batting[:2]

            next_batter = 2
            over_runs = 0

            # =========================
            # INITIALIZE INNINGS
            # =========================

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

                # Initialize player statistics
                for player in (
                    batting + roster[bowling_team]
                ):

                    existing = (
                        db.query(PlayerStats)
                        .filter_by(
                            match_player_id=player[0],
                            innings=innings
                        )
                        .first()
                    )

                    if not existing:

                        db.add(
                            PlayerStats(
                                match_player_id=player[0],
                                innings=innings
                            )
                        )

                db.commit()

            await broadcast_event(match_id, {
                **scoreboard_data(),
                "type": "innings_start",
                "dismissal": None,
                "dismissal_type": None,
                "fielder": None
            })

            logger.info(
                "Match %s | Innings %s | %s batting",
                match_id,
                innings,
                batting_team
            )

            # =========================
            # BALL-BY-BALL SIMULATION
            # =========================

            for ball_count in range(
                1, MAX_BALLS + 1
            ):

                await asyncio.sleep(BALL_DELAY)

                event, runs, commentary = (
                    generate_ball()
                )

                score += runs
                balls_completed = ball_count

                if event == "wicket":
                    wickets += 1

                overs = calculate_overs(
                    balls_completed
                )

                ball_number = (
                    (ball_count - 1) % 6
                ) + 1

                over_number = (
                    ball_count - 1
                ) // 6

                bowler = bowling[
                    over_number % len(bowling)
                ]

                over_runs += runs

                delivery_batsman = striker[1]
                delivery_bowler = bowler[1]

                # =========================
                # WICKET DISMISSAL DETAILS
                # =========================

                dismissal = None
                dismissal_type = None
                fielder = None

                if event == "wicket":

                    (
                        dismissal_type,
                        dismissal,
                        fielder,
                        commentary
                    ) = generate_dismissal(
                        striker,
                        bowler,
                        roster[bowling_team]
                    )

                commentary = (
                    f"{delivery_bowler} to "
                    f"{delivery_batsman}: "
                    f"{commentary}"
                )

                # =========================
                # SAVE BALL AND STATISTICS
                # =========================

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

                    # Batting statistics
                    batter_stats = (
                        db.query(PlayerStats)
                        .filter_by(
                            match_player_id=striker[0],
                            innings=innings
                        )
                        .one()
                    )

                    batter_stats.runs += runs
                    batter_stats.balls_faced += 1

                    batter_stats.fours += int(
                        event == "four"
                    )

                    batter_stats.sixes += int(
                        event == "six"
                    )

                    # Bowling statistics
                    bowler_stats = (
                        db.query(PlayerStats)
                        .filter_by(
                            match_player_id=bowler[0],
                            innings=innings
                        )
                        .one()
                    )

                    bowler_stats.balls_bowled += 1
                    bowler_stats.runs_conceded += runs

                    # =========================
                    # UPDATE WICKET STATISTICS
                    # =========================

                    if event == "wicket":

                        batter_stats.is_out = True
                        batter_stats.dismissal = dismissal

                        # Run-outs are not credited
                        # to the bowler
                        if dismissal_type != "run_out":

                            bowler_stats.wickets += 1

                        # Update fielding statistics
                        if fielder is not None:

                            fielder_stats = (
                                db.query(PlayerStats)
                                .filter_by(
                                    match_player_id=fielder[0],
                                    innings=innings
                                )
                                .one()
                            )

                            if dismissal_type == "caught":

                                fielder_stats.catches += 1

                            elif dismissal_type == "run_out":

                                fielder_stats.run_outs += 1

                            elif dismissal_type == "stumped":

                                fielder_stats.stumpings += 1

                    # Maiden over
                    if (
                        ball_number == 6
                        and over_runs == 0
                    ):

                        bowler_stats.maidens += 1

                    db.add(ball)
                    db.flush()

                    # Calculate sequential delivery number
                    delivery_number = db.query(
                        func.count(Ball.id)
                    ).filter(
                        Ball.match_id == match_id
                    ).scalar()

                    # Settle next-ball predictions
                    prediction_results = settle_ball_predictions(
                        db=db,
                        match_id=match_id,
                        delivery_number=delivery_number,
                        actual_outcome=event
                    )

                    db.commit()

                    logger.info(
                        "Match %s | Delivery %s | Predictions settled: %s",
                        match_id,
                        delivery_number,
                        len(prediction_results)
                    )

                # =========================
                # UPDATE CURRENT BATSMEN
                # =========================

                innings_finished = (
                    wickets >= MAX_WICKETS
                    or balls_completed >= MAX_BALLS
                    or (
                        innings == 2
                        and score >= target
                    )
                )

                if not innings_finished:

                    # New batsman after wicket
                    if event == "wicket":

                        if next_batter < len(batting):

                            striker = batting[
                                next_batter
                            ]

                            next_batter += 1

                    # Rotate strike after odd runs
                    elif runs % 2:

                        striker, non_striker = (
                            non_striker,
                            striker
                        )

                    # Rotate strike after over
                    if ball_number == 6:

                        striker, non_striker = (
                            non_striker,
                            striker
                        )

                if ball_number == 6:
                    over_runs = 0

                # =========================
                # BROADCAST LIVE SCORE
                # =========================

                await broadcast_event(match_id, {
                    **scoreboard_data(),

                    "type": "score_update",

                    "runs": runs,
                    "event": event,

                    "ball_number": ball_number,
                    "over_number": over_number,

                    "delivery_batsman":
                        delivery_batsman,

                    "delivery_bowler":
                        delivery_bowler,

                    # Wicket details
                    "dismissal": dismissal,

                    "dismissal_type": dismissal_type,

                    "fielder": (
                        fielder[1]
                        if fielder is not None
                        else None
                    ),

                    "commentary": (
                        f"Innings {innings}: "
                        f"{commentary}"
                    )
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

                if event == "wicket":

                    logger.info(
                        "WICKET | %s | %s",
                        delivery_batsman,
                        dismissal
                    )

                if innings_finished:
                    break

            # =========================
            # FIRST INNINGS COMPLETED
            # =========================

            if innings == 1:

                first_innings_score = score
                first_innings_wickets = wickets

                first_innings_overs = (
                    calculate_overs(
                        balls_completed
                    )
                )

                target = first_innings_score + 1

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

                    match.target = target

                    db.commit()

                logger.info(
                    "First innings completed: "
                    "%s %s/%s",
                    first_team,
                    first_innings_score,
                    first_innings_wickets
                )

                await broadcast_event(match_id, {
                    **scoreboard_data(),
                    "type": "innings_break",
                    "target": target
                })

            else:

                second_innings_score = score

        # =========================
        # CALCULATE MATCH RESULT
        # =========================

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

        # =========================
        # SAVE FINAL RESULT
        # =========================

        with SessionLocal() as db:

            match = db.get(Match, match_id)

            if not match:
                return

            match.winner = winner
            match.status = "completed"
            match.current_innings = 2
            match.target = first_innings_score + 1

            # Settle match winner predictions
            winner_prediction_results = settle_winner_predictions(
                db=db,
                match_id=match_id,
                winner=winner
            )

            # Cancel predictions for unplayed deliveries
            cancelled_predictions = cancel_pending_predictions(
                db=db,
                match_id=match_id
            )

            db.commit()

            logger.info(
                "Match %s | Winner predictions settled: %s",
                match_id,
                len(winner_prediction_results)
            )

            logger.info(
                "Match %s | Cancelled predictions: %s",
                match_id,
                cancelled_predictions
            )

        # =========================
        # BROADCAST MATCH COMPLETION
        # =========================

        await broadcast_event(match_id, {
            **scoreboard_data(),

            "type": "match_completed",
            "winner": winner,
            "result": result,

            "second_innings_score":
                second_innings_score,

            "striker": None,
            "non_striker": None,
            "current_bowler": None,

            "striker_stats": None,
            "non_striker_stats": None,
            "bowler_stats": None,

            "rrr": None,
            "status": "completed"
        })

        logger.info(
            "Match %s completed | %s",
            match_id,
            result
        )

    # =========================
    # ERROR HANDLING
    # =========================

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

                "striker": None,
                "non_striker": None,
                "current_bowler": None,

                "striker_stats": None,
                "non_striker_stats": None,
                "bowler_stats": None,

                "message":
                    "Match simulation interrupted."
            })

        except Exception:

            logger.exception(
                "Could not update interrupted "
                "match status"
            )

    finally:

        active_matches.discard(match_id)

        live_match_data.pop(match_id, None)

        logger.info(
            "Simulation task released for match %s",
            match_id
        )