
import {
  Activity,
  Home,
  CalendarDays,
  Trophy,
  Radio,
  Menu,
  X,
} from "lucide-react";

import { useState } from "react";

function Navbar({ activeTab, setActiveTab }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const tabs = [
    { name: "Home", icon: Home },
    { name: "Live Scores", icon: Activity },
    { name: "Upcoming", icon: CalendarDays },
    { name: "Results", icon: Trophy },
  ];

  function handleNavigation(tab) {
    setActiveTab(tab);
    setMenuOpen(false);

    if (tab === "Home") {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } else {
      document
        .getElementById("matches-section")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <nav className="sticky top-0 z-50 bg-slate-950/95
      backdrop-blur-xl border-b border-slate-800
      shadow-lg">

      <div className="max-w-7xl mx-auto px-4 sm:px-6">

        <div className="flex items-center
          justify-between h-20 gap-4">

          {/* Brand */}

          <button
            onClick={() => handleNavigation("Home")}
            className="flex items-center gap-3 text-left"
          >

            <div className="bg-emerald-500
              rounded-xl p-3 shadow-lg
              shadow-emerald-500/20">

              <Activity
                size={26}
                className="text-slate-950"
                strokeWidth={2.5}
              />

            </div>

            <div>

              <h1 className="text-xl sm:text-2xl
                font-extrabold tracking-tight">

                <span className="text-white">
                  Krikbuzz
                </span>

                <span className="text-emerald-400">
                  Live
                </span>

              </h1>

              <p className="text-[9px] sm:text-[10px]
                text-slate-500 tracking-widest
                font-semibold">

                YOUR CRICKET DESTINATION

              </p>

            </div>

          </button>

          {/* Desktop Navigation */}

          <div className="hidden lg:flex
            items-center gap-2">

            {tabs.map((tab) => {
              const Icon = tab.icon;

              return (
                <button
                  key={tab.name}
                  onClick={() =>
                    handleNavigation(tab.name)
                  }
                  aria-current={
                    activeTab === tab.name
                      ? "page"
                      : undefined
                  }
                  className={`flex items-center gap-2
                    px-4 py-3 rounded-xl text-sm
                    font-semibold transition-all
                    duration-200 ${
                      activeTab === tab.name
                        ? "bg-emerald-500/10 text-emerald-400"
                        : "text-slate-400 hover:text-white hover:bg-slate-800"
                    }`}
                >

                  <Icon size={17} />

                  {tab.name}

                </button>
              );
            })}

          </div>

          {/* Live Center */}

          <button
            onClick={() =>
              handleNavigation("Live Scores")
            }
            className="hidden lg:flex items-center
              gap-2 px-4 py-2.5 rounded-full
              border border-emerald-500/30
              bg-emerald-500/10
              hover:bg-emerald-500/20 transition"
          >

            <Radio
              size={17}
              className="text-emerald-400"
            />

            <span className="text-xs font-bold
              tracking-wide text-emerald-400">

              LIVE CENTER

            </span>

          </button>

          {/* Mobile Menu Button */}

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            className="lg:hidden p-2 rounded-lg
              bg-slate-800 text-white
              hover:bg-slate-700"
          >

            {menuOpen
              ? <X size={24} />
              : <Menu size={24} />
            }

          </button>

        </div>

        {/* Mobile Navigation */}

        {menuOpen && (

          <div className="lg:hidden pb-5
            border-t border-slate-800 pt-4">

            <div className="flex flex-col gap-2">

              {tabs.map((tab) => {
                const Icon = tab.icon;

                return (
                  <button
                    key={tab.name}
                    onClick={() =>
                      handleNavigation(tab.name)
                    }
                    className={`flex items-center
                      gap-3 px-4 py-3 rounded-xl
                      text-sm font-semibold
                      transition ${
                        activeTab === tab.name
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "text-slate-400 hover:bg-slate-800 hover:text-white"
                      }`}
                  >

                    <Icon size={19} />

                    {tab.name}

                  </button>
                );
              })}

            </div>

          </div>

        )}

      </div>

    </nav>
  );
}

export default Navbar;
