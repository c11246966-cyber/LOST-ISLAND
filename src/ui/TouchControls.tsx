import React, { useRef, useState } from 'react';
import { Crosshair, Hand, Shield, Sword, Wind, ArrowUp } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { InputManager } from '../systems/InputManager';

export const TouchControls: React.FC = () => {
  const interactivePrompt = useGameStore((s) => s.interactivePrompt);
  const [joyPos, setJoyPos] = useState({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);

  const joyOriginRef = useRef<{ x: number; y: number; pointerId: number | null }>({
    x: 0,
    y: 0,
    pointerId: null,
  });
  const camTouchRef = useRef<{ x: number; y: number; pointerId: number | null }>({
    x: 0,
    y: 0,
    pointerId: null,
  });

  const maxRadius = 44;

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      pointerId: e.pointerId,
    };
    updateJoystick(e.clientX, e.clientY);
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyOriginRef.current.pointerId !== e.pointerId) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyOriginRef.current.pointerId !== e.pointerId) return;
    joyOriginRef.current.pointerId = null;
    setJoyPos({ x: 0, y: 0 });
    InputManager.state.joyX = 0;
    InputManager.state.joyY = 0;
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setJoyPos({ x: kx, y: ky });
    InputManager.state.joyX = kx / maxRadius;
    InputManager.state.joyY = -ky / maxRadius;
  };

  const onCamDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    camTouchRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  };

  const onCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camTouchRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - camTouchRef.current.x;
    const dy = e.clientY - camTouchRef.current.y;
    camTouchRef.current.x = e.clientX;
    camTouchRef.current.y = e.clientY;
    InputManager.state.cameraDeltaX += dx * 1.4;
    InputManager.state.cameraDeltaY += dy * 1.4;
  };

  const onCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camTouchRef.current.pointerId === e.pointerId) {
      camTouchRef.current.pointerId = null;
    }
  };

  const toggleSprint = () => {
    const next = !sprintLocked;
    setSprintLocked(next);
    InputManager.state.sprint = next;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Right Half Camera Touch Rotation Zone */}
      <div
        className="pointer-events-auto absolute top-20 right-0 bottom-44 left-1/2 touch-none"
        onPointerDown={onCamDown}
        onPointerMove={onCamMove}
        onPointerUp={onCamUp}
        onPointerCancel={onCamUp}
      />

      {/* Left Virtual Analog Joystick */}
      <div
        className="pointer-events-auto absolute bottom-6 left-6 w-32 h-32 rounded-full border-2 border-white/20 bg-black/45 flex items-center justify-center touch-none"
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
      >
        <div
          className="w-14 h-14 rounded-full border border-amber-400/60 bg-amber-500/35 shadow-lg"
          style={{ transform: `translate(${joyPos.x}px, ${joyPos.y}px)` }}
        />
      </div>

      {/* Right Action Cluster */}
      <div className="pointer-events-auto absolute bottom-6 right-5 flex flex-col items-end gap-3">
        {interactivePrompt && (
          <button
            onPointerDown={() => {
              InputManager.state.interact = true;
            }}
            className="flex items-center gap-2 rounded-xl border border-amber-400/70 bg-amber-500 px-4 py-2.5 text-xs font-bold text-stone-950 shadow-lg active:scale-95"
          >
            <Hand className="w-4 h-4" />
            <span>{interactivePrompt.label}</span>
          </button>
        )}

        <div className="flex items-center gap-3">
          <button
            onClick={toggleSprint}
            className={`w-12 h-12 rounded-full border flex items-center justify-center active:scale-95 ${
              sprintLocked
                ? 'border-amber-400 bg-amber-500/40 text-amber-200'
                : 'border-white/25 bg-black/55 text-stone-200'
            }`}
            aria-label="Sprint"
          >
            <Wind className="w-5 h-5" />
          </button>
          <button
            onPointerDown={() => {
              InputManager.state.dodge = true;
            }}
            onPointerUp={() => {
              InputManager.state.dodge = false;
            }}
            className="w-12 h-12 rounded-full border border-white/25 bg-black/55 text-stone-200 flex items-center justify-center active:scale-95"
            aria-label="Dodge"
          >
            <Shield className="w-5 h-5" />
          </button>
          <button
            onPointerDown={() => {
              InputManager.state.rangedAttack = true;
            }}
            onPointerUp={() => {
              InputManager.state.rangedAttack = false;
            }}
            className="w-12 h-12 rounded-full border border-cyan-400/40 bg-cyan-950/75 text-cyan-200 flex items-center justify-center active:scale-95"
            aria-label="Ranged Attack"
          >
            <Crosshair className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            onPointerDown={() => {
              InputManager.state.jump = true;
            }}
            onPointerUp={() => {
              InputManager.state.jump = false;
            }}
            className="w-14 h-14 rounded-full border border-white/30 bg-black/60 text-white flex items-center justify-center active:scale-95"
            aria-label="Jump"
          >
            <ArrowUp className="w-6 h-6" />
          </button>
          <button
            onPointerDown={() => {
              InputManager.state.attack = true;
            }}
            onPointerUp={() => {
              InputManager.state.attack = false;
            }}
            className="w-16 h-16 rounded-full border-2 border-amber-400/75 bg-amber-600/80 text-white flex items-center justify-center shadow-lg active:scale-95"
            aria-label="Melee Attack"
          >
            <Sword className="w-7 h-7" />
          </button>
        </div>
      </div>
    </div>
  );
};
