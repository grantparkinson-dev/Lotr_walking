/**
 * 3D Map Builder Tool
 * Interactive placement, editing, and export of 3D assets on the Middle-earth map.
 * Uses Three.js r128 with OrbitControls.
 */

const MapBuilder = {
    // Three.js core
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    raycaster: null,
    mouse: null,

    // Map objects
    mapPlane: null,
    pathLine: null,
    pathCurve: null,

    // Builder state
    placedAssets: [],
    selectedAsset: null,
    ghostPreview: null,
    mode: 'select',            // 'select' | 'place' | 'delete'
    selectedType: null,
    selectedVariant: null,
    undoStack: [],
    nextAssetId: 1,
    animatedAssets: [],

    // Map dimensions (matching Map3D)
    mapWidth: 2000,
    mapHeight: 1142,

    // Texture loader
    textureLoader: null,

    // Highlight helpers
    _selectionBox: null,
    _hoverHighlight: null,

    // ---------------------------------------------------------------
    //  Coordinate helpers  (identical to Map3D)
    // ---------------------------------------------------------------

    mapToWorld(xPercent, yPercent) {
        const x = ((xPercent - 50) / 100) * this.mapWidth;
        const z = ((yPercent - 50) / 100) * this.mapHeight;
        return { x, z };
    },

    worldToMap(worldX, worldZ) {
        const xPercent = (worldX / this.mapWidth) * 100 + 50;
        const yPercent = (worldZ / this.mapHeight) * 100 + 50;
        return { x: parseFloat(xPercent.toFixed(2)), y: parseFloat(yPercent.toFixed(2)) };
    },

    // ---------------------------------------------------------------
    //  Initialisation
    // ---------------------------------------------------------------

    init() {
        const container = document.getElementById('viewport');
        if (!container) { console.error('Viewport container not found'); return; }

        this.textureLoader = new THREE.TextureLoader();
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1a2e);

        // Camera (same defaults as Map3D)
        const aspect = container.clientWidth / container.clientHeight;
        this.camera = new THREE.PerspectiveCamera(45, aspect, 1, 10000);
        this.camera.position.set(0, 600, 500);
        this.camera.lookAt(0, 0, 0);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(container.clientWidth, container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.appendChild(this.renderer.domElement);

        // OrbitControls (same as Map3D)
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.minDistance = 150;
        this.controls.maxDistance = 2000;
        this.controls.minPolarAngle = 0.3;
        this.controls.maxPolarAngle = Math.PI / 2.5;
        this.controls.enablePan = true;
        this.controls.zoomSpeed = 1.5;
        this.controls.rotateSpeed = 0.8;
        this.controls.panSpeed = 1.2;

        // Lights (same as Map3D)
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
        this.scene.add(ambientLight);

        const sunLight = new THREE.DirectionalLight(0xffd7a0, 0.8);
        sunLight.position.set(500, 1000, 500);
        sunLight.castShadow = true;
        this.scene.add(sunLight);

        const fillLight = new THREE.DirectionalLight(0x4a6fa5, 0.3);
        fillLight.position.set(-500, 300, -500);
        this.scene.add(fillLight);

        // Load map plane
        this._loadMapPlane();

        // Journey path
        this._createJourneyPath();

        // Wire up UI
        this._setupRangeDisplays();
        this.setupEventListeners();

        // Animation loop
        this.animate();

        // Resize handler
        window.addEventListener('resize', () => this._onResize());
    },

    // ---------------------------------------------------------------
    //  Scene construction helpers
    // ---------------------------------------------------------------

    _loadMapPlane() {
        this.textureLoader.load('assets/map.webp', (texture) => {
            texture.minFilter = THREE.LinearFilter;
            texture.magFilter = THREE.LinearFilter;

            const geometry = new THREE.PlaneGeometry(this.mapWidth, this.mapHeight);
            const material = new THREE.MeshStandardMaterial({
                map: texture,
                roughness: 0.9,
                metalness: 0.1,
                side: THREE.DoubleSide
            });

            this.mapPlane = new THREE.Mesh(geometry, material);
            this.mapPlane.rotation.x = -Math.PI / 2;
            this.mapPlane.receiveShadow = true;
            this.mapPlane.userData._isMapPlane = true;
            this.scene.add(this.mapPlane);
        }, undefined, (err) => {
            console.error('Failed to load map texture:', err);
            // Fallback: plain dark green plane
            const geometry = new THREE.PlaneGeometry(this.mapWidth, this.mapHeight);
            const material = new THREE.MeshStandardMaterial({ color: 0x2a3a2a, side: THREE.DoubleSide });
            this.mapPlane = new THREE.Mesh(geometry, material);
            this.mapPlane.rotation.x = -Math.PI / 2;
            this.mapPlane.userData._isMapPlane = true;
            this.scene.add(this.mapPlane);
        });
    },

    _createJourneyPath() {
        if (!JourneyRoute || !JourneyRoute.waypoints) return;

        const points = JourneyRoute.waypoints.map(wp => {
            const pos = this.mapToWorld(wp.x, wp.y);
            return new THREE.Vector3(pos.x, 1, pos.z);
        });

        const curve = new THREE.CatmullRomCurve3(points);
        this.pathCurve = curve;

        const tubeGeo = new THREE.TubeGeometry(curve, 400, 1.5, 8, false);
        const tubeMat = new THREE.MeshStandardMaterial({
            color: 0xffd700,
            emissive: 0xffa500,
            emissiveIntensity: 0.4,
            roughness: 0.3,
            metalness: 0.7
        });

        this.pathLine = new THREE.Mesh(tubeGeo, tubeMat);
        this.scene.add(this.pathLine);
    },

    // ---------------------------------------------------------------
    //  Mode management
    // ---------------------------------------------------------------

    setMode(mode) {
        this.mode = mode;

        // Update toolbar buttons
        document.getElementById('toolSelect').classList.toggle('active', mode === 'select');
        document.getElementById('toolPlace').classList.toggle('active', mode === 'place');
        document.getElementById('toolDelete').classList.toggle('active', mode === 'delete');
        document.getElementById('toolDelete').classList.toggle('delete-mode', mode === 'delete');

        // Update indicator
        const indicator = document.getElementById('modeIndicator');
        indicator.className = 'mode-indicator';
        if (mode === 'select') {
            indicator.textContent = 'Select Mode';
        } else if (mode === 'place') {
            indicator.textContent = this.selectedType
                ? 'Place: ' + this.selectedType + ' / ' + (this.selectedVariant || '')
                : 'Place Mode (pick an asset)';
            indicator.classList.add('place');
        } else if (mode === 'delete') {
            indicator.textContent = 'Delete Mode (click asset to remove)';
            indicator.classList.add('delete');
        }

        // Cursor
        if (this.renderer) {
            this.renderer.domElement.style.cursor =
                mode === 'place' ? 'crosshair' :
                mode === 'delete' ? 'not-allowed' : 'default';
        }

        // Remove ghost when leaving place mode
        if (mode !== 'place') {
            this._removeGhost();
        } else if (this.selectedType) {
            this.createGhostPreview();
        }
    },

    // ---------------------------------------------------------------
    //  Asset type selection
    // ---------------------------------------------------------------

    selectAssetType(type, variant) {
        this.selectedType = type;
        this.selectedVariant = variant;

        // Clear previous variant highlights
        document.querySelectorAll('.variant-btn').forEach(b => b.classList.remove('selected'));
        // Highlight the clicked one
        const section = document.querySelector(`.accordion-section[data-type="${type}"]`);
        if (section) {
            section.querySelectorAll('.variant-btn').forEach(b => {
                if (b.textContent.trim().toLowerCase().replace(/ /g, '_') === variant) {
                    b.classList.add('selected');
                }
            });
        }

        this.setMode('place');
    },

    toggleAccordion(header) {
        const isOpen = header.classList.contains('open');
        // Close all
        document.querySelectorAll('.accordion-header').forEach(h => h.classList.remove('open'));
        document.querySelectorAll('.accordion-body').forEach(b => b.classList.remove('open'));
        // Toggle clicked
        if (!isOpen) {
            header.classList.add('open');
            header.nextElementSibling.classList.add('open');
        }
    },

    // ---------------------------------------------------------------
    //  Ghost preview
    // ---------------------------------------------------------------

    createGhostPreview() {
        this._removeGhost();
        if (!this.selectedType) return;

        const group = this._buildAssetMesh(this.selectedType, this.selectedVariant);
        // Make semi-transparent
        group.traverse(child => {
            if (child.isMesh) {
                child.material = child.material.clone();
                child.material.transparent = true;
                child.material.opacity = 0.45;
                child.material.depthWrite = false;
            }
        });
        group.userData._isGhost = true;
        group.visible = false; // hidden until first mouse move
        this.ghostPreview = group;
        this.scene.add(group);
    },

    _removeGhost() {
        if (this.ghostPreview) {
            this.scene.remove(this.ghostPreview);
            this.ghostPreview = null;
        }
    },

    // ---------------------------------------------------------------
    //  Event listeners
    // ---------------------------------------------------------------

    setupEventListeners() {
        const canvas = this.renderer.domElement;

        canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        canvas.addEventListener('click', (e) => this.onMouseClick(e));
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());

        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            if (e.key === '1') { this.setMode('select'); e.preventDefault(); }
            if (e.key === '2') { this.setMode('place'); e.preventDefault(); }
            if (e.key === '3') { this.setMode('delete'); e.preventDefault(); }
            if ((e.ctrlKey || e.metaKey) && e.key === 'z') { this.undo(); e.preventDefault(); }
            if (e.key === 'Delete' || e.key === 'Backspace') {
                if (this.selectedAsset) {
                    this._deleteAssetById(this.selectedAsset.id, true);
                    e.preventDefault();
                }
            }
            if (e.key === 'Escape') {
                this.setMode('select');
                this.deselectAsset();
                e.preventDefault();
            }
        });
    },

    // ---------------------------------------------------------------
    //  Mouse handling
    // ---------------------------------------------------------------

    onMouseMove(event) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);

        // Raycast map plane for coords display + ghost
        if (this.mapPlane) {
            const hits = this.raycaster.intersectObject(this.mapPlane);
            if (hits.length > 0) {
                const pt = hits[0].point;
                const mapPos = this.worldToMap(pt.x, pt.z);
                document.getElementById('coordsOverlay').textContent =
                    'X: ' + mapPos.x.toFixed(1) + '%  Y: ' + mapPos.y.toFixed(1) + '%';

                if (this.mode === 'place' && this.ghostPreview) {
                    this.ghostPreview.position.set(pt.x, 0, pt.z);
                    this.ghostPreview.visible = true;
                }
            }
        }

        // Hover highlight in select/delete mode
        if (this.mode === 'select' || this.mode === 'delete') {
            const hitBoxes = this._raycastPlacedAssets();
            if (hitBoxes) {
                this.renderer.domElement.style.cursor = this.mode === 'delete' ? 'not-allowed' : 'pointer';
            } else {
                this.renderer.domElement.style.cursor = this.mode === 'delete' ? 'not-allowed' : 'default';
            }
        }
    },

    onMouseClick(event) {
        // Ignore drag (orbit) gestures
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mouse, this.camera);

        if (this.mode === 'place') {
            this._handlePlaceClick();
        } else if (this.mode === 'select') {
            this._handleSelectClick();
        } else if (this.mode === 'delete') {
            this._handleDeleteClick();
        }
    },

    // ---------------------------------------------------------------
    //  Place click
    // ---------------------------------------------------------------

    _handlePlaceClick() {
        if (!this.selectedType || !this.mapPlane) return;

        const hits = this.raycaster.intersectObject(this.mapPlane);
        if (hits.length === 0) return;

        const pt = hits[0].point;
        const mapPos = this.worldToMap(pt.x, pt.z);

        this.placeAsset(this.selectedType, this.selectedVariant, mapPos.x, mapPos.y, {});
    },

    placeAsset(type, variant, x, y, params) {
        const id = 'asset_' + String(this.nextAssetId++).padStart(3, '0');

        const assetData = {
            id: id,
            type: type,
            variant: variant,
            x: x,
            y: y,
            scale: { x: 1.0, y: 1.0, z: 1.0 },
            rotation: 0,
            params: Object.assign({}, this._getDefaultParams(type, variant), params),
            animation: { enabled: this._isAnimatedType(type) },
            group: null,
            animationData: null
        };

        // Create 3D mesh
        const group = this._buildAssetMesh(type, variant);
        const worldPos = this.mapToWorld(x, y);
        group.position.set(worldPos.x, 0, worldPos.z);
        group.userData._assetId = id;

        // Bounding-box helper (invisible, used for raycasting)
        const bbox = new THREE.Box3().setFromObject(group);
        const size = new THREE.Vector3();
        bbox.getSize(size);
        // Ensure minimum clickable size
        size.x = Math.max(size.x, 10);
        size.y = Math.max(size.y, 10);
        size.z = Math.max(size.z, 10);
        const hitGeo = new THREE.BoxGeometry(size.x, size.y, size.z);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitMesh = new THREE.Mesh(hitGeo, hitMat);
        const center = new THREE.Vector3();
        bbox.getCenter(center);
        hitMesh.position.copy(center).sub(group.position);
        hitMesh.userData._assetId = id;
        hitMesh.userData._isHitBox = true;
        group.add(hitMesh);

        assetData.group = group;
        this.scene.add(group);
        this.placedAssets.push(assetData);

        // Track animated
        if (assetData.animation.enabled) {
            assetData.animationData = { startTime: Date.now() };
            this.animatedAssets.push(assetData);
        }

        // Undo stack
        this.undoStack.push({ action: 'place', assetData: assetData });

        this.updateAssetList();
        return assetData;
    },

    // ---------------------------------------------------------------
    //  Select click
    // ---------------------------------------------------------------

    _handleSelectClick() {
        const hit = this._raycastPlacedAssets();
        if (hit) {
            this.selectAssetById(hit);
        } else {
            this.deselectAsset();
        }
    },

    selectAssetById(id) {
        const assetData = this.placedAssets.find(a => a.id === id);
        if (!assetData) return;
        this.selectAsset(assetData);
    },

    selectAsset(assetData) {
        this.deselectAsset();
        this.selectedAsset = assetData;

        // Highlight
        if (assetData.group) {
            const bbox = new THREE.Box3().setFromObject(assetData.group);
            this._selectionBox = new THREE.Box3Helper(bbox, 0xffd700);
            this.scene.add(this._selectionBox);
        }

        // Show properties
        this._populateProperties(assetData);
        this.updateAssetList();
    },

    deselectAsset() {
        this.selectedAsset = null;
        if (this._selectionBox) {
            this.scene.remove(this._selectionBox);
            this._selectionBox = null;
        }
        document.getElementById('propertiesPanel').classList.remove('visible');
        this.updateAssetList();
    },

    // ---------------------------------------------------------------
    //  Delete click
    // ---------------------------------------------------------------

    _handleDeleteClick() {
        const id = this._raycastPlacedAssets();
        if (id) {
            this._deleteAssetById(id, true);
        }
    },

    _deleteAssetById(id, pushUndo) {
        const idx = this.placedAssets.findIndex(a => a.id === id);
        if (idx === -1) return;

        const assetData = this.placedAssets[idx];
        this.scene.remove(assetData.group);
        this.placedAssets.splice(idx, 1);

        // Remove from animated list
        const animIdx = this.animatedAssets.indexOf(assetData);
        if (animIdx !== -1) this.animatedAssets.splice(animIdx, 1);

        if (this.selectedAsset && this.selectedAsset.id === id) {
            this.deselectAsset();
        }

        if (pushUndo) {
            this.undoStack.push({ action: 'delete', assetData: assetData });
        }

        this.updateAssetList();
    },

    // ---------------------------------------------------------------
    //  Raycast helper
    // ---------------------------------------------------------------

    _raycastPlacedAssets() {
        const hitBoxes = [];
        this.placedAssets.forEach(a => {
            if (a.group) {
                a.group.traverse(child => {
                    if (child.userData._isHitBox) hitBoxes.push(child);
                });
            }
        });
        if (hitBoxes.length === 0) return null;

        const intersects = this.raycaster.intersectObjects(hitBoxes, false);
        if (intersects.length > 0) {
            return intersects[0].object.userData._assetId;
        }
        return null;
    },

    // ---------------------------------------------------------------
    //  Properties panel
    // ---------------------------------------------------------------

    _populateProperties(assetData) {
        const panel = document.getElementById('propertiesPanel');
        panel.classList.add('visible');

        document.getElementById('propTitle').textContent =
            assetData.type + ' / ' + assetData.variant + '  [' + assetData.id + ']';
        document.getElementById('propX').value = assetData.x;
        document.getElementById('propY').value = assetData.y;
        document.getElementById('propScaleX').value = assetData.scale.x;
        document.getElementById('propScaleXVal').textContent = assetData.scale.x;
        document.getElementById('propScaleY').value = assetData.scale.y;
        document.getElementById('propScaleYVal').textContent = assetData.scale.y;
        document.getElementById('propScaleZ').value = assetData.scale.z;
        document.getElementById('propScaleZVal').textContent = assetData.scale.z;
        document.getElementById('propRotation').value = assetData.rotation;
        document.getElementById('propRotationVal').textContent = assetData.rotation;

        // Type-specific params
        const container = document.getElementById('typeSpecificParams');
        container.innerHTML = '';
        const paramDefs = this._getParamDefs(assetData.type);
        for (const key in paramDefs) {
            const def = paramDefs[key];
            const val = assetData.params[key] !== undefined ? assetData.params[key] : def.default;
            const row = document.createElement('div');
            row.className = 'prop-row';
            row.innerHTML =
                '<label>' + def.label + '</label>' +
                '<input type="number" data-param="' + key + '" value="' + val + '" step="' + (def.step || 1) + '">';
            container.appendChild(row);
        }
    },

    updateProperties() {
        if (!this.selectedAsset) return;
        const a = this.selectedAsset;

        // Snapshot old state for undo
        const oldState = {
            x: a.x, y: a.y,
            scale: { x: a.scale.x, y: a.scale.y, z: a.scale.z },
            rotation: a.rotation,
            params: Object.assign({}, a.params)
        };

        // Read values
        a.x = parseFloat(document.getElementById('propX').value) || a.x;
        a.y = parseFloat(document.getElementById('propY').value) || a.y;
        a.scale.x = parseFloat(document.getElementById('propScaleX').value);
        a.scale.y = parseFloat(document.getElementById('propScaleY').value);
        a.scale.z = parseFloat(document.getElementById('propScaleZ').value);
        a.rotation = parseFloat(document.getElementById('propRotation').value);

        // Type-specific params
        document.querySelectorAll('#typeSpecificParams input[data-param]').forEach(input => {
            a.params[input.dataset.param] = parseFloat(input.value);
        });

        // Re-position
        const worldPos = this.mapToWorld(a.x, a.y);
        a.group.position.set(worldPos.x, 0, worldPos.z);
        a.group.rotation.y = (a.rotation * Math.PI) / 180;

        // Re-create mesh with new params
        this._rebuildAssetGroup(a);

        // Undo
        this.undoStack.push({
            action: 'modify',
            assetId: a.id,
            oldState: oldState,
            newState: {
                x: a.x, y: a.y,
                scale: { x: a.scale.x, y: a.scale.y, z: a.scale.z },
                rotation: a.rotation,
                params: Object.assign({}, a.params)
            }
        });

        // Re-select to update bounding box
        this.selectAsset(a);
        this.updateAssetList();
    },

    _rebuildAssetGroup(assetData) {
        if (!assetData.group) return;

        // Remove old children
        while (assetData.group.children.length > 0) {
            assetData.group.remove(assetData.group.children[0]);
        }

        // Build new mesh
        const newGroup = this._buildAssetMesh(assetData.type, assetData.variant, assetData.params);
        // Move children into existing group (keeps position)
        while (newGroup.children.length > 0) {
            const child = newGroup.children[0];
            newGroup.remove(child);
            assetData.group.add(child);
        }

        // Apply scale and rotation
        assetData.group.scale.set(assetData.scale.x, assetData.scale.y, assetData.scale.z);
        assetData.group.rotation.y = (assetData.rotation * Math.PI) / 180;

        // Re-create hit box
        const bbox = new THREE.Box3().setFromObject(assetData.group);
        const size = new THREE.Vector3();
        bbox.getSize(size);
        size.x = Math.max(size.x, 10);
        size.y = Math.max(size.y, 10);
        size.z = Math.max(size.z, 10);
        const hitGeo = new THREE.BoxGeometry(size.x, size.y, size.z);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitMesh = new THREE.Mesh(hitGeo, hitMat);
        const center = new THREE.Vector3();
        bbox.getCenter(center);
        hitMesh.position.copy(center).sub(assetData.group.position);
        hitMesh.userData._assetId = assetData.id;
        hitMesh.userData._isHitBox = true;
        assetData.group.add(hitMesh);
    },

    // ---------------------------------------------------------------
    //  Undo
    // ---------------------------------------------------------------

    undo() {
        if (this.undoStack.length === 0) return;
        const entry = this.undoStack.pop();

        if (entry.action === 'place') {
            // Remove the placed asset
            this._deleteAssetById(entry.assetData.id, false);
        } else if (entry.action === 'delete') {
            // Restore the deleted asset
            const a = entry.assetData;
            const group = this._buildAssetMesh(a.type, a.variant, a.params);
            const worldPos = this.mapToWorld(a.x, a.y);
            group.position.set(worldPos.x, 0, worldPos.z);
            group.scale.set(a.scale.x, a.scale.y, a.scale.z);
            group.rotation.y = (a.rotation * Math.PI) / 180;
            group.userData._assetId = a.id;

            // Hit box
            const bbox = new THREE.Box3().setFromObject(group);
            const size = new THREE.Vector3();
            bbox.getSize(size);
            size.x = Math.max(size.x, 10);
            size.y = Math.max(size.y, 10);
            size.z = Math.max(size.z, 10);
            const hitGeo = new THREE.BoxGeometry(size.x, size.y, size.z);
            const hitMat = new THREE.MeshBasicMaterial({ visible: false });
            const hitMesh = new THREE.Mesh(hitGeo, hitMat);
            const center = new THREE.Vector3();
            bbox.getCenter(center);
            hitMesh.position.copy(center).sub(group.position);
            hitMesh.userData._assetId = a.id;
            hitMesh.userData._isHitBox = true;
            group.add(hitMesh);

            a.group = group;
            this.scene.add(group);
            this.placedAssets.push(a);

            if (a.animation.enabled) {
                a.animationData = { startTime: Date.now() };
                this.animatedAssets.push(a);
            }
        } else if (entry.action === 'modify') {
            const a = this.placedAssets.find(p => p.id === entry.assetId);
            if (a) {
                const old = entry.oldState;
                a.x = old.x;
                a.y = old.y;
                a.scale = { x: old.scale.x, y: old.scale.y, z: old.scale.z };
                a.rotation = old.rotation;
                a.params = Object.assign({}, old.params);

                const worldPos = this.mapToWorld(a.x, a.y);
                a.group.position.set(worldPos.x, 0, worldPos.z);
                this._rebuildAssetGroup(a);

                if (this.selectedAsset && this.selectedAsset.id === a.id) {
                    this.selectAsset(a);
                }
            }
        }

        this.updateAssetList();
    },

    // ---------------------------------------------------------------
    //  Asset list sidebar
    // ---------------------------------------------------------------

    updateAssetList() {
        const listEl = document.getElementById('assetList');
        const countEl = document.getElementById('assetCount');
        countEl.textContent = this.placedAssets.length;

        listEl.innerHTML = this.placedAssets.map(a => {
            const sel = this.selectedAsset && this.selectedAsset.id === a.id ? ' selected' : '';
            return '<div class="asset-item' + sel + '" onclick="MapBuilder.selectAssetById(\'' + a.id + '\')">' +
                '<div class="asset-info">' +
                '<div class="asset-name">' + a.type + ' / ' + a.variant + '</div>' +
                '<div class="asset-coords">' + a.id + ' | x:' + a.x + '% y:' + a.y + '%</div>' +
                '</div>' +
                '<button class="asset-delete" onclick="event.stopPropagation(); MapBuilder._deleteAssetById(\'' + a.id + '\', true)">X</button>' +
                '</div>';
        }).join('');
    },

    // ---------------------------------------------------------------
    //  Export / Import
    // ---------------------------------------------------------------

    exportJSON() {
        const exportData = {
            version: 1,
            mapSize: { width: this.mapWidth, height: this.mapHeight },
            assets: this.placedAssets.map(a => ({
                id: a.id,
                type: a.type,
                variant: a.variant,
                x: a.x,
                y: a.y,
                scale: { x: a.scale.x, y: a.scale.y, z: a.scale.z },
                rotation: a.rotation,
                params: a.params,
                animation: a.animation
            }))
        };

        const json = JSON.stringify(exportData, null, 2);
        const output = document.getElementById('output');
        output.style.display = 'block';
        output.textContent = json;

        // Also copy to clipboard
        if (navigator.clipboard) {
            navigator.clipboard.writeText(json).catch(() => {});
        }
    },

    importJSON(jsonString) {
        let data;
        try {
            data = JSON.parse(jsonString);
        } catch (e) {
            alert('Invalid JSON: ' + e.message);
            return;
        }

        if (!data.assets || !Array.isArray(data.assets)) {
            alert('Invalid format: missing assets array');
            return;
        }

        // Clear current scene
        this._clearAllNoConfirm();

        // Determine max ID
        let maxId = 0;
        data.assets.forEach(a => {
            const num = parseInt((a.id || '').replace('asset_', ''), 10);
            if (!isNaN(num) && num > maxId) maxId = num;
        });
        this.nextAssetId = maxId + 1;

        // Recreate assets
        data.assets.forEach(a => {
            const assetData = this.placeAsset(a.type, a.variant, a.x, a.y, a.params || {});
            // Apply scale / rotation
            assetData.scale = a.scale || { x: 1, y: 1, z: 1 };
            assetData.rotation = a.rotation || 0;
            assetData.animation = a.animation || { enabled: false };
            assetData.id = a.id || assetData.id;
            assetData.group.userData._assetId = assetData.id;

            assetData.group.scale.set(assetData.scale.x, assetData.scale.y, assetData.scale.z);
            assetData.group.rotation.y = (assetData.rotation * Math.PI) / 180;
            this._rebuildAssetGroup(assetData);
        });

        // Clear undo since we imported fresh
        this.undoStack = [];
        this.updateAssetList();
    },

    handleImportFile(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            this.importJSON(e.target.result);
        };
        reader.readAsText(file);
        // Reset input so same file can be imported again
        event.target.value = '';
    },

    clearAll() {
        if (!confirm('Remove all placed assets?')) return;
        this._clearAllNoConfirm();
    },

    _clearAllNoConfirm() {
        // Remove all placed assets from scene
        this.placedAssets.forEach(a => {
            if (a.group) this.scene.remove(a.group);
        });
        this.placedAssets = [];
        this.animatedAssets = [];
        this.undoStack = [];
        this.nextAssetId = 1;
        this.deselectAsset();
        this.updateAssetList();

        const output = document.getElementById('output');
        output.style.display = 'none';
        output.textContent = '';
    },

    // ---------------------------------------------------------------
    //  Animation loop
    // ---------------------------------------------------------------

    animate() {
        requestAnimationFrame(() => this.animate());

        this.controls.update();
        this._updateAnimatedAssets();
        this.renderer.render(this.scene, this.camera);
    },

    _updateAnimatedAssets() {
        const time = Date.now() * 0.001;

        this.animatedAssets.forEach(a => {
            if (!a.group || !a.animation.enabled) return;

            if (a.type === 'smoke' || a.type === 'fog') {
                // Gentle pulsing / drifting
                a.group.children.forEach((child, i) => {
                    if (child.isMesh && !child.userData._isHitBox) {
                        child.position.y += Math.sin(time * 0.5 + i) * 0.02;
                        if (child.material && child.material.opacity !== undefined) {
                            child.material.opacity = 0.3 + Math.sin(time + i * 0.7) * 0.1;
                        }
                    }
                });
            } else if (a.type === 'volcano' && a.variant === 'active') {
                // Flickering glow
                a.group.children.forEach(child => {
                    if (child.isMesh && child.userData._isLava) {
                        child.material.emissiveIntensity = 0.6 + Math.sin(time * 3) * 0.3;
                    }
                });
            } else if (a.type === 'npc') {
                // Gentle bobbing
                a.group.children.forEach(child => {
                    if (child.isMesh && !child.userData._isHitBox) {
                        child.position.y = (child.userData._baseY || 0) + Math.sin(time * 2) * 0.5;
                    }
                });
            }
        });
    },

    // ---------------------------------------------------------------
    //  Resize
    // ---------------------------------------------------------------

    _onResize() {
        const container = document.getElementById('viewport');
        if (!container) return;
        this.camera.aspect = container.clientWidth / container.clientHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(container.clientWidth, container.clientHeight);
    },

    // ---------------------------------------------------------------
    //  Range slider display wiring
    // ---------------------------------------------------------------

    _setupRangeDisplays() {
        ['propScaleX', 'propScaleY', 'propScaleZ', 'propRotation'].forEach(id => {
            const input = document.getElementById(id);
            const display = document.getElementById(id + 'Val');
            if (input && display) {
                input.addEventListener('input', () => { display.textContent = input.value; });
            }
        });
    },

    // ---------------------------------------------------------------
    //  Asset factory: procedural mesh generation
    // ---------------------------------------------------------------

    _buildAssetMesh(type, variant, params) {
        params = params || {};
        const group = new THREE.Group();

        switch (type) {
            case 'mountain': this._buildMountain(group, variant, params); break;
            case 'volcano':  this._buildVolcano(group, variant, params); break;
            case 'lake':     this._buildLake(group, variant, params); break;
            case 'river':    this._buildRiver(group, variant, params); break;
            case 'tree':     this._buildTree(group, variant, params); break;
            case 'forest':   this._buildForest(group, variant, params); break;
            case 'fog':      this._buildFog(group, variant, params); break;
            case 'smoke':    this._buildSmoke(group, variant, params); break;
            case 'npc':      this._buildNPC(group, variant, params); break;
            case 'building': this._buildBuilding(group, variant, params); break;
            default:
                // Fallback sphere
                const geo = new THREE.SphereGeometry(8, 12, 12);
                const mat = new THREE.MeshStandardMaterial({ color: 0xff00ff });
                group.add(new THREE.Mesh(geo, mat));
        }

        return group;
    },

    // -- Mountain --
    _buildMountain(group, variant, params) {
        const height = params.height || 80;
        const radius = params.radius || 35;

        let color;
        switch (variant) {
            case 'snow_capped': color = 0x8899aa; break;
            case 'mordor_dark': color = 0x3a2a2a; break;
            default:            color = 0x6b6b6b;
        }

        const geo = new THREE.ConeGeometry(radius, height, 8, 1);
        const mat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.85, flatShading: true });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.y = height / 2;
        mesh.castShadow = true;
        group.add(mesh);

        if (variant === 'snow_capped') {
            const snowGeo = new THREE.ConeGeometry(radius * 0.35, height * 0.25, 8, 1);
            const snowMat = new THREE.MeshStandardMaterial({ color: 0xeeeeff, roughness: 0.4 });
            const snow = new THREE.Mesh(snowGeo, snowMat);
            snow.position.y = height * 0.75;
            group.add(snow);
        }

        if (variant === 'mordor_dark') {
            // Faint red emissive at base
            const glowGeo = new THREE.CylinderGeometry(radius * 0.6, radius * 1.1, 5, 8);
            const glowMat = new THREE.MeshStandardMaterial({
                color: 0x220000, emissive: 0x330000, emissiveIntensity: 0.4,
                transparent: true, opacity: 0.6
            });
            const glow = new THREE.Mesh(glowGeo, glowMat);
            glow.position.y = 2.5;
            group.add(glow);
        }
    },

    // -- Volcano --
    _buildVolcano(group, variant, params) {
        const height = params.height || 70;
        const radius = params.radius || 30;

        // Outer cone
        const coneGeo = new THREE.ConeGeometry(radius, height, 10, 1, true);
        const coneMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.y = height / 2;
        cone.castShadow = true;
        group.add(cone);

        // Crater ring
        const craterGeo = new THREE.TorusGeometry(radius * 0.25, radius * 0.08, 8, 16);
        const craterMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.95 });
        const crater = new THREE.Mesh(craterGeo, craterMat);
        crater.rotation.x = -Math.PI / 2;
        crater.position.y = height - 2;
        group.add(crater);

        if (variant === 'active') {
            // Lava glow inside
            const lavaGeo = new THREE.CircleGeometry(radius * 0.22, 12);
            const lavaMat = new THREE.MeshStandardMaterial({
                color: 0xff4400, emissive: 0xff2200, emissiveIntensity: 0.8,
                roughness: 0.2
            });
            const lava = new THREE.Mesh(lavaGeo, lavaMat);
            lava.rotation.x = -Math.PI / 2;
            lava.position.y = height - 3;
            lava.userData._isLava = true;
            group.add(lava);

            // Point light
            const light = new THREE.PointLight(0xff4400, 0.5, 80);
            light.position.y = height;
            group.add(light);
        }
    },

    // -- Lake --
    _buildLake(group, variant, params) {
        const size = variant === 'large' ? 50 : 25;
        const geo = new THREE.CircleGeometry(size, 24);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x2a6aaa,
            roughness: 0.15,
            metalness: 0.4,
            transparent: true,
            opacity: 0.75,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.5;
        group.add(mesh);
    },

    // -- River --
    _buildRiver(group, variant, params) {
        const width = variant === 'wide' ? 12 : 5;
        const length = params.length || 100;
        const geo = new THREE.PlaneGeometry(width, length);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x3a7abb,
            roughness: 0.15,
            metalness: 0.3,
            transparent: true,
            opacity: 0.7,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.5;
        group.add(mesh);
    },

    // -- Tree --
    _buildTree(group, variant, params) {
        const treeHeight = params.height || 25;
        const trunkHeight = treeHeight * 0.35;
        const canopyRadius = treeHeight * 0.3;

        // Trunk
        const trunkGeo = new THREE.CylinderGeometry(1.5, 2, trunkHeight, 6);
        let trunkColor = variant === 'dead' ? 0x4a3a2a : 0x5c3a1a;
        const trunkMat = new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.9 });
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = trunkHeight / 2;
        trunk.castShadow = true;
        group.add(trunk);

        if (variant === 'dead') return; // No canopy for dead trees

        let canopyColor;
        switch (variant) {
            case 'mallorn': canopyColor = 0xccaa22; break;
            case 'pine':    canopyColor = 0x1a5a1a; break;
            default:        canopyColor = 0x2a8a2a;
        }

        if (variant === 'pine') {
            // Conical canopy
            const coneGeo = new THREE.ConeGeometry(canopyRadius, treeHeight * 0.55, 8, 1);
            const coneMat = new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.8, flatShading: true });
            const cone = new THREE.Mesh(coneGeo, coneMat);
            cone.position.y = trunkHeight + treeHeight * 0.25;
            cone.castShadow = true;
            group.add(cone);
        } else {
            // Sphere canopy
            const sphereGeo = new THREE.SphereGeometry(canopyRadius, 8, 6);
            const sphereMat = new THREE.MeshStandardMaterial({ color: canopyColor, roughness: 0.8, flatShading: true });
            const sphere = new THREE.Mesh(sphereGeo, sphereMat);
            sphere.position.y = trunkHeight + canopyRadius * 0.7;
            sphere.castShadow = true;
            group.add(sphere);
        }
    },

    // -- Forest --
    _buildForest(group, variant, params) {
        let count;
        switch (variant) {
            case 'dense':   count = 12; break;
            case 'sparse':  count = 4; break;
            default:        count = 7;  // cluster
        }

        const spread = params.spread || 30;
        const treeVariants = ['deciduous', 'pine', 'deciduous'];

        for (let i = 0; i < count; i++) {
            const sub = new THREE.Group();
            const tv = treeVariants[i % treeVariants.length];
            this._buildTree(sub, tv, { height: 15 + Math.random() * 15 });
            sub.position.x = (Math.random() - 0.5) * spread;
            sub.position.z = (Math.random() - 0.5) * spread;
            sub.rotation.y = Math.random() * Math.PI * 2;
            const s = 0.7 + Math.random() * 0.6;
            sub.scale.set(s, s, s);
            group.add(sub);
        }
    },

    // -- Fog --
    _buildFog(group, variant, params) {
        const size = variant === 'regional' ? 80 : variant === 'thick' ? 50 : 40;
        const height = variant === 'ground' ? 5 : 15;
        const opacity = variant === 'thick' ? 0.5 : 0.3;

        const geo = new THREE.PlaneGeometry(size, size);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xcccccc,
            transparent: true,
            opacity: opacity,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = height;
        group.add(mesh);

        // Second layer offset
        const mesh2 = mesh.clone();
        mesh2.material = mat.clone();
        mesh2.material.opacity = opacity * 0.6;
        mesh2.position.y = height + 5;
        mesh2.position.x = size * 0.1;
        mesh2.position.z = size * 0.1;
        group.add(mesh2);
    },

    // -- Smoke --
    _buildSmoke(group, variant, params) {
        let color, pCount, pSize, pHeight;
        switch (variant) {
            case 'volcanic':
                color = 0x444444; pCount = 20; pSize = 6; pHeight = 50; break;
            case 'chimney':
                color = 0x999999; pCount = 8; pSize = 3; pHeight = 20; break;
            default: // campfire
                color = 0xaaaaaa; pCount = 10; pSize = 4; pHeight = 15;
        }

        for (let i = 0; i < pCount; i++) {
            const geo = new THREE.SphereGeometry(pSize * (0.5 + Math.random() * 0.5), 6, 4);
            const mat = new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.25,
                depthWrite: false
            });
            const p = new THREE.Mesh(geo, mat);
            p.position.set(
                (Math.random() - 0.5) * 8,
                5 + Math.random() * pHeight,
                (Math.random() - 0.5) * 8
            );
            group.add(p);
        }
    },

    // -- NPC --
    _buildNPC(group, variant, params) {
        const colors = {
            hobbit: 0x8fbc8f,
            elf:    0xc0c0f0,
            dwarf:  0xb87333,
            wizard: 0xccccdd,
            ranger: 0x556b2f,
            orc:    0x4a5a3a
        };
        const heights = {
            hobbit: 8, elf: 14, dwarf: 10, wizard: 16, ranger: 14, orc: 12
        };
        const color = colors[variant] || 0xaaaaaa;
        const h = heights[variant] || 12;

        // Body capsule
        const bodyGeo = new THREE.CapsuleGeometry(3, h, 4, 8);
        const bodyMat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.7 });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = h / 2 + 3;
        body.userData._baseY = body.position.y;
        body.castShadow = true;
        group.add(body);

        // Head
        const headGeo = new THREE.SphereGeometry(3, 8, 6);
        const headMat = new THREE.MeshStandardMaterial({ color: 0xddb98a, roughness: 0.6 });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = h + 6;
        head.userData._baseY = head.position.y;
        group.add(head);

        // Wizard hat
        if (variant === 'wizard') {
            const hatGeo = new THREE.ConeGeometry(4, 10, 6);
            const hatMat = new THREE.MeshStandardMaterial({ color: 0x444488, roughness: 0.8 });
            const hat = new THREE.Mesh(hatGeo, hatMat);
            hat.position.y = h + 14;
            hat.userData._baseY = hat.position.y;
            group.add(hat);
        }
    },

    // -- Building --
    _buildBuilding(group, variant, params) {
        switch (variant) {
            case 'white_city':
                this._buildWhiteCity(group, params);
                break;
            case 'dark_tower':
                this._buildDarkTower(group, params);
                break;
            case 'hobbit_hole':
                this._buildHobbitHole(group, params);
                break;
            case 'elven_hall':
                this._buildElvenHall(group, params);
                break;
            case 'fortress':
                this._buildFortress(group, params);
                break;
            default:
                // Generic box
                const geo = new THREE.BoxGeometry(20, 30, 20);
                const mat = new THREE.MeshStandardMaterial({ color: 0x888888 });
                const m = new THREE.Mesh(geo, mat);
                m.position.y = 15;
                group.add(m);
        }
    },

    _buildWhiteCity(group, params) {
        // Tiered cylinder structure
        const tiers = 4;
        for (let i = 0; i < tiers; i++) {
            const r = 20 - i * 4;
            const h = 12;
            const geo = new THREE.CylinderGeometry(r, r + 2, h, 12);
            const mat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.4, metalness: 0.1 });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.y = i * h + h / 2;
            mesh.castShadow = true;
            group.add(mesh);
        }
        // Tower spire
        const spireGeo = new THREE.ConeGeometry(3, 20, 6);
        const spireMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.3 });
        const spire = new THREE.Mesh(spireGeo, spireMat);
        spire.position.y = tiers * 12 + 10;
        group.add(spire);
    },

    _buildDarkTower(group, params) {
        const height = params.height || 80;
        // Main shaft
        const shaftGeo = new THREE.CylinderGeometry(6, 10, height, 8);
        const shaftMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9, metalness: 0.2 });
        const shaft = new THREE.Mesh(shaftGeo, shaftMat);
        shaft.position.y = height / 2;
        shaft.castShadow = true;
        group.add(shaft);

        // Eye platform
        const platGeo = new THREE.BoxGeometry(18, 4, 18);
        const platMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a });
        const plat = new THREE.Mesh(platGeo, platMat);
        plat.position.y = height - 5;
        group.add(plat);

        // Eye glow
        const eyeGeo = new THREE.SphereGeometry(4, 8, 8);
        const eyeMat = new THREE.MeshStandardMaterial({
            color: 0xff4400, emissive: 0xff2200, emissiveIntensity: 1.0
        });
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.y = height;
        eye.scale.set(1, 1.8, 0.5);
        group.add(eye);
    },

    _buildHobbitHole(group, params) {
        // Mound
        const moundGeo = new THREE.SphereGeometry(12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
        const moundMat = new THREE.MeshStandardMaterial({ color: 0x4a8a2a, roughness: 0.9 });
        const mound = new THREE.Mesh(moundGeo, moundMat);
        group.add(mound);

        // Door
        const doorGeo = new THREE.CircleGeometry(4, 16);
        const doorMat = new THREE.MeshStandardMaterial({ color: 0x3a8a3a });
        const door = new THREE.Mesh(doorGeo, doorMat);
        door.position.set(0, 4, 12.1);
        group.add(door);

        // Door frame
        const frameGeo = new THREE.TorusGeometry(4.5, 0.5, 8, 16, Math.PI * 2);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1a });
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.set(0, 4, 12.2);
        group.add(frame);
    },

    _buildElvenHall(group, params) {
        // Elegant peaked structure
        const baseGeo = new THREE.BoxGeometry(30, 15, 20);
        const baseMat = new THREE.MeshStandardMaterial({ color: 0xd4c4a8, roughness: 0.4, metalness: 0.15 });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.y = 7.5;
        base.castShadow = true;
        group.add(base);

        // Peaked roof
        const roofGeo = new THREE.ConeGeometry(22, 18, 4, 1);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.3, metalness: 0.4 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 24;
        roof.rotation.y = Math.PI / 4;
        group.add(roof);

        // Columns
        for (let i = 0; i < 4; i++) {
            const colGeo = new THREE.CylinderGeometry(1, 1, 15, 8);
            const colMat = new THREE.MeshStandardMaterial({ color: 0xeeeedd });
            const col = new THREE.Mesh(colGeo, colMat);
            const angle = (i / 4) * Math.PI * 2;
            col.position.set(Math.cos(angle) * 16, 7.5, Math.sin(angle) * 11);
            group.add(col);
        }
    },

    _buildFortress(group, params) {
        // Main keep
        const keepGeo = new THREE.BoxGeometry(30, 25, 30);
        const keepMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.85 });
        const keep = new THREE.Mesh(keepGeo, keepMat);
        keep.position.y = 12.5;
        keep.castShadow = true;
        group.add(keep);

        // Corner towers
        for (let x = -1; x <= 1; x += 2) {
            for (let z = -1; z <= 1; z += 2) {
                const towGeo = new THREE.CylinderGeometry(5, 5, 35, 8);
                const towMat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.85 });
                const tower = new THREE.Mesh(towGeo, towMat);
                tower.position.set(x * 17, 17.5, z * 17);
                tower.castShadow = true;
                group.add(tower);

                // Battlement
                const batGeo = new THREE.ConeGeometry(6, 6, 8);
                const batMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
                const bat = new THREE.Mesh(batGeo, batMat);
                bat.position.set(x * 17, 38, z * 17);
                group.add(bat);
            }
        }
    },

    // ---------------------------------------------------------------
    //  Default params & param definitions per type
    // ---------------------------------------------------------------

    _getDefaultParams(type, variant) {
        const defaults = {
            mountain: { height: 80, radius: 35 },
            volcano:  { height: 70, radius: 30 },
            lake:     {},
            river:    { length: 100 },
            tree:     { height: 25 },
            forest:   { spread: 30 },
            fog:      {},
            smoke:    {},
            npc:      {},
            building: { height: 80 }
        };
        return defaults[type] || {};
    },

    _getParamDefs(type) {
        const defs = {
            mountain: {
                height: { label: 'Height', default: 80, step: 5 },
                radius: { label: 'Radius', default: 35, step: 5 }
            },
            volcano: {
                height: { label: 'Height', default: 70, step: 5 },
                radius: { label: 'Radius', default: 30, step: 5 }
            },
            river: {
                length: { label: 'Length', default: 100, step: 10 }
            },
            tree: {
                height: { label: 'Height', default: 25, step: 5 }
            },
            forest: {
                spread: { label: 'Spread', default: 30, step: 5 }
            },
            building: {
                height: { label: 'Height', default: 80, step: 10 }
            }
        };
        return defs[type] || {};
    },

    _isAnimatedType(type) {
        return type === 'smoke' || type === 'fog' || type === 'volcano' || type === 'npc';
    }
};

// Auto-initialise on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    MapBuilder.init();
});
