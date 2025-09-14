// --- Canvas & Context ---
        const canvas = document.getElementById('fireworksCanvas');
        const ctx = canvas.getContext('2d');
        let cw = window.innerWidth;
        let ch = window.innerHeight;
        canvas.width = cw;
        canvas.height = ch;

        // --- Configuration ---
        const MAX_FIREWORKS = 10;
        const HUE_STEP = 0.5;
        const GRAVITY = 0.05;
        const FRICTION = 0.98;

        // --- Globals ---
        let fireworks = [];
        let particles = [];
        let hue = 120;
        let autoLaunchTimer;

        // --- UI & State ---
        const fireworkTypeSelect = document.getElementById('fireworkType');
        const soundToggle = document.getElementById('soundToggle');
        const autoLaunchToggle = document.getElementById('autoLaunchToggle');
        const reduceMotionToggle = document.getElementById('reduceMotionToggle');
        const finaleButton = document.getElementById('finaleButton');
        const clearButton = document.getElementById('clearButton');

        let isSoundEnabled = true;
        let isAutoLaunchEnabled = true;
        let isMotionReduced = false;

        // --- Audio Engine (Web Audio API) ---
        let audioCtx;
        function initAudio() {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
        }

        function playSound(type) {
            if (!isSoundEnabled || !audioCtx) return;
            
            if (type === 'launch') {
                const oscillator = audioCtx.createOscillator();
                const gainNode = audioCtx.createGain();
                oscillator.type = 'sine';
                oscillator.frequency.setValueAtTime(100, audioCtx.currentTime);
                oscillator.frequency.linearRampToValueAtTime(800, audioCtx.currentTime + 0.5);
                gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
                oscillator.connect(gainNode).connect(audioCtx.destination);
                oscillator.start();
                oscillator.stop(audioCtx.currentTime + 0.5);
            }

            if (type === 'explode') {
                const oscillator = audioCtx.createOscillator();
                const gainNode = audioCtx.createGain();
                oscillator.type = 'triangle';
                oscillator.frequency.setValueAtTime(400, audioCtx.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.2);
                gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
                oscillator.connect(gainNode).connect(audioCtx.destination);
                oscillator.start();
                oscillator.stop(audioCtx.currentTime + 0.2);
            }

            if (type === 'crackle') {
                const bufferSize = audioCtx.sampleRate * 0.1; // 0.1 second crackle
                const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
                const output = buffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) {
                    output[i] = Math.random() * 2 - 1;
                }
                const source = audioCtx.createBufferSource();
                source.buffer = buffer;
                const gainNode = audioCtx.createGain();
                gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
                source.connect(gainNode).connect(audioCtx.destination);
                source.start();
            }
        }

        // --- Utility Functions ---
        function setCanvasDimensions() {
            cw = window.innerWidth;
            ch = window.innerHeight;
            canvas.width = cw;
            canvas.height = ch;
        }
        function random(min, max) { return Math.random() * (max - min) + min; }
        function calculateDistance(p1x, p1y, p2x, p2y) {
            return Math.sqrt(Math.pow(p1x - p2x, 2) + Math.pow(p1y - p2y, 2));
        }

        // --- Firework (Rocket) Class ---
        class Firework {
            constructor(sx, sy, tx, ty, type = 'normal', isSubFirework = false) {
                this.x = sx;
                this.y = sy;
                this.sx = sx;
                this.sy = sy;
                this.tx = tx;
                this.ty = ty;
                this.type = type;
                this.isSubFirework = isSubFirework;
                this.distanceToTarget = calculateDistance(sx, sy, tx, ty);
                this.distanceTraveled = 0;
                this.coordinates = Array(3).fill([this.x, this.y]);
                this.angle = Math.atan2(ty - sy, tx - sx);
                this.speed = isSubFirework ? 3 : 2;
                this.acceleration = 1.05;
                this.brightness = random(50, 70);
                this.targetRadius = 1;
            }

            update(index) {
                this.coordinates.pop();
                this.coordinates.unshift([this.x, this.y]);
                if (this.targetRadius < 8) this.targetRadius += 0.3; else this.targetRadius = 1;

                this.speed *= this.acceleration;
                const vx = Math.cos(this.angle) * this.speed;
                const vy = Math.sin(this.angle) * this.speed;
                this.distanceTraveled = calculateDistance(this.sx, this.sy, this.x + vx, this.y + vy);

                if (this.distanceTraveled >= this.distanceToTarget) {
                    createParticles(this.tx, this.ty, this.type);
                    fireworks.splice(index, 1);
                    playSound('explode');
                } else {
                    this.x += vx;
                    this.y += vy;
                }
            }

            draw() {
                ctx.beginPath();
                ctx.moveTo(this.coordinates[this.coordinates.length - 1][0], this.coordinates[this.coordinates.length - 1][1]);
                ctx.lineTo(this.x, this.y);
                ctx.strokeStyle = `hsl(${hue}, 100%, ${this.brightness}%)`;
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(this.tx, this.ty, this.targetRadius, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        
        // --- Particle Class ---
        class Particle {
            constructor(x, y, particleHue, angle, speed, decay, gravity) {
                this.x = x;
                this.y = y;
                this.angle = angle;
                this.speed = speed;
                this.friction = FRICTION;
                this.gravity = gravity;
                this.hue = particleHue;
                this.brightness = random(50, 80);
                this.alpha = 1;
                this.decay = decay;
                this.coordinates = Array(5).fill([this.x, this.y]);
            }

            update(index) {
                this.coordinates.pop();
                this.coordinates.unshift([this.x, this.y]);
                this.speed *= this.friction;
                this.x += Math.cos(this.angle) * this.speed;
                this.y += Math.sin(this.angle) * this.speed + this.gravity;
                this.alpha -= this.decay;
                if (this.alpha <= this.decay) particles.splice(index, 1);

                // Crackle effect
                if (Math.random() < 0.05) { // 5% chance per frame to crackle
                   playSound('crackle');
                }
            }

            draw() {
                ctx.beginPath();
                ctx.moveTo(this.coordinates[this.coordinates.length - 1][0], this.coordinates[this.coordinates.length - 1][1]);
                ctx.lineTo(this.x, this.y);
                ctx.strokeStyle = `hsla(${this.hue}, 100%, ${this.brightness}%, ${this.alpha})`;
                ctx.stroke();
            }
        }

        // --- Main Functions ---
        function createParticles(x, y, type) {
            let particleCount = isMotionReduced ? 25 : 100;
            const currentHue = random(hue - 20, hue + 20);

            if (type === 'multi') {
                const subRockets = isMotionReduced ? 3 : 6;
                for (let i = 0; i < subRockets; i++) {
                    const angle = (Math.PI * 2 / subRockets) * i;
                    const tx = x + Math.cos(angle) * 100;
                    const ty = y + Math.sin(angle) * 100;
                    if(fireworks.length < MAX_FIREWORKS) {
                       fireworks.push(new Firework(x, y, tx, ty, 'normal', true));
                    }
                }
                return;
            }
            
            for (let i = 0; i < particleCount; i++) {
                let angle, speed, decay, gravity;
                gravity = GRAVITY;
                
                switch(type) {
                    case 'ring':
                        angle = (Math.PI * 2 / particleCount) * i;
                        speed = random(2, 4);
                        decay = random(0.015, 0.025);
                        break;
                    case 'heart':
                        const t = (Math.PI * 2 / particleCount) * i;
                        const hx = 16 * Math.pow(Math.sin(t), 3);
                        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t));
                        angle = Math.atan2(hy, hx);
                        speed = random(2, 3);
                        decay = random(0.015, 0.025);
                        break;
                    case 'falling':
                        angle = random(Math.PI * 0.7, Math.PI * 1.3);
                        speed = random(1, 4);
                        decay = random(0.01, 0.02);
                        gravity = GRAVITY * 0.5;
                        break;
                    case 'crackle':
                    case 'normal':
                    default:
                        angle = random(0, Math.PI * 2);
                        speed = random(1, 10);
                        decay = random(0.015, 0.03);
                }
                
                const particleHue = (type === 'crackle') ? random(0,50) : currentHue; // Crackle is white/yellow
                particles.push(new Particle(x, y, particleHue, angle, speed, decay, gravity));
            }
        }
        
        function loop() {
            requestAnimationFrame(loop);
            hue += HUE_STEP;

            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(0, 0, cw, ch);
            ctx.globalCompositeOperation = 'lighter';

            for (let i = fireworks.length - 1; i >= 0; i--) {
                fireworks[i].draw();
                fireworks[i].update(i);
            }
            for (let j = particles.length - 1; j >= 0; j--) {
                particles[j].draw();
                particles[j].update(j);
            }
        }
        
        function launchFirework(targetX, targetY) {
            if (fireworks.length < MAX_FIREWORKS) {
                const startX = cw / 2;
                const startY = ch;
                const type = fireworkTypeSelect.value;
                fireworks.push(new Firework(startX, startY, targetX, targetY, type));
                playSound('launch');
            }
        }
        
        function autoLaunch() {
            if (!isAutoLaunchEnabled) return;
            const targetX = random(cw * 0.2, cw * 0.8);
            const targetY = random(0, ch / 2);
            launchFirework(targetX, targetY);
        }

        function startFinale() {
            let i = 0;
            const interval = setInterval(() => {
                const targetX = random(cw * 0.1, cw * 0.9);
                const targetY = random(0, ch * 0.6);
                launchFirework(targetX, targetY);
                i++;
                if (i > (isMotionReduced ? 8 : 20)) {
                    clearInterval(interval);
                }
            }, 100);
        }

        // --- Event Listeners ---
        canvas.addEventListener('mousedown', e => {
            initAudio(); // Initialize on first user interaction
            launchFirework(e.pageX, e.pageY);
        });
        canvas.addEventListener('touchstart', e => {
            if(e.touches.length > 0) {
              initAudio();
              launchFirework(e.touches[0].pageX, e.touches[0].pageY);
            }
        });

        soundToggle.addEventListener('click', () => {
            isSoundEnabled = !isSoundEnabled;
            soundToggle.textContent = `Sound: ${isSoundEnabled ? 'On' : 'Off'}`;
            soundToggle.classList.toggle('toggled', isSoundEnabled);
            if(isSoundEnabled) initAudio();
        });

        autoLaunchToggle.addEventListener('click', () => {
            isAutoLaunchEnabled = !isAutoLaunchEnabled;
            autoLaunchToggle.textContent = `Auto-Launch: ${isAutoLaunchEnabled ? 'On' : 'Off'}`;
            autoLaunchToggle.classList.toggle('toggled', isAutoLaunchEnabled);
        });

        reduceMotionToggle.addEventListener('click', () => {
            isMotionReduced = !isMotionReduced;
            reduceMotionToggle.textContent = `Reduce Motion: ${isMotionReduced ? 'On' : 'Off'}`;
            reduceMotionToggle.classList.toggle('toggled', isMotionReduced);
        });

        finaleButton.addEventListener('click', startFinale);
        clearButton.addEventListener('click', () => {
            fireworks = [];
            particles = [];
        });

        window.addEventListener('resize', setCanvasDimensions);

        // --- Start ---
        window.onload = function() {
            setCanvasDimensions();
            // Default toggled states
            soundToggle.classList.add('toggled');
            autoLaunchToggle.classList.add('toggled');
            
            autoLaunchTimer = setInterval(autoLaunch, 3000);
            loop();
        };
