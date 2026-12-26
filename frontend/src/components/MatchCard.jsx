import { Link } from "react-router-dom";

export default function MatchCard({ match }) {

  // Match configuration
  const MAX_OVERS = 5;
  const MAX_BALLS = MAX_OVERS * 6;

  const target = Number(match.target ?? 0);
  const score = Number(match.score ?? 0);
  const overs = Number(match.overs ?? 0);

  // Convert cricket overs into completed balls
  const completedOvers = Math.floor(overs);
  const ballsInOver = Math.round(
    (overs - completedOvers) * 10
  );

  const ballsCompleted =
    completedOvers * 6 + ballsInOver;

  // Calculate chase information
  const runsRequired = Math.max(0, target - score);

  const ballsRemaining = Math.max(
    0,
    MAX_BALLS - ballsCompleted
  );

  const requiredRunRate =
    ballsRemaining > 0
      ? ((runsRequired * 6) / ballsRemaining).toFixed(2)
      : "0.00";

  return (
    <Link
      to={`/matches/${match.id}`}
      className="block"
    >
      <div className="bg-white rounded-xl shadow-md border p-5 hover:shadow-lg hover:scale-[1.02] transition-all duration-200 cursor-pointer">

        {/* Match Status */}
        <div className="flex justify-between items-center mb-4">

          <span className={`font-bold uppercase ${
            match.status === "live"
              ? "text-red-600 animate-pulse"
              : match.status === "completed"
              ? "text-green-600"
              : "text-blue-600"
          }`}>
            {match.status}
          </span>

          <span className="text-sm text-gray-500">
            Match #{match.id}
          </span>

        </div>

        {/* Team Names */}
        <h2 className="text-xl font-bold text-gray-800">
          {match.team1} vs {match.team2}
        </h2>

        {/* Live Score */}
        <div className="mt-4">

          <p className="text-gray-600 font-medium">
            {match.batting_team}
          </p>

          <p className="text-3xl font-bold text-gray-900">
            {match.score ?? 0}/{match.wickets ?? 0}
          </p>

          <p className="text-sm text-gray-500 mt-1">
            Overs: {match.overs ?? 0}
          </p>

        </div>

        {/* Second Innings Target */}
        {target > 0 && (
          <div className="mt-3">

            <p className="text-amber-600 font-bold">
              Target: {target}
            </p>

            {match.status === "live" && (
              <div className="mt-2 bg-green-50 border border-green-200 rounded-lg p-3">

                {runsRequired > 0 &&
                  ballsRemaining > 0 &&
                  (match.wickets ?? 0) < 10 && (
                    <>
                      <p className="text-sm text-green-700 font-semibold">
                        {match.batting_team} need {runsRequired} runs from {ballsRemaining} balls.
                      </p>

                      <p className="text-xs text-gray-600 mt-2">
                        Required Run Rate: {requiredRunRate}
                      </p>
                    </>
                )}

                {runsRequired === 0 && (
                  <p className="text-sm text-green-700 font-bold">
                    Target achieved!
                  </p>
                )}

              </div>
            )}

          </div>
        )}

        {/* Match Winner */}
        {match.winner && (
          <p className="mt-4 text-green-600 font-semibold">
            Winner: {match.winner}
          </p>
        )}

        {/* Footer */}
        <div className="border-t mt-4 pt-3 flex justify-between items-center">

          <p className="text-sm text-gray-500">
            Krikbuzz Live
          </p>

          <span className="text-sm text-blue-600 font-semibold">
            View Match →
          </span>

        </div>

      </div>
    </Link>
  );
}
