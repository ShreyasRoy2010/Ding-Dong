
(() => {

    "use strict";


    const canvas = document.getElementById("gameCanvas");

    const ctx = canvas.getContext("2d");

    const W = canvas.width;
    const H = canvas.height;


    const screens = {

        home: document.getElementById("homeScreen"),

        levels: document.getElementById("levelScreen"),

        game: document.getElementById("gameScreen")

    };


    const ui = {

        start: document.getElementById("startButton"),

        easterEgg: document.getElementById("easterEggButton"),

        homeScore: document.getElementById("homeScore"),

        bestScore: document.getElementById("bestScore"),

        backHome: document.getElementById("backHomeButton"),

        playerScore: document.getElementById("playerScore"),

        overlay: document.getElementById("gameOverlay"),

        overlayTitle: document.getElementById("overlayTitle"),

        overlayMessage: document.getElementById("overlayMessage"),

        overlayButton: document.getElementById("overlayButton")

    };



    const STORAGE_KEY = "pingPongScore_v2";

    const PADDLE_W = 16;

    const PADDLE_H = 112;

    const PADDLE_MARGIN = 40;

    const BALL_R = 10;

    const MAX_BALLS = 32;




    const LEVELS = {

        easy: {
            speed: 285,
            error: 115,
            label: "EASY"
        },

        medium: {
            speed: 430,
            error: 55,
            label: "MEDIUM"
        },

        hard: {
            speed: 610,
            error: 12,
            label: "HARD"
        }

    };




    function readStats() {

        const empty = {
            last: 0,
            best: 0
        };

        try {

            const value = JSON.parse(
                localStorage.getItem(STORAGE_KEY)
            );

            return {

                last: Number.isFinite(value?.last)
                    ? Math.max(0, value.last)
                    : 0,

                best: Number.isFinite(value?.best)
                    ? Math.max(0, value.best)
                    : 0

            };

        } catch (error) {

            return empty;

        }

    }


    const stats = readStats();


    const state = {

        screen: "home",

        running: false,

        paused: false,

        ended: false,

        difficulty: "medium",

        easterEgg: false,

        score: 0,

        botY: H / 2,

        playerY: H / 2,

        playerVelocity: 0,

        mouseY: H / 2,

        mouseActive: false,

        keys: new Set(),

        balls: [],

        particles: [],

        animationId: null,

        lastFrame: 0,

        botAimOffset: 0,

        botAimTimer: 0,

        returnTimer: null,

        afterOverlay: null

    };


    function saveStats() {

        stats.last = state.score;

        stats.best = Math.max(
            stats.best,
            state.score
        );


        try {

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(stats)
            );

        } catch (error) {


        }


        renderHomeStats();

    }


    function renderHomeStats() {

        ui.homeScore.textContent = String(stats.last);

        ui.bestScore.textContent = String(stats.best);

    }




    function showScreen(name) {

        Object.entries(screens).forEach(
            ([key, screen]) => {

                screen.classList.toggle(
                    "active",
                    key === name
                );

            }
        );


        state.screen = name;

    }


    function clamp(value, min, max) {

        return Math.max(min, Math.min(max, value));

    }


    function stopGameLoop() {

        state.running = false;


        if (state.animationId !== null) {

            cancelAnimationFrame(state.animationId);

            state.animationId = null;

        }

    }


    function goHome() {

        clearTimeout(state.returnTimer);

        state.returnTimer = null;


        saveStats();

        stopGameLoop();


        state.paused = false;

        state.ended = true;


        ui.overlay.classList.add("hidden");


        showScreen("home");

    }




    function makeBall(direction) {

        const angle =
            (Math.random() - 0.5) * 0.8;


        const speed = 480;


        return {

            x: W / 2,

            y: H / 2,

            vx: Math.cos(angle) * speed * direction,

            vy: Math.sin(angle) * speed,

            radius: BALL_R,

            rainbow: false,

            hue: Math.random() * 360,

            sparkleTimer: 0

        };

    }



    function startMatch(level, easterEgg = false) {

        clearTimeout(state.returnTimer);

        state.returnTimer = null;


        state.difficulty = LEVELS[level]
            ? level
            : "medium";


        state.easterEgg = Boolean(easterEgg);


        state.score = 0;

        state.botY = H / 2;

        state.playerY = H / 2;

        state.playerVelocity = 0;

        state.mouseActive = false;


        state.keys.clear();



        state.balls = [

            makeBall(
                Math.random() < 0.5 ? -1 : 1
            )

        ];


        state.particles = [];


        state.botAimOffset = 0;

        state.botAimTimer = 0;


        state.paused = false;

        state.ended = false;

        state.running = true;


        ui.playerScore.textContent = "0";

        ui.overlay.classList.add("hidden");


        showScreen("game");


        state.lastFrame = performance.now();


        stopAnimationOnly();


        state.running = true;


        state.animationId =
            requestAnimationFrame(gameLoop);

    }


    function stopAnimationOnly() {

        if (state.animationId !== null) {

            cancelAnimationFrame(state.animationId);

            state.animationId = null;

        }

    }




    function pointerToGameY(event) {

        const rect = canvas.getBoundingClientRect();


        state.mouseY = clamp(

            ((event.clientY - rect.top) / rect.height) * H,

            PADDLE_H / 2 + 2,

            H - PADDLE_H / 2 - 2

        );


        state.mouseActive = true;

    }


    canvas.addEventListener(
        "pointermove",
        pointerToGameY
    );


    canvas.addEventListener(
        "pointerdown",
        pointerToGameY
    );


    canvas.addEventListener(
        "pointerleave",
        () => {

            state.mouseActive = false;

        }
    );


    window.addEventListener(
        "keydown",
        event => {

            const key = event.key.length === 1
                ? event.key.toLowerCase()
                : event.key;


            if (
                ["ArrowUp", "ArrowDown", " "].includes(event.key)
            ) {

                event.preventDefault();

            }


            state.keys.add(key);


            if (
                ["ArrowUp", "ArrowDown", "w", "s"].includes(key)
            ) {

                state.mouseActive = false;

            }


            if (
                state.screen === "game" &&
                !state.ended &&
                (
                    event.code === "Space" ||
                    key === "p" ||
                    key === "Escape"
                )
            ) {

                togglePause();

            }

        }
    );


    window.addEventListener(
        "keyup",
        event => {

            const key = event.key.length === 1
                ? event.key.toLowerCase()
                : event.key;


            state.keys.delete(key);

        }
    );


    window.addEventListener(
        "blur",
        () => {

            if (
                state.screen === "game" &&
                state.running &&
                !state.ended
            ) {

                pauseGame();

            }

        }
    );


    function movePlayer(dt) {

        const up =
            state.keys.has("ArrowUp") ||
            state.keys.has("w");


        const down =
            state.keys.has("ArrowDown") ||
            state.keys.has("s");


        const direction =
            (down ? 1 : 0) - (up ? 1 : 0);


        const previousY = state.playerY;


        if (state.mouseActive) {

            const difference =
                state.mouseY - state.playerY;


            state.playerY += clamp(
                difference,
                -900 * dt,
                900 * dt
            );

        } else {

            state.playerY +=
                direction * 760 * dt;

        }


        state.playerY = clamp(

            state.playerY,

            PADDLE_H / 2 + 2,

            H - PADDLE_H / 2 - 2

        );


        state.playerVelocity = dt > 0
            ? (state.playerY - previousY) / dt
            : 0;

    }



    function reflectedY(ball, targetX) {

        const travelTime =
            (targetX - ball.x) / ball.vx;


        if (
            !Number.isFinite(travelTime) ||
            travelTime <= 0
        ) {

            return ball.y;

        }


        const low = BALL_R + 2;

        const span = H - 2 * low;


        let position = (

            (
                ball.y +
                ball.vy * travelTime -
                low
            ) % (span * 2) + span * 2

        ) % (span * 2);


        if (position > span) {

            position = span * 2 - position;

        }


        return low + position;

    }


    function moveBot(dt) {

        const config = LEVELS[state.difficulty];


        const incoming = state.balls.filter(
            ball => ball.vx < 0
        );


        let targetY = H / 2;


        if (incoming.length) {

            const targetBall = incoming.reduce(
                (nearest, ball) => {
                    return ball.x < nearest.x
                        ? ball
                        : nearest;
                }
            );


            targetY = reflectedY(

                targetBall,

                PADDLE_MARGIN +
                PADDLE_W / 2 +
                BALL_R

            );


            state.botAimTimer -= dt;


            if (state.botAimTimer <= 0) {

                state.botAimOffset =
                    (Math.random() - 0.5) * config.error;

                state.botAimTimer = 0.22;

            }


            targetY += state.botAimOffset;

        }


        targetY = clamp(

            targetY,

            PADDLE_H / 2 + 2,

            H - PADDLE_H / 2 - 2

        );


        const movement = clamp(

            targetY - state.botY,

            -config.speed * dt,

            config.speed * dt

        );


        state.botY += movement;

    }




    function addSparkles(x, y, hue, amount = 8) {

        for (let i = 0; i < amount; i++) {

            const angle =
                Math.random() * Math.PI * 2;


            const speed =
                35 + Math.random() * 170;


            state.particles.push({

                x,

                y,

                vx: Math.cos(angle) * speed,

                vy: Math.sin(angle) * speed,

                size: 1.5 + Math.random() * 2.5,

                life: 0.28 + Math.random() * 0.35,

                maxLife: 0.63,

                hue: (hue + Math.random() * 90) % 360

            });

        }




        if (state.particles.length > 400) {

            state.particles.splice(
                0,
                state.particles.length - 400
            );

        }

    }




    function playerHit(ball) {

        const impact = clamp(

            (ball.y - state.playerY) / (PADDLE_H / 2),

            -1,

            1

        );




        ball.x =
            W -
            PADDLE_MARGIN -
            PADDLE_W / 2 -
            ball.radius -
            1;


        ball.vx = -Math.max(

            350,

            Math.abs(ball.vx) * 1.025

        );


        ball.vy =
            impact * 560 +
            state.playerVelocity * 0.12;


        ball.hue =
            (ball.hue + 55) % 360;


        state.score += 1;


        ui.playerScore.textContent =
            String(state.score);




        if (state.easterEgg) {

            addSparkles(
                ball.x,
                ball.y,
                ball.hue,
                14
            );

        }



        if (
            state.easterEgg &&
            state.balls.length < MAX_BALLS
        ) {

            const clone = {

                ...ball,

                x: ball.x - 2,

                y: clamp(

                    ball.y +
                    (Math.random() - 0.5) * 34,

                    BALL_R + 3,

                    H - BALL_R - 3

                ),

                vx: ball.vx,

                vy: ball.vy +
                    (Math.random() - 0.5) * 190,

                rainbow: true,

                hue: (
                    ball.hue +
                    125 +
                    Math.random() * 110
                ) % 360,

                sparkleTimer: 0

            };


            state.balls.push(clone);


            addSparkles(
                clone.x,
                clone.y,
                clone.hue,
                12
            );

        }

    }




    function botHit(ball) {

        const impact = clamp(

            (ball.y - state.botY) / (PADDLE_H / 2),

            -1,

            1

        );


        ball.x =
            PADDLE_MARGIN +
            PADDLE_W / 2 +
            ball.radius +
            1;


        ball.vx = Math.max(

            350,

            Math.abs(ball.vx) * 1.015

        );


        ball.vy = impact * 520;




        if (ball.rainbow) {

            addSparkles(
                ball.x,
                ball.y,
                ball.hue,
                8
            );

        }

    }




    function finishMatch(winner) {

        if (state.ended) return;


        state.ended = true;

        state.running = false;


        stopAnimationOnly();


        saveStats();


        ui.overlay.classList.remove("hidden");


        if (winner === "player") {

            ui.overlayTitle.textContent = "YOU WIN!";

            ui.overlayMessage.textContent =
                `The bot missed. Your score: ${state.score}.`;

        } else {

            ui.overlayTitle.textContent = "YOU LOSE";

            ui.overlayMessage.textContent =
                `You missed the ball. Final score: ${state.score}. Returning home...`;

        }


        ui.overlayButton.textContent =
            "BACK TO HOME";


        state.afterOverlay = goHome;




        if (winner === "bot") {

            state.returnTimer =
                window.setTimeout(goHome, 1900);

        }

    }



    
function updateBalls(dt) {

    let lastMissedBy = null;

    const botRight =
        PADDLE_MARGIN + PADDLE_W / 2;

    const playerLeft =
        W - PADDLE_MARGIN - PADDLE_W / 2;


    for (
        let i = state.balls.length - 1;
        i >= 0;
        i--
    ) {

        const ball = state.balls[i];

        const oldX = ball.x;




        ball.x += ball.vx * dt;

        ball.y += ball.vy * dt;


        ball.hue =
            (ball.hue + 190 * dt) % 360;




        if (ball.y - ball.radius <= 2) {

            ball.y = 2 + ball.radius;

            ball.vy = Math.abs(ball.vy);

        } else if (
            ball.y + ball.radius >= H - 2
        ) {

            ball.y =
                H - 2 - ball.radius;

            ball.vy = -Math.abs(ball.vy);

        }




        const crossedBot =

            ball.vx < 0 &&

            oldX - ball.radius > botRight &&

            ball.x - ball.radius <= botRight;


        if (

            crossedBot &&

            Math.abs(ball.y - state.botY) <=
            PADDLE_H / 2 + ball.radius

        ) {

            botHit(ball);

        }




        const crossedPlayer =

            ball.vx > 0 &&

            oldX + ball.radius < playerLeft &&

            ball.x + ball.radius >= playerLeft;


        if (

            crossedPlayer &&

            Math.abs(ball.y - state.playerY) <=
            PADDLE_H / 2 + ball.radius

        ) {

            playerHit(ball);

        }



        let missedBy = null;



        if (ball.x + ball.radius < 0) {

            missedBy = "bot";

        }



        else if (ball.x - ball.radius > W) {

            missedBy = "player";

        }




        if (missedBy && !state.easterEgg) {

            if (missedBy === "bot") {

                finishMatch("player");

            } else {

                finishMatch("bot");

            }

            return;

        }




        if (missedBy && state.easterEgg) {



            state.balls.splice(i, 1);



            lastMissedBy = missedBy;

        }

    }



    if (

        state.easterEgg &&

        state.balls.length === 0 &&

        lastMissedBy !== null

    ) {



        if (lastMissedBy === "bot") {

            finishMatch("player");

        } else {

            finishMatch("bot");

        }

    }

}





    function updateParticles(dt) {

        for (
            let i = state.particles.length - 1;
            i >= 0;
            i--
        ) {

            const particle = state.particles[i];


            particle.x += particle.vx * dt;

            particle.y += particle.vy * dt;


            particle.vx *= 0.985;

            particle.vy *= 0.985;


            particle.life -= dt;


            if (particle.life <= 0) {

                state.particles.splice(i, 1);

            }

        }



        if (state.easterEgg) {

            for (const ball of state.balls) {

                if (!ball.rainbow) continue;


                ball.sparkleTimer += dt;


                if (ball.sparkleTimer >= 0.065) {

                    ball.sparkleTimer = 0;


                    addSparkles(
                        ball.x,
                        ball.y,
                        ball.hue,
                        1
                    );

                }

            }

        }

    }



    function drawCourt() {

        ctx.clearRect(0, 0, W, H);


        ctx.fillStyle = "#000";

        ctx.fillRect(0, 0, W, H);




        ctx.fillStyle = "#fff";

        ctx.fillRect(0, 0, W, 3);

        ctx.fillRect(0, H - 3, W, 3);

    }




    function drawPaddle(x, y) {

        ctx.fillStyle = "#fff";


        ctx.fillRect(

            x - PADDLE_W / 2,

            y - PADDLE_H / 2,

            PADDLE_W,

            PADDLE_H

        );

    }



    function drawBall(ball) {

        ctx.save();


        if (ball.rainbow) {

            const gradient = ctx.createLinearGradient(

                ball.x - ball.radius,

                ball.y - ball.radius,

                ball.x + ball.radius,

                ball.y + ball.radius

            );


            gradient.addColorStop(
                0,
                `hsl(${ball.hue}, 100%, 58%)`
            );


            gradient.addColorStop(
                0.25,
                `hsl(${(ball.hue + 75) % 360}, 100%, 58%)`
            );


            gradient.addColorStop(
                0.5,
                `hsl(${(ball.hue + 150) % 360}, 100%, 58%)`
            );


            gradient.addColorStop(
                0.75,
                `hsl(${(ball.hue + 225) % 360}, 100%, 58%)`
            );


            gradient.addColorStop(
                1,
                `hsl(${(ball.hue + 300) % 360}, 100%, 58%)`
            );


            ctx.shadowBlur = 20;

            ctx.shadowColor =
                `hsl(${ball.hue}, 100%, 60%)`;


            ctx.fillStyle = gradient;

        } else {

            ctx.fillStyle = "#fff";

        }


        ctx.beginPath();

        ctx.arc(
            ball.x,
            ball.y,
            ball.radius,
            0,
            Math.PI * 2
        );

        ctx.fill();


        ctx.restore();

    }




    function drawParticles() {

        for (const particle of state.particles) {

            ctx.save();


            ctx.globalAlpha = clamp(

                particle.life / particle.maxLife,

                0,

                1

            );


            ctx.fillStyle =
                `hsl(${particle.hue}, 100%, 70%)`;


            ctx.shadowBlur = 8;

            ctx.shadowColor =
                `hsl(${particle.hue}, 100%, 60%)`;


            ctx.beginPath();

            ctx.arc(

                particle.x,

                particle.y,

                particle.size,

                0,

                Math.PI * 2

            );


            ctx.fill();


            ctx.restore();

        }

    }




    function drawGame() {

        drawCourt();




        drawPaddle(
            PADDLE_MARGIN,
            state.botY
        );



        drawPaddle(
            W - PADDLE_MARGIN,
            state.playerY
        );


        state.balls.forEach(drawBall);


        drawParticles();

    }



    function pauseGame() {

        if (
            state.screen !== "game" ||
            state.ended ||
            state.paused
        ) {

            return;

        }


        state.paused = true;

        state.running = false;


        stopAnimationOnly();


        ui.overlayTitle.textContent = "PAUSED";

        ui.overlayMessage.textContent =
            "Press resume when you are ready.";

        ui.overlayButton.textContent = "RESUME";


        ui.overlay.classList.remove("hidden");


        state.afterOverlay = resumeGame;

    }


    function resumeGame() {

        if (!state.paused || state.ended) return;


        state.paused = false;

        state.running = true;


        ui.overlay.classList.add("hidden");


        state.lastFrame = performance.now();


        state.animationId =
            requestAnimationFrame(gameLoop);

    }


    function togglePause() {

        if (state.paused) {

            resumeGame();

        } else {

            pauseGame();

        }

    }




    function gameLoop(timestamp) {

        if (
            !state.running ||
            state.paused ||
            state.ended
        ) {

            return;

        }


        const dt = Math.min(

            (timestamp - state.lastFrame) / 1000,

            0.025

        );


        state.lastFrame = timestamp;



        movePlayer(dt);

        moveBot(dt);

        updateBalls(dt);

        updateParticles(dt);



        drawGame();


        if (
            state.running &&
            !state.paused &&
            !state.ended
        ) {

            state.animationId =
                requestAnimationFrame(gameLoop);

        }

    }



    ui.start.addEventListener(
        "click",
        () => showScreen("levels")
    );


    ui.backHome.addEventListener(
        "click",
        goHome
    );



    ui.easterEgg.addEventListener(
        "click",
        () => startMatch("medium", true)
    );



    document.querySelectorAll(
        ".level-button"
    ).forEach(button => {

        button.addEventListener(
            "click",
            () => {

                startMatch(
                    button.dataset.level,
                    false
                );

            }
        );

    });



    ui.overlayButton.addEventListener(
        "click",
        () => {

            if (typeof state.afterOverlay === "function") {

                state.afterOverlay();

            }

        }
    );



    renderHomeStats();

    drawGame();

    showScreen("home");


})();
