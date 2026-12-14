export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  sprint: boolean;
  crouch: boolean;
  dodge: boolean;
  attack: boolean;
  rangedAttack: boolean;
  interact: boolean;
  joyX: number; // -1..1
  joyY: number; // -1..1 (up is positive)
  cameraDeltaX: number;
  cameraDeltaY: number;
  zoomDelta: number;
}

class InputController {
  public state: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    sprint: false,
    crouch: false,
    dodge: false,
    attack: false,
    rangedAttack: false,
    interact: false,
    joyX: 0,
    joyY: 0,
    cameraDeltaX: 0,
    cameraDeltaY: 0,
    zoomDelta: 0,
  };

  private listenersBound = false;
  private isDraggingCamera = false;
  private dragDistance = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private onToggleMap?: () => void;
  private onToggleInventory?: () => void;
  private onTogglePause?: () => void;
  private onQuickHeal?: () => void;

  public bindGlobalListeners(handlers: {
    onToggleMap: () => void;
    onToggleInventory: () => void;
    onTogglePause: () => void;
    onQuickHeal: () => void;
  }) {
    this.onToggleMap = handlers.onToggleMap;
    this.onToggleInventory = handlers.onToggleInventory;
    this.onTogglePause = handlers.onTogglePause;
    this.onQuickHeal = handlers.onQuickHeal;

    if (this.listenersBound || typeof window === 'undefined') return;
    this.listenersBound = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.resetAll);
  }

  public unbindGlobalListeners() {
    if (!this.listenersBound || typeof window === 'undefined') return;
    this.listenersBound = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.resetAll);
  }

  public attachCanvasEvents(canvas: HTMLElement): () => void {
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        if (e.button === 0) {
          if (document.pointerLockElement === canvas) {
            this.state.attack = true;
          } else {
            this.isDraggingCamera = true;
            this.dragDistance = 0;
            this.lastMouseX = e.clientX;
            this.lastMouseY = e.clientY;
          }
        } else if (e.button === 2) {
          this.state.rangedAttack = true;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === canvas) {
        this.state.cameraDeltaX += e.movementX;
        this.state.cameraDeltaY += e.movementY;
      } else if (this.isDraggingCamera && e.pointerType === 'mouse') {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.dragDistance += Math.hypot(dx, dy);
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.state.cameraDeltaX += dx;
        this.state.cameraDeltaY += dy;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 0) {
        if (document.pointerLockElement === canvas) {
          this.state.attack = false;
        } else if (this.isDraggingCamera) {
          this.isDraggingCamera = false;
          if (this.dragDistance < 6) {
            this.state.attack = true;
            window.setTimeout(() => {
              this.state.attack = false;
            }, 80);
          }
        }
      }
      if (e.button === 2) this.state.rangedAttack = false;
    };

    const onDoubleClick = () => {
      if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
        try {
          canvas.requestPointerLock();
        } catch {
          // Sandboxed iframe fallback uses drag-to-look seamlessly
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      this.state.zoomDelta += Math.sign(e.deltaY) * 0.7;
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('dblclick', onDoubleClick);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContextMenu);

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('dblclick', onDoubleClick);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
    };
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.state.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.state.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.state.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.state.right = true;
        break;
      case 'Space':
        this.state.jump = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.state.sprint = true;
        break;
      case 'KeyC':
        this.state.crouch = !this.state.crouch;
        break;
      case 'KeyQ':
      case 'AltLeft':
        this.state.dodge = true;
        break;
      case 'KeyF':
        this.state.attack = true;
        break;
      case 'KeyR':
        this.state.rangedAttack = true;
        break;
      case 'KeyE':
        this.state.interact = true;
        break;
      case 'KeyH':
        if (!e.repeat) this.onQuickHeal?.();
        break;
      case 'KeyM':
        if (!e.repeat) this.onToggleMap?.();
        break;
      case 'Tab':
        e.preventDefault();
        if (!e.repeat) this.onToggleInventory?.();
        break;
      case 'Escape':
        if (!e.repeat) this.onTogglePause?.();
        break;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        this.state.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.state.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.state.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.state.right = false;
        break;
      case 'Space':
        this.state.jump = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.state.sprint = false;
        break;
      case 'KeyQ':
      case 'AltLeft':
        this.state.dodge = false;
        break;
      case 'KeyF':
        this.state.attack = false;
        break;
      case 'KeyR':
        this.state.rangedAttack = false;
        break;
      case 'KeyE':
        this.state.interact = false;
        break;
    }
  };

  public consumeCameraDeltas(): { dx: number; dy: number; zoom: number } {
    const dx = this.state.cameraDeltaX;
    const dy = this.state.cameraDeltaY;
    const zoom = this.state.zoomDelta;
    this.state.cameraDeltaX = 0;
    this.state.cameraDeltaY = 0;
    this.state.zoomDelta = 0;
    return { dx, dy, zoom };
  }

  public resetAll = () => {
    this.state.forward = false;
    this.state.backward = false;
    this.state.left = false;
    this.state.right = false;
    this.state.jump = false;
    this.state.sprint = false;
    this.state.dodge = false;
    this.state.attack = false;
    this.state.rangedAttack = false;
    this.state.interact = false;
    this.state.joyX = 0;
    this.state.joyY = 0;
    this.isDraggingCamera = false;
  };
}

export const InputManager = new InputController();
