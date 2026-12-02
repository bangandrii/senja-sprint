import { createWorld, stepWorld, PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED } from './world.js';
import { FIXED_TIME_STEP, LAPS } from './config.js';
import { getCenterline, findNearestCenterline } from './track.js';

export function stageScreenshotScene(sceneName, world) {
    const freshWorld = createWorld(1);
    Object.assign(world, freshWorld);

    const centerline = getCenterline();
    const dt = FIXED_TIME_STEP;

    // Smart autopilot input generator for player that slows down in corners and accelerates on straights
    function getAutopilotInput(car) {
        const progress = car.progress;
        const lookAhead = Math.min(0.05, Math.max(0.02, Math.abs(car.speed) / 8000));
        const targetProg = (progress + lookAhead) % 1.0;
        let targetPt = centerline[0];
        let minDist = Infinity;
        for (let i = 0; i < centerline.length; i++) {
            const pt = centerline[i];
            let d = Math.abs(pt.progress - targetProg);
            if (d > 0.5) d = 1.0 - d;
            if (d < minDist) {
                minDist = d;
                targetPt = pt;
            }
        }

        const dx = targetPt.x - car.x;
        const dy = targetPt.y - car.y;
        const desiredAngle = Math.atan2(dy, dx);
        let angleDiff = desiredAngle - car.heading;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        const steer = Math.max(-1, Math.min(1, angleDiff * 3.2));

        const absAngleDiff = Math.abs(angleDiff);
        let throttle = 1.0;
        let brake = 0.0;
        if (absAngleDiff > 0.35) {
            throttle = 0.4;
            brake = 0.6;
        } else if (absAngleDiff > 0.2) {
            throttle = 0.7;
            brake = 0.1;
        }

        return {
            steer,
            throttle,
            brake,
            isAccelerating() { return throttle > 0; },
            isBraking() { return brake > 0; },
            isLeft() { return steer < -0.15; },
            isRight() { return steer > 0.15; },
            isEnterPressed() { return false; }
        };
    }

    if (sceneName === 'start') {
        // Stage title screen / start grid view
        world.phase = PHASE_TITLE;
        return 'title';
    }

    if (sceneName === 'play') {
        // Play ~18 seconds of racing
        world.phase = PHASE_RACING;
        world.raceTime = 0;
        for (let c of world.cars) {
            c.lapStartTime = 0;
        }

        const steps = Math.round(18 / dt);
        for (let s = 0; s < steps; s++) {
            const autoInput = getAutopilotInput(world.player);
            stepWorld(world, autoInput, dt);
        }
        return 'racing';
    }

    if (sceneName === 'chase') {
        // Play ~4.8 seconds so player car is right behind a rival car on/after a corner
        world.phase = PHASE_RACING;
        world.raceTime = 0;
        for (let c of world.cars) {
            c.lapStartTime = 0;
        }

        const steps = Math.round(4.8 / dt);
        for (let s = 0; s < steps; s++) {
            const autoInput = getAutopilotInput(world.player);
            stepWorld(world, autoInput, dt);
        }
        return 'racing';
    }

    if (sceneName === 'finish') {
        // Play until player completes race or max steps (~75 seconds)
        world.phase = PHASE_RACING;
        world.raceTime = 0;
        for (let c of world.cars) {
            c.lapStartTime = 0;
        }

        const maxSteps = Math.round(75 / dt);
        for (let s = 0; s < maxSteps; s++) {
            const autoInput = getAutopilotInput(world.player);
            stepWorld(world, autoInput, dt);
            if (world.phase === PHASE_FINISHED || world.player.lap >= LAPS) {
                break;
            }
        }
        return world.phase === PHASE_FINISHED ? 'results' : 'racing';
    }

    return 'title';
}
