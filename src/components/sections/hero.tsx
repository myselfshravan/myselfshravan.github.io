'use client';

import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { trackCommandNonBlocking } from '@/lib/click-tracker';
import { FileText, ArrowDown, X, Minus, Square, Orbit } from 'lucide-react';
import { GitHubLogoIcon, LinkedInLogoIcon } from '@radix-ui/react-icons';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { trackExternalLink } from '@/lib/click-tracker';
import { useLLMChat } from '@/hooks/use-llm-chat';
import { DEFAULT_SYSTEM_PROMPTS, TERMINAL_TOOLS, executeTerminalTool } from '@/lib/llm';
import portfolioData from '@/lib/portfolio-data.json';
import posthog from 'posthog-js';

const URL_PATTERN = /(https?:\/\/[^\s,)]+|\/view\/[^\s,)]+)/g;

// AI replies mention links; make them clickable without trusting any markup.
function linkify(line: string): React.ReactNode {
  const parts = line.split(URL_PATTERN);
  if (parts.length === 1) return line;
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <a
        key={index}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline underline-offset-2 hover:opacity-80 break-all"
        onClick={() => posthog.capture('terminal_link_clicked', { url: part })}
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

type AISource = 'typed' | 'cta' | 'ask' | 'fallthrough' | 'suggestion';

const AI_WELCOME = [
  "🤖 AI mode on. I'm Shravan's AI clone, and I can act on this page too.",
  'No idea what to ask? Watch the prompt line and hit Enter on one you like.',
  'Type "clear" to reset the chat and "exit" to go back to the terminal.',
  '',
];

// Cycled through the empty AI prompt line, best demos first: the first one
// makes the AI act on the page, the next ones land the strongest stories.
const AI_SUGGESTIONS = [
  'show me his best projects',
  'why do his six AI agents argue before every trade?',
  'what is he building right now?',
  "what's the craziest hardware hack he's done?",
  'take me to everything he has built',
  'open his drone project',
  'why should I hire him?',
  'copy his email, I want to talk',
];

const SCRAMBLE_GLYPHS = '!<>-_/\\[]{}=+*^?#%&01';

function scrambleNoise(length: number): string {
  let noise = '';
  for (let i = 0; i < length; i++) {
    noise += SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
  }
  return noise;
}

interface GhostPrompt {
  prompt: string;
  shown: string;
  noise: string;
  settled: boolean;
}

// Decodes each suggestion in behind a scrambled tail, holds it, then dissolves
// it and moves on. Resumes from the same suggestion when it becomes active again.
function useGhostPrompt(prompts: string[], active: boolean): GhostPrompt | null {
  const [ghost, setGhost] = useState<GhostPrompt | null>(null);
  const indexRef = useRef(0);

  useEffect(() => {
    if (!active || prompts.length === 0) {
      setGhost(null);
      return;
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer: ReturnType<typeof setTimeout>;

    const next = () => {
      indexRef.current = (indexRef.current + 1) % prompts.length;
      run();
    };

    const run = () => {
      const prompt = prompts[indexRef.current];
      if (reducedMotion) {
        setGhost({ prompt, shown: prompt, noise: '', settled: true });
        timer = setTimeout(next, 4000);
        return;
      }

      let revealed = 0;
      const decode = () => {
        revealed += 1;
        const done = revealed >= prompt.length;
        setGhost({
          prompt,
          shown: prompt.slice(0, revealed),
          noise: done ? '' : scrambleNoise(Math.min(4, prompt.length - revealed)),
          settled: done,
        });
        timer = done ? setTimeout(dissolve, 3000) : setTimeout(decode, 28);
      };

      let kept = prompt.length;
      const dissolve = () => {
        kept = Math.max(0, kept - 2);
        setGhost({
          prompt,
          shown: prompt.slice(0, kept),
          noise: kept ? scrambleNoise(Math.min(3, prompt.length - kept)) : '',
          settled: false,
        });
        timer = kept ? setTimeout(dissolve, 14) : setTimeout(next, 300);
      };

      decode();
    };

    timer = setTimeout(run, 500);
    return () => clearTimeout(timer);
  }, [active, prompts]);

  return ghost;
}

// The model is told to skip markdown but sometimes doesn't; a terminal shows it raw.
function toTerminalText(text: string): string {
  return text
    .trimStart()
    .replace(/\*\*|__|`/g, '')
    .replace(/^#{1,6}\s+/gm, '');
}

// Unknown input that reads like a sentence is a question for the AI, not a typo.
function looksLikeQuestion(input: string): boolean {
  return input.endsWith('?') || input.split(/\s+/).length >= 3;
}

// Terminal Component for reuse
function TerminalInterface({
  terminalOutput,
  currentInput,
  setCurrentInput,
  handleTerminalKeyDown,
  isExpanded = false,
  placeholderText = "Type 'help' or '?' for commands...",
  isAIMode = false,
  isThinking = false,
  suggestions = [],
  onSendSuggestion,
}: {
  terminalOutput: string[];
  currentInput: string;
  setCurrentInput: (value: string) => void;
  handleTerminalKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  isExpanded?: boolean;
  placeholderText?: string;
  isAIMode?: boolean;
  isThinking?: boolean;
  suggestions?: string[];
  onSendSuggestion?: (prompt: string) => void;
}) {
  const terminalOutputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isMobile, setIsMobile] = useState(false);
  const ghost = useGhostPrompt(suggestions, isAIMode && !isThinking && !currentInput);

  const fillSuggestion = (how: 'tab' | 'tap') => {
    if (!ghost) return;
    setCurrentInput(ghost.prompt);
    inputRef.current?.focus();
    posthog.capture('terminal_ai_suggestion_used', { how, prompt: ghost.prompt });
  };

  // On an empty AI prompt, Tab or → takes the shown question and Enter sends it.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (ghost && !currentInput) {
      if (e.key === 'Tab' || e.key === 'ArrowRight') {
        e.preventDefault();
        fillSuggestion('tab');
        return;
      }
      if (e.key === 'Enter' && onSendSuggestion) {
        e.preventDefault();
        posthog.capture('terminal_ai_suggestion_used', { how: 'enter', prompt: ghost.prompt });
        onSendSuggestion(ghost.prompt);
        return;
      }
    }
    handleTerminalKeyDown(e);
  };

  useEffect(() => {
    if (terminalOutputRef.current) {
      terminalOutputRef.current.scrollTop = terminalOutputRef.current.scrollHeight;
    }
  }, [terminalOutput]);

  // Mobile detection for responsive placeholder text
  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 640); // sm breakpoint
    };

    checkIsMobile();
    window.addEventListener('resize', checkIsMobile);
    return () => window.removeEventListener('resize', checkIsMobile);
  }, []);

  return (
    <div className="h-full flex flex-col">
      {/* Terminal output */}
      <div
        ref={terminalOutputRef}
        className={`space-y-1 overflow-y-auto mb-2 scroll-smooth flex-1 ${
          isExpanded ? '' : 'max-h-56'
        }`}
      >
        {terminalOutput.map((line, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: -2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.15,
              delay: index * 0.02,
              ease: 'easeOut',
            }}
            className={`whitespace-pre-wrap break-words ${
              line.startsWith('shravan_revanna@portfolio:~$') || line.startsWith('🤖 ai>')
                ? 'text-green-400'
                : line.startsWith('↪')
                ? 'text-purple-400'
                : line.startsWith('🤖')
                ? 'text-foreground'
                : line.startsWith('✔') || line.includes('✔')
                ? 'text-green-500'
                : line.startsWith('ℹ') || line.includes('ℹ')
                ? 'text-blue-400'
                : line.startsWith('⚠') || line.includes('⚠')
                ? 'text-yellow-400'
                : line.startsWith('Command not found') || line.includes('not found')
                ? 'text-red-400'
                : 'text-muted-foreground'
            }`}
          >
            {linkify(line)}
          </motion.div>
        ))}
      </div>

      {/* Command input */}
      <div className="flex items-center text-green-400">
        <span className="mr-2 truncate min-w-0">
          {isAIMode
            ? isMobile
              ? '🤖 ai>'
              : '🤖 ai mode>'
            : isMobile
            ? '~$'
            : 'shravan_revanna@portfolio:~$'}
        </span>
        <div className="relative flex-1 min-w-0">
          <input
            ref={inputRef}
            type="text"
            value={currentInput}
            onChange={(e) => setCurrentInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full bg-transparent outline-none text-green-400 font-mono"
            aria-label={isAIMode ? 'Ask the AI' : 'Terminal command'}
            placeholder={
              ghost
                ? ''
                : isThinking
                ? 'Thinking...'
                : isAIMode
                ? isMobile
                  ? "Ask me anything... or type 'exit'" // short mobile placeholder
                  : "Ask me anything... (type 'exit' to return)" // desktop placeholder
                : isMobile
                ? "Type 'help'..." // short mobile placeholder
                : placeholderText // normal desktop one
            }
            autoFocus
          />
          {ghost && (
            <div className="pointer-events-none absolute inset-0 flex items-center gap-2 overflow-hidden whitespace-nowrap font-mono">
              <span aria-hidden="true" className="min-w-0 truncate text-green-400/45">
                {ghost.shown}
                <span className="text-green-300/80">{ghost.noise}</span>
              </span>
              {ghost.settled && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => fillSuggestion('tap')}
                  aria-label={`Use suggestion: ${ghost.prompt}`}
                  className="pointer-events-auto shrink-0 rounded border border-green-400/30 px-1.5 text-[10px] uppercase tracking-wider text-green-400/70 hover:border-green-300/60 hover:text-green-300 transition-colors"
                >
                  {isMobile ? 'use' : 'tab ⇥'}
                </motion.button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  const [text, setText] = useState('');
  const [showCursor, setShowCursor] = useState(true);
  const [isInteractive, setIsInteractive] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [terminalOutput, setTerminalOutput] = useState<string[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isMobile, setIsMobile] = useState(false);
  const [isAIMode, setIsAIMode] = useState(false);
  const fullText = `shravan_revanna@portfolio:~$ whoami`;

  // AI Chat functionality
  const { isLoading, streamMessage, clearMessages } = useLLMChat({
    systemPrompt: DEFAULT_SYSTEM_PROMPTS.terminal,
    tools: TERMINAL_TOOLS,
  });

  // Track visits

  // Mobile detection for responsive placeholder text
  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < 640); // sm breakpoint
    };

    checkIsMobile();
    window.addEventListener('resize', checkIsMobile);
    return () => window.removeEventListener('resize', checkIsMobile);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (mediaQuery.matches) {
      setText(fullText);
      setShowCursor(false);
      return;
    }

    let frameId: number;
    let cursorFrameId: number;
    let startTime: number | null = null;
    const typingSpeed = 60; // ms per character - improved for smoother typing

    const type = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const index = Math.min(Math.floor(elapsed / typingSpeed), fullText.length);

      setText(fullText.slice(0, index));

      if (index < fullText.length) {
        frameId = requestAnimationFrame(type);
      }
    };

    frameId = requestAnimationFrame(type);

    let lastCursorToggle = 0;
    const cursorSpeed = 530; // Slightly slower for better visibility

    const blink = (timestamp: number) => {
      if (timestamp - lastCursorToggle >= cursorSpeed) {
        setShowCursor((prev) => !prev);
        lastCursorToggle = timestamp;
      }

      cursorFrameId = requestAnimationFrame(blink);
    };

    cursorFrameId = requestAnimationFrame(blink);

    return () => {
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(cursorFrameId);
    };
  }, [fullText]);

  // Stop main cursor blinking when interactive mode is active
  useEffect(() => {
    if (isInteractive) {
      setShowCursor(false);
    }
  }, [isInteractive]);

  const scrollToSection = (sectionId: string) => {
    const element = document.querySelector(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Single-click activation for red dot
  const handleRedDotClick = () => {
    if (!isInteractive) {
      setIsInteractive(true);
      setTerminalOutput(['ℹ Terminal activated! Type "help" for commands.', '']);
      posthog.capture('terminal_activated', { mode: 'inline' });
    } else {
      // If already interactive, clicking red dot exits interactive mode
      setIsInteractive(false);
      setTerminalOutput([]);
      setCurrentInput('');
    }
  };

  // Single-click activation for green dot (expand to dialog)
  const handleGreenDotClick = () => {
    setIsDialogOpen(true);
    posthog.capture('terminal_expanded');
    if (!isInteractive) {
      setIsInteractive(true);
      setTerminalOutput([
        '✔ Terminal expanded! Welcome to fullscreen mode.',
        'ℹ Type "help" for available commands.',
        '',
      ]);
    }
  };

  const enterAIMode = () => {
    setIsAIMode(true);
    posthog.capture('terminal_ai_mode_activated');
  };

  // Opens the inline terminal straight into AI mode, optionally asking a question.
  const startAI = (question?: string, source: AISource = 'cta') => {
    if (!isInteractive) {
      setIsInteractive(true);
      posthog.capture('terminal_activated', { mode: 'ai_cta' });
    }
    if (!isAIMode) {
      enterAIMode();
      setTerminalOutput((prev) => [...(isInteractive ? prev : []), ...AI_WELCOME]);
    }
    if (question) void handleAIInput(question, source);
  };

  const replaceLine = (index: number, line: string) => {
    setTerminalOutput((prev) => {
      if (index >= prev.length) return prev; // cleared mid-answer
      const next = [...prev];
      next[index] = line;
      return next;
    });
  };

  const appendLine = (line: string): Promise<number> =>
    new Promise((resolve) => {
      setTerminalOutput((prev) => {
        resolve(prev.length);
        return [...prev, line];
      });
    });

  // Handle AI mode input separately
  const handleAIInput = async (input: string, source: AISource = 'typed') => {
    const cmd = input.toLowerCase().trim();
    if (!cmd) return;

    // Check for exit commands in AI mode
    if (cmd === 'exit' || cmd === 'exit ai' || cmd === 'quit') {
      setIsAIMode(false);
      setTerminalOutput((prev) => [...prev, '🤖 ai> ' + input, '👋 Exiting AI mode...', '']);
      return;
    }

    if (cmd === 'clear' || cmd === 'clear ai') {
      clearMessages();
      setTerminalOutput((prev) => [...prev, '🤖 ai> ' + input, '🧹 AI chat history cleared.', '']);
      return;
    }

    if (isLoading) {
      setTerminalOutput((prev) => [...prev, '⚠ Still answering, one sec...']);
      return;
    }

    setTerminalOutput((prev) => [...prev, '🤖 ai> ' + input]);
    const replyIndex = await appendLine('🤖 thinking...');
    const startedAt = performance.now();
    const actions: string[] = [];

    try {
      const result = await streamMessage(input, {
        onText: (text) => replaceLine(replyIndex, '🤖 ' + toTerminalText(text)),
        onToolCall: async (call) => {
          const outcome = await executeTerminalTool(call, {
            scrollTo: (sectionId) => {
              setIsDialogOpen(false);
              // Let the dialog close before scrolling the page underneath it.
              setTimeout(() => scrollToSection(sectionId), 150);
            },
            openUrl: (url) => {
              const opened = window.open(url, '_blank', 'noopener,noreferrer');
              if (!opened) void appendLine(`↪ Popup blocked, open it here: ${url}`);
            },
          });
          actions.push(call.name);
          void appendLine(`↪ ${outcome.ok ? '' : '⚠ '}${outcome.message}`);
        },
      });

      if (!result.content.trim()) {
        replaceLine(
          replyIndex,
          actions.length ? '🤖 On it.' : "🤖 Hmm, I've got nothing. Try asking another way?",
        );
      }
      setTerminalOutput((prev) => [...prev, '']);

      posthog.capture('terminal_ai_message', {
        source,
        model: result.model,
        latency_ms: Math.round(performance.now() - startedAt),
        reply_chars: result.content.length,
        tool_calls: result.toolCalls.map((call) => call.name),
      });
      trackCommandNonBlocking(input, result.content, 'ai');
    } catch (err) {
      const status = (err as { status?: number })?.status;
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      replaceLine(
        replyIndex,
        status === 429
          ? `⚠ The AI is getting a lot of love right now. Try again in a few seconds, or email ${portfolioData.personal.email}.`
          : `⚠ The AI hit a snag (${status ?? 'network'}). Try again, or type "help" for offline commands.`,
      );
      setTerminalOutput((prev) => [...prev, '']);

      posthog.capture('terminal_ai_error', { source, status, message: errorMessage.slice(0, 200) });
      trackCommandNonBlocking(input, `Error: ${errorMessage}`, 'ai');
    }
  };

  const sendSuggestion = (prompt: string) => {
    setHistoryIndex(-1);
    void handleAIInput(prompt, 'suggestion');
  };

  // Command parsing and execution
  const executeCommand = async (command: string) => {
    // If in AI mode, handle input differently
    if (isAIMode) {
      await handleAIInput(command);
      return;
    }

    const cmd = command.toLowerCase().trim();
    const prompt = 'shravan_revanna@portfolio:~$';

    // "ask <question>" goes straight to the AI without a mode switch first.
    if (cmd.startsWith('ask ')) {
      setTerminalOutput((prev) => [...prev, `${prompt} ${command}`]);
      enterAIMode();
      await handleAIInput(command.trim().slice(4), 'ask');
      return;
    }

    // Add command to history and track it (non-blocking)
    if (cmd && !commandHistory.includes(cmd)) {
      setCommandHistory((prev) => [...prev, cmd]);
      trackCommandNonBlocking(command, undefined, 'terminal'); // Now non-blocking!
      posthog.capture('terminal_command_executed', { command: cmd });
    }

    // Add command to output
    setTerminalOutput((prev) => [...prev, `${prompt} ${command}`]);

    switch (cmd) {
      case 'help':
      case '?':
        setTerminalOutput((prev) => [
          ...prev,
          '✔ Available commands:',
          '  help      - Show this help message',
          '  ai        - Talk to Shravan\'s AI clone (it can act on this page)',
          '  ask <q>   - Ask the AI one question, e.g. "ask what is CareOS?"',
          '  resume    - Open resume',
          '  atlas     - Fly through every project he has ever shipped (3D)',
          '  clear     - Clear terminal screen',
          '  whoami    - Display user info',
          '  about     - About this portfolio',
          '  projects  - List recent projects',
          '  contact   - Contact information',
          '  skills    - Technical skills',
          '  ls        - List directory contents',
          '  pwd       - Print working directory',
          '  cat       - Display file contents',
          '  ai mode   - Activate AI assistant mode',
          '  exit      - Exit interactive mode',
          '  expand    - Expand terminal to fullscreen',
          '',
          '🤖 AI Mode:',
          '  Ask anything about Shravan. It can scroll the page, open projects,',
          '  open the resume and copy his email for you.',
          '  In AI mode: "exit" to return, "clear" to reset chat',
          '',
        ]);
        break;

      case 'clear':
        setTerminalOutput([]);
        break;

      case 'whoami':
        setTerminalOutput((prev) => [...prev, portfolioData.personal.description, '']);
        break;

      case 'about':
        setTerminalOutput((prev) => [
          ...prev,
          portfolioData.personal.bio,
          `Location: ${portfolioData.personal.location}`,
          `Email: ${portfolioData.personal.email}`,
          '',
        ]);
        break;

      case 'projects':
      case 'cd projects':
      case 'cd projects/':
        const recentProjects = portfolioData.projects.personal.slice(0, 3);
        setTerminalOutput((prev) => [
          ...prev,
          '✔ Recent Projects:',
          ...recentProjects.map((p) => `  • ${p.name} - ${p.description}`),
          '',
          'ℹ Type "visit projects" to see all projects.',
          '',
        ]);
        break;

      case 'contact':
        setTerminalOutput((prev) => [
          ...prev,
          '✔ Contact Information:',
          `  📧 ${portfolioData.personal.email}`,
          `  📱 ${portfolioData.personal.phone}`,
          `  🐙 ${portfolioData.social.github}`,
          `  💼 ${portfolioData.social.linkedin}`,
          '',
        ]);
        break;

      case 'skills':
      case 'cd skills':
      case 'cd skills/':
        setTerminalOutput((prev) => [
          ...prev,
          '✔ Technical Skills:',
          `  🤖 AI: ${portfolioData.skills.ai.map((s) => s.name).join(', ')}`,
          `  💻 Core: ${portfolioData.skills.core.map((s) => s.name).join(', ')}`,
          `  ⚛️ Frameworks: ${portfolioData.skills.frameworks.map((s) => s.name).join(', ')}`,
          `  🗄️ Databases: ${portfolioData.skills.databases.map((s) => s.name).join(', ')}`,
          `  🚀 DevOps: ${portfolioData.skills.devops.map((s) => s.name).join(', ')}`,
          '',
        ]);
        break;

      case 'exit':
        setIsInteractive(false);
        setTerminalOutput([]);
        setCurrentInput('');
        break;

      case 'ls':
        setTerminalOutput((prev) => [
          ...prev,
          'portfolio/     projects/     skills/     experience/     universe/',
          'about.txt      contact.info  resume.pdf  blog/',
          '',
        ]);
        break;

      case 'pwd':
        setTerminalOutput((prev) => [...prev, '/home/shravan_revanna/portfolio', '']);
        break;

      case 'cat':
        setTerminalOutput((prev) => [
          ...prev,
          'Usage: cat [filename]',
          'Available files: about.txt, contact.info, resume.pdf',
          '',
        ]);
        break;

      case 'cat about.txt':
      case 'cd about.txt':
        setTerminalOutput((prev) => [
          ...prev,
          portfolioData.personal.bio,
          `Current Role: ${portfolioData.work[0].position} at ${portfolioData.work[0].company}`,
          `Projects Shipped: 300+`,
          `Passionate about: AI, Full-Stack Development, Automation`,
          '',
        ]);
        break;

      case 'cat contact.info':
      case 'cd contact.info':
        setTerminalOutput((prev) => [
          ...prev,
          `📧 ${portfolioData.personal.email}`,
          `📱 ${portfolioData.personal.phone}`,
          `📍 ${portfolioData.personal.location}`,
          `💼 ${portfolioData.social.linkedin}`,
          `🐙 ${portfolioData.social.github}`,
          '',
        ]);
        break;

      case 'sudo':
        setTerminalOutput((prev) => [
          ...prev,
          'Nice try! 😄',
          'shravan_revanna is not in the sudoers file. This incident will be reported.',
          '',
        ]);
        break;

      case 'sudo rm -rf /':
        setTerminalOutput((prev) => [
          ...prev,
          '🚨 SYSTEM BREACH DETECTED! 🚨',
          'Just kidding! This is a portfolio, not a real terminal 😉',
          'But I appreciate the classic hacker humor!',
          '',
        ]);
        break;

      case 'expand':
        if (!isInteractive) {
          setIsInteractive(true);
          setTerminalOutput(['✔ Terminal activated! Type "help" for available commands.', '']);
        }
        setIsDialogOpen(true);
        break;

      case 'ai mode':
      case 'activate ai':
      case 'ai':
        enterAIMode();
        setTerminalOutput((prev) => [...prev, ...AI_WELCOME]);
        break;

      case 'atlas':
      case 'universe':
      case 'cd universe':
        setTerminalOutput((prev) => [
          ...prev,
          '✔ Launching Atlas: every project Shravan has ever shipped, as a 3D universe...',
          `ℹ ${portfolioData.social.atlas}`,
          '',
        ]);
        posthog.capture('terminal_atlas_opened');
        window.open(portfolioData.social.atlas, '_blank', 'noopener,noreferrer');
        break;

      case 'resume':
      case 'cat resume.pdf':
        setTerminalOutput((prev) => [...prev, '✔ Opening resume...', '']);
        window.open(`/${portfolioData.personal.resumeFile}`, '_blank', 'noopener,noreferrer');
        break;

      case 'visit projects':
      case 'cd projects':
        setTerminalOutput((prev) => [...prev, '✔ Scrolling to projects...', '']);
        scrollToSection('#projects');
        break;

      default:
        if (cmd.includes('sudo')) {
          setTerminalOutput((prev) => [
            ...prev,
            "sudo: command not found (and you probably shouldn't try that here! 😅)",
            '',
          ]);
        } else if (looksLikeQuestion(cmd)) {
          // Visitors type questions, not commands: hand them to the AI.
          setTerminalOutput((prev) => [...prev, 'ℹ Not a command, so asking the AI clone (type "exit" to leave).']);
          enterAIMode();
          await handleAIInput(command, 'fallthrough');
        } else {
          setTerminalOutput((prev) => [
            ...prev,
            `Command not found: ${cmd}`,
            'Type "help" for commands, or just ask a question in plain English.',
            '',
          ]);
        }
    }
  };

  // Available commands for tab completion
  const availableCommands = [
    'help',
    'clear',
    'whoami',
    'about',
    'projects',
    'contact',
    'skills',
    'exit',
    'ls',
    'pwd',
    'cat',
    'ai mode',
    'activate ai',
    'ai',
    'ask ',
    'resume',
    'atlas',
    'sudo',
  ];

  // Handle keyboard input for terminal
  const handleTerminalKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      executeCommand(currentInput);
      setCurrentInput('');
      setHistoryIndex(-1);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const input = currentInput.toLowerCase();
      const matches = availableCommands.filter((cmd) => cmd.startsWith(input));

      if (matches.length === 1) {
        setCurrentInput(matches[0]);
      } else if (matches.length > 1) {
        // Show available options
        setTerminalOutput((prev) => [
          ...prev,
          `shravan_revanna@portfolio:~$ ${currentInput}`,
          matches.join('  '),
          '',
        ]);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length > 0 && historyIndex < commandHistory.length - 1) {
        const newIndex = historyIndex + 1;
        setHistoryIndex(newIndex);
        setCurrentInput(commandHistory[commandHistory.length - 1 - newIndex]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setCurrentInput(commandHistory[commandHistory.length - 1 - newIndex]);
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setCurrentInput('');
      }
    } else if (e.key === 'Escape') {
      setCurrentInput('');
      setHistoryIndex(-1);
    }
  };

  return (
    <section className="hero-section py-8 md:min-h-[78vh] md:py-10 flex items-center justify-center relative overflow-hidden bg-background">
      {/* Terminal-style background grid */}
      <div className="absolute inset-0 opacity-[0.02]">
        <div
          className="w-full h-full"
          style={{
            backgroundImage: `
              linear-gradient(rgba(0,255,0,0.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(0,255,0,0.1) 1px, transparent 1px)
            `,
            backgroundSize: '20px 20px',
          }}
        />
      </div>

      <div className="container mx-auto w-full px-2 sm:px-6 lg:px-8 relative z-10 max-w-4xl">
        <div className="text-center space-y-8">
          <h1 className="sr-only">
            {portfolioData.personal.name}, {portfolioData.personal.title}
          </h1>
          {/* Terminal Header */}
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="bg-card/70 backdrop-blur-sm border border-primary/20 rounded-lg p-3 sm:p-6 font-mono text-left max-w-2xl mx-auto shadow-xl hover:shadow-2xl hover:shadow-primary/20 transition-all duration-500 hover:border-primary/40 hover:bg-card/80 overflow-auto"
          >
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-primary/30">
              {/* Red Dot - Close/Activate */}
              <div
                className="w-3 h-3 rounded-full bg-red-500/80 hover:bg-red-500 transition-all cursor-pointer group relative flex items-center justify-center hover:scale-110"
                onClick={handleRedDotClick}
                title={isInteractive ? 'Click to close terminal' : 'Click to activate terminal'}
              >
                <X className="w-2 h-2 opacity-0 group-hover:opacity-100 transition-opacity text-red-900" />
              </div>

              {/* Yellow Dot - decorative: the inline terminal has nothing to minimize to */}
              <div
                className="w-3 h-3 rounded-full bg-yellow-500/80 cursor-default"
                aria-hidden="true"
              />

              {/* Green Dot - Expand */}
              <div
                className="w-3 h-3 rounded-full bg-green-500/80 hover:bg-green-500 transition-all cursor-pointer group relative flex items-center justify-center hover:scale-110"
                onClick={handleGreenDotClick}
                title="Click to expand terminal to fullscreen"
              >
                <Square className="w-2 h-2 opacity-0 group-hover:opacity-100 transition-opacity text-green-900" />
              </div>

              <span className="ml-2 text-xs text-primary">
                terminal {isInteractive && <span className="text-green-400">• interactive</span>}
                {isAIMode && <span className="text-blue-400"> • ai mode</span>}
              </span>
            </div>

            <div className="space-y-2 text-sm min-h-[120px]">
              {!isInteractive ? (
                // Static terminal display
                <>
                  <div className="text-green-400">
                    {text}
                    <span
                      className={`${showCursor ? 'opacity-100' : 'opacity-0'} transition-opacity`}
                    >
                      |
                    </span>
                  </div>

                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 2, duration: 0.3 }}
                    className="text-muted-foreground"
                  >
                    {portfolioData.personal.description}
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 2.5, duration: 0.3 }}
                    className="text-muted-foreground pt-2"
                  >
                    Currently building healthcare AI agents at{' '}
                    <a
                      href="https://confido.health"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors"
                    >
                      Confido Health
                    </a>
                    . Ex{' '}
                    <a
                      href="https://www.linkedin.com/company/klydo-app/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors"
                    >
                      @Klydo
                    </a>{' '}
                    | Ex-MLE{' '}
                    <a
                      href="https://grapheneai.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors"
                    >
                      @GrapheneAI
                    </a>{' '}
                    | Ex-SDE{' '}
                    <a
                      href="https://udaan.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors"
                    >
                      @udaan
                    </a>{' '}
                    +{' '}
                    <a
                      href="https://udaancapital.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors"
                    >
                      @udaanCapital
                    </a>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 3, duration: 0.3 }}
                    className="pt-3"
                  >
                    <button
                      type="button"
                      onClick={() => startAI()}
                      className="group flex items-center gap-2 text-green-400 hover:text-green-300 transition-colors"
                    >
                      <span>$ ask my AI clone anything</span>
                      <span className="animate-pulse">▍</span>
                    </button>
                  </motion.div>
                </>
              ) : (
                // Interactive terminal
                <TerminalInterface
                  terminalOutput={terminalOutput}
                  currentInput={currentInput}
                  setCurrentInput={setCurrentInput}
                  handleTerminalKeyDown={handleTerminalKeyDown}
                  isAIMode={isAIMode}
                  isThinking={isLoading}
                  suggestions={AI_SUGGESTIONS}
                  onSendSuggestion={sendSuggestion}
                  placeholderText={
                    isMobile ? "Type 'help'..." : "Type 'help' or '?' for commands..."
                  }
                />
              )}
            </div>
          </motion.div>

          {/* Expanded Terminal Dialog */}
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="max-w-none w-[90vw] h-[60vh] max-h-[60vh] bg-card/95 backdrop-blur-md border border-primary/20 p-0 overflow-hidden rounded-lg top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 fixed">
              <DialogTitle className="sr-only">Interactive Terminal - Expanded View</DialogTitle>
              <div className="bg-card/70 backdrop-blur-sm border-b border-primary/20 rounded-t-lg p-4 font-mono h-full flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  {/* Dialog Terminal Header */}
                  <div
                    className="w-3 h-3 rounded-full bg-red-500/80 hover:bg-red-500 transition-all cursor-pointer group relative flex items-center justify-center"
                    onClick={() => setIsDialogOpen(false)}
                    title="Close expanded terminal"
                  >
                    <X className="w-2 h-2 opacity-0 group-hover:opacity-100 transition-opacity text-red-900" />
                  </div>
                  {/* Minimize and restore both return to the inline terminal, which
                      keeps its session, so they share the close behaviour. */}
                  <div
                    className="w-3 h-3 rounded-full bg-yellow-500/80 hover:bg-yellow-500 transition-all cursor-pointer group relative flex items-center justify-center"
                    onClick={() => setIsDialogOpen(false)}
                    title="Minimize to inline terminal"
                  >
                    <Minus className="w-2 h-2 opacity-0 group-hover:opacity-100 transition-opacity text-yellow-900" />
                  </div>
                  <div
                    className="w-3 h-3 rounded-full bg-green-500/80 hover:bg-green-500 transition-all cursor-pointer group relative flex items-center justify-center"
                    onClick={() => setIsDialogOpen(false)}
                    title="Restore inline terminal"
                  >
                    <Square className="w-2 h-2 opacity-0 group-hover:opacity-100 transition-opacity text-green-900" />
                  </div>
                  <span className="ml-2 text-xs text-primary">
                    terminal • expanded <span className="text-green-400">• interactive</span>
                    {isAIMode && <span className="text-blue-400"> • ai mode</span>}
                  </span>
                </div>

                {/* Expanded Terminal Interface */}
                <div className="text-sm flex-1 overflow-hidden">
                  <TerminalInterface
                    terminalOutput={terminalOutput}
                    currentInput={currentInput}
                    setCurrentInput={setCurrentInput}
                    handleTerminalKeyDown={handleTerminalKeyDown}
                    isExpanded={true}
                    isAIMode={isAIMode}
                    isThinking={isLoading}
                    suggestions={AI_SUGGESTIONS}
                    onSendSuggestion={sendSuggestion}
                      placeholderText={
                      isMobile ? "Type 'help'..." : "Type 'help' or '?' for commands..."
                    }
                  />
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Bio Statement */}
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="max-w-2xl mx-auto"
          >
            <p className="text-lg text-muted-foreground leading-relaxed text-pretty">
              {portfolioData.personal.heroBio}
            </p>
          </motion.div>

          {/* CTA Buttons */}
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.7 }}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            {/* <Button
              size="lg"
              onClick={() => scrollToSection('#projects')}
              className="bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3"
            >
              <Terminal className="mr-2 h-4 w-4" />
              view projects
            </Button> */}

            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                trackExternalLink(portfolioData.social.linkedin, 'LinkedIn Profile');
                posthog.capture('hero_linkedin_clicked');
                window.open(portfolioData.social.linkedin, '_blank');
              }}
              className="px-6 py-3 border-primary/20 hover:bg-primary/5"
            >
              <LinkedInLogoIcon className="mr-2 h-4 w-4" />
              connect
            </Button>

            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                trackExternalLink(portfolioData.social.atlas, 'Atlas Universe');
                posthog.capture('hero_atlas_clicked');
                window.open(portfolioData.social.atlas, '_blank');
              }}
              className="px-6 py-3 border-primary/20 hover:bg-primary/5"
            >
              <Orbit className="mr-2 h-4 w-4" />
              explore my universe
            </Button>

            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                trackExternalLink(portfolioData.writing.blog_url, 'Personal Blog');
                posthog.capture('hero_blog_clicked');
                window.open(portfolioData.writing.blog_url, '_blank');
              }}
              className="px-6 py-3 border-primary/20 hover:bg-primary/5"
            >
              <FileText className="mr-2 h-4 w-4" />
              read blog
            </Button>

            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                trackExternalLink(portfolioData.social.github, 'GitHub Profile');
                posthog.capture('hero_github_clicked');
                window.open(portfolioData.social.github, '_blank');
              }}
              className="px-6 py-3 border-primary/20 hover:bg-primary/5"
            >
              <GitHubLogoIcon className="mr-2 h-4 w-4" />
              source code
            </Button>
          </motion.div>

          {/* Quick Links */}
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.9 }}
            className="flex justify-center gap-6 text-sm text-muted-foreground"
          >
            <button
              onClick={() => { posthog.capture('hero_quick_link_clicked', { target: 'projects' }); scrollToSection('#projects'); }}
              className="hover:text-primary transition-colors underline underline-offset-4"
            >
              projects
            </button>
            <button
              onClick={() => { posthog.capture('hero_quick_link_clicked', { target: 'work' }); scrollToSection('#work'); }}
              className="hover:text-primary transition-colors underline underline-offset-4"
            >
              work
            </button>
            <button
              onClick={() => {
                trackExternalLink(`/${portfolioData.personal.resumeFile}`, 'Resume PDF');
                posthog.capture('hero_resume_clicked');
                window.open(`/${portfolioData.personal.resumeFile}`, '_blank');
              }}
              className="hover:text-primary transition-colors underline underline-offset-4"
            >
              resume
            </button>
            <button
              onClick={() => { posthog.capture('hero_quick_link_clicked', { target: 'contact' }); scrollToSection('#contact'); }}
              className="hover:text-primary transition-colors underline underline-offset-4"
            >
              contact
            </button>
          </motion.div>
        </div>
      </div>

      {/* Scroll Indicator */}
      <motion.div
        className="absolute bottom-8 left-1/2 transform -translate-x-1/2"
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <Button
          variant="ghost"
          size="icon"
          onClick={() => scrollToSection('#projects')}
          aria-label="Scroll to projects"
          className="rounded-full hover:bg-primary/10"
        >
          <ArrowDown className="h-6 w-6 text-muted-foreground" />
        </Button>
      </motion.div>
    </section>
  );
}
