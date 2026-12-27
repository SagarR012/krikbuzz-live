
from pathlib import Path
from sqlalchemy import text
from database import engine

import shutil
import ast

BASE_DIR = Path(__file__).resolve().parent

# =========================
# BACKUP EXISTING FILES
# =========================

backup_dir = BASE_DIR / "role_backup"
backup_dir.mkdir(exist_ok=True)

for filename in ["models.py", "matches.py", "players.py"]:
    backup = backup_dir / filename

    if not backup.exists():
        shutil.copy2(BASE_DIR / filename, backup)

print("Existing source files backed up.")


# =========================
# UPDATE USER MODEL
# =========================

models_path = BASE_DIR / "models.py"
models_code = models_path.read_text(encoding="utf-8")

if 'role = Column(String(20)' not in models_code:

    old = "    points = Column(Integer, default=0)"

    new = """    points = Column(Integer, default=0)
    role = Column(String(20), default="fan", server_default="fan", nullable=False)"""

    if old not in models_code:
        raise RuntimeError("User model could not be updated.")

    models_code = models_code.replace(old, new, 1)

ast.parse(models_code)


# =========================
# PROTECT MATCH MANAGEMENT
# =========================

matches_path = BASE_DIR / "matches.py"
matches_code = matches_path.read_text(encoding="utf-8")

matches_code = matches_code.replace(
    "from auth import get_current_user",
    "from auth import require_admin"
)

matches_code = matches_code.replace(
    "Depends(get_current_user)",
    "Depends(require_admin)"
)

ast.parse(matches_code)


# =========================
# PROTECT PLAYER MANAGEMENT
# =========================

players_path = BASE_DIR / "players.py"
players_code = players_path.read_text(encoding="utf-8")

if "from auth import require_admin" not in players_code:

    players_code = players_code.replace(
        "from database import get_db",
        "from database import get_db\nfrom auth import require_admin"
    )

players_code = players_code.replace(
    """def create_player(
    player: schemas.PlayerCreate,
    db: Session = Depends(get_db)
):""",
    """def create_player(
    player: schemas.PlayerCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):"""
)

players_code = players_code.replace(
    """def update_player(
    player_id: int,
    updated_player: schemas.PlayerUpdate,
    db: Session = Depends(get_db)
):""",
    """def update_player(
    player_id: int,
    updated_player: schemas.PlayerUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):"""
)

players_code = players_code.replace(
    """def delete_player(
    player_id: int,
    db: Session = Depends(get_db)
):""",
    """def delete_player(
    player_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):"""
)

ast.parse(players_code)


# =========================
# SAFE DATABASE MIGRATION
# =========================

with engine.begin() as conn:

    conn.execute(text("""
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS role
        VARCHAR(20) NOT NULL DEFAULT 'fan'
    """))

print("Database role column created successfully.")


# =========================
# SAVE UPDATED FILES
# =========================

models_path.write_text(models_code, encoding="utf-8")
matches_path.write_text(matches_code, encoding="utf-8")
players_path.write_text(players_code, encoding="utf-8")

print("models.py updated successfully.")
print("matches.py updated successfully.")
print("players.py updated successfully.")


# =========================
# DISPLAY EXISTING USERS
# =========================

with engine.connect() as conn:

    users = conn.execute(text("""
        SELECT id, username, email, role
        FROM users
        ORDER BY id
    """)).mappings().all()

    print("\nExisting users:")

    for user in users:
        print(dict(user))

print("\nRole setup completed successfully.")
print("Existing database records preserved.")
