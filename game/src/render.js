import { CANVAS_WIDTH, CANVAS_HEIGHT, TRACK_WIDTH, LAPS } from './config.js';
import { getCenterline, getTotalTrackLength, startFinishLine, boostPads, decorations, checkpoints } from './track.js';

function formatTime(seconds) {
    if (seconds === Infinity || isNaN(seconds) || seconds <= 0) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const hund = Math.floor((seconds % 1) * 100);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}.${hund < 10 ? '0' : ''}${hund}`;
}

export function drawGame(ctx, world, time = 0) {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 1. Sunset sky gradient background
    const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    skyGrad.addColorStop(0, '#1a0b2e');
    skyGrad.addColorStop(0.4, '#481d45');
    skyGrad.addColorStop(0.7, '#8c3548');
    skyGrad.addColorStop(1, '#d95d39');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Low sun
    ctx.save();
    const sunGrad = ctx.createRadialGradient(950, 200, 15, 950, 200, 200);
    sunGrad.addColorStop(0, 'rgba(255, 245, 180, 0.95)');
    sunGrad.addColorStop(0.4, 'rgba(255, 130, 40, 0.7)');
    sunGrad.addColorStop(1, 'rgba(255, 60, 40, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(950, 200, 200, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clouds
    ctx.fillStyle = 'rgba(255, 210, 190, 0.28)';
    const cloudOffsets = [120, 420, 780, 1020];
    for (let i = 0; i < cloudOffsets.length; i++) {
        const cx = (cloudOffsets[i] + time * 12) % (CANVAS_WIDTH + 240) - 120;
        const cy = 70 + (i % 2) * 55;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 110, 28, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // 2. Strip of sea along right edge with animated wave lines
    ctx.fillStyle = '#0a3d62';
    ctx.fillRect(1140, 0, 140, CANVAS_HEIGHT);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2.5;
    for (let y = 15; y < CANVAS_HEIGHT; y += 35) {
        ctx.beginPath();
        const waveOffset = Math.sin(time * 3.5 + y * 0.04) * 10;
        ctx.moveTo(1150 + waveOffset, y);
        ctx.lineTo(1250 + waveOffset, y + 12);
        ctx.stroke();
    }

    // 3. Sandy run-off areas and grass around the track
    ctx.fillStyle = '#143322'; // Grass
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const centerline = getCenterline();

    // Sand borders (wider runoff)
    ctx.strokeStyle = '#c8965f';
    ctx.lineWidth = TRACK_WIDTH + 44;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < centerline.length; i++) {
        const pt = centerline[i];
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.stroke();

    // 4. Asphalt track
    ctx.strokeStyle = '#1e2029';
    ctx.lineWidth = TRACK_WIDTH;
    ctx.stroke();

    // Track lighter edge lines
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Dashed center line
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 5;
    ctx.setLineDash([22, 22]);
    ctx.stroke();
    ctx.setLineDash([]); // reset

    // 5. Checkered start/finish line (neat band of small alternating black and white squares across track)
    if (startFinishLine) {
        ctx.save();
        const p1 = startFinishLine.p1;
        const p2 = startFinishLine.p2;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const totalLen = Math.hypot(dx, dy);
        const uX = dx / totalLen;
        const uY = dy / totalLen;
        // Perpendicular unit vector (along track direction of travel)
        const pX = -uY;
        const pY = uX;

        const sqSize = 15;
        const numCols = Math.max(1, Math.round(totalLen / sqSize));
        const numRows = 2;
        const rowHeight = 10; // 2 rows of 10px = 20px thickness along direction of travel

        for (let c = 0; c < numCols; c++) {
            for (let r = 0; r < numRows; r++) {
                ctx.fillStyle = (c + r) % 2 === 0 ? '#ffffff' : '#0b0f19';
                
                const f1 = c / numCols;
                const f2 = (c + 1) / numCols;
                
                const xA = p1.x + dx * f1;
                const yA = p1.y + dy * f1;
                const xB = p1.x + dx * f2;
                const yB = p1.y + dy * f2;
                
                const rOffset1 = (r - 1) * rowHeight;
                const rOffset2 = r * rowHeight;
                
                ctx.beginPath();
                ctx.moveTo(xA + pX * rOffset1, yA + pY * rOffset1);
                ctx.lineTo(xB + pX * rOffset1, yB + pY * rOffset1);
                ctx.lineTo(xB + pX * rOffset2, yB + pY * rOffset2);
                ctx.lineTo(xA + pX * rOffset2, yA + pY * rOffset2);
                ctx.closePath();
                ctx.fill();
            }
        }
        ctx.restore();
    }

    // 6. Boost pads drawn as glowing chevrons
    for (let pad of boostPads) {
        ctx.save();
        ctx.translate(pad.x, pad.y);
        ctx.rotate(pad.angle);
        const glow = 0.65 + Math.sin(time * 14) * 0.35;
        ctx.fillStyle = `rgba(0, 245, 255, ${glow})`;
        ctx.fillRect(-pad.width / 2, -pad.height / 2, pad.width, pad.height);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-pad.width / 2, -pad.height / 2, pad.width, pad.height);

        // Chevron arrows
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-12, -10);
        ctx.lineTo(0, -3);
        ctx.lineTo(12, -10);
        ctx.lineTo(12, -2);
        ctx.lineTo(0, 6);
        ctx.lineTo(-12, -2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // 7. Decorative palms and rocks off the track
    for (let dec of decorations) {
        ctx.save();
        ctx.translate(dec.x, dec.y);
        ctx.scale(dec.scale, dec.scale);
        if (dec.type === 'palm') {
            ctx.fillStyle = '#6f4518';
            ctx.fillRect(-5, -24, 10, 36);
            ctx.fillStyle = '#1b4332';
            for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
                ctx.beginPath();
                ctx.ellipse(Math.cos(a) * 20, Math.sin(a) * 11 - 24, 18, 7, a, 0, Math.PI * 2);
                ctx.fill();
            }
        } else {
            ctx.fillStyle = '#495057';
            ctx.beginPath();
            ctx.arc(0, 0, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#343a40';
            ctx.beginPath();
            ctx.arc(-4, -4, 10, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // 8. Cars (slightly larger, with white outlines and player speed lines)
    if (world && world.cars) {
        for (let car of world.cars) {
            drawCar(ctx, car, time);
        }
    }

    // 9. HUD (Lap counter, speed, position, best lap, countdown)
    if (world) {
        drawHUD(ctx, world);
    }
}

function drawCar(ctx, car, time) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);

    // Speed lines effect behind player car when at high speed
    if (car.isPlayer && Math.abs(car.speed) > 250) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
            const lx = -28 - i * 8;
            const ly = (i - 1.5) * 6;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx - 15, ly);
            ctx.stroke();
        }
        ctx.restore();
    }

    // Boost glow trail
    if (car.boostTimer > 0) {
        ctx.fillStyle = 'rgba(0, 240, 255, 0.65)';
        ctx.beginPath();
        ctx.ellipse(-26, 0, 20, 14, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // Car Body (slightly larger: width 42, height 24)
    const w = 42;
    const h = 24;
    const hw = w / 2;
    const hh = h / 2;

    // Thin white outline so cars stand out against asphalt
    ctx.fillStyle = car.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, w, h, 7);
    ctx.fill();
    ctx.stroke();

    // Inner dark border around body for depth
    ctx.strokeStyle = '#0b0f19';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-hw + 1, -hh + 1, w - 2, h - 2);

    // Windshield
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-hw + 12, -hh + 4, 11, h - 8);

    // Roof & Spoiler
    ctx.fillStyle = '#0b0f19';
    ctx.fillRect(-hw + 10, -hh + 7, 14, h - 14);
    ctx.fillRect(-hw - 3, -hh - 3, 5, h + 6); // Spoiler

    // Headlights
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hw - 5, -hh + 3, 5, 5);
    ctx.fillRect(hw - 5, hh - 8, 5, 5);

    // Player white number plate
    if (car.isPlayer) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-7, -5, 14, 10);
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('1', 0, 0);
    }

    ctx.restore();
}

function drawHUD(ctx, world) {
    const player = world.player;
    if (!player) return;

    // HUD Top-Left Panel (Lap & Speed) with subtle dark translucent background
    ctx.save();
    ctx.fillStyle = 'rgba(11, 15, 25, 0.85)';
    ctx.fillRect(20, 20, 380, 100);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 380, 100);

    // Lap counter (at least 28px bold)
    ctx.fillStyle = '#f8f9fa';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP: ${Math.min(LAPS, player.lap + 1)} / ${LAPS}`, 40, 60);

    // Speed in km/h (at least 28px bold) - real current speed varying with acceleration/braking/corners
    const speedKmh = Math.round(Math.abs(player.speed) * 0.85);
    ctx.fillText(`SPEED: ${speedKmh} km/h`, 40, 100);
    ctx.restore();

    // HUD Top-Right Panel (Position & Best Lap)
    ctx.save();
    ctx.fillStyle = 'rgba(11, 15, 25, 0.85)';
    ctx.fillRect(CANVAS_WIDTH - 400, 20, 380, 100);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    ctx.strokeRect(CANVAS_WIDTH - 400, 20, 380, 100);

    // Position (at least 36px bold)
    const pos = player.position || 1;
    const posSuffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`POS: ${pos}${posSuffix}`, CANVAS_WIDTH - 380, 68);

    // Best lap time formatted as minutes:seconds.hundredths
    ctx.fillStyle = '#9ca3af';
    ctx.font = '16px system-ui, sans-serif';
    const bestLapStr = formatTime(player.bestLapTime);
    ctx.fillText(`BEST: ${bestLapStr}`, CANVAS_WIDTH - 380, 102);
    ctx.restore();

    // Countdown overlay (strictly during countdown phase, never draw '0')
    if (world.phase === 'countdown' && world.countdownState && world.countdownState !== 'go') {
        ctx.save();
        ctx.fillStyle = 'rgba(11, 15, 25, 0.75)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        ctx.fillStyle = '#ffd166';
        ctx.font = '900 110px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        let text = '3';
        if (world.countdownState === 'set') text = '2';
        if (world.countdownState === 'one') text = '1';

        ctx.fillText(text, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        ctx.restore();
    }

    // Minimap in bottom-right corner
    const mapX = CANVAS_WIDTH - 165;
    const mapY = CANVAS_HEIGHT - 165;
    const mapRadius = 75;

    ctx.save();
    ctx.fillStyle = 'rgba(11, 15, 25, 0.9)';
    ctx.beginPath();
    ctx.arc(mapX, mapY, mapRadius + 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Draw track centerline on minimap
    const centerline = getCenterline();
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = 0; i < centerline.length; i++) {
        const mx = mapX + (centerline[i].x - 640) * 0.085;
        const my = mapY + (centerline[i].y - 400) * 0.085;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
    }
    ctx.closePath();
    ctx.stroke();

    // Draw car dots on minimap
    for (let car of world.cars) {
        const cx = mapX + (car.x - 640) * 0.085;
        const cy = mapY + (car.y - 400) * 0.085;
        ctx.fillStyle = car.color;
        ctx.beginPath();
        ctx.arc(cx, cy, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
        ctx.fill();
        if (car.isPlayer) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }
    ctx.restore();
}

export function drawTitleScreen(ctx, time = 0) {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Sunset background gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    skyGrad.addColorStop(0, '#1a0b2e');
    skyGrad.addColorStop(0.5, '#481d45');
    skyGrad.addColorStop(1, '#d95d39');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Title styling
    ctx.save();
    ctx.shadowColor = '#ff006e';
    ctx.shadowBlur = 35;
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SENJA SPRINT', CANVAS_WIDTH / 2, 230);
    ctx.restore();

    ctx.fillStyle = '#00f5ff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Coastal Sunset Arcade Racing', CANVAS_WIDTH / 2, 295);

    // Controls box
    ctx.fillStyle = 'rgba(11, 15, 25, 0.82)';
    ctx.fillRect(CANVAS_WIDTH / 2 - 340, 360, 680, 200);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    ctx.strokeRect(CANVAS_WIDTH / 2 - 340, 360, 680, 200);

    ctx.fillStyle = '#f8f9fa';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Controls', CANVAS_WIDTH / 2, 405);
    ctx.fillStyle = '#d1d5db';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Steer: Arrow Left / Right or A / D', CANVAS_WIDTH / 2, 450);
    ctx.fillText('Accelerate / Brake: Arrow Up / Down or W / S', CANVAS_WIDTH / 2, 495);

    // Pulsing prompt
    const pulse = 0.5 + Math.sin(time * 7) * 0.5;
    ctx.fillStyle = `rgba(255, 209, 102, ${0.45 + pulse * 0.55})`;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO RACE', CANVAS_WIDTH / 2, 630);
}

export function drawResultsScreen(ctx, world) {
    ctx.save();
    ctx.fillStyle = 'rgba(11, 15, 25, 0.92)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RACE RESULTS', CANVAS_WIDTH / 2, 110);

    // Standings Table
    const tableX = CANVAS_WIDTH / 2 - 400;
    const tableY = 170;
    const tableWidth = 800;
    const rowHeight = 68;

    ctx.fillStyle = 'rgba(17, 24, 39, 0.88)';
    ctx.fillRect(tableX, tableY, tableWidth, 430);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(tableX, tableY, tableWidth, 430);

    // Table Header
    ctx.fillStyle = '#00f5ff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('POS', tableX + 35, tableY + 40);
    ctx.fillText('DRIVER', tableX + 140, tableY + 40);
    ctx.fillText('LAPS', tableX + 400, tableY + 40);
    ctx.fillText('BEST LAP', tableX + 520, tableY + 40);
    ctx.fillText('TOTAL TIME', tableX + 660, tableY + 40);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.beginPath();
    ctx.moveTo(tableX, tableY + 55);
    ctx.lineTo(tableX + tableWidth, tableY + 55);
    ctx.stroke();

    // Table Rows
    const standings = world.standings || world.cars;
    for (let i = 0; i < standings.length; i++) {
        const car = standings[i];
        const ry = tableY + 70 + i * rowHeight;

        if (car.isPlayer) {
            ctx.fillStyle = 'rgba(255, 122, 0, 0.3)';
            ctx.fillRect(tableX + 6, ry - 4, tableWidth - 12, rowHeight - 8);
        }

        ctx.fillStyle = '#f8f9fa';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'left';

        const posStr = `${i + 1}${i === 0 ? 'st' : i === 1 ? 'nd' : i === 2 ? 'rd' : 'th'}`;
        ctx.fillText(posStr, tableX + 35, ry + 26);

        // Color dot + name
        ctx.fillStyle = car.color;
        ctx.beginPath();
        ctx.arc(tableX + 125, ry + 20, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8f9fa';
        ctx.fillText(car.name, tableX + 150, ry + 26);

        ctx.fillText(`${Math.min(LAPS, car.lap)} / ${LAPS}`, tableX + 400, ry + 26);

        const bestLap = formatTime(car.bestLapTime);
        ctx.fillText(bestLap, tableX + 520, ry + 26);

        const totalTime = car.finished && car.finishTime ? formatTime(car.finishTime) : 'DNF';
        ctx.fillText(totalTime, tableX + 660, ry + 26);
    }

    // Restart prompt
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER TO RACE AGAIN', CANVAS_WIDTH / 2, 650);

    ctx.restore();
}
