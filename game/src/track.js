import { TRACK_WIDTH } from './config.js';

// Control points for closed-loop coastal circuit (sunset theme)
const CONTROL_POINTS = [
    { x: 300, y: 650 }, // Start/Finish straight start
    { x: 700, y: 650 }, // Start/Finish straight end
    { x: 950, y: 600 }, // Sweeping curve 1
    { x: 1100, y: 400 }, // Hairpin 1 entry
    { x: 1100, y: 200 }, // Hairpin 1 apex
    { x: 900, y: 150 }, // Back straight curve
    { x: 600, y: 180 }, // Long straight start
    { x: 300, y: 180 }, // Long straight end
    { x: 150, y: 250 }, // Hairpin 2 entry
    { x: 130, y: 450 }, // Hairpin 2 apex
    { x: 180, y: 580 }  // Approach to start/finish
];

// Catmull-Rom spline interpolation
function catmullRomPoint(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    
    const x = 0.5 * (
        (2 * p1.x) +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
    );
    
    const y = 0.5 * (
        (2 * p1.y) +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
    );
    
    return { x, y };
}

// Generate dense centerline polyline
const RESOLUTION_PER_SEGMENT = 40;
const centerline = [];
const segmentsCount = CONTROL_POINTS.length;

for (let i = 0; i < segmentsCount; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + segmentsCount) % segmentsCount];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % segmentsCount];
    const p3 = CONTROL_POINTS[(i + 2) % segmentsCount];

    for (let j = 0; j < RESOLUTION_PER_SEGMENT; j++) {
        const t = j / RESOLUTION_PER_SEGMENT;
        const pt = catmullRomPoint(p0, p1, p2, p3, t);
        centerline.push(pt);
    }
}

// Compute cumulative distances and assign progress (0 to 1)
const totalPoints = centerline.length;
const segmentLengths = [];
let totalLength = 0;

for (let i = 0; i < totalPoints; i++) {
    const pA = centerline[i];
    const pB = centerline[(i + 1) % totalPoints];
    const dx = pB.x - pA.x;
    const dy = pB.y - pA.y;
    const len = Math.hypot(dx, dy);
    segmentLengths.push(len);
    totalLength += len;
}

let accumulated = 0;
for (let i = 0; i < totalPoints; i++) {
    centerline[i].distanceFromStart = accumulated;
    centerline[i].progress = accumulated / totalLength;
    accumulated += segmentLengths[i];
}

export function getCenterline() {
    return centerline;
}

export function getTotalTrackLength() {
    return totalLength;
}

export function findNearestCenterline(x, y) {
    let minDist = Infinity;
    let bestIndex = 0;
    let bestPt = centerline[0];

    // Quick pass to find nearest sample
    for (let i = 0; i < totalPoints; i++) {
        const pt = centerline[i];
        const d = (pt.x - x) * (pt.x - x) + (pt.y - y) * (pt.y - y);
        if (d < minDist) {
            minDist = d;
            bestIndex = i;
            bestPt = pt;
        }
    }

    const dist = Math.sqrt(minDist);
    return {
        point: bestPt,
        progress: bestPt.progress,
        distance: dist,
        index: bestIndex
    };
}

export function isOnTrack(x, y) {
    const nearest = findNearestCenterline(x, y);
    return nearest.distance <= TRACK_WIDTH / 2;
}

export function getProgressDistance(p1, p2) {
    let diff = Math.abs(p1 - p2);
    if (diff > 0.5) {
        diff = 1.0 - diff;
    }
    return diff * totalLength;
}

// Start/Finish line across track at progress 0
const sfPt = centerline[0];
const sfNext = centerline[1];
const sfAngle = Math.atan2(sfNext.y - sfPt.y, sfNext.x - sfPt.x) + Math.PI / 2;
const halfW = TRACK_WIDTH / 2;

export const startFinishLine = {
    p1: { x: sfPt.x + Math.cos(sfAngle) * halfW, y: sfPt.y + Math.sin(sfAngle) * halfW },
    p2: { x: sfPt.x - Math.cos(sfAngle) * halfW, y: sfPt.y - Math.sin(sfAngle) * halfW },
    center: sfPt
};

// Checkpoints spaced around loop
export const checkpoints = [
    { progress: 0.25, passed: false },
    { progress: 0.50, passed: false },
    { progress: 0.75, passed: false }
];

// Boost pads placed on long straight and after hairpin
export const boostPads = [
    { x: 500, y: 180, width: 60, height: 30, angle: 0 },
    { x: 750, y: 180, width: 60, height: 30, angle: 0 },
    { x: 1050, y: 300, width: 50, height: 30, angle: Math.PI / 2 }
];

// Decorative palms and rocks safely off track
export const decorations = [
    { x: 220, y: 720, type: 'palm', scale: 1.2 },
    { x: 400, y: 740, type: 'rock', scale: 1.0 },
    { x: 800, y: 730, type: 'palm', scale: 1.0 },
    { x: 1180, y: 550, type: 'rock', scale: 1.4 },
    { x: 1180, y: 250, type: 'palm', scale: 1.1 },
    { x: 950, y: 80, type: 'rock', scale: 0.9 },
    { x: 500, y: 100, type: 'palm', scale: 1.3 },
    { x: 250, y: 110, type: 'rock', scale: 1.2 },
    { x: 70, y: 350, type: 'palm', scale: 1.0 },
    { x: 70, y: 500, type: 'rock', scale: 1.5 }
];
