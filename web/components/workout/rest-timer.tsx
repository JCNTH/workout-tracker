'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Plus, 
  Minus,
  Timer,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';

interface RestTimerProps {
  defaultDuration?: number; // in seconds
  onComplete?: () => void;
  autoStart?: boolean;
  isVisible?: boolean;
  onClose?: () => void;
  className?: string;
}

// Preset rest times based on exercise type
const PRESETS = [
  { label: '30s', seconds: 30, type: 'isolation' },
  { label: '60s', seconds: 60, type: 'light' },
  { label: '90s', seconds: 90, type: 'moderate' },
  { label: '2min', seconds: 120, type: 'compound' },
  { label: '3min', seconds: 180, type: 'strength' },
  { label: '5min', seconds: 300, type: 'heavy' },
];

export function RestTimer({
  defaultDuration = 90,
  onComplete,
  autoStart = false,
  isVisible = true,
  onClose,
  className,
}: RestTimerProps) {
  const [duration, setDuration] = useState(defaultDuration);
  const [timeRemaining, setTimeRemaining] = useState(defaultDuration);
  const [isRunning, setIsRunning] = useState(autoStart);
  const [isComplete, setIsComplete] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize audio
  useEffect(() => {
    if (typeof window !== 'undefined') {
      audioRef.current = new Audio('/sounds/timer-complete.mp3');
      // Fallback to beep if sound file doesn't exist
      audioRef.current.onerror = () => {
        // Use Web Audio API for fallback beep
        audioRef.current = null;
      };
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // Play completion sound
  const playSound = useCallback(() => {
    if (!soundEnabled) return;
    
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    } else {
      // Fallback beep using Web Audio API
      try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
      } catch (e) {
        // Audio not supported
      }
    }
  }, [soundEnabled]);

  // Timer logic
  useEffect(() => {
    if (isRunning && timeRemaining > 0) {
      intervalRef.current = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            setIsRunning(false);
            setIsComplete(true);
            playSound();
            onComplete?.();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, timeRemaining, onComplete, playSound]);

  // Auto-start when autoStart prop changes
  useEffect(() => {
    if (autoStart) {
      setTimeRemaining(duration);
      setIsRunning(true);
      setIsComplete(false);
    }
  }, [autoStart, duration]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStart = () => {
    if (timeRemaining === 0) {
      setTimeRemaining(duration);
    }
    setIsRunning(true);
    setIsComplete(false);
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTimeRemaining(duration);
    setIsComplete(false);
  };

  const handlePreset = (seconds: number) => {
    setDuration(seconds);
    setTimeRemaining(seconds);
    setIsRunning(false);
    setIsComplete(false);
  };

  const adjustTime = (delta: number) => {
    const newTime = Math.max(0, timeRemaining + delta);
    setTimeRemaining(newTime);
    if (!isRunning) {
      setDuration(newTime);
    }
  };

  // Calculate progress for visual ring
  const progress = duration > 0 ? ((duration - timeRemaining) / duration) * 100 : 0;
  const circumference = 2 * Math.PI * 45; // radius = 45
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  if (!isVisible) return null;

  return (
    <Card className={cn(
      "fixed bottom-4 right-4 z-50 w-80 shadow-lg border-primary/20",
      isComplete && "animate-pulse border-green-500/50 bg-green-500/5",
      className
    )}>
      <CardContent className="p-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Timer className="size-4 text-primary" />
            <span className="text-sm font-medium">Rest Timer</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={() => setSoundEnabled(!soundEnabled)}
            >
              {soundEnabled ? (
                <Volume2 className="size-3.5" />
              ) : (
                <VolumeX className="size-3.5 text-muted-foreground" />
              )}
            </Button>
            {onClose && (
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={onClose}
              >
                <X className="size-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Timer Display */}
        <div className="flex flex-col items-center mb-4">
          <div className="relative w-28 h-28">
            {/* Progress Ring */}
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="45"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
                className="text-muted"
              />
              <circle
                cx="50"
                cy="50"
                r="45"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
                strokeLinecap="round"
                className={cn(
                  "transition-all duration-1000",
                  isComplete ? "text-green-500" : "text-primary"
                )}
                style={{
                  strokeDasharray: circumference,
                  strokeDashoffset: strokeDashoffset,
                }}
              />
            </svg>
            
            {/* Time Display */}
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={cn(
                "text-3xl font-mono font-semibold",
                isComplete && "text-green-600"
              )}>
                {formatTime(timeRemaining)}
              </span>
            </div>
          </div>

          {isComplete && (
            <span className="text-sm text-green-600 font-medium mt-2">
              Rest Complete!
            </span>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-2 mb-4">
          <Button
            variant="outline"
            size="icon"
            className="size-9"
            onClick={() => adjustTime(-15)}
            disabled={timeRemaining <= 0}
          >
            <Minus className="size-4" />
          </Button>

          {isRunning ? (
            <Button
              size="icon"
              className="size-12"
              onClick={handlePause}
            >
              <Pause className="size-5" />
            </Button>
          ) : (
            <Button
              size="icon"
              className="size-12"
              onClick={handleStart}
            >
              <Play className="size-5 ml-0.5" />
            </Button>
          )}

          <Button
            variant="outline"
            size="icon"
            className="size-9"
            onClick={() => adjustTime(15)}
          >
            <Plus className="size-4" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            className="size-9"
            onClick={handleReset}
          >
            <RotateCcw className="size-4" />
          </Button>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-6 gap-1">
          {PRESETS.map((preset) => (
            <Button
              key={preset.seconds}
              variant={duration === preset.seconds ? "default" : "outline"}
              size="sm"
              className="h-7 px-0 text-xs"
              onClick={() => handlePreset(preset.seconds)}
            >
              {preset.label}
            </Button>
          ))}
        </div>

        {/* Tip */}
        <p className="text-xs text-muted-foreground text-center mt-3">
          {duration <= 60 ? 'Isolation/Light' : 
           duration <= 120 ? 'Moderate compounds' : 
           'Heavy compounds/Strength'}
        </p>
      </CardContent>
    </Card>
  );
}

// Minimized floating button version
export function RestTimerButton({
  onClick,
  isTimerRunning = false,
  timeRemaining = 0,
}: {
  onClick: () => void;
  isTimerRunning?: boolean;
  timeRemaining?: number;
}) {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Button
      variant="outline"
      size="sm"
      className={cn(
        "fixed bottom-4 right-4 z-40 gap-2 shadow-md",
        isTimerRunning && "border-primary bg-primary/5 animate-pulse"
      )}
      onClick={onClick}
    >
      <Timer className="size-4" />
      {isTimerRunning ? (
        <span className="font-mono">{formatTime(timeRemaining)}</span>
      ) : (
        <span>Rest Timer</span>
      )}
    </Button>
  );
}

