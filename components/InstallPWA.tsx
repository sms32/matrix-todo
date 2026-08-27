"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

export default function InstallPWA() {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [showPopup, setShowPopup] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();

      const promptEvent = event as BeforeInstallPromptEvent;

      setInstallPrompt(promptEvent);

      // Show the popup after the dashboard has loaded
      setTimeout(() => {
        setShowPopup(true);
      }, 1000);
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstallPrompt
    );

    // If the app was already installed
    window.addEventListener("appinstalled", () => {
      setShowPopup(false);
      setInstallPrompt(null);
    });

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;

    await installPrompt.prompt();

    const { outcome } = await installPrompt.userChoice;

    if (outcome === "accepted") {
      setShowPopup(false);
    }

    setInstallPrompt(null);
  };

  const handleClose = () => {
    setShowPopup(false);
  };

  if (!showPopup || !installPrompt) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/30 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-black text-xl font-bold text-white">
            M
          </div>

          <div className="flex-1">
            <h2 className="text-lg font-semibold text-neutral-900">
              Install Matrix
            </h2>

            <p className="mt-1 text-sm leading-5 text-neutral-500">
              Install Matrix on your device for faster access to your
              dashboard, events, and tasks.
            </p>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            onClick={handleClose}
            className="flex-1 rounded-xl border border-neutral-200 px-4 py-3 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
          >
            Maybe Later
          </button>

          <button
            onClick={handleInstall}
            className="flex-1 rounded-xl bg-black px-4 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800"
          >
            Install Matrix
          </button>
        </div>
      </div>
    </div>
  );
}