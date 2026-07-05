import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Dimensions, Pressable, SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
// 1. IMPORT ASYNCSTORAGE
// AsyncStorage is a community package used to save data locally on iOS & Android devices (like localStorage on web)
import AsyncStorage from '@react-native-async-storage/async-storage';

// Get the device screen dimensions so we can handle layouts responsively
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Define constants for the game
const SPACESHIP_WIDTH = 60;
const SPACESHIP_HEIGHT = 70;
const ASTEROID_SIZE = 40;
const MOVE_STEP = 30; // Amount of pixels the ship moves on each press

// A pre-defined list of stars with random positions and sizes to draw the background
const STARS = [
  { id: 1, top: '8%', left: '12%', size: 2, opacity: 0.6 },
  { id: 2, top: '15%', left: '85%', size: 3, opacity: 0.8 },
  { id: 3, top: '22%', left: '48%', size: 1.5, opacity: 0.4 },
  { id: 4, top: '32%', left: '72%', size: 2, opacity: 0.7 },
  { id: 5, top: '42%', left: '18%', size: 3, opacity: 0.9 },
  { id: 6, top: '50%', left: '90%', size: 2, opacity: 0.5 },
  { id: 7, top: '62%', left: '38%', size: 2.5, opacity: 0.8 },
  { id: 8, top: '70%', left: '10%', size: 1.5, opacity: 0.3 },
  { id: 9, top: '78%', left: '60%', size: 3, opacity: 0.8 },
  { id: 10, top: '88%', left: '28%', size: 2, opacity: 0.6 },
  { id: 11, top: '5%', left: '68%', size: 2.5, opacity: 0.5 },
  { id: 12, top: '28%', left: '15%', size: 3, opacity: 0.7 },
  { id: 13, top: '48%', left: '78%', size: 1.5, opacity: 0.4 },
  { id: 14, top: '58%', left: '52%', size: 2, opacity: 0.8 },
  { id: 15, top: '75%', left: '92%', size: 2.5, opacity: 0.6 },
  { id: 16, top: '85%', left: '76%', size: 3, opacity: 0.9 },
];

export default function App() {
  // 2. STATE MANAGEMENT
  // spaceshipX tracks the horizontal position of the spaceship (left offset in pixels).
  const [spaceshipX, setSpaceshipX] = useState((SCREEN_WIDTH - SPACESHIP_WIDTH) / 2);
  
  // score tracks the player's current score during the active session
  const [score, setScore] = useState(0);

  // highScore tracks the local persistent record score across all game restarts
  const [highScore, setHighScore] = useState(0);
  
  // gameStarted tracks whether the game loop is active
  const [gameStarted, setGameStarted] = useState(false);

  // gameOver tracks whether a collision has occurred
  const [gameOver, setGameOver] = useState(false);


  // playZoneHeight stores the height of the central play area, measured dynamically via onLayout
  const [playZoneHeight, setPlayZoneHeight] = useState(500); // Default fallback height

  // Asteroid states: coordinates and vertical falling speed
  const [asteroidX, setAsteroidX] = useState(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
  const [asteroidY, setAsteroidY] = useState(-ASTEROID_SIZE); // Spawn initially off-screen at the top
  const [asteroidSpeed, setAsteroidSpeed] = useState(5); // Initial speed: 5 pixels per tick


  // Refs to hold mutable state values so our game loop setInterval closure can access the latest state
  const stateRef = useRef({ spaceshipX, asteroidX, asteroidY, asteroidSpeed, playZoneHeight, gameStarted, gameOver, score });
  
  // Keep the ref updated with the latest state values on every render
  useEffect(() => {
    stateRef.current = { spaceshipX, asteroidX, asteroidY, asteroidSpeed, playZoneHeight, gameStarted, gameOver, score };
  }, [spaceshipX, asteroidX, asteroidY, asteroidSpeed, playZoneHeight, gameStarted, gameOver, score]);

  // 3. PERSISTENT STORAGE HOOKS (load & save high scores)
  // Load high score once when the component initially mounts
  useEffect(() => {
    loadSavedHighScore();
  }, []);

  // Fetch the high score from local phone memory asynchronously
  const loadSavedHighScore = async () => {
    try {
      const savedScore = await AsyncStorage.getItem('space_escape_highscore');
      if (savedScore !== null) {
        setHighScore(parseInt(savedScore, 10));
      }
    } catch (e) {
      console.log('Error loading high score from storage:', e);
    }
  };

  // Compare and save high score if the player set a new personal record
  const checkAndUpdateHighScore = async (finalScore) => {
    if (finalScore > highScore) {
      setHighScore(finalScore);
      try {
        await AsyncStorage.setItem('space_escape_highscore', finalScore.toString());
      } catch (e) {
        console.log('Error saving new high score to storage:', e);
      }
    }
  };

  // 4. CORE GAME TICK LOOP (50 FPS - Every 20ms)
  // Handles physics update, boundary checks, and collision detection
  useEffect(() => {
    let loopId;

    if (gameStarted && !gameOver) {
      loopId = setInterval(() => {
        const current = stateRef.current;

        // If the game isn't active or is over, do nothing
        if (!current.gameStarted || current.gameOver) return;

        // A. UPDATE ASTEROID POSITION (PHYSICS)
        const nextY = current.asteroidY + current.asteroidSpeed;

        // B. CHECK IF ASTEROID REACHED BOTTOM OF SCREEN
        if (nextY >= current.playZoneHeight) {
          // Reset asteroid to the top
          setAsteroidY(-ASTEROID_SIZE);
          // Spawn at a new random horizontal position
          setAsteroidX(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
          // Increase score by 10
          setScore((s) => s + 10);
          // Slowly increase speed to make the game progressively harder
          setAsteroidSpeed((speed) => Math.min(18, speed + 0.6));
        } else {
          // Update asteroid Y coordinate
          setAsteroidY(nextY);
        }

        // C. COLLISION DETECTION (Axis-Aligned Bounding Box - AABB)
        const checkCollision = 
          current.asteroidX < current.spaceshipX + SPACESHIP_WIDTH &&
          current.asteroidX + ASTEROID_SIZE > current.spaceshipX &&
          current.asteroidY < current.playZoneHeight - 30 &&
          current.asteroidY + ASTEROID_SIZE > current.playZoneHeight - 100;

        if (checkCollision) {
          setGameOver(true);
          setGameStarted(false);
          // Pass the exact latest score to check for a new local high score record
          checkAndUpdateHighScore(current.score);
        }
      }, 20); // 20 milliseconds tick rate (~50 FPS)
    }

    // Clean up loop on unmount or state toggles
    return () => {
      if (loopId) clearInterval(loopId);
    };
  }, [gameStarted, gameOver, highScore]); // Add highScore to dependencies so checkAndUpdateHighScore uses fresh state

  // 5. MOVEMENT & ACTION HANDLERS
  // Move Left with Boundary Check
  const handleMoveLeft = () => {
    if (gameOver) return;
    setSpaceshipX((prevX) => Math.max(0, prevX - MOVE_STEP));
  };

  // Move Right with Boundary Check
  const handleMoveRight = () => {
    if (gameOver) return;
    setSpaceshipX((prevX) => Math.min(SCREEN_WIDTH - SPACESHIP_WIDTH, prevX + MOVE_STEP));
  };

  // Start the game loop (initial launch from hangar)
  const handleStartGame = () => {
    setGameOver(false);
    setGameStarted(true);
  };

  // RESTART GAME ACTION: Resets all values and immediately launches the ship into action
  const handleRestartGame = () => {
    setScore(0);
    setAsteroidY(-ASTEROID_SIZE);
    setAsteroidX(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
    setAsteroidSpeed(5);
    setSpaceshipX((SCREEN_WIDTH - SPACESHIP_WIDTH) / 2);
    setGameOver(false);
    setGameStarted(true);
  };

  // Reset the game score back to menu hangar states
  const handleResetGame = () => {
    setGameStarted(false);
    setGameOver(false);
    setScore(0);
    setAsteroidY(-ASTEROID_SIZE);
    setAsteroidX(Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE));
    setAsteroidSpeed(5);
    setSpaceshipX((SCREEN_WIDTH - SPACESHIP_WIDTH) / 2);
  };


  // Scanner removed for Expo 54 compatibility

  // 7. MAIN GAME LAYOUT RENDERING
  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Cosmic background stars */}
      {STARS.map((star) => (
        <View
          key={star.id}
          style={[
            styles.star,
            {
              top: star.top,
              left: star.left,
              width: star.size,
              height: star.size,
              borderRadius: star.size / 2,
              opacity: star.opacity,
            },
          ]}
        />
      ))}

      <SafeAreaView style={styles.safeArea}>
        {/* Header Title Section */}
        <View style={styles.header}>
          <Text style={styles.titleText}>SPACE ESCAPE</Text>
          <Text style={styles.subtitleText}>RUNNER</Text>
        </View>

        {/* Combined Side-by-Side Scoreboard Panel */}
        <View style={styles.scoreContainer}>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>CURRENT SCORE</Text>
            <Text style={styles.scoreValue}>{score}</Text>
          </View>
          <View style={styles.scoreDivider} />
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>HIGH SCORE</Text>
            <Text style={styles.scoreValue}>{highScore}</Text>
          </View>
        </View>

        {/* Playable Zone */}
        <View 
          style={styles.playZone} 
          onLayout={(e) => setPlayZoneHeight(e.nativeEvent.layout.height)}
        >
          {/* Falling Asteroid */}
          {gameStarted && !gameOver && (
            <View style={[styles.asteroid, { left: asteroidX, top: asteroidY }]}>
              <View style={[styles.asteroidCrater, { top: 6, left: 6, width: 8, height: 8 }]} />
              <View style={[styles.asteroidCrater, { top: 22, left: 20, width: 12, height: 12 }]} />
              <View style={[styles.asteroidCrater, { top: 12, left: 24, width: 6, height: 6 }]} />
            </View>
          )}

          {/* Custom Styled Spaceship */}
          {!gameOver && (
            <View style={[styles.spaceshipContainer, { left: spaceshipX }]}>
              <View style={styles.leftWing} />
              <View style={styles.rightWing} />
              <View style={styles.engine} />
              {gameStarted && <View style={styles.flame} />}
              <View style={styles.body} />
              <View style={styles.cockpit} />
            </View>
          )}

          {/* Game Over Screen Overlay inside the play zone */}
          {gameOver && (
            <View style={styles.gameOverOverlay}>
              <Text style={styles.gameOverTitle}>SYSTEM FAILED</Text>
              <Text style={styles.gameOverSub}>Asteroid collision detected! Hull compromised.</Text>
              
              <View style={styles.finalScoreBadge}>
                <Text style={styles.finalScoreLabel}>FINAL SCORE</Text>
                <Text style={styles.finalScoreValue}>{score}</Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.relaunchButton,
                  pressed && styles.relaunchButtonPressed,
                ]}
                onPress={handleRestartGame} // Wire button to restart function
              >
                <Text style={styles.relaunchButtonText}>RELAUNCH MISSION</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Action Controls (Launch, Reset & Scan Buttons) */}
        <View style={styles.gameActions}>
          {!gameStarted && !gameOver ? (
            <>
              <Pressable
                style={({ pressed }) => [
                  styles.startButton,
                  pressed && styles.startButtonPressed,
                ]}
                onPress={handleStartGame}
              >
                <Text style={styles.startButtonText}>LAUNCH MISSION</Text>
              </Pressable>

              {/* Scan removed for Expo 54; kept UI minimal for compatibility */}
            </>
          ) : (
            // Abort button hidden if Game Over
            !gameOver && (
              <Pressable
                style={({ pressed }) => [
                  styles.resetButton,
                  pressed && styles.resetButtonPressed,
                ]}
                onPress={handleResetGame}
              >
                <Text style={styles.resetButtonText}>ABORT MISSION (RESET)</Text>
              </Pressable>
            )
          )}
        </View>

        {/* Bottom Control Panel for Movement (hidden if game over) */}
        {!gameOver ? (
          <View style={styles.movementControls}>
            <Pressable
              style={({ pressed }) => [
                styles.moveButton,
                pressed && styles.moveButtonPressed,
              ]}
              onPress={handleMoveLeft}
            >
              <Text style={styles.moveButtonText}>◀ MOVE LEFT</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.moveButton,
                pressed && styles.moveButtonPressed,
              ]}
              onPress={handleMoveRight}
            >
              <Text style={styles.moveButtonText}>MOVE RIGHT ▶</Text>
            </Pressable>
          </View>
        ) : (
          // Reset button to clear everything and go back to main menu
          <View style={styles.menuResetContainer}>
            <Pressable
              style={({ pressed }) => [
                styles.menuResetButton,
                pressed && styles.menuResetButtonPressed,
              ]}
              onPress={handleResetGame}
            >
              <Text style={styles.menuResetButtonText}>RETURN TO HANGAR</Text>
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

// 8. STYLING & POSITIONING LOGIC
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070614', // Deep cosmic black/indigo background
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  star: {
    position: 'absolute',
    backgroundColor: '#ffffff',
    shadowColor: '#ffffff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 2,
  },
  header: {
    alignItems: 'center',
    marginTop: 20,
  },
  titleText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#00d2ff', // Cyberpunk neon cyan
    letterSpacing: 4,
    textShadowColor: 'rgba(0, 210, 255, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  subtitleText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#d946ef', // Neon magenta
    letterSpacing: 6,
    marginTop: -2,
    textShadowColor: 'rgba(217, 70, 239, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  // Double Scoreboard styling
  scoreContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginHorizontal: 30,
    marginTop: 15,
  },
  scoreBox: {
    flex: 1,
    alignItems: 'center',
  },
  scoreDivider: {
    width: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginVertical: 4,
  },
  scoreLabel: {
    fontSize: 10,
    color: '#94a3b8',
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 24,
    color: '#ffffff',
    fontWeight: '800',
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  playZone: {
    flex: 1,
    width: '100%',
    position: 'relative',
  },
  // Falling Asteroid styling
  asteroid: {
    position: 'absolute',
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
    backgroundColor: '#78716c', // Grayish brown stone color
    borderColor: '#44403c', // Dark stone border
    borderWidth: 3,
    borderRadius: 14,
    shadowColor: '#ef4444', // Hot red fire glow
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 6,
  },
  asteroidCrater: {
    position: 'absolute',
    backgroundColor: '#44403c',
    borderRadius: 9999,
  },
  // Spaceship styling
  spaceshipContainer: {
    position: 'absolute',
    bottom: 30,
    width: SPACESHIP_WIDTH,
    height: SPACESHIP_HEIGHT,
  },
  cockpit: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderBottomWidth: 25,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#00d2ff',
    alignSelf: 'center',
  },
  body: {
    width: 20,
    height: 25,
    backgroundColor: '#1e293b',
    borderColor: '#00d2ff',
    borderWidth: 2,
    alignSelf: 'center',
    marginTop: -2,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  leftWing: {
    position: 'absolute',
    left: 8,
    top: 23,
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 14,
    borderRightWidth: 0,
    borderBottomWidth: 30,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#d946ef',
  },
  rightWing: {
    position: 'absolute',
    right: 8,
    top: 23,
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 0,
    borderRightWidth: 14,
    borderBottomWidth: 30,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#d946ef',
  },
  engine: {
    width: 12,
    height: 6,
    backgroundColor: '#475569',
    alignSelf: 'center',
    marginTop: -2,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  flame: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 18,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#f97316',
    alignSelf: 'center',
  },
  // Game Over Layout Overlay
  gameOverOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(7, 6, 20, 0.95)', // Dim black background
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  gameOverTitle: {
    fontSize: 34,
    fontWeight: '900',
    color: '#ef4444', // Red glow
    letterSpacing: 2,
    textShadowColor: 'rgba(239, 68, 68, 0.6)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 15,
  },
  gameOverSub: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    marginBottom: 30,
  },
  finalScoreBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.25)',
    borderWidth: 1.5,
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 40,
    alignItems: 'center',
    marginBottom: 40,
  },
  finalScoreLabel: {
    fontSize: 11,
    color: '#ef4444',
    fontWeight: '700',
    letterSpacing: 3,
    marginBottom: 6,
  },
  finalScoreValue: {
    fontSize: 42,
    color: '#ffffff',
    fontWeight: '900',
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  relaunchButton: {
    backgroundColor: '#10b981',
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 40,
    alignItems: 'center',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  relaunchButtonPressed: {
    backgroundColor: '#059669',
    transform: [{ scale: 0.98 }],
  },
  relaunchButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
  },
  // Game Actions
  gameActions: {
    marginHorizontal: 30,
    marginBottom: 15,
  },
  startButton: {
    backgroundColor: '#10b981',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  startButtonPressed: {
    backgroundColor: '#059669',
    transform: [{ scale: 0.98 }],
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
  },
  scanButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: '#d946ef',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    shadowColor: '#d946ef',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  scanButtonPressed: {
    backgroundColor: 'rgba(217, 70, 239, 0.15)',
    transform: [{ scale: 0.98 }],
  },
  scanButtonText: {
    color: '#d946ef',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
  },
  resetButton: {
    backgroundColor: '#ef4444',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  resetButtonPressed: {
    backgroundColor: '#dc2626',
    transform: [{ scale: 0.98 }],
  },
  resetButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
  },
  // Movement Buttons Panel
  movementControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 35,
  },
  moveButton: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: '#38bdf8',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 16,
    marginHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#38bdf8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  moveButtonPressed: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    transform: [{ scale: 0.95 }],
  },
  moveButtonText: {
    color: '#38bdf8',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  // Hangar return style
  menuResetContainer: {
    paddingHorizontal: 30,
    marginBottom: 35,
  },
  menuResetButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: '#94a3b8',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuResetButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    transform: [{ scale: 0.98 }],
  },
  menuResetButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  // Fullscreen Scanner UI styles
  scannerContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  viewfinder: {
    width: 250,
    height: 250,
    borderColor: '#00d2ff',
    borderWidth: 3,
    borderRadius: 16,
    backgroundColor: 'transparent',
    shadowColor: '#00d2ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
  },
  scannerInstructions: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 30,
    marginHorizontal: 45,
    letterSpacing: 1,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  cancelScanButton: {
    backgroundColor: '#ef4444',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 30,
    marginTop: 40,
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  cancelScanButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
});
