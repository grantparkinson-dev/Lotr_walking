/**
 * Map Rendering Module
 * Handles SVG overlay, path drawing, walker positioning, and zoom/pan
 */

const MapRenderer = {
    svg: null,
    pathGroup: null,
    landmarksGroup: null,
    walkersGroup: null,
    journeyPath: null,
    pathLength: 0,

    // Zoom and pan state
    zoom: 1,
    panX: 0,
    panY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    lastPanX: 0,
    lastPanY: 0,

    // Map dimensions
    imageWidth: 0,
    imageHeight: 0,

    // DOM elements
    viewport: null,
    wrapper: null,
    mapImage: null,
    tooltip: null,

    // Track if full image is loaded
    fullImageLoaded: false,

    /**
     * Initialize the map renderer
     */
    init() {
        this.svg = document.getElementById('mapOverlay');
        this.pathGroup = document.getElementById('journeyPath');
        this.landmarksGroup = document.getElementById('landmarks');
        this.walkersGroup = document.getElementById('walkers');
        this.viewport = document.getElementById('mapViewport');
        this.wrapper = document.getElementById('mapWrapper');
        this.mapImage = document.getElementById('mapImage');

        // Create tooltip element
        this.createTooltip();

        // Set up with placeholder first, then lazy load full image
        const fullSrc = this.mapImage.dataset.src;

        // Wait for placeholder to load first
        if (this.mapImage.complete && this.mapImage.naturalWidth > 0) {
            this.setupMapWithPlaceholder(fullSrc);
        } else {
            this.mapImage.addEventListener('load', () => this.setupMapWithPlaceholder(fullSrc));
            this.mapImage.addEventListener('error', () => this.setupMapWithPlaceholder(fullSrc));
        }
    },

    /**
     * Set up map with placeholder, then load full image
     */
    setupMapWithPlaceholder(fullSrc) {
        // Guard against a double-invocation (e.g. load + error both firing),
        // which would append duplicate SVG layers and duplicate element IDs.
        if (this._mapSetupDone) return;
        this._mapSetupDone = true;

        // Use known dimensions for the full image to set up the map correctly
        // This ensures path/landmarks are positioned correctly even before full image loads
        this.imageWidth = 7680;
        this.imageHeight = 4386;

        // Set up SVG with full image dimensions
        this.svg.setAttribute('viewBox', `0 0 ${this.imageWidth} ${this.imageHeight}`);
        this.svg.setAttribute('width', this.imageWidth);
        this.svg.setAttribute('height', this.imageHeight);

        // Draw path and landmarks immediately
        this.drawJourneyPath();
        this.drawPaceHeatmapLayer();
        this.drawFogOfWar();
        this.drawDayNightTerminator();
        this.drawSauronEye();
        this.drawLandmarks();
        this.setupControls();

        // Center on journey
        setTimeout(() => this.centerOnJourney(), 100);

        // Now lazy load the full resolution image
        if (fullSrc) {
            this.lazyLoadFullImage(fullSrc);
        }
    },

    /**
     * Lazy load the full resolution image
     */
    lazyLoadFullImage(src) {
        const fullImage = new Image();

        fullImage.onload = () => {
            this.mapImage.src = src;
            this.fullImageLoaded = true;
            this.mapImage.classList.add('loaded');
        };

        fullImage.src = src;
    },

    /**
     * Create the tooltip element
     */
    createTooltip() {
        this.tooltip = document.createElement('div');
        this.tooltip.className = 'landmark-tooltip';
        this.tooltip.innerHTML = `
            <div class="landmark-tooltip-name"></div>
            <div class="landmark-tooltip-desc"></div>
            <div class="landmark-tooltip-miles"></div>
        `;
        document.body.appendChild(this.tooltip);
    },

    /**
     * Show tooltip for a landmark
     */
    showTooltip(waypoint, event) {
        const nameEl = this.tooltip.querySelector('.landmark-tooltip-name');
        const descEl = this.tooltip.querySelector('.landmark-tooltip-desc');
        const milesEl = this.tooltip.querySelector('.landmark-tooltip-miles');

        nameEl.textContent = waypoint.name;
        descEl.textContent = waypoint.description;
        milesEl.textContent = `Mile ${waypoint.miles} of ${JourneyRoute.totalMiles}`;

        // Position tooltip near cursor
        const x = event.clientX + 15;
        const y = event.clientY + 15;

        // Keep tooltip on screen
        const rect = this.tooltip.getBoundingClientRect();
        const maxX = window.innerWidth - 300;
        const maxY = window.innerHeight - 150;

        this.tooltip.style.left = Math.min(x, maxX) + 'px';
        this.tooltip.style.top = Math.min(y, maxY) + 'px';

        this.tooltip.classList.add('visible');
    },

    /**
     * Hide tooltip
     */
    hideTooltip() {
        this.tooltip.classList.remove('visible');
    },


    /**
     * Set up zoom and pan controls
     */
    setupControls() {
        // Zoom buttons
        document.getElementById('zoomIn').addEventListener('click', () => this.zoomIn());
        document.getElementById('zoomOut').addEventListener('click', () => this.zoomOut());
        document.getElementById('zoomFit').addEventListener('click', () => this.fitToView());
        document.getElementById('zoomReset').addEventListener('click', () => this.centerOnJourney());

        // Mouse wheel zoom
        this.viewport.addEventListener('wheel', (e) => {
            e.preventDefault();
            const rect = this.viewport.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            const delta = e.deltaY > 0 ? 0.85 : 1.15;
            this.zoomAt(mouseX, mouseY, delta);
        }, { passive: false });

        // Pan with mouse drag
        this.viewport.addEventListener('mousedown', (e) => {
            if (e.button === 0) {
                this.isDragging = true;
                this.dragStartX = e.clientX;
                this.dragStartY = e.clientY;
                this.lastPanX = this.panX;
                this.lastPanY = this.panY;
                this.viewport.style.cursor = 'grabbing';
            }
        });

        document.addEventListener('mousemove', (e) => {
            if (this.isDragging) {
                const dx = e.clientX - this.dragStartX;
                const dy = e.clientY - this.dragStartY;
                this.panX = this.lastPanX + dx;
                this.panY = this.lastPanY + dy;
                this.applyTransform();
            }
        });

        document.addEventListener('mouseup', () => {
            if (this.isDragging) {
                this.isDragging = false;
                this.viewport.style.cursor = 'grab';
            }
        });

        // Touch support with pinch zoom
        let lastTouchDistance = 0;
        let touchCenterX = 0;
        let touchCenterY = 0;

        this.viewport.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) {
                this.isDragging = true;
                this.dragStartX = e.touches[0].clientX;
                this.dragStartY = e.touches[0].clientY;
                this.lastPanX = this.panX;
                this.lastPanY = this.panY;
            } else if (e.touches.length === 2) {
                // Prevent default browser zoom
                e.preventDefault();
                this.isDragging = false;
                lastTouchDistance = this.getTouchDistance(e.touches);

                // Calculate center point between two touches
                const rect = this.viewport.getBoundingClientRect();
                touchCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
                touchCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
            }
        }, { passive: false });

        this.viewport.addEventListener('touchmove', (e) => {
            if (e.touches.length === 1 && this.isDragging) {
                e.preventDefault();
                const dx = e.touches[0].clientX - this.dragStartX;
                const dy = e.touches[0].clientY - this.dragStartY;
                this.panX = this.lastPanX + dx;
                this.panY = this.lastPanY + dy;
                this.applyTransform();
            } else if (e.touches.length === 2) {
                e.preventDefault();
                const distance = this.getTouchDistance(e.touches);
                const delta = distance / lastTouchDistance;

                // Zoom at the center point between touches
                this.zoomAt(touchCenterX, touchCenterY, delta);

                lastTouchDistance = distance;

                // Update center point for smooth zooming
                const rect = this.viewport.getBoundingClientRect();
                touchCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
                touchCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;
            }
        }, { passive: false });

        this.viewport.addEventListener('touchend', (e) => {
            if (e.touches.length === 0) {
                this.isDragging = false;
            } else if (e.touches.length === 1) {
                // Switching from pinch to pan
                this.isDragging = true;
                this.dragStartX = e.touches[0].clientX;
                this.dragStartY = e.touches[0].clientY;
                this.lastPanX = this.panX;
                this.lastPanY = this.panY;
            }
        });

        // Set touch-appropriate hint text
        const hint = document.getElementById('mapHint');
        if ('ontouchstart' in window) {
            hint.textContent = 'Pinch to zoom \u2022 Drag to pan';
        }

        // Hide hint after first interaction
        ['wheel', 'mousedown', 'touchstart'].forEach(event => {
            this.viewport.addEventListener(event, () => {
                hint.classList.add('hidden');
            }, { once: true });
        });
    },

    getTouchDistance(touches) {
        const dx = touches[0].clientX - touches[1].clientX;
        const dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
    },

    /**
     * Apply current transform to map wrapper
     */
    applyTransform() {
        this.wrapper.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    },

    /**
     * Zoom in
     */
    zoomIn() {
        this.zoomBy(1.3);
    },

    /**
     * Zoom out
     */
    zoomOut() {
        this.zoomBy(0.7);
    },

    /**
     * Zoom by a factor
     */
    zoomBy(factor) {
        const rect = this.viewport.getBoundingClientRect();
        this.zoomAt(rect.width / 2, rect.height / 2, factor);
    },

    /**
     * Zoom at a specific point
     */
    zoomAt(viewX, viewY, factor) {
        const oldZoom = this.zoom;
        this.zoom = Math.max(0.1, Math.min(3, this.zoom * factor));

        // Adjust pan to zoom toward mouse position
        const zoomRatio = this.zoom / oldZoom;
        this.panX = viewX - (viewX - this.panX) * zoomRatio;
        this.panY = viewY - (viewY - this.panY) * zoomRatio;

        this.applyTransform();
    },

    /**
     * Fit entire map to view
     */
    fitToView() {
        const rect = this.viewport.getBoundingClientRect();
        const scaleX = rect.width / this.imageWidth;
        const scaleY = rect.height / this.imageHeight;
        this.zoom = Math.min(scaleX, scaleY) * 0.95;

        // Center the map
        this.panX = (rect.width - this.imageWidth * this.zoom) / 2;
        this.panY = (rect.height - this.imageHeight * this.zoom) / 2;

        this.applyTransform();
    },

    /**
     * Center on the walker's current position
     */
    centerOnWalker(miles) {
        const rect = this.viewport.getBoundingClientRect();
        const isMobile = rect.width < 768;

        // Get walker's position along the path
        const percent = (miles / JourneyRoute.totalMiles) * 100;
        const position = JourneyRoute.getPositionAtPercent(percent);

        const x = (position.x / 100) * this.imageWidth;
        const y = (position.y / 100) * this.imageHeight;

        // Zoom level - balanced for viewing context
        const zoomMultiplier = isMobile ? 0.5 : 0.8;
        this.zoom = zoomMultiplier;

        // Center on walker position
        this.panX = rect.width / 2 - x * this.zoom;
        this.panY = rect.height / 2 - y * this.zoom;

        this.applyTransform();
    },

    /**
     * Center on the journey path with a nice zoom level
     */
    centerOnJourney() {
        const rect = this.viewport.getBoundingClientRect();
        const isMobile = rect.width < 768;

        // Calculate bounding box of journey waypoints
        const waypoints = JourneyRoute.waypoints;
        let minX = 100, maxX = 0, minY = 100, maxY = 0;

        waypoints.forEach(wp => {
            minX = Math.min(minX, wp.x);
            maxX = Math.max(maxX, wp.x);
            minY = Math.min(minY, wp.y);
            maxY = Math.max(maxY, wp.y);
        });

        // Add padding - less on mobile to zoom in more
        const padding = isMobile ? 2 : 3;
        minX = Math.max(0, minX - padding);
        maxX = Math.min(100, maxX + padding);
        minY = Math.max(0, minY - padding);
        maxY = Math.min(100, maxY + padding);

        // Convert to pixels
        const boxX = (minX / 100) * this.imageWidth;
        const boxY = (minY / 100) * this.imageHeight;
        const boxWidth = ((maxX - minX) / 100) * this.imageWidth;
        const boxHeight = ((maxY - minY) / 100) * this.imageHeight;

        // Calculate zoom to fit journey path
        const scaleX = rect.width / boxWidth;
        const scaleY = rect.height / boxHeight;
        const zoomMultiplier = isMobile ? 0.8 : 1.0;
        this.zoom = Math.min(scaleX, scaleY) * zoomMultiplier;

        // Center on journey
        const centerX = boxX + boxWidth / 2;
        const centerY = boxY + boxHeight / 2;
        this.panX = rect.width / 2 - centerX * this.zoom;
        this.panY = rect.height / 2 - centerY * this.zoom;

        this.applyTransform();
    },

    /**
     * Draw the journey path
     */
    drawJourneyPath() {
        const points = JourneyRoute.waypoints.map(wp => ({
            x: (wp.x / 100) * this.imageWidth,
            y: (wp.y / 100) * this.imageHeight
        }));

        const pathData = this.createSmoothPath(points);
        this.pathData = pathData; // reused by fog / pace-heatmap layers

        // Background path
        const bgPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        bgPath.setAttribute('d', pathData);
        bgPath.setAttribute('class', 'journey-path-bg');
        this.pathGroup.appendChild(bgPath);

        // Traveled path
        this.journeyPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        this.journeyPath.setAttribute('d', pathData);
        this.journeyPath.setAttribute('class', 'journey-path-traveled');
        this.pathGroup.appendChild(this.journeyPath);

        this.pathLength = this.journeyPath.getTotalLength();
        this.journeyPath.style.strokeDasharray = this.pathLength;
        this.journeyPath.style.strokeDashoffset = this.pathLength;
    },

    /**
     * Create smooth curved path through points
     */
    createSmoothPath(points) {
        if (points.length < 2) return '';

        let path = `M ${points[0].x} ${points[0].y}`;

        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i === 0 ? i : i - 1];
            const p1 = points[i];
            const p2 = points[i + 1];
            const p3 = points[i + 2 >= points.length ? i + 1 : i + 2];

            const cp1x = p1.x + (p2.x - p0.x) / 6;
            const cp1y = p1.y + (p2.y - p0.y) / 6;
            const cp2x = p2.x - (p3.x - p1.x) / 6;
            const cp2y = p2.y - (p3.y - p1.y) / 6;

            path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
        }

        return path;
    },

    /**
     * Draw landmark markers with glow effects
     */
    drawLandmarks() {
        JourneyRoute.waypoints.forEach((waypoint, index) => {
            const x = (waypoint.x / 100) * this.imageWidth;
            const y = (waypoint.y / 100) * this.imageHeight;

            const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            group.setAttribute('class', 'landmark-marker');
            group.setAttribute('data-miles', waypoint.miles);
            group.setAttribute('data-index', index);

            // Outer glow ring
            const glowRing = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            glowRing.setAttribute('cx', x);
            glowRing.setAttribute('cy', y);
            glowRing.setAttribute('r', 35);
            glowRing.setAttribute('fill', 'url(#landmarkGlow)');
            glowRing.setAttribute('class', 'landmark-glow-ring');

            // Main dot
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', x);
            circle.setAttribute('cy', y);
            circle.setAttribute('r', 18);
            circle.setAttribute('class', 'landmark-dot');

            // Inner highlight
            const innerCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            innerCircle.setAttribute('cx', x - 4);
            innerCircle.setAttribute('cy', y - 4);
            innerCircle.setAttribute('r', 6);
            innerCircle.setAttribute('fill', 'rgba(255, 255, 255, 0.4)');
            innerCircle.setAttribute('class', 'landmark-highlight');

            group.appendChild(glowRing);
            group.appendChild(circle);
            group.appendChild(innerCircle);

            // Add hover events for tooltip (desktop)
            group.addEventListener('mouseenter', (e) => {
                this.showTooltip(waypoint, e);
            });

            group.addEventListener('mousemove', (e) => {
                this.showTooltip(waypoint, e);
            });

            group.addEventListener('mouseleave', () => {
                this.hideTooltip();
            });

            // Tap handler for mobile - opens full POI info panel
            group.addEventListener('click', (e) => {
                e.stopPropagation();
                this.hideTooltip();
                if (typeof App !== 'undefined' && App.showPoiInfoPanel) {
                    App.showPoiInfoPanel(waypoint.name);
                }
            });

            this.landmarksGroup.appendChild(group);
        });
    },

    /**
     * Update landmarks to show which ones have been reached
     */
    updateLandmarkStatus(miles) {
        const markers = this.landmarksGroup.querySelectorAll('.landmark-marker');
        markers.forEach(marker => {
            const landmarkMiles = parseFloat(marker.getAttribute('data-miles'));
            if (miles >= landmarkMiles) {
                marker.classList.add('landmark-reached');
            } else {
                marker.classList.remove('landmark-reached');
            }
        });
    },

    /**
     * Create walker icons
     */
    createWalkerIcons(walkers) {
        this.walkersGroup.innerHTML = '';

        walkers.forEach((walker, index) => {
            const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            group.setAttribute('class', `walker-group walker-${index + 1}`);

            // Hobbit PNG image
            const iconSize = 50;
            const hobbit = document.createElementNS('http://www.w3.org/2000/svg', 'image');
            hobbit.setAttribute('href', 'assets/hobbit.png');
            hobbit.setAttribute('width', iconSize);
            hobbit.setAttribute('height', iconSize);
            hobbit.setAttribute('x', -iconSize / 2);
            hobbit.setAttribute('y', -iconSize);
            hobbit.setAttribute('class', `walker-icon walker-${index + 1}`);
            hobbit.setAttribute('preserveAspectRatio', 'xMidYMid meet');

            group.appendChild(hobbit);
            this.walkersGroup.appendChild(group);
        });
    },

    /**
     * Update walker positions
     * Uses the actual SVG path to position walkers at the end of the trail
     */
    updateWalkerPositions(walkers) {
        walkers.forEach((walker, index) => {
            const group = this.walkersGroup.querySelector(`.walker-${index + 1}`);
            if (!group) return;

            const miles = walker.miles || JourneyRoute.stepsToMiles(walker.steps);
            console.log(`[Map] Positioning ${walker.name} at ${miles} miles`);

            // Use the actual SVG path to get position, so walker is at trail end
            if (this.journeyPath && this.pathLength) {
                const traveledLength = this.getPathLengthAtMiles(miles);
                const point = this.journeyPath.getPointAtLength(traveledLength);
                console.log(`[Map] ${walker.name}: pathLength=${this.pathLength}, traveledLength=${traveledLength}, point=(${point.x.toFixed(1)}, ${point.y.toFixed(1)})`);
                group.style.transform = `translate(${point.x}px, ${point.y}px)`;
            } else {
                // Fallback to interpolation if path not ready
                const percent = (miles / JourneyRoute.totalMiles) * 100;
                const position = JourneyRoute.getPositionAtPercent(percent);
                const x = (position.x / 100) * this.imageWidth;
                const y = (position.y / 100) * this.imageHeight;
                console.log(`[Map] ${walker.name} (fallback): position=(${x.toFixed(1)}, ${y.toFixed(1)})`);
                group.style.transform = `translate(${x}px, ${y}px)`;
            }
        });
    },

    // Cache for segment lengths (calculated once when path is drawn)
    segmentLengths: null,
    segmentStartLengths: null,

    /**
     * Calculate and cache the actual SVG path length for each segment
     */
    calculateSegmentLengths() {
        if (!this.journeyPath || this.segmentLengths) return;

        const waypoints = JourneyRoute.waypoints;
        this.segmentLengths = [];
        this.segmentStartLengths = [0];

        // Sample the path to find where each waypoint falls
        const totalLength = this.journeyPath.getTotalLength();
        let runningLength = 0;

        for (let i = 0; i < waypoints.length - 1; i++) {
            const wp1 = waypoints[i];
            const wp2 = waypoints[i + 1];

            // Convert waypoint coords to pixels
            const x1 = (wp1.x / 100) * this.imageWidth;
            const y1 = (wp1.y / 100) * this.imageHeight;
            const x2 = (wp2.x / 100) * this.imageWidth;
            const y2 = (wp2.y / 100) * this.imageHeight;

            // Find path length to each waypoint by searching along the path
            const startLen = this.findPathLengthToPoint(x1, y1, runningLength, totalLength);
            const endLen = this.findPathLengthToPoint(x2, y2, startLen, totalLength);

            const segmentLength = endLen - startLen;
            this.segmentLengths.push(segmentLength);
            runningLength = endLen;
            this.segmentStartLengths.push(runningLength);
        }

        console.log('[Map] Segment lengths calculated:', this.segmentLengths);
    },

    /**
     * Find the path length to a specific point on the map
     */
    findPathLengthToPoint(targetX, targetY, startSearch, endSearch) {
        const step = 10; // Search resolution
        let bestLength = startSearch;
        let bestDist = Infinity;

        for (let len = startSearch; len <= endSearch; len += step) {
            const point = this.journeyPath.getPointAtLength(len);
            const dist = Math.hypot(point.x - targetX, point.y - targetY);
            if (dist < bestDist) {
                bestDist = dist;
                bestLength = len;
            }
        }

        // Refine search around best match
        const refineStart = Math.max(startSearch, bestLength - step);
        const refineEnd = Math.min(endSearch, bestLength + step);
        for (let len = refineStart; len <= refineEnd; len += 1) {
            const point = this.journeyPath.getPointAtLength(len);
            const dist = Math.hypot(point.x - targetX, point.y - targetY);
            if (dist < bestDist) {
                bestDist = dist;
                bestLength = len;
            }
        }

        return bestLength;
    },

    /**
     * Calculate the path length up to a given mile marker
     * Uses actual SVG path segment lengths for accuracy
     */
    getPathLengthAtMiles(miles) {
        const waypoints = JourneyRoute.waypoints;

        // Ensure segment lengths are calculated
        this.calculateSegmentLengths();

        // Past the last waypoint
        if (miles >= waypoints[waypoints.length - 1].miles) {
            return this.pathLength;
        }

        // Find which segment we're in
        let segmentIndex = 0;
        for (let i = 0; i < waypoints.length - 1; i++) {
            if (miles >= waypoints[i].miles && miles < waypoints[i + 1].miles) {
                segmentIndex = i;
                break;
            }
        }

        const prevWaypoint = waypoints[segmentIndex];
        const nextWaypoint = waypoints[segmentIndex + 1];

        // Calculate what fraction of this segment has been traveled (by miles)
        const segmentMiles = nextWaypoint.miles - prevWaypoint.miles;
        const milesIntoSegment = miles - prevWaypoint.miles;
        const segmentProgress = milesIntoSegment / segmentMiles;

        // Use actual segment lengths if available
        if (this.segmentLengths && this.segmentStartLengths) {
            const segmentStartLength = this.segmentStartLengths[segmentIndex];
            const segmentPathLength = this.segmentLengths[segmentIndex];
            return segmentStartLength + (segmentProgress * segmentPathLength);
        }

        // Fallback to equal segments
        const segmentCount = waypoints.length - 1;
        const avgSegmentLength = this.pathLength / segmentCount;
        return (segmentIndex * avgSegmentLength) + (segmentProgress * avgSegmentLength);
    },

    /**
     * Update trail progress
     */
    updateTrail(walkers) {
        if (!this.journeyPath || !this.pathLength) return;

        const maxMiles = Math.max(...walkers.map(w => w.miles || JourneyRoute.stepsToMiles(w.steps)));
        const traveledLength = this.getPathLengthAtMiles(maxMiles);

        this.journeyPath.style.strokeDashoffset = this.pathLength - traveledLength;

        // Update landmark reached status
        this.updateLandmarkStatus(maxMiles);
    },

    /**
     * Position the primary walker icon and the traveled trail at an arbitrary
     * mile marker, without logging or re-centering. Used by the journey replay
     * to animate the walker smoothly along the route each frame.
     */
    setReplayPosition(miles) {
        if (!this.journeyPath || !this.pathLength) return;

        const traveledLength = this.getPathLengthAtMiles(miles);

        const group = this.walkersGroup.querySelector('.walker-1');
        if (group) {
            const point = this.journeyPath.getPointAtLength(traveledLength);
            group.style.transform = `translate(${point.x}px, ${point.y}px)`;
        }

        this.journeyPath.style.strokeDashoffset = this.pathLength - traveledLength;
        this.updateLandmarkStatus(miles);

        // Let the atmospheric layers follow the replay playhead too. The fog
        // mask is blurred, so throttle its re-render to ~20fps during rapid
        // replay frames (walker + trail above still update every frame).
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        if (!this._lastReplayFog || now - this._lastReplayFog > 50) {
            this._lastReplayFog = now;
            this.updateFogOfWar(miles);
        }
        this.updateSauronEye(miles);
    },

    // Track if this is the first update (for initial centering)
    hasInitialCentered: false,

    /**
     * Update all map elements
     */
    update(walkers) {
        if (this.walkersGroup.children.length === 0) {
            this.createWalkerIcons(walkers);
        }

        this.updateWalkerPositions(walkers);
        this.updateTrail(walkers);

        // Update atmospheric / data-driven map layers
        const maxMiles = Math.max(...walkers.map(w => w.miles || JourneyRoute.stepsToMiles(w.steps) || 0), 0);
        this.updateFogOfWar(maxMiles);
        this.updateSauronEye(maxMiles);
        this.updatePaceHeatmap(walkers[0]);

        // Center on walker position on first load
        if (!this.hasInitialCentered && walkers.length > 0) {
            if (maxMiles > 0) {
                this.centerOnWalker(maxMiles);
                this.hasInitialCentered = true;
            }
        }
    },

    // ===== Atmospheric & data-driven map layers =====

    /** Small helper to build namespaced SVG elements. */
    svgEl(tag, attrs = {}) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const k in attrs) el.setAttribute(k, attrs[k]);
        return el;
    },

    getDefs() {
        let defs = this.svg.querySelector('defs');
        if (!defs) {
            defs = this.svgEl('defs');
            this.svg.insertBefore(defs, this.svg.firstChild);
        }
        return defs;
    },

    /**
     * Fog of war — a dark misty layer over the whole map with a revealed
     * corridor along the traveled route and clearings around reached towns.
     */
    drawFogOfWar() {
        const W = this.imageWidth, H = this.imageHeight;
        const defs = this.getDefs();

        // Soft blur so the revealed edges look misty rather than hard-cut.
        const filter = this.svgEl('filter', { id: 'fogBlur', x: '-20%', y: '-20%', width: '140%', height: '140%' });
        filter.appendChild(this.svgEl('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: Math.round(W * 0.012) }));
        defs.appendChild(filter);

        // Mask: white = fog shows, black = map revealed.
        const mask = this.svgEl('mask', { id: 'fogMask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H });
        mask.appendChild(this.svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: 'white' }));

        const reveal = this.svgEl('g', { id: 'fogRevealGroup', filter: 'url(#fogBlur)' });
        const corridor = this.svgEl('path', {
            id: 'fogCorridor', d: this.pathData || '', fill: 'none', stroke: 'black',
            'stroke-width': Math.round(W * 0.045), 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
        });
        corridor.style.strokeDasharray = this.pathLength;
        corridor.style.strokeDashoffset = this.pathLength; // nothing revealed yet
        reveal.appendChild(corridor);
        reveal.appendChild(this.svgEl('g', { id: 'fogWaypoints' }));
        mask.appendChild(reveal);
        defs.appendChild(mask);

        this.fogRect = this.svgEl('rect', { x: 0, y: 0, width: W, height: H, mask: 'url(#fogMask)', class: 'map-fog' });
        this.svg.insertBefore(this.fogRect, this.landmarksGroup);
    },

    updateFogOfWar(miles) {
        if (!this.fogRect || !this.journeyPath) return;
        const traveled = this.getPathLengthAtMiles(miles);
        const corridor = document.getElementById('fogCorridor');
        if (corridor) corridor.style.strokeDashoffset = this.pathLength - traveled;

        // Only rebuild the town clearings when the set of reached waypoints
        // changes — not on every (replay) frame.
        const reached = JourneyRoute.waypoints.filter(wp => miles >= wp.miles).length;
        if (reached === this._fogReachedCount) return;
        this._fogReachedCount = reached;

        const wpGroup = document.getElementById('fogWaypoints');
        if (wpGroup) {
            wpGroup.innerHTML = '';
            const r = Math.round(this.imageWidth * 0.03);
            JourneyRoute.waypoints.forEach(wp => {
                if (miles >= wp.miles) {
                    const x = (wp.x / 100) * this.imageWidth;
                    const y = (wp.y / 100) * this.imageHeight;
                    wpGroup.appendChild(this.svgEl('circle', { cx: x, cy: y, r, fill: 'black' }));
                }
            });
        }
    },

    /**
     * Sauron's Eye near Mount Doom — fades in as you approach Mordor and
     * rotates so its gaze follows the walker.
     */
    drawSauronEye() {
        const mordor = JourneyRoute.waypoints.find(w => w.name === 'Mount Doom');
        if (!mordor) return;
        const W = this.imageWidth;
        const cx = (mordor.x / 100) * this.imageWidth;
        const cy = (mordor.y / 100) * this.imageHeight;
        const size = W * 0.05;
        const defs = this.getDefs();

        const glow = this.svgEl('radialGradient', { id: 'eyeGlow' });
        glow.appendChild(this.svgEl('stop', { offset: '0%', 'stop-color': '#ff7b00', 'stop-opacity': '0.9' }));
        glow.appendChild(this.svgEl('stop', { offset: '100%', 'stop-color': '#ff7b00', 'stop-opacity': '0' }));
        defs.appendChild(glow);

        const iris = this.svgEl('radialGradient', { id: 'eyeIris' });
        iris.appendChild(this.svgEl('stop', { offset: '0%', 'stop-color': '#fff2b0' }));
        iris.appendChild(this.svgEl('stop', { offset: '45%', 'stop-color': '#ffae00' }));
        iris.appendChild(this.svgEl('stop', { offset: '100%', 'stop-color': '#c21a00' }));
        defs.appendChild(iris);

        const g = this.svgEl('g', { id: 'sauronEye', class: 'sauron-eye' });
        g.dataset.cx = cx;
        g.dataset.cy = cy;
        g.appendChild(this.svgEl('circle', { cx: 0, cy: 0, r: size * 1.5, fill: 'url(#eyeGlow)' }));
        g.appendChild(this.svgEl('ellipse', { cx: 0, cy: 0, rx: size, ry: size * 0.52, fill: '#1a0a00', stroke: '#ff7b00', 'stroke-width': size * 0.07 }));
        g.appendChild(this.svgEl('ellipse', { cx: 0, cy: 0, rx: size * 0.82, ry: size * 0.42, fill: 'url(#eyeIris)' }));
        g.appendChild(this.svgEl('ellipse', { cx: 0, cy: 0, rx: size * 0.12, ry: size * 0.4, fill: '#1a0500' }));
        g.setAttribute('transform', `translate(${cx},${cy})`);
        g.style.opacity = '0';
        this.svg.insertBefore(g, this.landmarksGroup);
    },

    updateSauronEye(miles) {
        const g = document.getElementById('sauronEye');
        if (!g || !this.journeyPath) return;
        const total = JourneyRoute.totalMiles;
        const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);

        // Fade in over the second half of the journey.
        const t = (miles / total - 0.5) / 0.5;
        g.style.opacity = Math.max(0, Math.min(0.95, t)).toFixed(2);

        // Rotate to face the walker's current position.
        const wlen = this.getPathLengthAtMiles(miles);
        const p = this.journeyPath.getPointAtLength(wlen);
        const ang = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI;
        g.setAttribute('transform', `translate(${cx},${cy}) rotate(${ang})`);
    },

    /**
     * Day/night terminator — a soft warm "sunlight" spot that sweeps across
     * the map through the day, with the map darkening toward midnight.
     */
    drawDayNightTerminator() {
        const W = this.imageWidth, H = this.imageHeight;
        const defs = this.getDefs();
        const grad = this.svgEl('linearGradient', { id: 'dayNightGrad', x1: '0', y1: '0', x2: '1', y2: '0' });
        this.dnStops = [
            this.svgEl('stop', { offset: '0%' }),
            this.svgEl('stop', { offset: '50%' }),
            this.svgEl('stop', { offset: '100%' })
        ];
        this.dnStops.forEach(s => grad.appendChild(s));
        defs.appendChild(grad);

        this.dayNightRect = this.svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#dayNightGrad)', class: 'map-daynight' });
        this.svg.insertBefore(this.dayNightRect, this.landmarksGroup);

        this.updateDayNightTerminator();
        // Re-evaluate every minute so the shadow tracks the real clock.
        this.dayNightInterval = setInterval(() => this.updateDayNightTerminator(), 60 * 1000);
    },

    updateDayNightTerminator() {
        if (!this.dnStops) return;
        const now = new Date();
        const f = (now.getHours() * 60 + now.getMinutes()) / 1440; // 0..1 through the day

        // Sun elevation proxy: +1 at noon, -1 at midnight.
        const elev = -Math.cos(2 * Math.PI * f);
        const brightness = (elev + 1) / 2;           // 0 night .. 1 noon
        const darkness = (0.62 - 0.55 * brightness).toFixed(3); // flank opacity
        const lit = (0.62 - 0.55 * brightness) * 0.18;          // sun-spot opacity
        const sunPct = Math.round(f * 100);

        // Warm at low sun (dawn/dusk), neutral-blue at night.
        const night = '10, 14, 34';
        const warm = brightness < 0.6 ? '70, 45, 12' : '40, 40, 40';

        this.dnStops[0].setAttribute('stop-color', `rgb(${night})`);
        this.dnStops[0].setAttribute('stop-opacity', darkness);
        this.dnStops[1].setAttribute('offset', `${sunPct}%`);
        this.dnStops[1].setAttribute('stop-color', `rgb(${warm})`);
        this.dnStops[1].setAttribute('stop-opacity', lit.toFixed(3));
        this.dnStops[2].setAttribute('stop-color', `rgb(${night})`);
        this.dnStops[2].setAttribute('stop-opacity', darkness);
    },

    /** Empty container for the pace-heatmap sub-segments (hidden until toggled). */
    drawPaceHeatmapLayer() {
        this.paceHeatmapGroup = this.svgEl('g', { id: 'paceHeatmap', class: 'pace-heatmap' });
        this.paceHeatmapGroup.style.display = 'none';
        // Sits just above the traveled path, below fog.
        this.svg.insertBefore(this.paceHeatmapGroup, this.fogRect || this.landmarksGroup);
    },

    /** Map a 0..1 pace value to an ember→gold colour. */
    paceColor(t) {
        t = Math.max(0, Math.min(1, t));
        const stops = [
            [0.0, [122, 32, 10]],   // ember
            [0.5, [220, 110, 20]],  // orange
            [1.0, [255, 215, 0]]    // gold
        ];
        let a = stops[0], b = stops[stops.length - 1];
        for (let i = 0; i < stops.length - 1; i++) {
            if (t >= stops[i][0] && t <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
        }
        const span = (b[0] - a[0]) || 1;
        const k = (t - a[0]) / span;
        const c = a[1].map((v, i) => Math.round(v + (b[1][i] - v) * k));
        return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    },

    /**
     * Remember the latest walker data and rebuild the heatmap only if the layer
     * is visible. While hidden (the default) we just mark it dirty, so we don't
     * build 150-260 SVG paths on every data refresh for a layer nobody sees.
     */
    updatePaceHeatmap(walker) {
        this._heatmapWalker = walker;
        if (!this.paceHeatmapGroup) return;
        if (this.paceHeatmapGroup.style.display === 'none') {
            this._heatmapDirty = true;
            return;
        }
        this._buildPaceHeatmap(walker);
    },

    /** Colour the traveled corridor by each day's mileage. */
    _buildPaceHeatmap(walker) {
        if (!this.paceHeatmapGroup || !this.journeyPath || !this.pathData) return;
        this._heatmapDirty = false;
        this.paceHeatmapGroup.innerHTML = '';

        const series = (typeof JourneyStats !== 'undefined' && walker)
            ? JourneyStats.dailySeries(walker.history) : [];
        this.hasPaceData = series.length > 0;
        if (!this.hasPaceData) return;

        const maxPace = Math.max(...series.map(s => s.miles), 1);
        series.forEach(day => {
            // Each day covers the mile range it added to the running total.
            const startMile = Math.max(0, day.total - day.miles);
            const startLen = this.getPathLengthAtMiles(startMile);
            const endLen = this.getPathLengthAtMiles(day.total);
            const segLen = endLen - startLen;
            if (segLen <= 0) return;

            const seg = this.svgEl('path', {
                d: this.pathData, fill: 'none', stroke: this.paceColor(day.miles / (maxPace * 0.85)),
                'stroke-width': 11, 'stroke-linecap': 'butt'
            });
            seg.style.strokeDasharray = `${segLen} ${this.pathLength}`;
            seg.style.strokeDashoffset = `${-startLen}`;
            this.paceHeatmapGroup.appendChild(seg);
        });
    },

    setFogVisible(visible) {
        if (this.fogRect) this.fogRect.style.display = visible ? '' : 'none';
    },

    setHeatmapVisible(visible) {
        if (!this.paceHeatmapGroup) return;
        this.paceHeatmapGroup.style.display = visible ? '' : 'none';
        // Build now if it was changed while hidden.
        if (visible && this._heatmapDirty) this._buildPaceHeatmap(this._heatmapWalker);
    }
};
