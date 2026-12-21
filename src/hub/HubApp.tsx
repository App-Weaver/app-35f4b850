import { useCallback, useEffect, useRef, useState } from "react";
import { ChromaLockApp } from "@/components/chroma/ChromaLockApp";
import { generateDailyPuzzle, getLocalIsoDate } from "@/engine/generator";
import { getArchiveLaunchDate } from "@/lib/daily-archive";
import { createHubBridge, setHubAuthToken, type HubAuthSession, type HubBridge } from "@/lib/hub-bridge";
import { HubNavigationProvider } from "./navigation";

export function HubApp() {
  const [pathname, setPathname] = useState("/");
  const [dailyLaunch] = useState(() => {
    const today = getLocalIsoDate();
    const date = getArchiveLaunchDate(new URLSearchParams(window.location.search), today);
    return { puzzle: generateDailyPuzzle(date ?? today), skipTutorial: date !== null };
  });
  const [connection, setConnection] = useState<{ bridge: HubBridge; session: HubAuthSession | null }>();
  const backButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const bridge = createHubBridge();
    let active = true;
    let receivedPush = false;

    function update(session: HubAuthSession | null) {
      if (!active) return;
      setHubAuthToken(session?.accessToken ?? null);
      setConnection({ bridge, session });
    }

    const unsubscribe = bridge.onAuthChange((session) => {
      receivedPush = true;
      update(session);
    });
    void bridge.getAuthSession().then((session) => {
      if (!receivedPush) update(session);
    });

    return () => {
      active = false;
      unsubscribe();
      bridge.destroy();
      setHubAuthToken(null);
    };
  }, []);

  const navigate = useCallback((href: string) => {
    setPathname(href.split("?")[0] || "/");
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (pathname !== "/auth") return;
    backButtonRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        navigate("/");
      }
    }
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [pathname, navigate]);

  if (!connection) return null;
  const { bridge, session } = connection;
  const showAccount = pathname === "/auth";

  return (
    <HubNavigationProvider value={navigate}>
      <div className="contents" inert={showAccount}>
        <ChromaLockApp
          key={session ? `user:${session.user.id}` : "guest"}
          initialUser={session?.user ?? null}
          initialDailyPuzzle={dailyLaunch.puzzle}
          skipTutorial={dailyLaunch.skipTutorial}
          hubBridge={bridge}
          accountOpen={showAccount}
        />
      </div>
      {showAccount && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-[#070b14]/95 p-8 text-center"
          role="dialog"
          aria-modal="true"
          aria-label="The Margin account"
        >
          <h1 className="text-lg font-bold text-white">
            {session ? `Signed in as ${session.user.name || session.user.email}` : "The Margin account"}
          </h1>
          <p className="max-w-sm text-sm text-slate-300">
            {bridge.isEmbedded
              ? "Manage your account in The Margin lobby to sync your Chroma Lock progress across devices."
              : "This copy is for local play. Open Chroma Lock in The Margin to sync your progress."}
          </p>
          {bridge.isEmbedded && (
            <button
              type="button"
              onClick={() => bridge.exitToHub()}
              className="rounded-xl border border-slate-600 px-4 py-2 text-sm font-bold text-white"
            >
              Open The Margin Lobby
            </button>
          )}
          <button
            ref={backButtonRef}
            type="button"
            onClick={() => navigate("/")}
            className="rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950"
          >
            Back to Chroma Lock
          </button>
        </div>
      )}
    </HubNavigationProvider>
  );
}
