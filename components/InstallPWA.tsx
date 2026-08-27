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
    console.log("PWA: InstallPWA mounted");

    const handleBeforeInstallPrompt = (event: Event) => {
      console.log("PWA: beforeinstallprompt FIRED");

      event.preventDefault();

      const promptEvent = event as BeforeInstallPromptEvent;

      setInstallPrompt(promptEvent);
      setShowPopup(true);
    };

    const handleAppInstalled = () => {
      console.log("PWA: App installed");

      setShowPopup(false);
      setInstallPrompt(null);
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstallPrompt
    );

    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );

      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  console.log("PWA state:", {
    installPrompt: !!installPrompt,
    showPopup,
  });

  if (!showPopup || !installPrompt) {
    return null;
  }

  const handleInstall = async () => {
    console.log("PWA: Install button clicked");

    await installPrompt.prompt();

    const result = await installPrompt.userChoice;

    console.log("PWA install result:", result);

    setInstallPrompt(null);
    setShowPopup(false);
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h2 className="text-xl font-semibold text-neutral-900">
          Install Matrix
        </h2>

        <p className="mt-2 text-sm text-neutral-500">
          Install Matrix on your device for quick access to your dashboard,
          events and tasks.
        </p>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => setShowPopup(false)}
            className="flex-1 rounded-xl border border-neutral-200 px-4 py-3 text-sm font-medium text-black"
          >
            Maybe Later
          </button>

          <button
            type="button"
            onClick={handleInstall}
            className="flex-1 rounded-xl bg-neutral-900 px-4 py-3 text-sm font-semibold text-white"
          >
            Install Matrix
          </button>
        </div>
      </div>
    </div>
  );
}