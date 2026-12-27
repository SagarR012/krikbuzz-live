
from sqlalchemy.orm import Session
from database import engine
from models import Match, Player, MatchPlayer
from seed_players import india_players, australia_players


def seed_match():
    db = Session(bind=engine)

    try:
        # Create a new match
        match = Match(
            team1="India",
            team2="Australia",
            batting_team="India",
            score=0,
            wickets=0,
            overs=0,
            current_innings=1,
            target=0,
            status="upcoming"
        )

        db.add(match)
        db.flush()

        # Assign players to each team
        teams = [
            ("India", india_players,
             "Rohit Sharma", "KL Rahul"),

            ("Australia", australia_players,
             "Pat Cummins", "Josh Inglis")
        ]

        for team, players, captain, wicketkeeper in teams:

            for order, player_data in enumerate(players, start=1):

                name = player_data[0]

                player = db.query(Player).filter(
                    Player.name == name,
                    Player.team == team
                ).first()

                if not player:
                    raise ValueError(f"Player not found: {name}")

                match_player = MatchPlayer(
                    match_id=match.id,
                    player_id=player.id,
                    team=team,
                    batting_order=order,
                    is_playing=True,
                    is_captain=(name == captain),
                    is_wicketkeeper=(name == wicketkeeper)
                )

                db.add(match_player)

                print(f"{team} | {order}. {name}")

        db.commit()

        print("\nMatch created successfully!")
        print(f"Match ID: {match.id}")
        print("India players: 11")
        print("Australia players: 11")
        print("Total assigned players: 22")
        print("Match status: upcoming")

    except Exception as e:
        db.rollback()
        print(f"Error: {e}")

    finally:
        db.close()


if __name__ == "__main__":
    seed_match()
