/**
 * AssetFactory - Procedural 3D Asset Generator for Middle-earth Map
 * Creates low-poly, flat-shaded Three.js assets for the LOTR walking tracker.
 * Three.js r128, global THREE namespace, no imports.
 */

var isMobile = 'ontouchstart' in window;

const AssetFactory = {

    // ── Color Palettes ────────────────────────────────────────────────
    palettes: {
        shire: {
            primary:   0x4a8c3f,  // lush green
            secondary: 0x7ab648,  // light green
            accent:    0xf5d76e,  // warm yellow
            ground:    0x5b7a3a   // earthy green
        },
        misty: {
            primary:   0x7a8b9c,  // steel blue-grey
            secondary: 0xa0b0c0,  // lighter grey
            accent:    0xc8d8e8,  // icy highlight
            ground:    0x5a6a7a   // dark slate
        },
        mordor: {
            primary:   0x2a1a0a,  // scorched brown
            secondary: 0x4a2a10,  // dark rust
            accent:    0xcc3300,  // lava red
            ground:    0x1a1008   // ash black
        },
        fangorn: {
            primary:   0x2d5a27,  // deep forest green
            secondary: 0x3b7a33,  // moss green
            accent:    0x8b6914,  // bark brown
            ground:    0x1a3a14   // dark undergrowth
        },
        golden: {
            primary:   0xd4a017,  // rich gold
            secondary: 0xe8c840,  // bright gold
            accent:    0xfff5cc,  // pale gold
            ground:    0x9a7b2e   // tarnished gold
        },
        elven: {
            primary:   0xb8c8e0,  // silver-blue
            secondary: 0xd0e0f0,  // pale silver
            accent:    0xe0f0ff,  // starlight
            ground:    0x6a8a6a   // elven green
        }
    },

    // ── Texture Cache ─────────────────────────────────────────────────
    _textureCache: {},

    /**
     * Retrieve a cached texture or generate and cache a new one.
     */
    _getCachedTexture: function(key, generatorFn) {
        if (this._textureCache[key]) return this._textureCache[key];
        var texture = generatorFn();
        this._textureCache[key] = texture;
        return texture;
    },

    // ── Canvas Texture Generators ─────────────────────────────────────

    /**
     * Vertical gradient texture from an array of color stops.
     */
    createGradientTexture: function(colors, size) {
        size = size || 128;
        var key = 'gradient_' + colors.join('_') + '_' + size;
        return this._getCachedTexture(key, function() {
            var canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            var ctx = canvas.getContext('2d');
            var grad = ctx.createLinearGradient(0, 0, 0, size);
            for (var i = 0; i < colors.length; i++) {
                grad.addColorStop(i / (colors.length - 1), colors[i]);
            }
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, size, size);
            var tex = new THREE.CanvasTexture(canvas);
            tex.minFilter = THREE.LinearFilter;
            return tex;
        });
    },

    /**
     * Perlin-like noise texture with a base color and random variation.
     */
    createNoiseTexture: function(baseColor, variation, size) {
        size = size || 128;
        variation = variation || 30;
        var key = 'noise_' + baseColor + '_' + variation + '_' + size;
        return this._getCachedTexture(key, function() {
            var canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            var ctx = canvas.getContext('2d');

            // Parse base color via a temp canvas
            var tmp = document.createElement('canvas');
            tmp.width = 1; tmp.height = 1;
            var tmpCtx = tmp.getContext('2d');
            tmpCtx.fillStyle = baseColor;
            tmpCtx.fillRect(0, 0, 1, 1);
            var base = tmpCtx.getImageData(0, 0, 1, 1).data;
            var br = base[0], bg = base[1], bb = base[2];

            var imageData = ctx.createImageData(size, size);
            var d = imageData.data;
            for (var i = 0; i < size * size; i++) {
                var v = (Math.random() - 0.5) * variation;
                d[i * 4]     = Math.max(0, Math.min(255, br + v));
                d[i * 4 + 1] = Math.max(0, Math.min(255, bg + v));
                d[i * 4 + 2] = Math.max(0, Math.min(255, bb + v));
                d[i * 4 + 3] = 255;
            }
            ctx.putImageData(imageData, 0, 0);
            var tex = new THREE.CanvasTexture(canvas);
            tex.minFilter = THREE.LinearFilter;
            return tex;
        });
    },

    /**
     * Blue water texture with wave lines.
     */
    createWaterTexture: function(size) {
        size = size || 256;
        var key = 'water_' + size;
        return this._getCachedTexture(key, function() {
            var canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            var ctx = canvas.getContext('2d');
            var grad = ctx.createLinearGradient(0, 0, size, size);
            grad.addColorStop(0, '#1a3a6c');
            grad.addColorStop(0.3, '#2a5a9c');
            grad.addColorStop(0.6, '#1a4a8c');
            grad.addColorStop(1, '#0a2a5c');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, size, size);

            // Wave lines
            ctx.strokeStyle = 'rgba(120, 200, 255, 0.18)';
            ctx.lineWidth = 2;
            for (var y = 0; y < size; y += 14) {
                ctx.beginPath();
                for (var x = 0; x < size; x += 3) {
                    var wave = Math.sin(x * 0.06 + y * 0.12) * 3;
                    if (x === 0) ctx.moveTo(x, y + wave);
                    else ctx.lineTo(x, y + wave);
                }
                ctx.stroke();
            }
            var tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.minFilter = THREE.LinearFilter;
            return tex;
        });
    },

    /**
     * Brown bark texture.
     */
    createBarkTexture: function(size) {
        size = size || 128;
        var key = 'bark_' + size;
        return this._getCachedTexture(key, function() {
            var canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#5a3a1a';
            ctx.fillRect(0, 0, size, size);

            // Vertical bark lines
            for (var i = 0; i < 30; i++) {
                var x = Math.random() * size;
                var w = 1 + Math.random() * 3;
                var alpha = 0.1 + Math.random() * 0.25;
                ctx.fillStyle = 'rgba(30, 18, 6, ' + alpha + ')';
                ctx.fillRect(x, 0, w, size);
            }
            // Knots
            for (var k = 0; k < 4; k++) {
                var kx = Math.random() * size;
                var ky = Math.random() * size;
                ctx.fillStyle = 'rgba(40, 22, 8, 0.5)';
                ctx.beginPath();
                ctx.ellipse(kx, ky, 4, 6, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            var tex = new THREE.CanvasTexture(canvas);
            tex.minFilter = THREE.LinearFilter;
            return tex;
        });
    },

    /**
     * Grey stone texture.
     */
    createStoneTexture: function(size) {
        size = size || 128;
        var key = 'stone_' + size;
        return this._getCachedTexture(key, function() {
            var canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#6a6a6a';
            ctx.fillRect(0, 0, size, size);

            var imageData = ctx.getImageData(0, 0, size, size);
            var d = imageData.data;
            for (var i = 0; i < size * size; i++) {
                var v = (Math.random() - 0.5) * 40;
                d[i * 4]     = Math.max(0, Math.min(255, 106 + v));
                d[i * 4 + 1] = Math.max(0, Math.min(255, 106 + v));
                d[i * 4 + 2] = Math.max(0, Math.min(255, 110 + v));
                d[i * 4 + 3] = 255;
            }
            ctx.putImageData(imageData, 0, 0);

            // Cracks
            ctx.strokeStyle = 'rgba(40, 40, 40, 0.4)';
            ctx.lineWidth = 1;
            for (var c = 0; c < 8; c++) {
                ctx.beginPath();
                var cx = Math.random() * size;
                var cy = Math.random() * size;
                ctx.moveTo(cx, cy);
                for (var s = 0; s < 5; s++) {
                    cx += (Math.random() - 0.5) * 20;
                    cy += (Math.random() - 0.5) * 20;
                    ctx.lineTo(cx, cy);
                }
                ctx.stroke();
            }
            var tex = new THREE.CanvasTexture(canvas);
            tex.minFilter = THREE.LinearFilter;
            return tex;
        });
    },

    /**
     * Red/orange lava texture.
     */
    createLavaTexture: function(size) {
        size = size || 128;
        var key = 'lava_' + size;
        return this._getCachedTexture(key, function() {
            var canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            var ctx = canvas.getContext('2d');

            // Dark base
            ctx.fillStyle = '#1a0800';
            ctx.fillRect(0, 0, size, size);

            // Hot blobs
            for (var i = 0; i < 20; i++) {
                var bx = Math.random() * size;
                var by = Math.random() * size;
                var r = 10 + Math.random() * 30;
                var grad = ctx.createRadialGradient(bx, by, 0, bx, by, r);
                grad.addColorStop(0, 'rgba(255, 200, 50, 0.9)');
                grad.addColorStop(0.4, 'rgba(255, 100, 20, 0.6)');
                grad.addColorStop(1, 'rgba(180, 30, 0, 0)');
                ctx.fillStyle = grad;
                ctx.fillRect(bx - r, by - r, r * 2, r * 2);
            }
            var tex = new THREE.CanvasTexture(canvas);
            tex.minFilter = THREE.LinearFilter;
            return tex;
        });
    },

    // ── Helper: seeded random for deterministic placement ─────────────
    _seededRandom: function(seed) {
        var s = seed;
        return function() {
            s = (s * 16807 + 0) % 2147483647;
            return (s - 1) / 2147483646;
        };
    },

    // ── Asset Generators ──────────────────────────────────────────────

    /**
     * Mountain - ConeGeometry with vertex displacement.
     * Variants: regular, snow_capped, mordor_dark
     */
    createMountain: function(params) {
        params = params || {};
        var variant = params.variant || 'regular';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        var height = (params.height || 40) * scale;
        var radius = (params.radius || 20) * scale;
        var segments = 7;

        // Main cone
        var geo = new THREE.ConeGeometry(radius, height, segments, 1);

        // Displace vertices for jagged low-poly look
        var posAttr = geo.attributes.position;
        for (var i = 0; i < posAttr.count; i++) {
            var y = posAttr.getY(i);
            // Skip tip and base center
            if (y > height * 0.45 || Math.abs(y + height * 0.5) < 0.01) continue;
            var displace = (Math.random() - 0.5) * radius * 0.35;
            posAttr.setX(i, posAttr.getX(i) + displace * 0.5);
            posAttr.setZ(i, posAttr.getZ(i) + displace * 0.5);
            posAttr.setY(i, posAttr.getY(i) + (Math.random() - 0.5) * height * 0.1);
        }
        geo.computeVertexNormals();

        var color;
        if (variant === 'mordor_dark') {
            color = 0x2a1a0a;
        } else if (variant === 'snow_capped') {
            color = 0x6a6a7a;
        } else {
            color = 0x5a5a5a;
        }

        var mat = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.9,
            metalness: 0.1,
            flatShading: true
        });

        var mesh = new THREE.Mesh(geo, mat);
        mesh.position.y = height * 0.5;
        group.add(mesh);

        // Snow cap for snow_capped variant
        if (variant === 'snow_capped') {
            var capH = height * 0.25;
            var capR = radius * 0.35;
            var capGeo = new THREE.ConeGeometry(capR, capH, segments, 1);
            var capMat = new THREE.MeshStandardMaterial({
                color: 0xf0f0ff,
                roughness: 0.7,
                metalness: 0.0,
                flatShading: true
            });
            var cap = new THREE.Mesh(capGeo, capMat);
            cap.position.y = height * 0.88;
            group.add(cap);
        }

        // Mordor red glow
        if (variant === 'mordor_dark') {
            var glow = new THREE.PointLight(0xcc3300, 0.6, radius * 3);
            glow.position.set(0, 2, 0);
            group.add(glow);
        }

        if (params.position) group.position.copy(params.position);
        if (params.rotation) group.rotation.y = params.rotation;

        return { group: group, animationData: null };
    },

    /**
     * Volcano - Truncated cylinder + crater.
     * Variants: active, dormant
     */
    createVolcano: function(params) {
        params = params || {};
        var variant = params.variant || 'active';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        var height = (params.height || 50) * scale;
        var baseRadius = (params.radius || 25) * scale;
        var topRadius = baseRadius * 0.45;
        var segments = 8;

        // Truncated cone body
        var bodyGeo = new THREE.CylinderGeometry(topRadius, baseRadius, height, segments, 2);
        // Displace mid-ring vertices
        var bPos = bodyGeo.attributes.position;
        for (var i = 0; i < bPos.count; i++) {
            var bY = bPos.getY(i);
            if (Math.abs(bY) < height * 0.4 && Math.abs(bY) > 0.01) {
                bPos.setX(i, bPos.getX(i) + (Math.random() - 0.5) * baseRadius * 0.2);
                bPos.setZ(i, bPos.getZ(i) + (Math.random() - 0.5) * baseRadius * 0.2);
            }
        }
        bodyGeo.computeVertexNormals();

        var bodyColor = variant === 'active' ? 0x3a2010 : 0x4a4a4a;
        var bodyMat = new THREE.MeshStandardMaterial({
            color: bodyColor,
            roughness: 0.95,
            metalness: 0.05,
            flatShading: true
        });
        var body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = height * 0.5;
        group.add(body);

        // Crater - inverted cone sunk into top
        var craterGeo = new THREE.ConeGeometry(topRadius * 0.8, height * 0.2, segments, 1);
        var craterColor = variant === 'active' ? 0x1a0800 : 0x2a2a2a;
        var craterMat = new THREE.MeshStandardMaterial({
            color: craterColor,
            roughness: 1.0,
            metalness: 0.0,
            flatShading: true,
            side: THREE.DoubleSide
        });
        var crater = new THREE.Mesh(craterGeo, craterMat);
        crater.rotation.x = Math.PI; // invert
        crater.position.y = height * 0.95;
        group.add(crater);

        var animationData = null;

        if (variant === 'active') {
            // Lava glow
            var lavaGlow = new THREE.PointLight(0xff6600, 1.2, baseRadius * 5);
            lavaGlow.position.set(0, height * 0.9, 0);
            group.add(lavaGlow);

            // Smoke particles
            var smokeCount = isMobile ? 15 : 30;
            var smokeGeo = new THREE.BufferGeometry();
            var smokePositions = new Float32Array(smokeCount * 3);
            var smokeVelocities = [];

            for (var si = 0; si < smokeCount; si++) {
                smokePositions[si * 3]     = (Math.random() - 0.5) * topRadius * 0.6;
                smokePositions[si * 3 + 1] = height + Math.random() * height * 0.5;
                smokePositions[si * 3 + 2] = (Math.random() - 0.5) * topRadius * 0.6;
                smokeVelocities.push({
                    vy: 0.15 + Math.random() * 0.25,
                    vx: (Math.random() - 0.5) * 0.08,
                    vz: (Math.random() - 0.5) * 0.08
                });
            }
            smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));

            var smokeMat = new THREE.PointsMaterial({
                color: 0x444444,
                size: 6 * scale,
                transparent: true,
                opacity: 0.45,
                sizeAttenuation: true,
                depthWrite: false
            });
            var smoke = new THREE.Points(smokeGeo, smokeMat);
            group.add(smoke);

            animationData = {
                type: 'volcano_smoke',
                points: smoke,
                velocities: smokeVelocities,
                baseY: height,
                maxRiseHeight: height * 0.8,
                topRadius: topRadius
            };
        } else {
            // Dormant - minimal wisps
            var wispCount = isMobile ? 5 : 10;
            var wispGeo = new THREE.BufferGeometry();
            var wispPositions = new Float32Array(wispCount * 3);
            var wispVelocities = [];

            for (var wi = 0; wi < wispCount; wi++) {
                wispPositions[wi * 3]     = (Math.random() - 0.5) * topRadius * 0.4;
                wispPositions[wi * 3 + 1] = height + Math.random() * height * 0.3;
                wispPositions[wi * 3 + 2] = (Math.random() - 0.5) * topRadius * 0.4;
                wispVelocities.push({
                    vy: 0.05 + Math.random() * 0.1,
                    vx: (Math.random() - 0.5) * 0.03,
                    vz: (Math.random() - 0.5) * 0.03
                });
            }
            wispGeo.setAttribute('position', new THREE.BufferAttribute(wispPositions, 3));

            var wispMat = new THREE.PointsMaterial({
                color: 0x888888,
                size: 4 * scale,
                transparent: true,
                opacity: 0.25,
                sizeAttenuation: true,
                depthWrite: false
            });
            var wisps = new THREE.Points(wispGeo, wispMat);
            group.add(wisps);

            animationData = {
                type: 'volcano_smoke',
                points: wisps,
                velocities: wispVelocities,
                baseY: height,
                maxRiseHeight: height * 0.5,
                topRadius: topRadius
            };
        }

        if (params.position) group.position.copy(params.position);

        return { group: group, animationData: animationData };
    },

    /**
     * Lake - CircleGeometry with animated water texture.
     * Variants: small, large
     */
    createLake: function(params) {
        params = params || {};
        var variant = params.variant || 'small';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        var radius = (variant === 'large' ? 30 : 15) * scale;
        var segments = variant === 'large' ? 12 : 8;

        var geo = new THREE.CircleGeometry(radius, segments);
        var waterTex = this.createWaterTexture(256);
        // Clone the texture so each lake can animate independently
        var tex = waterTex.clone();
        tex.needsUpdate = true;

        var mat = new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            opacity: 0.8,
            roughness: 0.15,
            metalness: 0.4,
            flatShading: true,
            side: THREE.DoubleSide
        });

        var mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.5;
        group.add(mesh);

        if (params.position) group.position.copy(params.position);

        return {
            group: group,
            animationData: {
                type: 'water_uv',
                material: mat,
                texture: tex,
                offsetX: 0,
                offsetY: 0,
                speedX: 0.003,
                speedY: 0.002
            }
        };
    },

    /**
     * River - TubeGeometry along a CatmullRomCurve3.
     * Variants: narrow, wide
     */
    createRiver: function(params) {
        params = params || {};
        var variant = params.variant || 'narrow';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        // Build the curve from points or default
        var curvePoints;
        if (params.points && params.points.length >= 2) {
            curvePoints = params.points.map(function(p) {
                return new THREE.Vector3(p.x, p.y || 0, p.z);
            });
        } else {
            // Default short river segment
            curvePoints = [
                new THREE.Vector3(-20, 0, 0),
                new THREE.Vector3(-5, 0, -8),
                new THREE.Vector3(10, 0, 5),
                new THREE.Vector3(25, 0, 0)
            ];
        }
        var curve = new THREE.CatmullRomCurve3(curvePoints);

        var tubeRadius = (variant === 'wide' ? 3 : 1.5) * scale;
        var tubularSegments = Math.max(curvePoints.length * 8, 24);
        var radialSegments = 6;

        var geo = new THREE.TubeGeometry(curve, tubularSegments, tubeRadius, radialSegments, false);
        var waterTex = this.createWaterTexture(256);
        var tex = waterTex.clone();
        tex.needsUpdate = true;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(curvePoints.length, 1);

        var mat = new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            opacity: 0.75,
            roughness: 0.2,
            metalness: 0.35,
            flatShading: true
        });

        var mesh = new THREE.Mesh(geo, mat);
        group.add(mesh);

        if (params.position) group.position.copy(params.position);

        return {
            group: group,
            animationData: {
                type: 'water_uv',
                material: mat,
                texture: tex,
                offsetX: 0,
                offsetY: 0,
                speedX: 0.008,
                speedY: 0.001
            }
        };
    },

    /**
     * Tree - Trunk cylinder + canopy shapes.
     * Variants: deciduous, pine, mallorn, dead
     */
    createTree: function(params) {
        params = params || {};
        var variant = params.variant || 'deciduous';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        var trunkHeight = (params.trunkHeight || 8) * scale;
        var trunkRadius = (params.trunkRadius || 1) * scale;

        // Trunk
        var trunkGeo = new THREE.CylinderGeometry(trunkRadius * 0.6, trunkRadius, trunkHeight, 6, 1);
        var trunkMat = new THREE.MeshStandardMaterial({
            color: variant === 'dead' ? 0x4a3a2a : 0x5a3a1a,
            roughness: 0.95,
            metalness: 0.0,
            flatShading: true
        });
        var trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = trunkHeight * 0.5;
        group.add(trunk);

        if (variant === 'deciduous') {
            var canopyGeo = new THREE.DodecahedronGeometry(5 * scale, 0);
            var canopyMat = new THREE.MeshStandardMaterial({
                color: 0x3a8a2a,
                roughness: 0.8,
                metalness: 0.05,
                flatShading: true
            });
            var canopy = new THREE.Mesh(canopyGeo, canopyMat);
            canopy.position.y = trunkHeight + 3 * scale;
            canopy.scale.set(1, 0.8, 1);
            group.add(canopy);
        } else if (variant === 'pine') {
            // Stacked cones
            for (var layer = 0; layer < 3; layer++) {
                var layerScale = 1 - layer * 0.2;
                var coneGeo = new THREE.ConeGeometry(4 * scale * layerScale, 5 * scale, 6, 1);
                var coneMat = new THREE.MeshStandardMaterial({
                    color: 0x1a5a1a,
                    roughness: 0.85,
                    metalness: 0.0,
                    flatShading: true
                });
                var cone = new THREE.Mesh(coneGeo, coneMat);
                cone.position.y = trunkHeight + layer * 3.5 * scale;
                group.add(cone);
            }
        } else if (variant === 'mallorn') {
            var mCanopyGeo = new THREE.DodecahedronGeometry(6 * scale, 1);
            var mCanopyMat = new THREE.MeshStandardMaterial({
                color: 0xd4a017,
                emissive: 0x6a5010,
                emissiveIntensity: 0.15,
                roughness: 0.7,
                metalness: 0.1,
                flatShading: true
            });
            var mCanopy = new THREE.Mesh(mCanopyGeo, mCanopyMat);
            mCanopy.position.y = trunkHeight + 4 * scale;
            mCanopy.scale.set(1.2, 0.9, 1.2);
            group.add(mCanopy);
        } else if (variant === 'dead') {
            // Bare branches - thin cylinders at various angles
            var branchMat = new THREE.MeshStandardMaterial({
                color: 0x3a2a1a,
                roughness: 1.0,
                metalness: 0.0,
                flatShading: true
            });
            for (var b = 0; b < 5; b++) {
                var branchLen = (3 + Math.random() * 4) * scale;
                var branchGeo = new THREE.CylinderGeometry(
                    trunkRadius * 0.15, trunkRadius * 0.3, branchLen, 4, 1
                );
                var branch = new THREE.Mesh(branchGeo, branchMat);
                branch.position.y = trunkHeight * (0.5 + Math.random() * 0.45);
                branch.rotation.z = (Math.random() - 0.5) * 1.4;
                branch.rotation.x = (Math.random() - 0.5) * 0.8;
                group.add(branch);
            }
        }

        if (params.position) group.position.copy(params.position);
        if (params.rotation !== undefined) group.rotation.y = params.rotation;

        return { group: group, animationData: null };
    },

    /**
     * Forest - Uses InstancedMesh for performance.
     * Variants: cluster, dense, sparse
     */
    createForest: function(params) {
        params = params || {};
        var variant = params.variant || 'cluster';
        var scale = params.scale || 1;
        var radius = params.radius || 30;
        var treeType = params.treeType || 'deciduous';
        var group = new THREE.Group();

        var count;
        if (variant === 'dense') count = isMobile ? 12 : 25;
        else if (variant === 'sparse') count = isMobile ? 3 : 6;
        else count = isMobile ? 5 : 10; // cluster

        // Trunk instanced mesh
        var trunkGeo = new THREE.CylinderGeometry(0.6, 1, 8, 6, 1);
        var trunkMat = new THREE.MeshStandardMaterial({
            color: 0x5a3a1a,
            roughness: 0.95,
            metalness: 0.0,
            flatShading: true
        });
        var trunkInstanced = new THREE.InstancedMesh(trunkGeo, trunkMat, count);

        // Canopy instanced mesh
        var canopyGeo, canopyMat;
        if (treeType === 'pine') {
            canopyGeo = new THREE.ConeGeometry(4, 8, 6, 1);
            canopyMat = new THREE.MeshStandardMaterial({
                color: 0x1a5a1a,
                roughness: 0.85,
                metalness: 0.0,
                flatShading: true
            });
        } else if (treeType === 'mallorn') {
            canopyGeo = new THREE.DodecahedronGeometry(5, 0);
            canopyMat = new THREE.MeshStandardMaterial({
                color: 0xd4a017,
                emissive: 0x6a5010,
                emissiveIntensity: 0.15,
                roughness: 0.7,
                metalness: 0.1,
                flatShading: true
            });
        } else {
            canopyGeo = new THREE.DodecahedronGeometry(5, 0);
            canopyMat = new THREE.MeshStandardMaterial({
                color: 0x3a8a2a,
                roughness: 0.8,
                metalness: 0.05,
                flatShading: true
            });
        }
        var canopyInstanced = new THREE.InstancedMesh(canopyGeo, canopyMat, count);

        var dummy = new THREE.Object3D();
        var rng = this._seededRandom(params.seed || 42);

        for (var i = 0; i < count; i++) {
            // Random position within radius (polar coordinates)
            var angle = rng() * Math.PI * 2;
            var dist = rng() * radius;
            var px = Math.cos(angle) * dist;
            var pz = Math.sin(angle) * dist;
            var treeScale = (0.7 + rng() * 0.6) * scale;
            var rotY = rng() * Math.PI * 2;

            // Trunk
            dummy.position.set(px, 4 * treeScale, pz);
            dummy.rotation.set(0, rotY, 0);
            dummy.scale.set(treeScale, treeScale, treeScale);
            dummy.updateMatrix();
            trunkInstanced.setMatrixAt(i, dummy.matrix);

            // Canopy
            var canopyY = treeType === 'pine' ? 10 * treeScale : 11 * treeScale;
            dummy.position.set(px, canopyY, pz);
            dummy.rotation.set(0, rotY, 0);
            var canopyScaleX = treeType === 'pine' ? treeScale : treeScale * 1.1;
            var canopyScaleY = treeType === 'pine' ? treeScale : treeScale * 0.85;
            dummy.scale.set(canopyScaleX, canopyScaleY, canopyScaleX);
            dummy.updateMatrix();
            canopyInstanced.setMatrixAt(i, dummy.matrix);
        }

        trunkInstanced.instanceMatrix.needsUpdate = true;
        canopyInstanced.instanceMatrix.needsUpdate = true;

        group.add(trunkInstanced);
        group.add(canopyInstanced);

        if (params.position) group.position.copy(params.position);

        return { group: group, animationData: null };
    },

    /**
     * Fog - Soft particle cloud.
     * Variants: regional, ground, thick
     */
    createFog: function(params) {
        params = params || {};
        var variant = params.variant || 'regional';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        var count;
        if (variant === 'thick') count = isMobile ? 50 : 100;
        else if (variant === 'ground') count = isMobile ? 15 : 30;
        else count = isMobile ? 25 : 50; // regional

        var spread = (params.spread || 40) * scale;
        var heightRange = variant === 'ground' ? 5 * scale : 25 * scale;
        var baseHeight = variant === 'ground' ? 1 : 5;

        var geo = new THREE.BufferGeometry();
        var positions = new Float32Array(count * 3);
        var velocities = [];

        for (var i = 0; i < count; i++) {
            positions[i * 3]     = (Math.random() - 0.5) * spread * 2;
            positions[i * 3 + 1] = baseHeight + Math.random() * heightRange;
            positions[i * 3 + 2] = (Math.random() - 0.5) * spread * 2;
            velocities.push({
                vx: (Math.random() - 0.5) * 0.06,
                vy: (Math.random() - 0.5) * 0.02,
                vz: (Math.random() - 0.5) * 0.06
            });
        }
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        var fogColor = variant === 'thick' ? 0x888888 : 0xcccccc;
        var fogOpacity = variant === 'thick' ? 0.35 : variant === 'ground' ? 0.2 : 0.25;

        var mat = new THREE.PointsMaterial({
            color: fogColor,
            size: (8 + Math.random() * 4) * scale,
            transparent: true,
            opacity: fogOpacity,
            sizeAttenuation: true,
            depthWrite: false,
            blending: THREE.NormalBlending
        });

        var points = new THREE.Points(geo, mat);
        group.add(points);

        if (params.position) group.position.copy(params.position);

        return {
            group: group,
            animationData: {
                type: 'fog_drift',
                points: points,
                velocities: velocities,
                spread: spread,
                heightRange: heightRange,
                baseHeight: baseHeight
            }
        };
    },

    /**
     * Smoke - Small rising particle system.
     * Variants: campfire, chimney, volcanic
     */
    createSmoke: function(params) {
        params = params || {};
        var variant = params.variant || 'campfire';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        var count;
        if (variant === 'volcanic') count = isMobile ? 15 : 30;
        else if (variant === 'chimney') count = isMobile ? 8 : 15;
        else count = isMobile ? 6 : 12; // campfire

        var geo = new THREE.BufferGeometry();
        var positions = new Float32Array(count * 3);
        var velocities = [];
        var riseHeight = (params.riseHeight || 20) * scale;
        var spreadRadius = (params.spreadRadius || 3) * scale;

        for (var i = 0; i < count; i++) {
            positions[i * 3]     = (Math.random() - 0.5) * spreadRadius;
            positions[i * 3 + 1] = Math.random() * riseHeight;
            positions[i * 3 + 2] = (Math.random() - 0.5) * spreadRadius;
            velocities.push({
                vy: 0.08 + Math.random() * 0.15,
                vx: (Math.random() - 0.5) * 0.04,
                vz: (Math.random() - 0.5) * 0.04,
                phase: Math.random() * Math.PI * 2
            });
        }
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        var smokeColor, smokeOpacity;
        if (variant === 'campfire') {
            smokeColor = 0xaa7744;
            smokeOpacity = 0.4;
        } else if (variant === 'chimney') {
            smokeColor = 0x777777;
            smokeOpacity = 0.35;
        } else {
            smokeColor = 0x444444;
            smokeOpacity = 0.5;
        }

        var mat = new THREE.PointsMaterial({
            color: smokeColor,
            size: 4 * scale,
            transparent: true,
            opacity: smokeOpacity,
            sizeAttenuation: true,
            depthWrite: false
        });

        var points = new THREE.Points(geo, mat);
        group.add(points);

        if (params.position) group.position.copy(params.position);

        return {
            group: group,
            animationData: {
                type: 'smoke_rise',
                points: points,
                velocities: velocities,
                riseHeight: riseHeight,
                spreadRadius: spreadRadius
            }
        };
    },

    /**
     * NPC - Canvas-drawn billboard sprite.
     * Variants: hobbit, elf, dwarf, wizard, ranger, orc
     */
    createNPC: function(params) {
        params = params || {};
        var variant = params.variant || 'hobbit';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        var canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 96;
        var ctx = canvas.getContext('2d');

        // Type-specific palette
        var npcColors = {
            hobbit:  { head: '#f5d0a9', body: '#3a7a2a', accent: '#6a4a2a' },
            elf:     { head: '#f0e8d8', body: '#7a8ab0', accent: '#b0c0d8' },
            dwarf:   { head: '#d4a070', body: '#8a3a1a', accent: '#6a2a0a' },
            wizard:  { head: '#e8d8c8', body: '#8a8a8a', accent: '#d0d0d0' },
            ranger:  { head: '#d0b898', body: '#2a4a2a', accent: '#3a3a2a' },
            orc:     { head: '#5a6a4a', body: '#2a2020', accent: '#8a2020' }
        };
        var palette = npcColors[variant] || npcColors.hobbit;

        // Head (circle)
        var headY = (variant === 'hobbit' || variant === 'dwarf') ? 36 : 28;
        var headR = variant === 'dwarf' ? 12 : 10;
        ctx.fillStyle = palette.head;
        ctx.beginPath();
        ctx.arc(32, headY, headR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Body (rectangle)
        var bodyTop = headY + headR + 2;
        var bodyHeight = (variant === 'hobbit' || variant === 'dwarf') ? 30 : 40;
        var bodyWidth = variant === 'dwarf' ? 28 : 22;
        ctx.fillStyle = palette.body;
        ctx.fillRect(32 - bodyWidth / 2, bodyTop, bodyWidth, bodyHeight);
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.strokeRect(32 - bodyWidth / 2, bodyTop, bodyWidth, bodyHeight);

        // Accent detail (belt or cloak line)
        ctx.fillStyle = palette.accent;
        ctx.fillRect(32 - bodyWidth / 2, bodyTop + bodyHeight * 0.4, bodyWidth, 4);

        // Eyes
        ctx.fillStyle = '#222';
        ctx.fillRect(28, headY - 2, 2, 2);
        ctx.fillRect(34, headY - 2, 2, 2);

        // Variant-specific extras
        if (variant === 'wizard') {
            // Hat
            ctx.fillStyle = palette.body;
            ctx.beginPath();
            ctx.moveTo(32, headY - headR - 16);
            ctx.lineTo(20, headY - headR + 2);
            ctx.lineTo(44, headY - headR + 2);
            ctx.closePath();
            ctx.fill();
        } else if (variant === 'dwarf') {
            // Beard
            ctx.fillStyle = '#6a3a1a';
            ctx.beginPath();
            ctx.moveTo(22, headY + 4);
            ctx.lineTo(32, headY + headR + 10);
            ctx.lineTo(42, headY + 4);
            ctx.closePath();
            ctx.fill();
        } else if (variant === 'orc') {
            // Red eyes
            ctx.fillStyle = '#ff2200';
            ctx.fillRect(27, headY - 3, 3, 3);
            ctx.fillRect(34, headY - 3, 3, 3);
        }

        var texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;

        var mat = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: true
        });

        var sprite = new THREE.Sprite(mat);
        var spriteScale = 10 * scale;
        sprite.scale.set(spriteScale * (64 / 96), spriteScale, 1);
        sprite.position.y = spriteScale * 0.5;
        group.add(sprite);

        if (params.position) group.position.copy(params.position);

        return { group: group, animationData: null };
    },

    /**
     * Building - Architectural structures of Middle-earth.
     * Variants: white_city, dark_tower, hobbit_hole, elven_hall, fortress
     */
    createBuilding: function(params) {
        params = params || {};
        var variant = params.variant || 'white_city';
        var scale = params.scale || 1;
        var group = new THREE.Group();

        if (variant === 'white_city') {
            // Minas Tirith style - stacked cylinders decreasing in size
            var levels = 5;
            var currentY = 0;
            for (var i = 0; i < levels; i++) {
                var levelScale = 1 - i * 0.15;
                var levelRadius = (10 * levelScale) * scale;
                var levelHeight = (6 + i * 0.5) * scale;
                var lvlGeo = new THREE.CylinderGeometry(
                    levelRadius * 0.9, levelRadius, levelHeight, 8, 1
                );
                var lvlMat = new THREE.MeshStandardMaterial({
                    color: 0xe8e0d0,
                    roughness: 0.6,
                    metalness: 0.1,
                    flatShading: true
                });
                var lvlMesh = new THREE.Mesh(lvlGeo, lvlMat);
                lvlMesh.position.y = currentY + levelHeight * 0.5;
                group.add(lvlMesh);
                currentY += levelHeight;
            }
            // Top spire
            var spireGeo = new THREE.ConeGeometry(2 * scale, 10 * scale, 6, 1);
            var spireMat = new THREE.MeshStandardMaterial({
                color: 0xf8f0e0,
                emissive: 0x888060,
                emissiveIntensity: 0.2,
                roughness: 0.4,
                metalness: 0.3,
                flatShading: true
            });
            var spire = new THREE.Mesh(spireGeo, spireMat);
            spire.position.y = currentY + 5 * scale;
            group.add(spire);

        } else if (variant === 'dark_tower') {
            // Barad-dur style - tall dark cylinder + cone top
            var towerH = 60 * scale;
            var towerR = 6 * scale;
            var towerGeo = new THREE.CylinderGeometry(towerR * 0.7, towerR, towerH, 8, 3);

            // Slight vertex variation for menacing look
            var tPos = towerGeo.attributes.position;
            for (var ti = 0; ti < tPos.count; ti++) {
                var tVertY = tPos.getY(ti);
                if (Math.abs(tVertY) < towerH * 0.48) {
                    tPos.setX(ti, tPos.getX(ti) + (Math.random() - 0.5) * towerR * 0.15);
                    tPos.setZ(ti, tPos.getZ(ti) + (Math.random() - 0.5) * towerR * 0.15);
                }
            }
            towerGeo.computeVertexNormals();

            var towerMat = new THREE.MeshStandardMaterial({
                color: 0x1a1010,
                roughness: 0.9,
                metalness: 0.2,
                flatShading: true
            });
            var tower = new THREE.Mesh(towerGeo, towerMat);
            tower.position.y = towerH * 0.5;
            group.add(tower);

            // Top cone
            var topGeo = new THREE.ConeGeometry(towerR * 1.2, 12 * scale, 8, 1);
            var topMat = new THREE.MeshStandardMaterial({
                color: 0x2a1010,
                roughness: 0.8,
                metalness: 0.3,
                flatShading: true
            });
            var topCone = new THREE.Mesh(topGeo, topMat);
            topCone.position.y = towerH + 6 * scale;
            group.add(topCone);

            // Red glow (eye of Sauron suggestion)
            var eyeGlow = new THREE.PointLight(0xff2200, 1.5, towerR * 10);
            eyeGlow.position.set(0, towerH * 0.85, towerR * 0.8);
            group.add(eyeGlow);

        } else if (variant === 'hobbit_hole') {
            // Half-sphere mound with a green top and round door
            var moundR = 8 * scale;
            var moundGeo = new THREE.SphereGeometry(moundR, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
            var moundMat = new THREE.MeshStandardMaterial({
                color: 0x4a8a3a,
                roughness: 0.9,
                metalness: 0.0,
                flatShading: true
            });
            var mound = new THREE.Mesh(moundGeo, moundMat);
            group.add(mound);

            // Round door
            var doorGeo = new THREE.CircleGeometry(2.5 * scale, 12);
            var doorMat = new THREE.MeshStandardMaterial({
                color: 0x5a3a1a,
                roughness: 0.8,
                metalness: 0.1,
                flatShading: true
            });
            var door = new THREE.Mesh(doorGeo, doorMat);
            door.position.set(0, moundR * 0.35, moundR * 0.95);
            group.add(door);

            // Door knob
            var knobGeo = new THREE.SphereGeometry(0.4 * scale, 6, 6);
            var knobMat = new THREE.MeshStandardMaterial({
                color: 0xd4af37,
                roughness: 0.3,
                metalness: 0.7,
                flatShading: true
            });
            var knob = new THREE.Mesh(knobGeo, knobMat);
            knob.position.set(1.2 * scale, moundR * 0.35, moundR * 0.98);
            group.add(knob);

        } else if (variant === 'elven_hall') {
            // Box + triangular prism roof
            var hallW = 14 * scale;
            var hallH = 10 * scale;
            var hallD = 10 * scale;

            var boxGeo = new THREE.BoxGeometry(hallW, hallH, hallD);
            var boxMat = new THREE.MeshStandardMaterial({
                color: 0xd0d8e0,
                emissive: 0x404860,
                emissiveIntensity: 0.1,
                roughness: 0.5,
                metalness: 0.15,
                flatShading: true
            });
            var hallBox = new THREE.Mesh(boxGeo, boxMat);
            hallBox.position.y = hallH * 0.5;
            group.add(hallBox);

            // Triangular prism roof using ExtrudeGeometry
            var roofShape = new THREE.Shape();
            roofShape.moveTo(-hallW * 0.55, 0);
            roofShape.lineTo(0, hallH * 0.5);
            roofShape.lineTo(hallW * 0.55, 0);
            roofShape.lineTo(-hallW * 0.55, 0);

            var roofGeo = new THREE.ExtrudeGeometry(roofShape, {
                depth: hallD,
                bevelEnabled: false
            });
            var roofMat = new THREE.MeshStandardMaterial({
                color: 0xb0c0d0,
                emissive: 0x304050,
                emissiveIntensity: 0.1,
                roughness: 0.4,
                metalness: 0.2,
                flatShading: true
            });
            var roof = new THREE.Mesh(roofGeo, roofMat);
            roof.position.set(0, hallH, -hallD * 0.5);
            group.add(roof);

            // Columns
            var colMat = new THREE.MeshStandardMaterial({
                color: 0xc8d0d8,
                roughness: 0.4,
                metalness: 0.2,
                flatShading: true
            });
            for (var side = -1; side <= 1; side += 2) {
                for (var j = 0; j < 3; j++) {
                    var colGeo = new THREE.CylinderGeometry(
                        0.5 * scale, 0.6 * scale, hallH, 6, 1
                    );
                    var col = new THREE.Mesh(colGeo, colMat);
                    col.position.set(
                        side * (hallW * 0.55),
                        hallH * 0.5,
                        -hallD * 0.35 + j * (hallD * 0.35)
                    );
                    group.add(col);
                }
            }

        } else if (variant === 'fortress') {
            // Box + crenellations
            var fortW = 16 * scale;
            var fortH = 12 * scale;
            var fortD = 14 * scale;

            var stoneTex = this.createStoneTexture(128);

            var wallGeo = new THREE.BoxGeometry(fortW, fortH, fortD);
            var wallMat = new THREE.MeshStandardMaterial({
                map: stoneTex,
                color: 0x7a7a7a,
                roughness: 0.95,
                metalness: 0.05,
                flatShading: true
            });
            var walls = new THREE.Mesh(wallGeo, wallMat);
            walls.position.y = fortH * 0.5;
            group.add(walls);

            // Crenellations (merlons) along the top
            var merlonW = 2 * scale;
            var merlonH = 3 * scale;
            var merlonD = 2 * scale;
            var merlonMat = new THREE.MeshStandardMaterial({
                color: 0x6a6a6a,
                roughness: 0.95,
                metalness: 0.05,
                flatShading: true
            });

            var merlonCount = Math.floor(fortW / (merlonW * 1.8));
            for (var mSide = -1; mSide <= 1; mSide += 2) {
                for (var m = 0; m < merlonCount; m++) {
                    var mGeo = new THREE.BoxGeometry(merlonW, merlonH, merlonD);
                    var merlon = new THREE.Mesh(mGeo, merlonMat);
                    merlon.position.set(
                        -fortW * 0.45 + m * (fortW / merlonCount),
                        fortH + merlonH * 0.5,
                        mSide * (fortD * 0.5)
                    );
                    group.add(merlon);
                }
            }

            // Corner towers
            var cTowerMat = new THREE.MeshStandardMaterial({
                color: 0x7a7a7a,
                roughness: 0.9,
                metalness: 0.1,
                flatShading: true
            });
            for (var cx = -1; cx <= 1; cx += 2) {
                for (var cz = -1; cz <= 1; cz += 2) {
                    var ctGeo = new THREE.CylinderGeometry(
                        2 * scale, 2.5 * scale, fortH + 4 * scale, 6, 1
                    );
                    var ct = new THREE.Mesh(ctGeo, cTowerMat);
                    ct.position.set(
                        cx * fortW * 0.5,
                        (fortH + 4 * scale) * 0.5,
                        cz * fortD * 0.5
                    );
                    group.add(ct);

                    // Tower cap
                    var capGeo = new THREE.ConeGeometry(
                        3 * scale, 4 * scale, 6, 1
                    );
                    var capMesh = new THREE.Mesh(capGeo, cTowerMat);
                    capMesh.position.set(
                        cx * fortW * 0.5,
                        fortH + 4 * scale + 2 * scale,
                        cz * fortD * 0.5
                    );
                    group.add(capMesh);
                }
            }
        }

        if (params.position) group.position.copy(params.position);
        if (params.rotation !== undefined) group.rotation.y = params.rotation;

        return { group: group, animationData: null };
    },

    // ── Master Router ─────────────────────────────────────────────────

    /**
     * Dispatch to the correct generator based on type.
     * Applies default params and routes to the right createXxx method.
     */
    create: function(type, variant, params) {
        params = params || {};
        params.variant = variant || params.variant;

        switch (type) {
            case 'mountain':    return this.createMountain(params);
            case 'volcano':     return this.createVolcano(params);
            case 'lake':        return this.createLake(params);
            case 'river':       return this.createRiver(params);
            case 'tree':        return this.createTree(params);
            case 'forest':      return this.createForest(params);
            case 'fog':         return this.createFog(params);
            case 'smoke':       return this.createSmoke(params);
            case 'npc':         return this.createNPC(params);
            case 'building':    return this.createBuilding(params);
            default:
                console.warn('[AssetFactory] Unknown asset type:', type);
                return { group: new THREE.Group(), animationData: null };
        }
    },

    // ── Animation Updater ─────────────────────────────────────────────

    /**
     * Per-frame animation update for a single asset.
     * Call this each frame for every asset that has non-null animationData.
     *
     * @param {Object} animationData - The animationData returned from create*()
     * @param {THREE.Group} group - The group returned from create*()
     * @param {number} time - Elapsed time in seconds (e.g. Date.now() * 0.001)
     */
    updateAnimations: function(animationData, group, time) {
        if (!animationData) return;

        switch (animationData.type) {

            // ── Water UV scrolling (lakes, rivers) ────────────────────
            case 'water_uv': {
                animationData.offsetX += animationData.speedX;
                animationData.offsetY += animationData.speedY;
                if (animationData.texture) {
                    animationData.texture.offset.set(
                        animationData.offsetX,
                        animationData.offsetY
                    );
                }
                break;
            }

            // ── Fog particle drift ────────────────────────────────────
            case 'fog_drift': {
                var fPts = animationData.points;
                if (!fPts) break;
                var fPosArr = fPts.geometry.attributes.position.array;
                var fVels = animationData.velocities;
                var fSpread = animationData.spread;
                var fHRange = animationData.heightRange;
                var fBaseH = animationData.baseHeight;

                for (var fi = 0; fi < fVels.length; fi++) {
                    fPosArr[fi * 3]     += fVels[fi].vx;
                    fPosArr[fi * 3 + 1] += fVels[fi].vy;
                    fPosArr[fi * 3 + 2] += fVels[fi].vz;

                    // Wrap around if out of bounds
                    if (fPosArr[fi * 3] > fSpread) fPosArr[fi * 3] = -fSpread;
                    if (fPosArr[fi * 3] < -fSpread) fPosArr[fi * 3] = fSpread;
                    if (fPosArr[fi * 3 + 2] > fSpread) fPosArr[fi * 3 + 2] = -fSpread;
                    if (fPosArr[fi * 3 + 2] < -fSpread) fPosArr[fi * 3 + 2] = fSpread;
                    if (fPosArr[fi * 3 + 1] > fBaseH + fHRange) fPosArr[fi * 3 + 1] = fBaseH;
                    if (fPosArr[fi * 3 + 1] < fBaseH) fPosArr[fi * 3 + 1] = fBaseH + fHRange;
                }
                fPts.geometry.attributes.position.needsUpdate = true;
                break;
            }

            // ── Smoke particles rising and fading ─────────────────────
            case 'smoke_rise': {
                var sPts = animationData.points;
                if (!sPts) break;
                var sPosArr = sPts.geometry.attributes.position.array;
                var sVels = animationData.velocities;
                var sMaxH = animationData.riseHeight;
                var sSpread = animationData.spreadRadius;

                for (var si = 0; si < sVels.length; si++) {
                    sPosArr[si * 3]     += sVels[si].vx + Math.sin(time * 2 + sVels[si].phase) * 0.02;
                    sPosArr[si * 3 + 1] += sVels[si].vy;
                    sPosArr[si * 3 + 2] += sVels[si].vz + Math.cos(time * 2 + sVels[si].phase) * 0.02;

                    // Reset when particle rises past max height
                    if (sPosArr[si * 3 + 1] > sMaxH) {
                        sPosArr[si * 3]     = (Math.random() - 0.5) * sSpread;
                        sPosArr[si * 3 + 1] = 0;
                        sPosArr[si * 3 + 2] = (Math.random() - 0.5) * sSpread;
                    }
                }
                sPts.geometry.attributes.position.needsUpdate = true;

                // Fade the material subtly with time
                if (sPts.material) {
                    sPts.material.opacity = 0.3 + Math.sin(time * 1.5) * 0.1;
                }
                break;
            }

            // ── Volcano smoke particles ───────────────────────────────
            case 'volcano_smoke': {
                var vPts = animationData.points;
                if (!vPts) break;
                var vPosArr = vPts.geometry.attributes.position.array;
                var vVels = animationData.velocities;
                var vBaseY = animationData.baseY;
                var vMaxRise = animationData.maxRiseHeight;
                var vTopR = animationData.topRadius;

                for (var vi = 0; vi < vVels.length; vi++) {
                    vPosArr[vi * 3]     += vVels[vi].vx + Math.sin(time + vi) * 0.02;
                    vPosArr[vi * 3 + 1] += vVels[vi].vy;
                    vPosArr[vi * 3 + 2] += vVels[vi].vz + Math.cos(time + vi) * 0.02;

                    // Reset when past max rise
                    if (vPosArr[vi * 3 + 1] > vBaseY + vMaxRise) {
                        vPosArr[vi * 3]     = (Math.random() - 0.5) * vTopR * 0.6;
                        vPosArr[vi * 3 + 1] = vBaseY;
                        vPosArr[vi * 3 + 2] = (Math.random() - 0.5) * vTopR * 0.6;
                    }
                }
                vPts.geometry.attributes.position.needsUpdate = true;
                break;
            }

            default:
                break;
        }
    }
};
