import { CANVAS_WIDTH, CANVAS_HEIGHT, FIXED_TIME_STEP, LAPS, AI_RIVALS, PLAYER_COLOR, RIVAL_COLORS } from './config.js';
import { createRNG } from './random.js';
import { getCenterline, getTotalTrackLength, findNearestCenterline } from './track.js';
import { createCar, updateCar, resolveCarCollisions } from './car.js';
import { createRivalBrain, getAIInput } from './ai.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

const RIVAL_NAMES = ['Aero', 'Blaze', 'Turbo', 'Vortex'];

export function createWorld(seed = 12345) {
    const rng = createRNG(seed);
    const centerline = getCenterline();
    const totalLength = getTotalTrackLength();

    // Staggered starting grid positions behind start/finish line
    const startX = 300;
    const startY = 660;
    const heading = -Math.PI / 2; // Facing upwards along start straight

    const cars = [];

    // Player car on grid
    const player = createCar({
        x: startX,
        y: startY + 30,
        heading: heading,
        color: PLAYER_COLOR,
        name: 'Player',
        isPlayer: true
    });
    player.lap = 0;
    player.progress = 0;
    player.lastProgress = 0;
    player.checkpointsPassed = [false, false, false];
    player.bestLapTime = Infinity;
    player.lapStartTime = 0;
    player.finishTime = 0;
    cars.push(player);

    // AI Rival cars well-spread out on the grid
    const rivalGridOffsets = [
        { x: -45, y: -20 },
        { x: 45, y: -20 },
        { x: -45, y: -70 },
        { x: 45, y: -70 }
    ];

    for (let i = 0; i < AI_RIVALS; i++) {
        const offset = rivalGridOffsets[i % rivalGridOffsets.length];
        const rival = createCar({
            x: startX + offset.x,
            y: startY + offset.y,
            heading: heading,
            color: RIVAL_COLORS[i % RIVAL_COLORS.length],
            name: RIVAL_NAMES[i],
            isPlayer: false
        });
        rival.brain = createRivalBrain(i, rng);
        rival.lap = 0;
        rival.progress = 0;
        rival.lastProgress = 0;
        rival.checkpointsPassed = [false, false, false];
        rival.bestLapTime = Infinity;
        rival.lapStartTime = 0;
        rival.finishTime = 0;
        cars.push(rival);
    }

    return {
        seed,
        rng,
        phase: PHASE_TITLE,
        countdownState: 'ready',
        countdownTimer: 1.0,
        raceTime: 0,
        cars,
        player,
        centerline,
        totalLength,
        standings: [],
        events: {
            lapCompleted: false,
            raceFinished: false
        }
    };
}

export function resetWorld(world, seed) {
    const newWorld = createWorld(seed);
    world.seed = newWorld.seed;
    world.rng = newWorld.rng;
    world.phase = newWorld.phase;
    world.countdownState = newWorld.countdownState;
    world.countdownTimer = newWorld.countdownTimer;
    world.raceTime = newWorld.raceTime;
    world.cars = newWorld.cars;
    world.player = newWorld.player;
    world.centerline = newWorld.centerline;
    world.totalLength = newWorld.totalLength;
    world.standings = newWorld.standings;
    world.events = newWorld.events;
}

export function stepWorld(world, inputTracker, dt) {
    world.events.lapCompleted = false;
    world.events.raceFinished = false;

    if (world.phase === PHASE_TITLE) {
        if (inputTracker && inputTracker.isEnterPressed()) {
            world.phase = PHASE_COUNTDOWN;
            world.countdownState = 'ready';
            world.countdownTimer = 1.0;
        }
        return;
    }

    if (world.phase === PHASE_COUNTDOWN) {
        world.countdownTimer -= dt;
        if (world.countdownTimer <= 0) {
            if (world.countdownState === 'ready') {
                world.countdownState = 'set';
                world.countdownTimer = 1.0;
            } else if (world.countdownState === 'set') {
                world.countdownState = 'one';
                world.countdownTimer = 1.0;
            } else if (world.countdownState === 'one') {
                world.countdownState = 'go';
                world.countdownTimer = 0.6;
            } else if (world.countdownState === 'go') {
                world.phase = PHASE_RACING;
                world.raceTime = 0;
                for (let c of world.cars) {
                    c.lapStartTime = 0;
                }
            }
        }
        return;
    }

    if (world.phase === PHASE_RACING || world.phase === PHASE_FINISHED) {
        if (world.phase === PHASE_RACING) {
            world.raceTime += dt;
        }

        const playerControls = {
            steer: (inputTracker && inputTracker.isRight() ? 1 : 0) - (inputTracker && inputTracker.isLeft() ? 1 : 0),
            throttle: (inputTracker && inputTracker.isAccelerating()) ? 1 : 0,
            brake: (inputTracker && inputTracker.isBraking()) ? 1 : 0
        };

        // Update each car
        for (let car of world.cars) {
            if (car.finished) continue;

            let controls;
            if (car.isPlayer) {
                controls = world.phase === PHASE_RACING ? playerControls : { steer: 0, throttle: 0, brake: 1 };
            } else {
                controls = getAIInput(car, world, world.centerline, world.totalLength, dt);
            }

            const prevLap = car.lap;
            updateCar(car, controls, dt, world.centerline);

            // Record lap and best lap time when car.lap increments
            if (car.lap > prevLap) {
                const lapDuration = world.raceTime - (car.lapStartTime || 0);
                car.lapStartTime = world.raceTime;
                if (lapDuration > 1.0 && (car.bestLapTime === undefined || lapDuration < car.bestLapTime)) {
                    car.bestLapTime = lapDuration;
                }

                if (car.isPlayer) {
                    world.events.lapCompleted = true;
                }

                if (car.lap >= LAPS && !car.finished) {
                    car.finished = true;
                    car.finishTime = world.raceTime;
                    if (car.isPlayer) {
                        world.events.raceFinished = true;
                        world.phase = PHASE_FINISHED;
                    }
                }
            }
        }

        // Resolve car-to-car collisions
        resolveCarCollisions(world.cars);

        // Compute standings / positions
        const sortedCars = [...world.cars].sort((a, b) => {
            if (a.finished && b.finished) {
                return a.finishTime - b.finishTime;
            }
            if (a.finished && !b.finished) return -1;
            if (!a.finished && b.finished) return 1;

            const progA = a.lap + a.progress;
            const progB = b.lap + b.progress;
            return progB - progA;
        });

        for (let i = 0; i < sortedCars.length; i++) {
            sortedCars[i].position = i + 1;
        }
        world.standings = sortedCars;
    }
}
