import { CANVAS_WIDTH, CANVAS_HEIGHT, FIXED_TIME_STEP, LAPS } from './config.js';
import { createInputTracker } from './input.js';
import * as World from './world.js';
import * as Render from './render.js';
import { stageScreenshotScene } from './shots.js';

window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const input = createInputTracker(canvas);
    let world = World.createWorld(Math.floor(Math.random() * 100000));

    // Expose debug hook on window object
    window.__gameDebug = {
        get phase() { return world.phase; },
        get lap() { return world.player.lap; },
        get speed() { return world.player.speed; }
    };

    // Check URL query parameters for screenshot staging (?shot=start, play, chase, finish)
    const urlParams = new URLSearchParams(window.location.search);
    const shotParam = urlParams.get('shot');

    if (shotParam) {
        // Set page title to shot name
        document.title = `Senja Sprint - ${shotParam}`;
        const screen = stageScreenshotScene(shotParam, world);
        // Render exactly one still frame immediately before first paint, no title-screen flash
        if (screen === 'title') {
            Render.drawTitleScreen(ctx, 0);
        } else if (screen === 'results') {
            Render.drawResultsScreen(ctx, world);
        } else {
            Render.drawGame(ctx, world, 0);
        }
        return;
    }

    // Main animation loop with fixed time step accumulator
    let lastTime = performance.now();
    let accumulator = 0;
    const dt = FIXED_TIME_STEP;

    function gameLoop(currentTime) {
        const frameTime = (currentTime - lastTime) / 1000;
        lastTime = currentTime;

        accumulator += Math.min(frameTime, 0.25);

        while (accumulator >= dt) {
            // Handle phase inputs / transitions
            if (world.phase === World.PHASE_TITLE) {
                const mouse = input.getMouse();
                if (input.isEnterPressed() || mouse.clicked) {
                    if (mouse.clicked) mouse.consume();
                    world.phase = World.PHASE_COUNTDOWN;
                    world.countdownState = 'ready';
                    world.countdownTimer = 1.0;
                }
            } else if (world.phase === World.PHASE_FINISHED) {
                if (input.isEnterPressed()) {
                    World.resetWorld(world, Math.floor(Math.random() * 100000));
                    world.phase = World.PHASE_TITLE;
                }
            }

            World.stepWorld(world, input, dt);
            input.clearFrame();
            accumulator -= dt;
        }

        // Render
        const totalTime = currentTime / 1000;
        if (world.phase === World.PHASE_TITLE) {
            Render.drawTitleScreen(ctx, totalTime);
        } else if (world.phase === World.PHASE_FINISHED) {
            Render.drawGame(ctx, world, totalTime);
            Render.drawResultsScreen(ctx, world);
        } else {
            Render.drawGame(ctx, world, totalTime);
        }

        requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);
});
