import { useEffect } from 'react';
import { GameScene } from './game/GameScene';
import { useGameStore } from './store/gameStore';
import { InputManager } from './systems/InputManager';
import { SaveManager } from './systems/SaveManager';
import { ScreenState } from './types/game';
import {
  AchievementsScreen,
  DailyRewardsScreen,
  InventoryScreen,
  MissionScreen,
  OverlayResultModals,
  SettingsScreen,
  ShopScreen,
  WorldMapScreen,
} from './ui/GameModals';
import { GameplayHUD } from './ui/GameplayHUD';
import { MainMenu } from './ui/MainMenu';
import { OfflineIndicator } from './ui/PWAInstallButton';
import {
  CharacterSelectScreen,
  LevelSelectScreen,
  WorldSelectScreen,
} from './ui/WorldAndLevelScreens';

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const initFromStorage = useGameStore((s) => s.initFromStorage);

  useEffect(() => {
    void initFromStorage();

    // Global keyboard toggles for Map (M), Inventory (Tab), Pause (Esc), Quick Heal (H)
    InputManager.bindGlobalListeners({
      onToggleMap: () => {
        const st = useGameStore.getState();
        if (st.screen === ScreenState.PLAYING) st.setScreen(ScreenState.MAP);
        else if (st.screen === ScreenState.MAP) st.setScreen(ScreenState.PLAYING);
      },
      onToggleInventory: () => {
        const st = useGameStore.getState();
        if (st.screen === ScreenState.PLAYING) st.setScreen(ScreenState.INVENTORY);
        else if (st.screen === ScreenState.INVENTORY) st.setScreen(ScreenState.PLAYING);
      },
      onTogglePause: () => {
        const st = useGameStore.getState();
        if (st.screen === ScreenState.PLAYING) st.setScreen(ScreenState.PAUSED);
        else if (
          st.screen === ScreenState.PAUSED ||
          st.screen === ScreenState.MAP ||
          st.screen === ScreenState.INVENTORY ||
          st.screen === ScreenState.MISSIONS
        ) {
          st.setScreen(ScreenState.PLAYING);
        }
      },
      onQuickHeal: () => {
        const st = useGameStore.getState();
        if (st.screen === ScreenState.PLAYING) {
          st.useConsumable('health_kit');
        }
      },
    });

    // Periodic automatic save every 15 seconds while playing
    const autoSaveId = window.setInterval(() => {
      const st = useGameStore.getState();
      if (st.screen === ScreenState.PLAYING && st.save.hasStarted) {
        SaveManager.save(st.save);
      }
    }, 15000);

    return () => {
      InputManager.unbindGlobalListeners();
      clearInterval(autoSaveId);
    };
  }, [initFromStorage]);

  const inWorldView =
    screen === ScreenState.PLAYING ||
    screen === ScreenState.PAUSED ||
    screen === ScreenState.INVENTORY ||
    screen === ScreenState.MAP ||
    screen === ScreenState.MISSIONS ||
    screen === ScreenState.VICTORY ||
    screen === ScreenState.GAME_OVER;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0f13]">
      {/* 3D World Canvas stays mounted seamlessly during in-game modals */}
      {inWorldView && (
        <>
          <GameScene />
          {screen === ScreenState.PLAYING && <GameplayHUD />}
        </>
      )}

      {/* Full-Screen Menus */}
      {screen === ScreenState.MAIN_MENU && <MainMenu />}
      {screen === ScreenState.CHARACTER_SELECT && <CharacterSelectScreen />}
      {screen === ScreenState.WORLD_SELECT && <WorldSelectScreen />}
      {screen === ScreenState.LEVEL_SELECT && <LevelSelectScreen />}
      {screen === ScreenState.INVENTORY && <InventoryScreen />}
      {screen === ScreenState.MAP && <WorldMapScreen />}
      {screen === ScreenState.MISSIONS && <MissionScreen />}
      {screen === ScreenState.SHOP && <ShopScreen />}
      {screen === ScreenState.SETTINGS && <SettingsScreen />}
      {screen === ScreenState.DAILY_REWARDS && <DailyRewardsScreen />}
      {screen === ScreenState.ACHIEVEMENTS && <AchievementsScreen />}

      {/* Overlay Dialogs (New Game, Pause, Victory, Game Over) */}
      <OverlayResultModals />

      {/* PWA Offline Banner */}
      <OfflineIndicator />
    </div>
  );
}
