
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Navbar from "./components/Navbar";
import MatchCard from "./components/MatchCard";
import MatchDetails from "./pages/MatchDetails";

import {
  getMatches,
  connectMatchSocket,
} from "./services/api";

function Home() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Home");
  const [connectedCount, setConnectedCount] = useState(0);

  useEffect(() => {
    const sockets = new Map();
    const connected = new Set();

    let disposed = false;
    let fetching = false;

    function connectSocket(matchId) {
      if (disposed || sockets.has(matchId)) return;

      const socket = connectMatchSocket(matchId);
      sockets.set(matchId, socket);

      socket.onopen = () => {
        if (disposed) return;

        connected.add(matchId);
        setConnectedCount(connected.size);
        fetchMatches();
      };

      socket.onmessage = () => {
        if (disposed) return;
        fetchMatches();
      };

      socket.onerror = (error) => {
        console.error("WebSocket error:", error);
      };

      socket.onclose = () => {
        if (sockets.get(matchId) === socket) {
          sockets.delete(matchId);
          connected.delete(matchId);
        }

        if (!disposed) {
          setConnectedCount(connected.size);
        }
      };
    }

    async function fetchMatches() {
      if (disposed || fetching) return;

      fetching = true;

      try {
        const data = await getMatches();

        if (disposed) return;

        setMatches(data);
        setError("");

        const activeIds = new Set(
          data
            .filter((match) =>
              ["live", "upcoming"].includes(
                (match.status || "").toLowerCase()
              )
            )
            .map((match) => match.id)
        );

        activeIds.forEach((id) => {
          connectSocket(id);
        });

        sockets.forEach((socket, id) => {
          if (!activeIds.has(id)) {
            sockets.delete(id);
            connected.delete(id);
            socket.close();
          }
        });

        setConnectedCount(connected.size);
      } catch (err) {
        console.error(err);

        if (!disposed) {
          setError("Unable to fetch matches from backend.");
        }
      } finally {
        fetching = false;

        if (!disposed) {
          setLoading(false);
        }
      }
    }

    fetchMatches();

    const interval = setInterval(fetchMatches, 5000);

    return () => {
      disposed = true;
      clearInterval(interval);

      sockets.forEach((socket) => socket.close());
      sockets.clear();
      connected.clear();
    };
  }, []);

  const getStatus = (match) =>
    (match.status || "").toLowerCase();

  const liveCount = matches.filter(
    (match) => getStatus(match) === "live"
  ).length;

  const upcomingCount = matches.filter(
    (match) => getStatus(match) === "upcoming"
  ).length;

  const completedCount = matches.filter(
    (match) => getStatus(match) === "completed"
  ).length;

  const filteredMatches = matches.filter((match) => {
    const status = getStatus(match);

    if (activeTab === "Live Scores") {
      return status === "live";
    }

    if (activeTab === "Upcoming") {
      return status === "upcoming";
    }

    if (activeTab === "Results") {
      return status === "completed";
    }

    return true;
  });

  const headings = {
    Home: "Cricket Matches",
    "Live Scores": "Live Cricket Matches",
    Upcoming: "Upcoming Matches",
    Results: "Match Results",
  };

  const stats = [
    {
      label: "Live Matches",
      value: liveCount,
      icon: "🏏",
      tab: "Live Scores",
      color: "text-emerald-400",
    },
    {
      label: "Upcoming Matches",
      value: upcomingCount,
      icon: "📅",
      tab: "Upcoming",
      color: "text-amber-400",
    },
    {
      label: "Completed Matches",
      value: completedCount,
      icon: "🏆",
      tab: "Results",
      color: "text-blue-400",
    },
  ];

  function navigateToMatches(tab) {
    setActiveTab(tab);

    document
      .getElementById("matches-section")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white">

      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        {/* Hero Section */}

        <section
          className="relative overflow-hidden rounded-3xl
          border border-emerald-900 bg-slate-900
          px-6 py-14 md:px-12 md:py-20"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at top right, rgba(16,185,129,0.25), transparent 65%), linear-gradient(120deg, #0f172a, #052e2b)",
          }}
        >

          <div className="relative z-10 max-w-3xl">

            <div className="inline-flex items-center gap-2
              bg-emerald-500/10 border border-emerald-500/30
              text-emerald-400 px-4 py-2 rounded-full
              text-xs font-semibold tracking-widest mb-6">

              <span className="w-2 h-2 bg-emerald-400
                rounded-full animate-pulse" />

              THE ULTIMATE CRICKET EXPERIENCE

            </div>

            <h1 className="text-4xl md:text-6xl
              font-extrabold tracking-tight leading-tight">

              Every Ball.
              <br />

              <span className="text-emerald-400">
                Every Moment.
              </span>

            </h1>

            <p className="text-slate-300 text-base
              md:text-lg mt-6 max-w-xl leading-relaxed">

              Experience cricket like never before.
              Follow real-time scores, live match updates
              and exciting ball-by-ball commentary.

            </p>

            <div className="flex flex-wrap gap-4 mt-8">

              <button
                onClick={() =>
                  navigateToMatches("Live Scores")
                }
                className="bg-emerald-500 hover:bg-emerald-400
                  text-slate-950 font-bold px-6 py-3
                  rounded-xl transition"
              >
                Explore Live Matches →
              </button>

              <button
                onClick={() =>
                  navigateToMatches("Upcoming")
                }
                className="border border-slate-600
                  hover:bg-slate-800 px-6 py-3
                  rounded-xl font-semibold transition"
              >
                Upcoming Matches
              </button>

            </div>

          </div>

          <div
            aria-hidden="true"
            className="absolute right-10 top-1/2
              -translate-y-1/2 text-9xl opacity-10
              hidden lg:block"
          >
            🏏
          </div>

        </section>

        {/* Statistics */}

        <section className="grid grid-cols-1
          sm:grid-cols-3 gap-4 mt-8">

          {stats.map((stat) => (

            <button
              key={stat.label}
              onClick={() => navigateToMatches(stat.tab)}
              className="bg-slate-900 border border-slate-800
                hover:border-emerald-500/50 rounded-2xl
                p-6 text-left transition"
            >

              <div className="flex items-center
                justify-between">

                <p className="text-slate-400 text-sm
                  font-medium">
                  {stat.label}
                </p>

                <span className="text-2xl">
                  {stat.icon}
                </span>

              </div>

              <h2 className={`text-4xl font-bold
                mt-4 ${stat.color}`}>
                {loading
                  ? "—"
                  : String(stat.value).padStart(2, "0")}
              </h2>

              <p className="text-slate-500 text-xs mt-3">
                View matches →
              </p>

            </button>

          ))}

        </section>

        {/* Match Section */}

        <section
          id="matches-section"
          className="mt-12 scroll-mt-24"
        >

          <div className="flex flex-wrap items-center
            justify-between gap-4 mb-6">

            <div>

              <p className="text-emerald-400 text-xs
                font-semibold tracking-widest uppercase">
                Match Center
              </p>

              <h2 className="text-2xl md:text-3xl
                font-bold mt-2">
                {headings[activeTab]}
              </h2>

            </div>

            <div className="flex items-center gap-2
              bg-slate-900 border border-slate-800
              rounded-full px-4 py-2">

              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  connectedCount > 0
                    ? "bg-emerald-400 animate-pulse"
                    : "bg-slate-500"
                }`}
              />

              <span className="text-xs text-slate-400">
                {connectedCount > 0
                  ? "Live updates connected"
                  : "Waiting for active matches"}
              </span>

            </div>

          </div>

          {/* Match Filters */}

          <div className="flex flex-wrap gap-2 mb-8">

            {["Home", "Live Scores", "Upcoming", "Results"]
              .map((tab) => (

                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-5 py-2.5 rounded-xl
                    text-sm font-semibold transition ${
                    activeTab === tab
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-slate-900 text-slate-400 border border-slate-800 hover:text-white"
                  }`}
                >
                  {tab === "Home" ? "All Matches" : tab}
                </button>

              ))}

          </div>

          {/* Loading */}

          {loading && (

            <div className="grid grid-cols-1
              md:grid-cols-2 lg:grid-cols-3 gap-6">

              {[1, 2, 3].map((item) => (

                <div
                  key={item}
                  className="h-56 bg-slate-900
                    border border-slate-800
                    rounded-2xl animate-pulse"
                />

              ))}

            </div>

          )}

          {/* Error */}

          {error && (

            <div className="bg-red-500/10
              border border-red-500/30 text-red-400
              rounded-xl p-5 mb-6">

              {error}

            </div>

          )}

          {/* Empty State */}

          {!loading &&
            !error &&
            filteredMatches.length === 0 && (

              <div className="bg-slate-900
                border border-slate-800
                rounded-2xl p-12 text-center">

                <div className="text-5xl mb-4">
                  🏏
                </div>

                <h3 className="text-xl font-semibold">
                  No matches available
                </h3>

                <p className="text-slate-400 mt-2">
                  Check back later for more cricket action.
                </p>

              </div>

          )}

          {/* Match Cards */}

          <div className="grid grid-cols-1
            md:grid-cols-2 lg:grid-cols-3 gap-6">

            {filteredMatches.map((match) => (

              <MatchCard
                key={match.id}
                match={match}
              />

            ))}

          </div>

        </section>

      </main>

      {/* Footer */}

      <footer className="border-t border-slate-800
        bg-slate-900/50 mt-16">

        <div className="max-w-7xl mx-auto px-6 py-10">

          <div className="flex flex-col md:flex-row
            justify-between gap-8">

            <div>

              <h2 className="text-2xl font-extrabold">
                Krikbuzz
                <span className="text-emerald-400">
                  Live
                </span>
              </h2>

              <p className="text-slate-400 text-sm
                mt-3 max-w-sm">

                A real-time cricket platform delivering
                live scores, match updates and
                ball-by-ball commentary.

              </p>

            </div>

            <div>

              <h3 className="font-semibold mb-4">
                Quick Links
              </h3>

              <div className="flex flex-wrap gap-4
                text-sm text-slate-400">

                {["Home", "Live Scores", "Upcoming", "Results"]
                  .map((tab) => (

                    <button
                      key={tab}
                      onClick={() => navigateToMatches(tab)}
                      className="hover:text-emerald-400"
                    >
                      {tab}
                    </button>

                  ))}

              </div>

            </div>

          </div>

          <div className="border-t border-slate-800
            mt-8 pt-6 text-center text-slate-500 text-sm">

            © {new Date().getFullYear()} Krikbuzz Live.
            Academic Project · Real-time Cricket Platform.

          </div>

        </div>

      </footer>

    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        <Route path="/" element={<Home />} />

        <Route
          path="/matches/:matchId"
          element={<MatchDetails />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
