"use client";

import { useState, useEffect } from "react";
import { Joyride, STATUS, type Step, type EventData } from "react-joyride";

const TOUR_KEY = "dayoneai_tour_completed";

const STEPS: Step[] = [
  {
    target: '[data-tour="session-cta"]',
    title: "Your Daily Session",
    content: "This is where the magic happens. Start your personalized 5-minute AI lesson — each session includes a lesson, quiz, exercise, and myth buster tailored to your role.",
    placement: "bottom",
  },
  {
    target: '[data-tour="score-badges"]',
    title: "Your Progress at a Glance",
    content: "Track three metrics: AI Readiness (0-100 competency score), XP (lifetime learning points), and Streak (consecutive days). Complete sessions to grow all three.",
    placement: "bottom",
  },
  {
    target: '[data-tour="phase-progress"]',
    title: "Your Learning Path",
    content: "You progress through 4 phases: Foundations, Role-Specific, Hands-On Practice, and Stay Current. Each phase unlocks harder, more practical content.",
    placement: "top",
  },
  {
    target: '[data-tour="ai-assist"]',
    title: "AI Assistant",
    content: "Got a question during a session? Click here for instant help from your AI mentor. It knows your entire learning history and can explain anything you've covered.",
    placement: "left",
  },
  {
    target: '[data-tour="nav-mentor"]',
    title: "AI Mentor Chat",
    content: "For deeper conversations — career advice, concept explanations, or session follow-ups. Your mentor remembers everything and gets smarter with every session you complete.",
    placement: "right",
  },
  {
    target: '[data-tour="nav-profile"]',
    title: "Your AI Profile",
    content: "See your personalized skill file, progress stats, and how scoring works. Your profile auto-updates after every session to keep your learning path relevant.",
    placement: "right",
  },
  {
    target: '[data-tour="nav-settings"]',
    title: "Settings & API Keys",
    content: "Manage your AI provider keys, see which models power your sessions, and track your token usage. Your keys are encrypted and never leave your browser.",
    placement: "right",
  },
];

export function FeatureTour() {
  const [run, setRun] = useState(false);

  useEffect(() => {
    const completed = localStorage.getItem(TOUR_KEY);
    if (!completed) {
      const timer = setTimeout(() => setRun(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  function handleEvent(data: EventData) {
    if (data.status === STATUS.FINISHED || data.status === STATUS.SKIPPED) {
      setRun(false);
      localStorage.setItem(TOUR_KEY, "true");
    }
  }

  if (!run) return null;

  return (
    <Joyride
      steps={STEPS}
      run={run}
      continuous
      onEvent={handleEvent}
      options={{
        backgroundColor: "#1c1c1c",
        arrowColor: "#1c1c1c",
        textColor: "#e8e8e8",
        primaryColor: "#3b82f6",
        overlayColor: "rgba(0, 0, 0, 0.6)",
        zIndex: 10000,
        buttons: ["back", "primary", "skip"],
        skipBeacon: true,
      }}
      locale={{
        back: "Back",
        close: "Close",
        last: "Got it!",
        next: "Next",
        skip: "Skip tour",
      }}
    />
  );
}
