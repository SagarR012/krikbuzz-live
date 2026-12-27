
from sqlalchemy.orm import Session
from database import engine
from models import Player


# =========================
# INDIA PLAYERS
# =========================

india_players = [
    ("Rohit Sharma", "Batsman", "Right-hand bat", None, 45),
    ("Shubman Gill", "Batsman", "Right-hand bat", None, 77),
    ("Virat Kohli", "Batsman", "Right-hand bat", None, 18),
    ("Shreyas Iyer", "Batsman", "Right-hand bat", None, 41),
    ("KL Rahul", "Wicketkeeper", "Right-hand bat", None, 1),
    ("Hardik Pandya", "All-rounder", "Right-hand bat", "Right-arm fast-medium", 33),
    ("Ravindra Jadeja", "All-rounder", "Left-hand bat", "Left-arm orthodox", 8),
    ("Kuldeep Yadav", "Bowler", "Left-hand bat", "Left-arm wrist spin", 23),
    ("Mohammed Shami", "Bowler", "Right-hand bat", "Right-arm fast", 11),
    ("Mohammed Siraj", "Bowler", "Right-hand bat", "Right-arm fast", 73),
    ("Jasprit Bumrah", "Bowler", "Right-hand bat", "Right-arm fast", 93),
]


# =========================
# AUSTRALIA PLAYERS
# =========================

australia_players = [
    ("Travis Head", "Batsman", "Left-hand bat", "Right-arm offbreak", 62),
    ("David Warner", "Batsman", "Left-hand bat", None, 31),
    ("Mitchell Marsh", "All-rounder", "Right-hand bat", "Right-arm medium", 8),
    ("Steve Smith", "Batsman", "Right-hand bat", "Right-arm legbreak", 49),
    ("Marnus Labuschagne", "Batsman", "Right-hand bat", "Right-arm legbreak", 33),
    ("Glenn Maxwell", "All-rounder", "Right-hand bat", "Right-arm offbreak", 32),
    ("Josh Inglis", "Wicketkeeper", "Right-hand bat", None, 48),
    ("Pat Cummins", "Bowler", "Right-hand bat", "Right-arm fast", 30),
    ("Mitchell Starc", "Bowler", "Left-hand bat", "Left-arm fast", 56),
    ("Adam Zampa", "Bowler", "Right-hand bat", "Right-arm legbreak", 63),
    ("Josh Hazlewood", "Bowler", "Left-hand bat", "Right-arm fast", 38),
]


# =========================
# INSERT PLAYERS
# =========================

def seed_players():

    db = Session(bind=engine)

    added = 0
    skipped = 0

    try:

        teams = {
            "India": india_players,
            "Australia": australia_players
        }

        for team, players in teams.items():

            for name, role, batting, bowling, jersey in players:

                existing = db.query(Player).filter(
                    Player.name == name,
                    Player.team == team
                ).first()

                if existing:
                    print(f"Already exists: {name}")
                    skipped += 1
                    continue

                player = Player(
                    name=name,
                    team=team,
                    role=role,
                    batting_style=batting,
                    bowling_style=bowling,
                    jersey_number=jersey
                )

                db.add(player)
                added += 1

                print(f"Added: {name} - {team}")

        db.commit()

        print("\n==============================")
        print("PLAYER CREATION SUCCESSFUL")
        print("==============================")
        print(f"Players added: {added}")
        print(f"Players skipped: {skipped}")
        print(f"Total players: {db.query(Player).count()}")

    except Exception as e:

        db.rollback()
        print(f"Error: {e}")

    finally:

        db.close()


if __name__ == "__main__":
    seed_players()
