import { OFF_TRACK_SPEED_FACTOR, BOOST_PAD_STRENGTH } from './config.js';
import { isOnTrack, findNearestCenterline, boostPads } from './track.js';

export function createCar(options = {}) {
    return {
        x: options.x || 300,
        y: options.y || 650,
        heading: options.heading || 0, // Angle in radians
        speed: 0, // Current speed magnitude
        vx: 0,
        vy: 0,
        maxSpeed: options.maxSpeed || 420,
        acceleration: options.acceleration || 250,
        braking: options.braking || 400,
        friction: options.friction || 0.98,
        steerSpeed: options.steerSpeed || 3.2,
        color: options.color || '#ff7a00',
        name: options.name || 'Player',
        isPlayer: !!options.isPlayer,
        lap: 0,
        progress: 0,
        lastProgress: 0,
        checkpointIndex: 0,
        finished: false,
        finishTime: 0,
        driftTimer: 0,
        boostTimer: 0,
        width: 36,
        height: 20,
        radius: 18
    };
}

export function updateCar(car, controls, dt, track) {
    const steer = Math.max(-1, Math.min(1, controls.steer || 0));
    const throttle = Math.max(0, Math.min(1, controls.throttle || 0));
    const brake = Math.max(0, Math.min(1, controls.brake || 0));

    // Boost timer decay
    if (car.boostTimer > 0) {
        car.boostTimer -= dt;
    }

    // Check boost pad overlap
    let onBoost = false;
    for (let pad of boostPads) {
        // Simple rectangular check
        const dx = car.x - pad.x;
        const dy = car.y - pad.y;
        // Rotate into pad local frame if needed, or simple bounding box
        const halfW = pad.width / 2 + car.radius;
        const halfH = pad.height / 2 + car.radius;
        if (Math.abs(dx) <= halfW && Math.abs(dy) <= halfH) {
            onBoost = true;
            car.boostTimer = 0.5; // boost duration
            break;
        }
    }

    const boostMultiplier = (car.boostTimer > 0 || onBoost) ? BOOST_PAD_STRENGTH : 1.0;
    const effectiveMaxSpeed = car.maxSpeed * boostMultiplier;

    // Check off-track
    const onTrack = isOnTrack(car.x, car.y);
    const speedFactor = onTrack ? 1.0 : OFF_TRACK_SPEED_FACTOR;

    // Throttle / Acceleration
    if (throttle > 0) {
        car.speed += car.acceleration * throttle * dt;
    } else if (brake > 0) {
        if (car.speed > 10) {
            car.speed -= car.braking * brake * dt;
        } else if (car.speed < -50) {
            car.speed += car.braking * 0.5 * dt;
        } else {
            car.speed -= car.braking * 0.5 * dt; // Reversing
        }
    } else {
        // Natural deceleration / rolling resistance
        car.speed *= Math.pow(car.friction, dt * 60);
        if (Math.abs(car.speed) < 2) car.speed = 0;
    }

    // Top speed clamp
    const currentMax = effectiveMaxSpeed * speedFactor;
    if (car.speed > currentMax) {
        car.speed = currentMax;
    } else if (car.speed < -150) {
        car.speed = -150;
    }

    // Steering only when moving (scales with speed magnitude)
    if (Math.abs(car.speed) > 5) {
        const speedScale = Math.min(1.0, Math.abs(car.speed) / 200);
        const turnRate = car.steerSpeed * speedScale * (car.speed >= 0 ? 1 : -1);
        car.heading += steer * turnRate * dt;
    }

    // Velocity vector calculation with lateral drift (slide)
    const forwardX = Math.cos(car.heading);
    const forwardY = Math.sin(car.heading);

    const targetVx = forwardX * car.speed;
    const targetVy = forwardY * car.speed;

    // Drift factor: velocity blends between previous velocity and target velocity
    const driftFactor = 0.82; // Higher means more slide / inertia
    car.vx = car.vx * driftFactor + targetVx * (1 - driftFactor);
    car.vy = car.vy * driftFactor + targetVy * (1 - driftFactor);

    // Apply movement
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // Update track progress
    const nearest = findNearestCenterline(car.x, car.y);
    car.progress = nearest.progress;

    // Lap and checkpoint logic
    // If progress jumps from ~1 to ~0, increment lap
    if (car.lastProgress > 0.8 && car.progress < 0.2) {
        if (!car.finished) {
            car.lap++;
        }
    }
    car.lastProgress = car.progress;
}

export function getCarCorners(car) {
    const cos = Math.cos(car.heading);
    const sin = Math.sin(car.heading);
    const hw = car.width / 2;
    const hh = car.height / 2;

    // 4 corners of car bounding box relative to center
    const localCorners = [
        { x: hw, y: hh },
        { x: -hw, y: hh },
        { x: -hw, y: -hh },
        { x: hw, y: -hh }
    ];

    return localCorners.map(c => ({
        x: car.x + c.x * cos - c.y * sin,
        y: car.y + c.x * sin + c.y * cos
    }));
}

export function resolveCarCollisions(cars) {
    const len = cars.length;
    for (let i = 0; i < len; i++) {
        for (let j = i + 1; j < len; j++) {
            const c1 = cars[i];
            const c2 = cars[j];
            const dx = c2.x - c1.x;
            const dy = c2.y - c1.y;
            const dist = Math.hypot(dx, dy);
            const minDist = c1.radius + c2.radius;

            if (dist < minDist && dist > 0) {
                const overlap = minDist - dist;
                const nx = dx / dist;
                const ny = dy / dist;

                // Push apart based on mass/equality
                c1.x -= nx * overlap * 0.5;
                c1.y -= ny * overlap * 0.5;
                c2.x += nx * overlap * 0.5;
                c2.y += ny * overlap * 0.5;

                // Bounce / velocity exchange
                const kx = c1.vx - c2.vx;
                const ky = c1.vy - c2.vy;
                const p = 2 * (nx * kx + ny * ky) / 2;
                c1.vx -= p * nx * 0.5;
                c1.vy -= p * ny * 0.5;
                c2.vx += p * nx * 0.5;
                c2.vy += p * ny * 0.5;
            }
        }
    }
}
