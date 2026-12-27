
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Radio,
  Trophy,
  Clock,
  Activity,
} from "lucide-react";

export default function MatchCard({ match }) {
  const MAX_OVERS = 5;
  const MAX_BALLS = MAX_OVERS * 6;

  const status = match.status;
  const isLive = status === "live";
  const isCompleted = status === "completed";
  const isUpcoming = status === "upcoming";

  const target = Number(match.target ?? 0);
  const score = Number(match.score ?? 0);
  const wickets = Number(match.wickets ?? 0);
  const overs = Number(match.overs ?? 0);

  const completedOvers = Math.floor(overs);
  const ballsInOver = Math.round(
    (overs - completedOvers) * 10
  );

  const ballsCompleted =
    completedOvers * 6 + ballsInOver;

  const runsRequired = Math.max(0, target - score);

  const ballsRemaining = Math.max(
    0,
    MAX_BALLS - ballsCompleted
  );

  const requiredRunRate =
    ballsRemaining > 0
      ? ((runsRequired * 6) / ballsRemaining).toFixed(2)
      : "—";

  const progress = Math.min(
    100,
    (ballsCompleted / MAX_BALLS) * 100
  );

  const isSecondInnings =
    Number(match.current_innings) === 2 || target > 0;

  const getTeamInitials = (name) => {
    if (!name) return "—";

    const cleanName = name.replace(/[^a-zA-Z0-9 ]/g, "");

    const words = cleanName.trim().split(/\s+/);

    return words.length > 1
      ? words.map((word) => word[0]).join("").slice(0, 3).toUpperCase()
      : cleanName.slice(0, 3).toUpperCase();
  };

  const getTeamScore = (team) => {
    if (isUpcoming) return "—";

    if (team === match.batting_team) {
      return `${score}/${wickets}`;
    }

    if (
      isSecondInnings &&
      match.first_innings_score != null
    ) {
      return `${match.first_innings_score}/${match.first_innings_wickets ?? 0}`;
    }

    return "—";
  };

  const teams = [match.team1, match.team2];

  return (
    <Link
      to={`/matches/${match.id}`}
      className="block h-full group"
    >
      <div className="h-full flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg hover:border-emerald-500/50 hover:shadow-emerald-500/10 hover:-translate-y-1 transition-all duration-300">

        {/* Top Accent */}
        <div
          className={`h-1 ${
            isLive
              ? "bg-emerald-500"
              : isCompleted
              ? "bg-slate-500"
              : "bg-blue-500"
          }`}
        />

        <div className="p-5 flex flex-col flex-1">

          {/* Match Status */}
          <div className="flex items-center justify-between mb-5">

            {isLive ? (
              <div className="flex items-center gap-2 text-red-400 text-xs font-bold tracking-wider">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
                </span>
                LIVE
              </div>
            ) : isCompleted ? (
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold tracking-wider">
                <Trophy size={14} />
                COMPLETED
              </div>
            ) : (
              <div className="flex items-center gap-2 text-blue-400 text-xs font-bold tracking-wider">
                <Clock size={14} />
                {isUpcoming ? "UPCOMING" : status?.toUpperCase()}
              </div>
            )}

            <span className="text-xs text-slate-400">
              Match #{match.id}
            </span>

          </div>

          <div className="border-t border-slate-800 mb-5" />

          {/* Teams and Scores */}
          <div className="space-y-5">

            {teams.map((team, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">

                  {/* Team Logo */}
                  <div
                    className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center font-bold text-sm ${
                      index === 0
                        ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                        : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                    }`}
                  >
                    {getTeamInitials(team)}
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-slate-100 font-semibold truncate">
                      {team}
                    </h3>

                    {team === match.batting_team && isLive && (
                      <span className="text-xs text-emerald-400">
                        Batting
                      </span>
                    )}
                  </div>

                </div>

                <div className="text-right shrink-0">

                  <p className="text-2xl font-bold text-white tabular-nums">
                    {getTeamScore(team)}
                  </p>

                  {!isUpcoming &&
                    team === match.batting_team && (
                      <p className="text-xs text-slate-400">
                        ({overs} ov)
                      </p>
                    )}

                  {!isUpcoming &&
                    isSecondInnings &&
                    team !== match.batting_team &&
                    match.first_innings_overs != null && (
                      <p className="text-xs text-slate-400">
                        ({match.first_innings_overs} ov)
                      </p>
                    )}

                </div>
              </div>
            ))}

          </div>

          {/* Innings Information */}
          {!isUpcoming && (
            <div className="mt-5">

              <div className="flex items-center justify-between mb-2 text-xs">

                <span className="text-slate-400 flex items-center gap-1.5">
                  <Activity size={13} />
                  {isSecondInnings
                    ? "2nd Innings"
                    : "1st Innings"}
                </span>

                <span className="text-slate-400">
                  {overs}/{MAX_OVERS} Overs
                </span>

              </div>

              {/* Overs Progress Bar */}
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>

            </div>
          )}

          {/* Upcoming Match */}
          {isUpcoming && (
            <div className="mt-5 bg-blue-500/5 border border-blue-500/15 rounded-xl p-3">
              <p className="text-sm text-blue-400 font-medium flex items-center gap-2">
                <Clock size={15} />
                Match yet to begin
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Stay tuned for live updates.
              </p>
            </div>
          )}

          {/* Target and Chase Information */}
          {target > 0 && (
            <div className="mt-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-3">

              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-400">
                  Target
                </span>
                <span className="text-emerald-400 font-bold">
                  {target}
                </span>
              </div>

              {isLive &&
                runsRequired > 0 &&
                ballsRemaining > 0 &&
                wickets < 10 && (
                  <>
                    <p className="text-sm text-emerald-300 font-medium mt-2">
                      {match.batting_team} need {runsRequired} runs from {ballsRemaining} balls.
                    </p>

                    <p className="text-xs text-slate-400 mt-2">
                      Required Run Rate:{" "}
                      <span className="text-white font-semibold">
                        {requiredRunRate}
                      </span>
                    </p>
                  </>
                )}

              {isLive && runsRequired === 0 && (
                <p className="text-sm text-emerald-400 font-semibold mt-2">
                  Target achieved!
                </p>
              )}

            </div>
          )}

          {/* Match Result */}
          {match.winner && (
            <div className="mt-4 flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3">

              <Trophy
                size={19}
                className="text-emerald-400 shrink-0"
              />

              <div>
                <p className="text-xs text-slate-400">
                  Match Result
                </p>

                <p className="text-sm font-semibold text-emerald-400">
                  {match.winner.toLowerCase() === "tie"
                    ? "Match tied"
                    : `${match.winner} won the match`}
                </p>
              </div>

            </div>
          )}

          {/* Card Footer */}
          <div className="mt-auto pt-5">

            <div className="border-t border-slate-800 pt-4 flex items-center justify-between">

              <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                <Radio size={13} />
                Krikbuzz Live
              </div>

              <span className="flex items-center gap-2 text-sm text-emerald-400 font-semibold group-hover:text-emerald-300">
                View Match
                <ArrowRight
                  size={16}
                  className="group-hover:translate-x-1 transition-transform"
                />
              </span>

            </div>

          </div>

        </div>
      </div>
    </Link>
  );
}
