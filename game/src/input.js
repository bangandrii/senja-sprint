export function createInputTracker(canvas) {
    const keys = {};
    const justPressed = {};

    const mouse = {
        x: 0,
        y: 0,
        canvasX: 0,
        canvasY: 0,
        isDown: false,
        clicked: false,
        consumedClick: true
    };

    function onKeyDown(e) {
        const code = e.code;
        const key = e.key;

        // Prevent page scrolling on arrow keys, space, W, A, S, D when canvas or window is focused on game
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' ', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code) || 
            ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
            if (document.activeElement === canvas || canvas.contains(document.activeElement) || document.activeElement === document.body) {
                e.preventDefault();
            }
        }

        if (!keys[code]) {
            justPressed[code] = true;
        }
        keys[code] = true;
        keys[key.toLowerCase()] = true;
    }

    function onKeyUp(e) {
        const code = e.code;
        const key = e.key;
        keys[code] = false;
        keys[key.toLowerCase()] = false;
    }

    function onMouseMove(e) {
        const rect = canvas.getBoundingClientRect();
        mouse.canvasX = e.clientX - rect.left;
        mouse.canvasY = e.clientY - rect.top;
        // Scale to canvas internal resolution if needed (1280x800)
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        mouse.x = mouse.canvasX * scaleX;
        mouse.y = mouse.canvasY * scaleY;
    }

    function onMouseDown(e) {
        mouse.isDown = true;
        mouse.clicked = true;
        mouse.consumedClick = false;
        onMouseMove(e);
    }

    function onMouseUp(e) {
        mouse.isDown = false;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    return {
        isAccelerating() {
            return !!(keys['ArrowUp'] || keys['KeyW'] || keys['w'] || keys['W']);
        },
        isBraking() {
            return !!(keys['ArrowDown'] || keys['KeyS'] || keys['s'] || keys['S']);
        },
        isLeft() {
            return !!(keys['ArrowLeft'] || keys['KeyA'] || keys['a'] || keys['A']);
        },
        isRight() {
            return !!(keys['ArrowRight'] || keys['KeyD'] || keys['d'] || keys['D']);
        },
        isSpacePressed() {
            const pressed = !!(justPressed['Space'] || justPressed[' ']);
            justPressed['Space'] = false;
            justPressed[' '] = false;
            return pressed;
        },
        isEnterPressed() {
            const pressed = !!(justPressed['Enter'] || justPressed['enter']);
            justPressed['Enter'] = false;
            justPressed['enter'] = false;
            return pressed;
        },
        wasKeyJustPressed(codeOrKey) {
            const pressed = !!justPressed[codeOrKey];
            justPressed[codeOrKey] = false;
            return pressed;
        },
        getMouse() {
            return {
                x: mouse.x,
                y: mouse.y,
                isDown: mouse.isDown,
                clicked: mouse.clicked && !mouse.consumedClick,
                consume() {
                    mouse.consumedClick = true;
                    mouse.clicked = false;
                }
            };
        },
        clearFrame() {
            // Reset per-frame edge triggers if needed
            for (let k in justPressed) {
                justPressed[k] = false;
            }
        },
        destroy() {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            canvas.removeEventListener('mousemove', onMouseMove);
            canvas.removeEventListener('mousedown', onMouseDown);
            window.removeEventListener('mouseup', onMouseUp);
        }
    };
}
