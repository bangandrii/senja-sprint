import { getCenterline, getTotalTrackLength, isOnTrack, findNearestCenterline } from './track.js';

export function createRivalBrain(index, rng) {
    // Seeded personality variations
    return {
        id: index,
        maxSpeedFactor: rng.range(0.88, 0.97),
        brakeSensitivity: rng.range(0.8, 1.3),
        lookAheadBase: rng.range(0.025, 0.045),
        wobbleFreq: rng.range(1.5, 3.0),
        wobbleAmp: rng.range(0.05, 0.15)
    };
}

export function getAIInput(car, world, trackCenterline, totalLength, dt) {
    const brain = car.brain;
    const progress = car.progress;

    // Check off-track recovery
    const onTrack = isOnTrack(car.x, car.y);
    if (!onTrack) {
        // Off-track recovery: steer toward nearest centerline point
        const nearest = findNearestCenterline(car.x, car.y);
        const dx = nearest.point.x - car.x;
        const dy = nearest.point.y - car.y;
        const targetAngle = Math.atan2(dy, dx);
        let angleDiff = targetAngle - car.heading;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        return {
            steer: Math.max(-1, Math.min(1, angleDiff * 3.0)),
            throttle: 0.5,
            brake: 0.3
        };
    }

    // Look ahead along centerline
    const speedNorm = Math.min(1.0, Math.max(0.1, Math.abs(car.speed) / car.maxSpeed));
    const lookAheadProg = brain.lookAheadBase * (0.8 + speedNorm * 0.5);
    const targetProg = (progress + lookAheadProg) % 1.0;

    // Find point on centerline corresponding to targetProg
    let targetPt = trackCenterline[0];
    let minDist = Infinity;
    const len = trackCenterline.length;
    for (let i = 0; i < len; i++) {
        const pt = trackCenterline[i];
        let d = Math.abs(pt.progress - targetProg);
        if (d > 0.5) d = 1.0 - d;
        if (d < minDist) {
            minDist = d;
            targetPt = pt;
        }
    }

    // Check corner sharpness ahead (sample further ahead)
    const sharpCheckProg = (progress + lookAheadProg * 2.0) % 1.0;
    let sharpPt = trackCenterline[0];
    minDist = Infinity;
    for (let i = 0; i < len; i++) {
        const pt = trackCenterline[i];
        let d = Math.abs(pt.progress - sharpCheckProg);
        if (d > 0.5) d = 1.0 - d;
        if (d < minDist) {
            minDist = d;
            sharpPt = pt;
        }
    }

    // Curvature estimation: angle change between current point, target point, and sharp point
    const currentNearest = findNearestCenterline(car.x, car.y);
    const currIdx = currentNearest.index;
    const nextIdx = (currIdx + Math.floor(len * 0.05)) % len;
    const farIdx = (currIdx + Math.floor(len * 0.12)) % len;
    const pt1 = trackCenterline[currIdx];
    const pt2 = trackCenterline[nextIdx];
    const pt3 = trackCenterline[farIdx];

    const angle1 = Math.atan2(pt2.y - pt1.y, pt2.x - pt1.x);
    const angle2 = Math.atan2(pt3.y - pt2.y, pt3.x - pt2.x);
    let curvature = Math.abs(angle2 - angle1);
    if (curvature > Math.PI) curvature = Math.PI * 2 - curvature;

    // Add slight natural wobble
    const timeSec = (world && world.raceTime) ? world.raceTime : (Date.now() / 1000);
    const wobble = Math.sin(timeSec * brain.wobbleFreq + brain.id * 7.1) * brain.wobbleAmp;

    // Steering toward target point
    const dx = targetPt.x - car.x;
    const dy = targetPt.y - car.y;
    const desiredAngle = Math.atan2(dy, dx) + wobble;
    let angleDiff = desiredAngle - car.heading;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, angleDiff * 2.5));

    // Throttle and braking logic based on curvature
    let throttle = 1.0;
    let brake = 0.0;

    if (curvature > 0.35 * brain.brakeSensitivity) {
        // Tight corner ahead: brake hard
        throttle = 0.0;
        brake = 0.8;
    } else if (curvature > 0.2 * brain.brakeSensitivity) {
        // Moderate corner: ease off throttle / mild brake
        throttle = 0.4;
        brake = 0.2;
    }

    // Traffic avoidance: check if another car is directly ahead
    if (world && world.cars) {
        const forwardX = Math.cos(car.heading);
        const forwardY = Math.sin(car.heading);
        for (let other of world.cars) {
            if (other === car) continue;
            const odx = other.x - car.x;
            const ody = other.y - car.y;
            const dist = Math.hypot(odx, ody);
            if (dist < 90 && dist > 0) {
                // Check if in front (dot product positive)
                const dot = (odx * forwardX + ody * forwardY) / dist;
                if (dot > 0.6) {
                    // Car directly ahead
                    throttle = 0.1;
                    if (dist < 50) {
                        brake = Math.max(brake, 0.6);
                    }
                }
            }
        }
    }

    return {
        steer,
        throttle: throttle * brain.maxSpeedFactor,
        brake
    };
}
