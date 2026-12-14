import { useEffect, useRef, useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { useToast } from "@/hooks/use-toast";

import {
  getEnding,
  prepareGameStep,
  PrepareGameStepBodyKind,
  resolvePreparedGameStep,
  startGame,
  takeTurn,
  type EndingResponse,
  type PrepareGameStepResponse,
  type StoryTurnResponse,
} from "@workspace/api-client-react";
import { GameState, INITIAL_STATE, Hero } from "./types";
import {
  getEligibleVarietyGroups,
  generateUniqueMathProblem,
  generateUniqueRecoveryProblem,
  type MathProblem,
} from "./mathEngine";
import {
  playWrong,
  playClick,
  playTransition,
  setSoundEffectsEnabled,
  setSoundEffectsVolume,
  DEFAULT_EFFECTS_VOLUME,
} from "./lib/sounds";
import { backgroundMusicManager } from "./lib/musicManager";
import { QuestRequests } from "./lib/questRequests";

import type { QuickWorld } from "./adventureOptions";
import { TitleScreen } from "./pages/TitleScreen";
import { SetupScreen } from "./pages/SetupScreen";
import { GameScreen } from "./pages/GameScreen";
import { EndingScreen } from "./pages/EndingScreen";
import { AppInfoDialog } from "./components/AppInfoDialog";
import { QuestSettingsDialog } from "./components/QuestSettingsDialog";
import {
  applyColorScheme,
  DEFAULT_COLOR_SCHEME_ID,
  type ColorSchemeId,
} from "./colorSchemes";
import {
  buildQuickStartSession,
  type QuickStartSession,
} from "./quickStart";

const FALLBACK_SCENE = {
  sceneTitle: "The Puzzle Path",
  storyText:
    "The path ahead glows with gentle puzzle magic. Your hero studies the symbols and notices three safe ways forward.",
  choices: [
    { id: "A", label: "Study the symbols carefully" },
    { id: "B", label: "Ask a friendly guide for help" },
    { id: "C", label: "Look for a hidden pattern" },
  ],
  storySummary:
    "The hero is following a safe puzzle path and solving challenges.",
  safetyRating: "kid_safe",
};

function getMathStoryFlavor(problem: MathProblem) {
  const text = `${problem.skill} ${problem.problemType}`.toLowerCase();
  if (text.includes("fraction")) return "fraction clues, equal parts, and careful comparisons";
  if (text.includes("decimal")) return "place-value clues, careful measuring, and precise comparisons";
  if (text.includes("volume")) return "stacked blocks, chambers, and space-filling puzzles";
  if (text.includes("area") || text.includes("perimeter")) return "maps, borders, rooms, and measured paths";
  if (text.includes("coordinate")) return "map coordinates, grid paths, and location clues";
  if (text.includes("angle")) return "turning gears, tilted mirrors, and angle clues";
  if (text.includes("round")) return "estimate clues and place-value signs";
  if (text.includes("division")) return "equal shares, groups, and fair sorting";
  if (text.includes("multiplication")) return "arrays, equal groups, and repeated patterns";
  return "patterns, clues, and careful problem solving";
}

function buildSafeMathSkillMetadata(problem: MathProblem) {
  return {
    skillLabel: problem.skillLabel || problem.skill,
    problemType: problem.problemType,
    difficulty: problem.difficulty,
    gradeBand: problem.gradeBand,
    storyFlavor: getMathStoryFlavor(problem),
  };
}

function appendUniqueSkill(skills: string[], problem: MathProblem) {
  const label = problem.skillLabel || problem.skill;
  if (skills.includes(label)) return skills;
  return [...skills, label];
}

function trimStoryHistory(history: string) {
  const maxLength = 9000;
  if (history.length <= maxLength) return history;
  return `Earlier adventure notes were trimmed for length.\n${history.slice(-maxLength)}`;
}

function sceneHistoryEntry(chapter: number | "Intro", title: string, text: string) {
  return `${chapter === "Intro" ? "Intro" : `Chapter ${chapter}`}: ${title}\n${text.trim()}`;
}

function appendStoryHistory(history: string, entry: string) {
  const next = [history.trim(), entry.trim()].filter(Boolean).join("\n\n");
  return trimStoryHistory(next);
}

function historyWithChosenAction(history: string, chosenAction: string | null) {
  if (!chosenAction) return history;
  return appendStoryHistory(history, `Chosen action: ${chosenAction}`);
}

function GameApp() {
  const [state, setState] = useState<GameState>(INITIAL_STATE);
  const pendingPreparationRef =
    useRef<Promise<PrepareGameStepResponse | null> | null>(null);
  const pendingStartRef = useRef<{
    key: string;
    requests: QuestRequests;
    promise: Promise<StoryTurnResponse | null>;
  } | null>(null);
  const usedProblemSignaturesRef = useRef<Set<string>>(new Set());
  const usedProblemVarietyGroupsRef = useRef<Set<string>>(new Set());
  const recentProblemDomainsRef = useRef<string[]>([]);
  const lastQuickStartRef = useRef<QuickStartSession | null>(null);
  const startLockRef = useRef(false);
  const actionLockRef = useRef(false);
  const mathAnswerLockRef = useRef(false);
  const questRequestsRef = useRef<QuestRequests | null>(null);
  const [muted, setMuted] = useState(false);
  const [backgroundMusicEnabled, setBackgroundMusicEnabled] = useState(true);
  const [backgroundMusicVolume, setBackgroundMusicVolume] = useState(0.5);
  const [soundEffectsEnabled, setSoundEffectsEnabledState] = useState(true);
  const [effectsVolume, setEffectsVolume] = useState(DEFAULT_EFFECTS_VOLUME);
  const { toast } = useToast();

  useEffect(() => {
    applyColorScheme(state.colorSchemeId);
  }, [state.colorSchemeId]);

  useEffect(() => {
    backgroundMusicManager.setEnabled(backgroundMusicEnabled && !muted);
  }, [backgroundMusicEnabled, muted]);

  useEffect(() => {
    backgroundMusicManager.setVolume(backgroundMusicVolume);
  }, [backgroundMusicVolume]);

  useEffect(() => {
    setSoundEffectsEnabled(soundEffectsEnabled && !muted);
  }, [soundEffectsEnabled, muted]);

  useEffect(() => { setSoundEffectsVolume(effectsVolume); }, [effectsVolume]);

  useEffect(() => () => questRequestsRef.current?.cancel(), []);

  const replaceQuestRequests = () => {
    questRequestsRef.current?.cancel();
    const requests = new QuestRequests();
    questRequestsRef.current = requests;
    pendingPreparationRef.current = null;
    pendingStartRef.current = null;
    return requests;
  };

  const isCurrentQuest = (requests: QuestRequests) =>
    questRequestsRef.current === requests && !requests.cancelled;

  const getStartKey = (
    hero: Hero,
    difficulty: string,
    adventureSeed: string,
    maxTurns: number,
  ) => JSON.stringify({ hero, difficulty, adventureSeed, maxTurns });

  const prepareStart = (
    hero: Hero,
    difficulty: string,
    adventureSeed: string,
    maxTurns: number,
  ) => {
    const key = getStartKey(hero, difficulty, adventureSeed, maxTurns);
    if (pendingStartRef.current?.key === key) return;

    const requests = replaceQuestRequests();
    pendingStartRef.current = {
      key,
      requests,
      promise: requests.run(signal => startGame({ hero, difficulty, adventureSeed, maxTurns }, { signal })).catch(
        (err: unknown) => {
          if (!requests.cancelled) console.warn("Prepared intro failed; falling back to reveal-time start.", err);
          return null;
        },
      ),
    };
  };

  const resetVarietyCycleIfExhausted = (difficulty: string) => {
    const eligibleGroups = getEligibleVarietyGroups(difficulty);
    if (
      eligibleGroups.length > 0 &&
      eligibleGroups.every((group) => usedProblemVarietyGroupsRef.current.has(group))
    ) {
      usedProblemVarietyGroupsRef.current = new Set();
    }
  };

  const rememberMathProblem = (problem: MathProblem) => {
    usedProblemSignaturesRef.current.add(problem.signature);
    usedProblemVarietyGroupsRef.current.add(problem.varietyGroup);
    recentProblemDomainsRef.current = [
      ...recentProblemDomainsRef.current.filter(
        (domain) => domain !== problem.domain,
      ),
      problem.domain,
    ].slice(-2);
    return problem;
  };

  const generateSessionMathProblem = (difficulty: string) => {
    resetVarietyCycleIfExhausted(difficulty);
    return rememberMathProblem(
      generateUniqueMathProblem(
        difficulty,
        usedProblemSignaturesRef.current,
        usedProblemVarietyGroupsRef.current,
        undefined,
        recentProblemDomainsRef.current,
      ),
    );
  };

  const generateSessionRecoveryProblem = (difficulty: string) => {
    resetVarietyCycleIfExhausted(difficulty);
    return rememberMathProblem(
      generateUniqueRecoveryProblem(
        difficulty,
        usedProblemSignaturesRef.current,
        usedProblemVarietyGroupsRef.current,
        undefined,
        recentProblemDomainsRef.current,
      ),
    );
  };

  const handleStart = (
    hero: Hero,
    difficulty: string,
    adventureSeed: string,
    maxTurns: number,
    colorSchemeId = DEFAULT_COLOR_SCHEME_ID,
  ) => {
    if (startLockRef.current) return;

    backgroundMusicManager.unlock(adventureSeed);
    startLockRef.current = true;
    actionLockRef.current = false;
    mathAnswerLockRef.current = false;
    const key = getStartKey(hero, difficulty, adventureSeed, maxTurns);
    const pendingStart = pendingStartRef.current?.key === key ? pendingStartRef.current : null;
    const requests = pendingStart?.requests ?? replaceQuestRequests();
    pendingStartRef.current = null;
    playTransition();
    usedProblemSignaturesRef.current = new Set();
    usedProblemVarietyGroupsRef.current = new Set();
    recentProblemDomainsRef.current = [];
    setState((s) => ({
      ...s,
      hero,
      difficulty,
      adventureSeed,
      maxTurns,
      colorSchemeId,
      turn: 1,
      mathSolved: 0,
      episodeId: null,
      storySummary: "",
      storyHistory: "",
      sceneTitle: "",
      storyText: "",
      illustration: null,
      choices: [],
      currentMathProblem: null,
      chosenAction: null,
      endingTitle: "",
      endingText: "",
      badge: "",
      wrongAttempts: 0,
      showHint: false,
      recoveryMode: false,
      practicedSkills: [],
      isLoading: true,
      screen: "game",
    }));

    const preparedStart = pendingStart?.promise ?? requests.run(signal =>
      startGame({ hero, difficulty, adventureSeed, maxTurns }, { signal }),
    );

    preparedStart
      .then(async (res) => {
        if (!isCurrentQuest(requests)) return;
        const startResult =
          res ??
          (await requests.run(signal => startGame({ hero, difficulty, adventureSeed, maxTurns }, { signal })));

        if (!isCurrentQuest(requests)) return;
        setState((s) => ({
          ...s,
          isLoading: false,
          sceneTitle: startResult.sceneTitle,
          storyText: startResult.storyText,
          illustration: startResult.image ?? null,
          choices: startResult.choices,
          episodeId: startResult.episodeId ?? null,
          storySummary: startResult.storySummary,
          storyHistory: sceneHistoryEntry(
            "Intro",
            startResult.sceneTitle,
            startResult.storyText,
          ),
        }));
      })
      .catch(() => {
        if (!isCurrentQuest(requests)) return;
        toast({
          variant: "destructive",
          title: "Connection fading...",
          description: "Using fallback magic to continue.",
        });
        setState((s) => ({
          ...s,
          isLoading: false,
          sceneTitle: FALLBACK_SCENE.sceneTitle,
          storyText: FALLBACK_SCENE.storyText,
          illustration: null,
          choices: FALLBACK_SCENE.choices,
          episodeId: null,
          storySummary: FALLBACK_SCENE.storySummary,
          storyHistory: sceneHistoryEntry(
            "Intro",
            FALLBACK_SCENE.sceneTitle,
            FALLBACK_SCENE.storyText,
          ),
        }));
      })
      .finally(() => {
        if (isCurrentQuest(requests)) {
          startLockRef.current = false;
        }
      });
  };

  const handleQuickStart = (difficulty: string, maxTurns: number, world: QuickWorld) => {
    if (startLockRef.current) return;
    const session = buildQuickStartSession(
      difficulty,
      maxTurns,
      lastQuickStartRef.current,
      world,
    );
    lastQuickStartRef.current = session;
    applyColorScheme(session.colorSchemeId);

    handleStart(session.hero, session.difficulty, session.adventureSeed, session.maxTurns, session.colorSchemeId);
  };

  const handleChoiceSelect = (_choiceId: string, choiceLabel: string) => {
    if (
      actionLockRef.current ||
      state.isLoading ||
      Boolean(state.currentMathProblem)
    ) {
      return;
    }

    const requests = questRequestsRef.current;
    if (!requests || !isCurrentQuest(requests)) return;
    actionLockRef.current = true;
    playClick();
    const isEnding = state.turn >= state.maxTurns;
    const mathProblem = generateSessionMathProblem(state.difficulty);
    pendingPreparationRef.current = requests.run(signal => prepareGameStep({
      kind: isEnding ? PrepareGameStepBodyKind.ending : PrepareGameStepBodyKind.turn,
      hero: state.hero,
      difficulty: state.difficulty,
      adventureSeed: state.adventureSeed,
      turn: isEnding ? state.turn : state.turn + 1,
      maxTurns: state.maxTurns,
      episodeId: state.episodeId ?? undefined,
      storySummary: state.storySummary,
      storyHistory: historyWithChosenAction(state.storyHistory, choiceLabel),
      chosenAction: choiceLabel,
      mathSolved: isEnding ? state.mathSolved + 1 : undefined,
      lastMathSkill: buildSafeMathSkillMetadata(mathProblem),
    }, { signal }), 15_000).catch((err: unknown) => {
      if (!requests.cancelled) console.warn("Prepared turn failed; falling back to reveal-time generation.", err);
      return null;
    });

    setState((s) => ({
      ...s,
      chosenAction: choiceLabel,
      currentMathProblem: mathProblem,
    }));
  };

  const handleColorSchemeChange = (colorSchemeId: ColorSchemeId) => {
    setState((s) => ({ ...s, colorSchemeId }));
  };

  const handleDifficultyChange = (difficulty: string) => {
    setState((s) => ({ ...s, difficulty }));
  };

  const handleBackgroundMusicEnabledChange = (enabled: boolean) => {
    if (enabled) {
      if (muted) setSoundEffectsEnabledState(false);
      setMuted(false);
      backgroundMusicManager.unlock();
    }
    setBackgroundMusicEnabled(enabled);
  };

  const handleBackgroundMusicVolumeChange = (volume: number) => {
    setBackgroundMusicVolume(volume);
  };

  const handleSoundEffectsEnabledChange = (enabled: boolean) => {
    if (enabled) {
      if (muted) setBackgroundMusicEnabled(false);
      setMuted(false);
    }
    setSoundEffectsEnabledState(enabled);
  };

  const settingsDialog = (
    <QuestSettingsDialog
      colorSchemeId={state.colorSchemeId}
      difficulty={state.difficulty}
      isMathActive={Boolean(state.currentMathProblem)}
      onColorSchemeChange={handleColorSchemeChange}
      onDifficultyChange={handleDifficultyChange}
      backgroundMusicEnabled={backgroundMusicEnabled && !muted}
      backgroundMusicVolume={backgroundMusicVolume}
      soundEffectsEnabled={soundEffectsEnabled && !muted}
      onBackgroundMusicEnabledChange={handleBackgroundMusicEnabledChange}
      onBackgroundMusicVolumeChange={handleBackgroundMusicVolumeChange}
      onSoundEffectsEnabledChange={handleSoundEffectsEnabledChange}
      soundEffectsVolume={effectsVolume}
      onSoundEffectsVolumeChange={setEffectsVolume}
      audioOnly={state.screen === "setup"}
    />
  );

  const revealEnding = async (newMathSolved: number) => {
    const requests = questRequestsRef.current;
    if (!requests || !isCurrentQuest(requests)) return;
    const preparation = pendingPreparationRef.current;
    pendingPreparationRef.current = null;
    let result: EndingResponse;
    try {
      const prepared = await preparation;
      if (!isCurrentQuest(requests)) return;
      if (!prepared || prepared.kind !== "ending") throw new Error("Prepared ending unavailable");
      const resolved = await requests.run(signal => resolvePreparedGameStep({ pendingId: prepared.pendingId }, { signal }));
      if (resolved.kind !== "ending") throw new Error("Prepared response did not contain an ending");
      result = resolved.data;
    } catch {
      if (!isCurrentQuest(requests)) return;
      try {
        result = await requests.run(signal => getEnding({
          hero: state.hero,
          difficulty: state.difficulty,
          adventureSeed: state.adventureSeed,
          turn: state.turn,
          maxTurns: state.maxTurns,
          episodeId: state.episodeId ?? undefined,
          storySummary: state.storySummary,
          storyHistory: historyWithChosenAction(state.storyHistory, state.chosenAction),
          chosenAction: state.chosenAction ?? undefined,
          mathSolved: newMathSolved,
        }, { signal }));
      } catch {
        if (!isCurrentQuest(requests)) return;
        result = {
          endingTitle: "A Triumphant Return",
          endingText: "You have completed your journey through the magical lands and returned safely home, wiser and stronger than before.",
          badge: "Star of Logic",
          safetyRating: "kid_safe",
        };
      }
    }
    if (!isCurrentQuest(requests)) return;
    setState(s => ({
      ...s,
      isLoading: false,
      screen: "ending",
      endingTitle: result.endingTitle,
      endingText: result.endingText,
      illustration: result.image ?? null,
      badge: result.badge,
      storyHistory: appendStoryHistory(
        historyWithChosenAction(s.storyHistory, s.chosenAction),
        `Ending: ${result.endingTitle}\n${result.endingText}`,
      ),
    }));
    actionLockRef.current = false;
    mathAnswerLockRef.current = false;
  };

  const revealNextTurn = async (problem: MathProblem) => {
    const requests = questRequestsRef.current;
    if (!requests || !isCurrentQuest(requests)) return;
    const preparation = pendingPreparationRef.current;
    pendingPreparationRef.current = null;
    const nextTurn = state.turn + 1;
    let result: StoryTurnResponse;
    try {
      const prepared = await preparation;
      if (!isCurrentQuest(requests)) return;
      if (!prepared || prepared.kind !== "turn" || prepared.turn !== nextTurn) throw new Error("Prepared turn unavailable");
      const resolved = await requests.run(signal => resolvePreparedGameStep({ pendingId: prepared.pendingId }, { signal }));
      if (resolved.kind !== "turn" || resolved.turn !== nextTurn) throw new Error("Prepared response did not contain the next turn");
      result = resolved.data;
    } catch {
      if (!isCurrentQuest(requests)) return;
      try {
        result = await requests.run(signal => takeTurn({
          hero: state.hero,
          difficulty: state.difficulty,
          adventureSeed: state.adventureSeed,
          turn: nextTurn,
          maxTurns: state.maxTurns,
          episodeId: state.episodeId ?? undefined,
          storySummary: state.storySummary,
          storyHistory: historyWithChosenAction(state.storyHistory, state.chosenAction),
          chosenAction: state.chosenAction || "",
          mathResult: `Solved a ${state.recoveryMode ? "recovery" : "standard"} ${problem.difficulty} problem practicing ${problem.skillLabel || problem.skill}.`,
        }, { signal }));
      } catch {
        if (!isCurrentQuest(requests)) return;
        toast({ variant: "destructive", title: "Connection fading...", description: "Using fallback magic to continue." });
        result = { ...FALLBACK_SCENE, sceneTitle: `${FALLBACK_SCENE.sceneTitle} (Part ${nextTurn})`, safetyRating: "kid_safe" };
      }
    }
    if (!isCurrentQuest(requests)) return;
    setState(s => ({
      ...s,
      isLoading: false,
      turn: nextTurn,
      sceneTitle: result.sceneTitle,
      storyText: result.storyText,
      illustration: result.image ?? null,
      choices: result.choices,
      storySummary: result.storySummary,
      storyHistory: appendStoryHistory(
        historyWithChosenAction(s.storyHistory, s.chosenAction),
        sceneHistoryEntry(nextTurn, result.sceneTitle, result.storyText),
      ),
    }));
    actionLockRef.current = false;
    mathAnswerLockRef.current = false;
  };

  const handleMathAnswer = (answer: string) => {
    if (mathAnswerLockRef.current) return;
    const prob = state.currentMathProblem;
    if (!prob) return;

    if (answer === prob.correctAnswer) {
      mathAnswerLockRef.current = true;
      const newMathSolved = state.mathSolved + 1;

      setState((s) => ({
        ...s,
        isLoading: true,
        currentMathProblem: null,
        wrongAttempts: 0,
        showHint: false,
        recoveryMode: false,
        mathSolved: newMathSolved,
        practicedSkills: appendUniqueSkill(s.practicedSkills, prob),
      }));

      if (state.turn >= state.maxTurns) {
        void revealEnding(newMathSolved);
      } else {
        void revealNextTurn(prob);
      }
    } else {
      mathAnswerLockRef.current = true;
      playWrong();
      const attempts = state.wrongAttempts + 1;
      if (attempts >= 2 && !state.recoveryMode) {
        const recoveryProblem = generateSessionRecoveryProblem(prob.difficulty);
        setState((s) => ({
          ...s,
          wrongAttempts: 0,
          showHint: true,
          recoveryMode: true,
          currentMathProblem: recoveryProblem,
        }));
      } else {
        setState((s) => ({ ...s, wrongAttempts: attempts }));
      }
      mathAnswerLockRef.current = false;
    }
  };

  const handlePlayAgain = () => {
    handleStart(
      state.hero,
      state.difficulty,
      state.adventureSeed,
      state.maxTurns,
      state.colorSchemeId,
    );
  };

  const handleExitToTitle = () => {
    playTransition();
    backgroundMusicManager.stop();
    questRequestsRef.current?.cancel();
    questRequestsRef.current = null;
    startLockRef.current = false;
    actionLockRef.current = false;
    mathAnswerLockRef.current = false;
    pendingPreparationRef.current = null;
    pendingStartRef.current = null;
    usedProblemSignaturesRef.current = new Set();
    usedProblemVarietyGroupsRef.current = new Set();
    recentProblemDomainsRef.current = [];
    applyColorScheme(DEFAULT_COLOR_SCHEME_ID);
    setState(INITIAL_STATE);
  };

  return (
    <div className="mq-app min-h-screen font-sans selection:bg-[var(--mq-primary)]/30">
      {state.screen === "title" && (
        <TitleScreen
          onBegin={() => {
            backgroundMusicManager.unlock();
            playTransition();
            applyColorScheme(DEFAULT_COLOR_SCHEME_ID);
            setState((s) => ({ ...INITIAL_STATE, screen: "setup" }));
          }}
          onQuickStart={handleQuickStart}
          muted={muted || (!backgroundMusicEnabled && !soundEffectsEnabled)}
          onMuteChange={(value) => {
            setMuted(value);
            if (!value && !backgroundMusicEnabled && !soundEffectsEnabled) {
              setBackgroundMusicEnabled(true);
              setSoundEffectsEnabledState(true);
            }
          }}
        />
      )}
      {state.screen === "setup" && (
        <SetupScreen
          onStart={handleStart}
          onPrepareStart={prepareStart}
          onCancel={handleExitToTitle}
          topControls={
            <>
              {settingsDialog}
              <AppInfoDialog variant="inline" />
            </>
          }
        />
      )}
      {state.screen === "game" && (
        <GameScreen
          state={state}
          onChoiceSelect={handleChoiceSelect}
          onMathAnswer={handleMathAnswer}
          onExitToTitle={handleExitToTitle}
          topControls={
            <>
              {settingsDialog}
              <AppInfoDialog variant="inline" />
            </>
          }
        />
      )}
      {state.screen === "ending" && (
        <EndingScreen
          state={state}
          onPlayAgain={handlePlayAgain}
          onNewHero={handleExitToTitle}
          topControls={
            <>
              {settingsDialog}
              <AppInfoDialog variant="inline" />
            </>
          }
        />
      )}
      {state.screen === "title" && (
        <AppInfoDialog />
      )}
    </div>
  );
}

export default function App() {
  return (
    <>
      <GameApp />
      <Toaster />
    </>
  );
}
