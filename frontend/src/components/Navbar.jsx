
import { Activity } from "lucide-react";

function Navbar({ activeTab, setActiveTab }) {
  const tabs = ["Home", "Live Scores", "Upcoming", "Results"];

  return (
    <nav className="bg-slate-900 border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-2">
          <Activity className="text-green-400" size={30} />

          <h1 className="text-2xl font-bold text-green-400">
            Krikbuzz Live
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`font-medium transition-colors ${
                activeTab === tab
                  ? "text-green-400"
                  : "text-gray-300 hover:text-green-400"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button className="bg-green-600 hover:bg-green-700 text-white px-5 py-2 rounded-lg">
          Login
        </button>

      </div>
    </nav>
  );
}

export default Navbar;
