
import { useEffect, useState } from "react";
import { getLeaderboard } from "../services/api";

export default function Leaderboard() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let fetching = false;

    async function loadLeaderboard() {
      if (fetching) return;
      fetching = true;

      try {
        const result = await getLeaderboard();

        const rows = Array.isArray(result)
          ? result
          : result.leaderboard ?? result.users ?? result.rankings;

        if (!Array.isArray(rows)) {
          throw new Error("Unexpected leaderboard response");
        }

        if (active) {
          setUsers(
            [...rows].sort(
              (a, b) =>
                (b.total_points ?? b.points ?? 0) -
                (a.total_points ?? a.points ?? 0)
            )
          );

          setError("");
        }
      } catch (err) {
        if (active) {
          setError("Unable to load leaderboard.");
        }
      } finally {
        fetching = false;
        if (active) setLoading(false);
      }
    }

    loadLeaderboard();

    const timer = setInterval(loadLeaderboard, 5000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const medals = ["🥇", "🥈", "🥉"];

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6">

      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold">
            🏆 Fan Leaderboard
          </h2>

          <p className="text-sm text-slate-400 mt-2">
            Top cricket prediction champions
          </p>
        </div>

        <span className="text-xs text-emerald-400">
          ● AUTO UPDATE
        </span>
      </div>

      {loading && (
        <p className="text-slate-400 text-center py-6">
          Loading leaderboard...
        </p>
      )}

      {error && (
        <p className="text-red-400 text-sm py-4">
          {error}
        </p>
      )}

      {!loading && !error && users.length === 0 && (
        <p className="text-slate-400 text-center py-6">
          No rankings available yet.
        </p>
      )}

      <div className="space-y-3">

        {users.map((user, index) => (
          <div
            key={user.id ?? user.user_id ?? index}
            className={`flex items-center gap-4 p-4 rounded-xl border ${
              index === 0
                ? "bg-yellow-500/10 border-yellow-500/30"
                : "bg-slate-950 border-slate-800"
            }`}
          >

            <div className="w-10 text-center text-xl font-bold">
              {medals[index] ?? `#${index + 1}`}
            </div>

            <div className="w-11 h-11 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
              {(user.username ?? "Fan")
                .slice(0, 2)
                .toUpperCase()}
            </div>

            <div className="flex-1">
              <p className="font-semibold">
                {user.username ?? "Fan"}
              </p>

              <p className="text-xs text-slate-400">
                Rank #{index + 1}
              </p>
            </div>

            <div className="text-right">
              <p className="text-xl font-black text-emerald-400">
                {user.total_points ?? user.points ?? 0}
              </p>

              <p className="text-xs text-slate-400">
                POINTS
              </p>
            </div>

          </div>
        ))}

      </div>

    </section>
  );
}
