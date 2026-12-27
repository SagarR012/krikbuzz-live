
from sqlalchemy.orm import Session
from models import Player, MatchPlayer, PlayerStats, Match


def get_player_career_stats(db: Session, player_id: int):

    # Get player information
    player = db.query(Player).filter(
        Player.id == player_id
    ).first()

    if not player:
        return None

    # Get completed matches in which the player participated
    match_players = (
        db.query(MatchPlayer)
        .join(Match, Match.id == MatchPlayer.match_id)
        .filter(
            MatchPlayer.player_id == player_id,
            MatchPlayer.is_playing == True,
            Match.status == "completed"
        )
        .all()
    )

    total_matches = len({
        mp.match_id for mp in match_players
    })

    match_player_ids = [mp.id for mp in match_players]

    # Get all completed match statistics
    stats = db.query(PlayerStats).filter(
        PlayerStats.match_player_id.in_(match_player_ids)
    ).all()

    # =========================
    # BATTING STATISTICS
    # =========================

    batting_stats = [
        s for s in stats
        if (s.balls_faced or 0) > 0
        or (s.runs or 0) > 0
        or s.is_out
    ]

    batting_innings = len(batting_stats)

    total_runs = sum(s.runs or 0 for s in batting_stats)

    balls_faced = sum(
        s.balls_faced or 0 for s in batting_stats
    )

    fours = sum(s.fours or 0 for s in batting_stats)
    sixes = sum(s.sixes or 0 for s in batting_stats)

    dismissals = sum(
        1 for s in batting_stats if s.is_out
    )

    not_outs = batting_innings - dismissals

    highest_score = max(
        (s.runs or 0 for s in batting_stats),
        default=0
    )

    batting_average = (
        round(total_runs / dismissals, 2)
        if dismissals > 0 else None
    )

    strike_rate = (
        round((total_runs / balls_faced) * 100, 2)
        if balls_faced > 0 else None
    )

    centuries = sum(
        1 for s in batting_stats
        if (s.runs or 0) >= 100
    )

    half_centuries = sum(
        1 for s in batting_stats
        if 50 <= (s.runs or 0) < 100
    )

    ducks = sum(
        1 for s in batting_stats
        if (s.runs or 0) == 0 and s.is_out
    )

    # =========================
    # BOWLING STATISTICS
    # =========================

    bowling_stats = [
        s for s in stats
        if (s.balls_bowled or 0) > 0
        or (s.runs_conceded or 0) > 0
        or (s.wickets or 0) > 0
        or (s.wides or 0) > 0
        or (s.no_balls or 0) > 0
    ]

    bowling_innings = len(bowling_stats)

    balls_bowled = sum(
        s.balls_bowled or 0 for s in bowling_stats
    )

    runs_conceded = sum(
        s.runs_conceded or 0 for s in bowling_stats
    )

    wickets = sum(
        s.wickets or 0 for s in bowling_stats
    )

    maidens = sum(
        s.maidens or 0 for s in bowling_stats
    )

    wides = sum(
        s.wides or 0 for s in bowling_stats
    )

    no_balls = sum(
        s.no_balls or 0 for s in bowling_stats
    )

    overs = f"{balls_bowled // 6}.{balls_bowled % 6}"

    economy = (
        round((runs_conceded * 6) / balls_bowled, 2)
        if balls_bowled > 0 else None
    )

    bowling_average = (
        round(runs_conceded / wickets, 2)
        if wickets > 0 else None
    )

    bowling_strike_rate = (
        round(balls_bowled / wickets, 2)
        if wickets > 0 else None
    )

    best_bowling = "-"

    if bowling_stats:

        best = max(
            bowling_stats,
            key=lambda s: (
                s.wickets or 0,
                -(s.runs_conceded or 0)
            )
        )

        best_bowling = (
            f"{best.wickets or 0}/"
            f"{best.runs_conceded or 0}"
        )

    five_wicket_hauls = sum(
        1 for s in bowling_stats
        if (s.wickets or 0) >= 5
    )

    # =========================
    # FIELDING STATISTICS
    # =========================

    catches = sum(s.catches or 0 for s in stats)

    run_outs = sum(s.run_outs or 0 for s in stats)

    stumpings = sum(s.stumpings or 0 for s in stats)

    # =========================
    # FINAL RESPONSE
    # =========================

    return {
        "player": {
            "id": player.id,
            "name": player.name,
            "team": player.team,
            "role": player.role,
            "batting_style": player.batting_style,
            "bowling_style": player.bowling_style,
            "jersey_number": player.jersey_number
        },

        "matches": total_matches,

        "batting": {
            "innings": batting_innings,
            "runs": total_runs,
            "balls_faced": balls_faced,
            "highest_score": highest_score,
            "average": batting_average,
            "strike_rate": strike_rate,
            "not_outs": not_outs,
            "fours": fours,
            "sixes": sixes,
            "centuries": centuries,
            "half_centuries": half_centuries,
            "ducks": ducks
        },

        "bowling": {
            "innings": bowling_innings,
            "balls_bowled": balls_bowled,
            "overs": overs,
            "maidens": maidens,
            "runs_conceded": runs_conceded,
            "wickets": wickets,
            "economy": economy,
            "average": bowling_average,
            "strike_rate": bowling_strike_rate,
            "best_bowling": best_bowling,
            "five_wicket_hauls": five_wicket_hauls,
            "wides": wides,
            "no_balls": no_balls
        },

        "fielding": {
            "catches": catches,
            "run_outs": run_outs,
            "stumpings": stumpings
        }
    }
