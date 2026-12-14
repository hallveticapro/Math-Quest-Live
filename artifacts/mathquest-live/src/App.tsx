import { useEffect, useRef, useState } from "react";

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
import {
  buildGenreFallbackEnding, buildGenreFallbackScene, createLocalPlan, type StoryPlan,
} from "@workspace/quest-stories";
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

function continuePlan(plan: StoryPlan, opening: StoryTurnResponse["bookOpening"]): StoryPlan {
  if (!opening) return plan;
  const { setting, objective, helpers, detail } = opening;
  if (![setting, objective, helpers, detail].every(value => typeof value === "string" && value.trim())) return plan;
  return { opening: { genre: plan.opening.genre, setting, objective, helpers, detail } };
}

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

export default function App() {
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
      promise: requests.run(signal => startGame({ hero, difficulty, adventureSeed, maxTurns }, { signal })).catch(() => null),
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
    const plan = createLocalPlan(adventureSeed);
    playTransition();
    usedProblemSignaturesRef.current = new Set();
    usedProblemVarietyGroupsRef.current = new Set();
    recentProblemDomainsRef.current = [];
    setState((s) => ({
      ...s,
      bookStartedAt: null,
      bookPlan: plan,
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

    void requests.reveal<StoryTurnResponse>(
      async () => pendingStart?.promise ?? null,
      signal => startGame({ hero, difficulty, adventureSeed, maxTurns }, { signal }),
      () => buildGenreFallbackScene(plan, { turn: 1, maxTurns, heroName: hero.name }),
    ).then(result => {
      if (!result || !isCurrentQuest(requests)) return;
      setState(s => ({
        ...s,
        isLoading: false,
        bookStartedAt: requests.usingBook ? 1 : null,
        bookPlan: continuePlan(plan, result.bookOpening),
        sceneTitle: result.sceneTitle,
        storyText: result.storyText,
        illustration: result.image ?? null,
        choices: result.choices,
        episodeId: result.episodeId ?? null,
        storySummary: result.storySummary,
        storyHistory: sceneHistoryEntry("Intro", result.sceneTitle, result.storyText),
      }));
      startLockRef.current = false;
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
    pendingPreparationRef.current = requests.usingBook ? null : requests.run(signal => prepareGameStep({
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
    }, { signal }), 15_000).catch(() => null);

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
    const result = await requests.reveal<EndingResponse>(
      async () => {
        const prepared = await preparation;
        if (!prepared || prepared.kind !== "ending" || prepared.turn !== state.turn) return null;
        const resolved = await requests.run(signal => resolvePreparedGameStep({ pendingId: prepared.pendingId }, { signal }));
        return resolved.kind === "ending" && (resolved.turn == null || resolved.turn === state.turn) ? resolved.data : null;
      },
      signal => getEnding({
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
      }, { signal }),
      () => buildGenreFallbackEnding(state.bookPlan, state.hero.name, state.chosenAction ?? undefined),
    );
    if (!result || !isCurrentQuest(requests)) return;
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
    const result = await requests.reveal<StoryTurnResponse>(
      async () => {
        const prepared = await preparation;
        if (!prepared || prepared.kind !== "turn" || prepared.turn !== nextTurn) return null;
        const resolved = await requests.run(signal => resolvePreparedGameStep({ pendingId: prepared.pendingId }, { signal }));
        return resolved.kind === "turn" && resolved.turn === nextTurn ? resolved.data : null;
      },
      signal => takeTurn({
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
      }, { signal }),
      () => buildGenreFallbackScene(state.bookPlan, {
        turn: nextTurn, maxTurns: state.maxTurns, heroName: state.hero.name, chosenAction: state.chosenAction ?? undefined,
      }),
    );
    if (!result || !isCurrentQuest(requests)) return;
    setState(s => ({
      ...s,
      isLoading: false,
      turn: nextTurn,
      bookStartedAt: s.bookStartedAt ?? (requests.usingBook ? nextTurn : null),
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
    <div className="mq-app">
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
          onUseBook={() => questRequestsRef.current?.useBook()}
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
